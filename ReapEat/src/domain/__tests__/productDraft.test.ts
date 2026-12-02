import {
  buildIngredient,
  emptyDraft,
  isDirty,
  parseDateParts,
  parseQuantity,
  ProductDraft,
  validateDraft,
} from '../productDraft';
import { getExpiryState, isNearDate, passedNote } from '../nearDate';

const NOW = new Date(2026, 10, 22, 12, 0, 0);

const parts = (day: string, month: string, year: string) => ({
  day,
  month,
  year,
});

function draft(over: Partial<ProductDraft> = {}): ProductDraft {
  return { ...emptyDraft(), name: 'Milk', quantity: '1', ...over };
}

describe('emptyDraft (R21.5: documented defaults only)', () => {
  it('has every field empty, unit empty and date type Unknown', () => {
    expect(emptyDraft()).toEqual({
      name: '',
      quantity: '',
      unit: '',
      dateType: 'unknown',
      expiry: { day: '', month: '', year: '' },
      manufacture: { day: '', month: '', year: '' },
    });
  });

  it('returns a fresh object every time', () => {
    const a = emptyDraft();
    a.expiry.day = '5';
    expect(emptyDraft().expiry.day).toBe('');
  });

  it('cannot be saved and builds nothing', () => {
    expect(validateDraft(emptyDraft()).canSave).toBe(false);
    expect(buildIngredient(emptyDraft())).toBeNull();
    expect(isDirty(emptyDraft())).toBe(false);
  });

  it('shows no error text on an untouched form', () => {
    expect(validateDraft(emptyDraft(), false).errors).toEqual({});
  });
});

describe('parseDateParts', () => {
  it('accepts a real date and stores local noon', () => {
    expect(parseDateParts(parts('29', '2', '2028'))).toEqual({
      status: 'valid',
      date: new Date(2028, 1, 29, 12),
    });
  });

  it('treats all-blank as empty', () => {
    expect(parseDateParts(parts('', '', ''))).toEqual({ status: 'empty' });
    expect(parseDateParts(parts(' ', '', ''))).toEqual({ status: 'empty' });
  });

  it.each([
    ['31 Feb', parts('31', '2', '2027')],
    ['29 Feb in a non-leap year', parts('29', '2', '2027')],
    ['31 Apr', parts('31', '4', '2027')],
    ['day 0', parts('0', '5', '2027')],
    ['day 32', parts('32', '5', '2027')],
    ['month 0', parts('5', '0', '2027')],
    ['month 13', parts('5', '13', '2027')],
    ['two-digit year', parts('5', '5', '27')],
    ['year before 2000', parts('5', '5', '1999')],
    ['year after 2100', parts('5', '5', '2101')],
    ['partly filled', parts('5', '', '')],
    ['letters', parts('a', 'b', 'cccc')],
    ['negative', parts('-1', '5', '2027')],
    ['decimal', parts('1.5', '5', '2027')],
  ])('rejects %s', (_name, p) => {
    expect(parseDateParts(p).status).toBe('invalid');
  });
});

describe('parseQuantity', () => {
  it.each([
    ['1', 1],
    ['2.5', 2.5],
    ['2,5', 2.5],
    ['.5', 0.5],
    [' 300 ', 300],
  ])('reads %s', (text, expected) => {
    expect(parseQuantity(text)).toBe(expected);
  });

  it.each(['', '0', '0.0', '-1', 'abc', '1e3', '1.2.3', 'Infinity', '1 2'])(
    'rejects %p',
    text => {
      expect(parseQuantity(text)).toBeNull();
    },
  );
});

