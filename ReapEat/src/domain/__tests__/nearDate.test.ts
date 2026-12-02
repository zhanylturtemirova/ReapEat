import { Ingredient } from '../../types';
import {
  dateLabel,
  daysUntil,
  formatQuantity,
  fromStoredSeconds,
  getExpiryState,
  getUsableDate,
  isExpiredUseBy,
  isPassedBestBefore,
  isSelectableForCooking,
  passedNote,
  toStoredDay,
  toStoredSeconds,
  isNearDate,
  isPastDate,
  sortByDate,
  isSameCalendarDay,
} from '../nearDate';

// Local noon on 19 Nov 2026. Time of day must never change the result.
const NOW = new Date(2026, 10, 19, 12, 0, 0);
const at = (days: number, hour = 0) =>
  new Date(2026, 10, 19 + days, hour, 30, 0);

function item(
  dateType: Ingredient['dateType'],
  expiryDate: Date | null,
  name = 'Thing',
): Ingredient {
  return {
    id: name,
    name,
    quantity: 1,
    unit: 'pcs',
    expiryDate,
    manufactureDate: null,
    dateType,
    isSample: false,
  };
}

describe('near-date thresholds (Use by <= 2 days, Best before <= 3 days)', () => {
  it.each([
    ['useby', 0, true],
    ['useby', 1, true],
    ['useby', 2, true],
    ['useby', 3, false],
    ['useby', 10, false],
    ['bestbefore', 0, true],
    ['bestbefore', 2, true],
    ['bestbefore', 3, true],
    ['bestbefore', 4, false],
    ['bestbefore', 30, false],
  ] as const)('%s in %i days -> ghost %s', (type, days, expected) => {
    expect(isNearDate(item(type, at(days)), NOW)).toBe(expected);
  });

  it('is independent of the time of day on both dates', () => {
    for (const hour of [0, 6, 12, 23]) {
      expect(isNearDate(item('useby', at(2, hour)), NOW)).toBe(true);
      expect(isNearDate(item('useby', at(3, hour)), NOW)).toBe(false);
      expect(isNearDate(item('bestbefore', at(3, hour)), NOW)).toBe(true);
      expect(isNearDate(item('bestbefore', at(4, hour)), NOW)).toBe(false);
    }
  });

  it('never shows a ghost for an unknown date type, even with a date', () => {
    for (let d = -5; d <= 10; d++) {
      expect(isNearDate(item('unknown', at(d)), NOW)).toBe(false);
    }
  });

  it('never shows a ghost without a usable date (no invented urgency)', () => {
    expect(isNearDate(item('useby', null), NOW)).toBe(false);
    expect(isNearDate(item('bestbefore', new Date('not a date')), NOW)).toBe(
      false,
    );
  });

  it('treats a date that has already passed as near (author decision: the ghost stays and the card says "Date has passed")', () => {
    expect(isNearDate(item('useby', at(-3)), NOW)).toBe(true);
    expect(isPastDate(item('useby', at(-1)), NOW)).toBe(true);
    expect(isPastDate(item('useby', at(0)), NOW)).toBe(false);
  });

  it('counts calendar days across a month boundary', () => {
    expect(daysUntil(new Date(2026, 11, 1), new Date(2026, 10, 29))).toBe(2);
  });
});

describe('labels', () => {
  it('writes the date type out', () => {
    expect(dateLabel(item('useby', new Date(2026, 10, 7)))).toBe(
      'Use by 7 Nov',
    );
    expect(dateLabel(item('bestbefore', new Date(2026, 10, 14)))).toBe(
      'Best before 14 Nov',
    );
  });

  it('says "Date not set" instead of inventing a date', () => {
    expect(dateLabel(item('unknown', null))).toBe('Date not set');
    expect(dateLabel(item('unknown', at(2)))).toBe('Date not set');
    expect(dateLabel(item('useby', new Date('x')))).toBe('Date not set');
    expect(getUsableDate(item('useby', null))).toBeNull();
  });

  it('formats quantities without float noise', () => {
    expect(formatQuantity(100, 'g')).toBe('100 g');
    expect(formatQuantity(0.1 + 0.2, 'kg')).toBe('0.3 kg');
    expect(formatQuantity(3, 'pieces')).toBe('3 pieces');
  });
});

describe('sortByDate', () => {
  it('puts the soonest date first and undated items last, keeping their order', () => {
    const a = item('bestbefore', at(9), 'a');
    const b = item('unknown', null, 'b');
    const c = item('useby', at(1), 'c');
    const d = item('unknown', null, 'd');
    expect(sortByDate([a, b, c, d]).map(i => i.name)).toEqual([
      'c',
      'a',
      'b',
      'd',
    ]);
  });

  it('does not change the input array', () => {
    const list = [item('bestbefore', at(5), 'x'), item('useby', at(1), 'y')];
    sortByDate(list);
    expect(list.map(i => i.name)).toEqual(['x', 'y']);
  });
});

