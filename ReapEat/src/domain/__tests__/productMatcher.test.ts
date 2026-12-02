/**
 * Example-based tests for ProductMatcher and the product-name normaliser (task 39.1, 39.2 as
 * examples only: `fast-check` is not installed, so Property 22 is not covered by random inputs).
 *
 * Evidence: Jest. The "real" cases use name lines recorded from Apple Vision on the author's
 * photos (Mac output, `fixtures/ocr-recognition-lines.json`), not the simulator and not a phone.
 * The saved names are the author's products as the author would likely type them; they are
 * assumptions of this test, not data from the app.
 */
import { Ingredient } from '../../types';
import { normalizeProductName, productNameTokens } from '../ingredientName';
import { matchProduct, namesMatch } from '../productMatcher';
import ocr from './fixtures/ocr-recognition-lines.json';
import ocrOn from './fixtures/ocr-date-lines.json';

const NOW = new Date(2026, 10, 30, 12, 0, 0);
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

let seq = 0;
function lot(over: Partial<Ingredient> & { name: string }): Ingredient {
  seq += 1;
  return {
    id: `lot-${seq}`,
    quantity: 1,
    unit: 'pcs',
    expiryDate: null,
    manufactureDate: null,
    dateType: 'unknown',
    isSample: false,
    ...over,
  };
}

describe('product name tokens', () => {
  it('folds accents, case, size tokens and punctuation', () => {
    expect(normalizeProductName('Schmelzkäse Eckerl Mix 250 g')).toBe(
      'schmelzkase eckerl mix',
    );
    expect(normalizeProductName('SCHMELZKASE ECKERL MiX')).toBe(
      'schmelzkase eckerl mix',
    );
    expect(normalizeProductName('Whole Milk 1L')).toBe('whole milk');
    expect(normalizeProductName('Milk, 1,5 l')).toBe('milk');
    expect(normalizeProductName('Vollmilch e 500 ml 3,5%')).toBe('vollmilch');
    expect(normalizeProductName('Straße')).toBe('strasse');
    expect(productNameTokens('  ')).toEqual([]);
  });
  it('keeps a digit that is not a size', () => {
    expect(normalizeProductName('Vitamin B12')).toBe('vitamin b12');
  });
});

describe('namesMatch (rule: equal, equal token set, or whole-word containment)', () => {
  it.each([
    ['Milk', 'milk'],
    ['Whole Milk 1L', 'Milk'],
    ['Milk', 'Whole milk'],
    ['Eggs', 'egg'],
    ['red onion', 'Onion, red'],
    ['Käse', 'KASE'],
  ])('%s matches %s', (a, b) => {
    expect(namesMatch(a, b)).toBe(true);
  });
  it.each([
    ['Vollmilch', 'Milk'], // no translation
    ['Milch', 'Vollmilch'], // no compound splitting
    ['Ei', 'Reis'], // no substring containment
    ['', 'Milk'],
    ['Milk', '  '],
  ])('%j does not match %j', (a, b) => {
    expect(namesMatch(a, b)).toBe(false);
  });
  it('a proper contained name matches the longer one (accepted consequence)', () => {
    expect(namesMatch('Rice', 'Rice noodles')).toBe(true);
    expect(namesMatch('Milk', 'Milk chocolate')).toBe(true);
  });
  it('a contained name shorter than 3 characters does not match', () => {
    expect(namesMatch('Ei', 'Ei Nudeln')).toBe(false);
  });
});