describe('save rules (R22.4, R22.5)', () => {
  it('needs a non-empty name', () => {
    expect(validateDraft(draft({ name: '   ' })).canSave).toBe(false);
    expect(validateDraft(draft({ name: '   ' })).errors.name).toBeDefined();
  });

  it('needs a quantity above 0', () => {
    expect(validateDraft(draft({ quantity: '0' })).canSave).toBe(false);
    expect(validateDraft(draft({ quantity: '' })).canSave).toBe(false);
    expect(validateDraft(draft({ quantity: '0.1' })).canSave).toBe(true);
  });

  it('Unknown date type needs no date', () => {
    expect(validateDraft(draft()).canSave).toBe(true);
  });

  it.each(['useby', 'bestbefore'] as const)(
    '%s needs a valid expiry date',
    dateType => {
      expect(validateDraft(draft({ dateType })).canSave).toBe(false);
      expect(
        validateDraft(draft({ dateType, expiry: parts('31', '2', '2027') }))
          .errors.expiry,
      ).toMatch(/real date/);
      expect(
        validateDraft(draft({ dateType, expiry: parts('5', '12', '2026') }))
          .canSave,
      ).toBe(true);
    },
  );

  it('blocks Save for an invalid Manufacture date but not for an empty one', () => {
    expect(
      validateDraft(draft({ manufacture: parts('40', '1', '2026') })).canSave,
    ).toBe(false);
    expect(
      validateDraft(draft({ manufacture: parts('', '', '') })).canSave,
    ).toBe(true);
  });
});

describe('buildIngredient', () => {
  it('builds one lot with trimmed text and the confirmed values', () => {
    const lot = buildIngredient(
      draft({
        name: '  Milk ',
        quantity: '1,5',
        unit: ' l ',
        dateType: 'useby',
        expiry: parts('25', '11', '2026'),
        manufacture: parts('1', '11', '2026'),
      }),
    );
    expect(lot).toEqual({
      name: 'Milk',
      quantity: 1.5,
      unit: 'l',
      dateType: 'useby',
      expiryDate: new Date(2026, 10, 25, 12),
      manufactureDate: new Date(2026, 10, 1, 12),
      isSample: false,
    });
  });

  it('normalises an expiry typed before switching to Unknown (R22.4)', () => {
    const lot = buildIngredient(
      draft({ dateType: 'unknown', expiry: parts('25', '11', '2026') }),
    );
    expect(lot?.dateType).toBe('unknown');
    expect(lot?.expiryDate).toBeNull();
  });

  it('a Manufacture date alone saves as Unknown with no ghost (R22.2)', () => {
    const lot = buildIngredient(
      draft({ manufacture: parts('1', '11', '2026') }),
    );
    expect(lot?.dateType).toBe('unknown');
    expect(lot?.expiryDate).toBeNull();
    expect(lot?.manufactureDate).toEqual(new Date(2026, 10, 1, 12));
    if (lot === null || lot === undefined) {
      throw new Error('lot expected');
    }
    expect(getExpiryState(lot, NOW)).toBe('none');
    expect(isNearDate(lot, NOW)).toBe(false);
    expect(passedNote(lot, NOW)).toBeNull();
  });

  it('never derives an expiry from the Manufacture date (R22.3)', () => {
    const lot = buildIngredient(
      draft({
        dateType: 'useby',
        expiry: parts('30', '11', '2026'),
        manufacture: parts('1', '1', '2020'),
      }),
    );
    expect(lot?.expiryDate).toEqual(new Date(2026, 10, 30, 12));
  });

  it('a Use by date one day away gives the near-date ghost via the date rules', () => {
    const lot = buildIngredient(
      draft({ dateType: 'useby', expiry: parts('23', '11', '2026') }),
    );
    if (lot === null) {
      throw new Error('lot expected');
    }
    expect(isNearDate(lot, NOW)).toBe(true);
  });

  it('returns null for an invalid draft', () => {
    expect(buildIngredient(draft({ dateType: 'useby' }))).toBeNull();
    expect(buildIngredient(draft({ name: '' }))).toBeNull();
  });
});

describe('isDirty', () => {
  it('is true after any change', () => {
    expect(isDirty(draft())).toBe(true);
    expect(isDirty({ ...emptyDraft(), unit: 'g' })).toBe(true);
    expect(isDirty({ ...emptyDraft(), dateType: 'useby' })).toBe(true);
    expect(isDirty({ ...emptyDraft(), manufacture: parts('1', '', '') })).toBe(
      true,
    );
  });
});