describe('Date_Rules_Module states', () => {
  const ub = (d: number | null) => item('useby', d === null ? null : at(d));
  const bb = (d: number | null) =>
    item('bestbefore', d === null ? null : at(d));

  it('getExpiryState: none, ok, near, passed', () => {
    expect(getExpiryState(item('unknown', at(1)), NOW)).toBe('none');
    expect(getExpiryState(ub(null), NOW)).toBe('none');
    expect(getExpiryState(ub(10), NOW)).toBe('ok');
    expect(getExpiryState(ub(2), NOW)).toBe('near');
    expect(getExpiryState(bb(3), NOW)).toBe('near');
    expect(getExpiryState(bb(4), NOW)).toBe('ok');
    expect(getExpiryState(ub(-1), NOW)).toBe('passed');
  });

  it('a Use by date equal to today is not passed and stays selectable', () => {
    for (const hour of [0, 12, 23]) {
      const today = item('useby', at(0, hour));
      expect(getExpiryState(today, NOW)).toBe('near');
      expect(isExpiredUseBy(today, NOW)).toBe(false);
      expect(isSelectableForCooking(today, NOW)).toBe(true);
      expect(passedNote(today, NOW)).toBeNull();
    }
  });

  it('Use by yesterday is expired and not selectable', () => {
    expect(isExpiredUseBy(ub(-1), NOW)).toBe(true);
    expect(isPassedBestBefore(ub(-1), NOW)).toBe(false);
    expect(isSelectableForCooking(ub(-1), NOW)).toBe(false);
    expect(passedNote(ub(-1), NOW)).toBe('Use by date has passed');
  });

  it('Best before passed stays selectable and gets the check-yourself note', () => {
    expect(isPassedBestBefore(bb(-1), NOW)).toBe(true);
    expect(isExpiredUseBy(bb(-1), NOW)).toBe(false);
    expect(isSelectableForCooking(bb(-1), NOW)).toBe(true);
    expect(passedNote(bb(-1), NOW)).toBe(
      'Best before date has passed. Check the product yourself.',
    );
  });

  it('no date means no state, no note, selectable', () => {
    for (const x of [ub(null), bb(null), item('unknown', null)]) {
      expect(isNearDate(x, NOW)).toBe(false);
      expect(isPastDate(x, NOW)).toBe(false);
      expect(passedNote(x, NOW)).toBeNull();
      expect(isSelectableForCooking(x, NOW)).toBe(true);
    }
  });

  it('isNearDate is true exactly for near and passed', () => {
    for (const type of ['useby', 'bestbefore'] as const) {
      for (let d = -5; d <= 8; d++) {
        const x = item(type, at(d));
        const s = getExpiryState(x, NOW);
        expect(isNearDate(x, NOW)).toBe(s === 'near' || s === 'passed');
      }
    }
  });

  it('manufactureDate never changes any output', () => {
    const outputs = (m: Date | null) => {
      const results: unknown[] = [];
      for (const type of ['useby', 'bestbefore', 'unknown'] as const) {
        for (const d of [null, -2, 0, 2, 3, 9]) {
          const x = {
            ...item(type, d === null ? null : at(d)),
            manufactureDate: m,
          };
          results.push([
            getExpiryState(x, NOW),
            isNearDate(x, NOW),
            isPastDate(x, NOW),
            isExpiredUseBy(x, NOW),
            isPassedBestBefore(x, NOW),
            isSelectableForCooking(x, NOW),
            passedNote(x, NOW),
            dateLabel(x),
          ]);
        }
      }
      return results;
    };
    const base = outputs(null);
    expect(outputs(at(-400))).toEqual(base);
    expect(outputs(at(-1))).toEqual(base);
    expect(outputs(at(30))).toEqual(base);
  });

  it('a manufacture date with no expiry date gives no state (R22.2)', () => {
    const x = { ...item('unknown', null), manufactureDate: at(-3) };
    expect(getExpiryState(x, NOW)).toBe('none');
    expect(isNearDate(x, NOW)).toBe(false);
    expect(dateLabel(x)).toBe('Date not set');
  });

  it('compares calendar days in a shifted local day (late evening now)', () => {
    const lateNow = new Date(2026, 10, 19, 23, 59, 0);
    expect(
      getExpiryState(item('useby', new Date(2026, 10, 19, 0, 1)), lateNow),
    ).toBe('near');
    expect(
      getExpiryState(item('useby', new Date(2026, 10, 18, 23, 59)), lateNow),
    ).toBe('passed');
  });

  it('stored day convention: local 12:00 and round trip through seconds', () => {
    const stored = toStoredDay(new Date(2026, 10, 19, 23, 40));
    expect([stored.getHours(), stored.getMinutes(), stored.getDate()]).toEqual([
      12, 0, 19,
    ]);
    expect(
      fromStoredSeconds(toStoredSeconds(new Date(2026, 10, 19, 3))),
    ).toEqual(stored);
    expect(toStoredSeconds(null)).toBeNull();
    expect(toStoredSeconds(new Date('x'))).toBeNull();
    expect(fromStoredSeconds(null)).toBeNull();
  });
});

describe('isSameCalendarDay', () => {
  it('ignores the time of day', () => {
    expect(
      isSameCalendarDay(
        new Date(2026, 11, 5, 0, 0),
        new Date(2026, 11, 5, 23, 59),
      ),
    ).toBe(true);
  });
  it('is false for the next day, even one minute apart', () => {
    expect(
      isSameCalendarDay(
        new Date(2026, 11, 5, 23, 59),
        new Date(2026, 11, 6, 0, 1),
      ),
    ).toBe(false);
  });
  it('is false for the same day of another month or year', () => {
    expect(
      isSameCalendarDay(new Date(2026, 11, 5), new Date(2026, 10, 5)),
    ).toBe(false);
    expect(
      isSameCalendarDay(new Date(2026, 11, 5), new Date(2027, 11, 5)),
    ).toBe(false);
  });
});