describe('matchProduct: statuses', () => {
  it('none: no lot with that name', () => {
    expect(
      matchProduct(
        { name: 'Spinach', expiryDate: null },
        [lot({ name: 'Milk', quantity: 1 })],
        NOW,
      ),
    ).toEqual({ status: 'none' });
  });
  it('none: empty inventory and blank query', () => {
    expect(
      matchProduct({ name: 'Spinach', expiryDate: null }, [], NOW),
    ).toEqual({ status: 'none' });
    expect(
      matchProduct(
        { name: ' ', expiryDate: null },
        [lot({ name: 'Milk' })],
        NOW,
      ),
    ).toEqual({ status: 'none' });
  });
  it('single with differs when the scanned date is another day', () => {
    const spinach = lot({
      name: 'Spinach',
      expiryDate: day(2026, 12, 5),
      dateType: 'bestbefore',
    });
    const r = matchProduct(
      { name: 'spinach 200 g', expiryDate: day(2026, 12, 6) },
      [spinach, lot({ name: 'Milk' })],
      NOW,
    );
    expect(r).toEqual({
      status: 'single',
      candidate: spinach,
      dateStatus: 'differs',
      isExpiredUseBy: false,
    });
  });
  it('single with equal compares calendar days, not the time of day', () => {
    const spinach = lot({
      name: 'Spinach',
      expiryDate: new Date(2026, 11, 5, 12),
      dateType: 'useby',
    });
    const r = matchProduct(
      { name: 'Spinach', expiryDate: new Date(2026, 11, 5, 23, 59) },
      [spinach],
      NOW,
    );
    expect(r.status === 'single' && r.dateStatus).toBe('equal');
  });
  it('notRead when the scan found no date, storedUnknown when the lot has none', () => {
    const dated = lot({
      name: 'Spinach',
      expiryDate: day(2026, 12, 5),
      dateType: 'useby',
    });
    const undated = lot({ name: 'Rice' });
    const a = matchProduct({ name: 'Spinach', expiryDate: null }, [dated], NOW);
    expect(a.status === 'single' && a.dateStatus).toBe('notRead');
    const b = matchProduct(
      { name: 'Rice', expiryDate: day(2026, 12, 5) },
      [undated],
      NOW,
    );
    expect(b.status === 'single' && b.dateStatus).toBe('storedUnknown');
    // Both missing: nothing to compare, the scan side is reported first.
    const c = matchProduct({ name: 'Rice', expiryDate: null }, [undated], NOW);
    expect(c.status === 'single' && c.dateStatus).toBe('notRead');
  });
  it('a lot of type Unknown with a stored date is treated as no usable date', () => {
    const r = matchProduct(
      { name: 'Rice', expiryDate: day(2026, 12, 5) },
      [
        lot({
          name: 'Rice',
          dateType: 'unknown',
          expiryDate: day(2026, 12, 5),
        }),
      ],
      NOW,
    );
    expect(r.status === 'single' && r.dateStatus).toBe('storedUnknown');
  });
});

describe('matchProduct: candidates', () => {
  it('ignores sample lots and lots with quantity 0', () => {
    const real = lot({ name: 'Milk', quantity: 2 });
    const r = matchProduct(
      { name: 'Milk', expiryDate: null },
      [
        lot({ name: 'Milk', isSample: true }),
        lot({ name: 'Milk', quantity: 0 }),
        real,
      ],
      NOW,
    );
    expect(r.status).toBe('single');
    expect(r.status === 'single' && r.candidate).toBe(real);
  });
  it('only sample or empty lots give none', () => {
    expect(
      matchProduct(
        { name: 'Milk', expiryDate: null },
        [
          lot({ name: 'Milk', isSample: true }),
          lot({ name: 'Milk', quantity: 0 }),
        ],
        NOW,
      ).status,
    ).toBe('none');
  });
  it('does not change the inventory array or its lots', () => {
    const inv = [
      lot({ name: 'Milk', expiryDate: day(2026, 12, 9), dateType: 'useby' }),
      lot({ name: 'Milk', expiryDate: day(2026, 12, 2), dateType: 'useby' }),
    ];
    const before = JSON.stringify(inv);
    matchProduct({ name: 'Milk', expiryDate: null }, inv, NOW);
    expect(JSON.stringify(inv)).toBe(before);
  });
});

describe('matchProduct: several lots (R25.3, R25.4)', () => {
  const late = lot({
    name: 'Spinach',
    expiryDate: day(2026, 12, 12),
    dateType: 'bestbefore',
  });
  const early = lot({
    name: 'Spinach',
    expiryDate: day(2026, 12, 3),
    dateType: 'useby',
  });
  const none = lot({ name: 'Spinach' });

  it('returns every same-name lot in stored-date order, undated last, none selected', () => {
    const r = matchProduct(
      { name: 'Spinach', expiryDate: null },
      [none, late, early],
      NOW,
    );
    expect(r.status).toBe('multiple');
    if (r.status !== 'multiple') {
      return;
    }
    expect(r.candidates.map(c => c.lot)).toEqual([early, late, none]);
    expect(r.candidates.map(c => c.dateStatus)).toEqual([
      'notRead',
      'notRead',
      'notRead',
    ]);
    expect(r).not.toHaveProperty('selected');
    expect(r).not.toHaveProperty('candidate');
  });
  it('lists the lot with the scanned date first and still returns multiple', () => {
    const r = matchProduct(
      { name: 'Spinach', expiryDate: day(2026, 12, 12) },
      [none, early, late],
      NOW,
    );
    expect(r.status).toBe('multiple');
    if (r.status !== 'multiple') {
      return;
    }
    expect(r.candidates.map(c => c.lot)).toEqual([late, early, none]);
    expect(r.candidates.map(c => c.dateStatus)).toEqual([
      'equal',
      'differs',
      'storedUnknown',
    ]);
  });
  it('two lots with the same date both stay and neither is chosen', () => {
    const a = lot({
      name: 'Eggs',
      expiryDate: day(2026, 12, 5),
      dateType: 'bestbefore',
    });
    const b = lot({
      name: 'Eggs',
      expiryDate: day(2026, 12, 5),
      dateType: 'bestbefore',
    });
    const r = matchProduct(
      { name: 'Eggs', expiryDate: day(2026, 12, 5) },
      [a, b],
      NOW,
    );
    expect(r.status === 'multiple' && r.candidates.map(c => c.lot)).toEqual([
      a,
      b,
    ]);
  });
});

describe('matchProduct: expired Use by (R25.9, R25.10)', () => {
  const expired = lot({
    name: 'Milk',
    expiryDate: day(2026, 11, 20),
    dateType: 'useby',
  });
  it('stays listed and says isExpiredUseBy', () => {
    const r = matchProduct({ name: 'Milk', expiryDate: null }, [expired], NOW);
    expect(r).toEqual({
      status: 'single',
      candidate: expired,
      dateStatus: 'notRead',
      isExpiredUseBy: true,
    });
  });
  it('is flagged per candidate in a multiple result', () => {
    const fresh = lot({
      name: 'Milk',
      expiryDate: day(2026, 12, 8),
      dateType: 'useby',
    });
    const r = matchProduct(
      { name: 'Milk', expiryDate: null },
      [fresh, expired],
      NOW,
    );
    expect(
      r.status === 'multiple' && r.candidates.map(c => c.isExpiredUseBy),
    ).toEqual([true, false]);
  });
  it('a Use by date equal to today is not expired; a passed Best before is not flagged', () => {
    const today = lot({
      name: 'Milk',
      expiryDate: day(2026, 11, 30),
      dateType: 'useby',
    });
    const bb = lot({
      name: 'Yogurt',
      expiryDate: day(2026, 11, 1),
      dateType: 'bestbefore',
    });
    const a = matchProduct({ name: 'Milk', expiryDate: null }, [today], NOW);
    const b = matchProduct({ name: 'Yogurt', expiryDate: null }, [bb], NOW);
    expect(a.status === 'single' && a.isExpiredUseBy).toBe(false);
    expect(b.status === 'single' && b.isExpiredUseBy).toBe(false);
  });
});

// ------------------------------------------------------------------------------------
// Real recorded lines. For each case the recognised text is a recorded Apple Vision line
// (language correction off) and the saved name is an assumption about what the author typed.

type Photo = { id: string; lines: Array<{ text: string }> };
const photos = ocr.photos as Photo[];
function recorded(id: string, ...texts: string[]): string {
  const p = photos.find(x => x.id === id) as Photo;
  const found = texts.map(t => {
    expect(p.lines.map(l => l.text)).toContain(t);
    return t;
  });
  return found.join(' ');
}

/** A line from the language-correction-ON run (the older fixture keeps those). */
function recordedOn(id: string, ...texts: string[]): string {
  const p = (
    ocrOn.photos as Array<{ id: string; runs: { A_on?: string[] } }>
  ).find(x => x.id === id) as { runs: { A_on?: string[] } };
  texts.forEach(t => expect(p.runs.A_on).toContain(t));
  return texts.join(' ');
}

describe('real recorded name lines against assumed saved names', () => {
  const cheese = 'Schmelzkäse Eckerl Mix';
  const milk = 'Kärntnermilch Vollmilch';

  const cases: Array<[string, string, string, boolean]> = [
    // [label, saved name, recognised text, expected match]
    [
      'cheese: both big lines joined, correction-on spacing',
      cheese,
      recordedOn('17.53.02', 'SCHMELZKASE', 'ECKERL MiX'),
      true,
    ],
    [
      'cheese: lid line alone (accent lost)',
      cheese,
      recorded('17.53.02', 'SCHMELZKASE'),
      true,
    ],
    [
      'cheese: both lines joined as the off-run gave them',
      cheese,
      recorded('17.53.02', 'SCHMELZKASE', 'ECKERLMiX'),
      false,
    ],
    [
      'cheese: "ECKERLMiX" alone',
      cheese,
      recorded('17.53.02', 'ECKERLMiX'),
      false,
    ],
    ['milk: Vollmilch alone', milk, recorded('17.52.58', 'Vollmilch'), true],
    [
      'milk: brand misread Kärtnermilch (correction on)',
      milk,
      recordedOn('17.52.56', 'Kärtnermilch'),
      false,
    ],
    [
      'milk: brand misread Käminermilch',
      milk,
      recorded('17.52.58', 'Käminermilch'),
      false,
    ],
    [
      'milk: brand misread Kämtnermilch',
      milk,
      recorded('17.52.56', 'Kämtnermilch'),
      false,
    ],
    [
      'milk: brand misread + Vollmilch joined',
      milk,
      'Käminermilch Vollmilch',
      false,
    ],
    [
      'milk: saved only "Milk"',
      'Milk',
      recorded('17.52.58', 'Vollmilch'),
      false,
    ],
    [
      'jar: truncated name vs saved Tomatensauce',
      'Tomatensauce',
      recorded('17.52.54', 'Tomatensauce mit Ru'),
      true,
    ],
    [
      'jar: front line vs saved Tomatensauce',
      'Tomatensauce',
      recorded('17.53.00', 'TOMATENSAUCE'),
      true,
    ],
    [
      'jar: front line vs saved Deluxe Tomatensauce',
      'Deluxe Tomatensauce',
      recorded('17.53.00', 'TOMATENSAUCE'),
      true,
    ],
    [
      'jar: truncated name vs saved Deluxe Tomatensauce',
      'Deluxe Tomatensauce',
      recorded('17.52.54', 'Tomatensauce mit Ru'),
      false,
    ],
    [
      'jar: truncated name vs saved Tomatensauce mit Rucola',
      'Tomatensauce mit Rucola',
      recorded('17.52.54', 'Tomatensauce mit Ru'),
      false,
    ],
    [
      'jar: front line vs saved English "Tomato sauce"',
      'Tomato sauce',
      recorded('17.53.00', 'TOMATENSAUCE'),
      false,
    ],
  ];

  it.each(cases)('%s', (_label, saved, recognised, expected) => {
    expect(namesMatch(saved, recognised)).toBe(expected);
    const r = matchProduct(
      { name: recognised, expiryDate: null },
      [lot({ name: saved })],
      NOW,
    );
    expect(r.status).toBe(expected ? 'single' : 'none');
  });
});
