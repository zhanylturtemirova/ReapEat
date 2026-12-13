import { Ingredient, Recipe, RecipeMatchResult } from '../../types';
import { match } from '../recipeMatching';
import {
  AMOUNT_INVALID_TEXT,
  buildUsageLines,
  buildUsagePlan,
  changeSummaryText,
  initialAmountTexts,
  initialChecked,
  parseAmountText,
} from '../usageProposal';
import {
  GRATIN_ID,
  TEST_NOW,
  createFixtureProvider,
  gratinInventory,
  testDay,
  testLot,
} from '../../testSupport/fixtureRecipes';

type Line = [name: string, quantity: number | null, unit: string, text?: string];

function recipeOf(lines: Line[]): Recipe {
  return {
    id: 'r1',
    title: 'Test recipe',
    imageURL: null,
    cookingTimeMinutes: null,
    servings: null,
    steps: ['One', 'Two'],
    ingredients: lines.map(([name, quantity, unit, text]) => ({
      name,
      quantity,
      unit,
      measureText: text ?? '',
      allergenStatus: { type: 'unknown' as const },
    })),
    sourceURL: null,
    sourceName: 'test',
    isDemo: false,
    nutrition: null,
  };
}

function resultOf(
  lines: Line[],
  inventory: Ingredient[],
  pantryEnabled = true,
): RecipeMatchResult {
  const out = match(
    [recipeOf(lines)],
    inventory,
    { thresholdN: 10, pantryEnabled, allergyFilter: [] },
    TEST_NOW,
  );
  expect(out).toHaveLength(1);
  return out[0];
}

const lineOf = (lines: ReturnType<typeof buildUsageLines>, name: string) => {
  const l = lines.find(x => x.name === name);
  if (!l) {
    throw new Error(`no usage line for ${name}`);
  }
  return l;
};

describe('buildUsageLines prefill', () => {
  it('prefills comparable amounts from a real recorded recipe and leaves free text empty', async () => {
    const recipe = await createFixtureProvider().adapter.getRecipeDetail(
      GRATIN_ID,
    );
    const inv = gratinInventory();
    const result = match(
      [recipe],
      inv.all,
      { thresholdN: 0, pantryEnabled: true, allergyFilter: [] },
      TEST_NOW,
    )[0];
    const lines = buildUsageLines(result, inv.all, TEST_NOW);
    const sug = (name: string) => lineOf(lines, name).lots[0].suggested;

    expect(sug('Potatoes')).toBe(800); // "800g" of 1000 g
    expect(sug('Onions')).toBe(3); // bare "3" of 5 pcs
    expect(sug('Chicken Stock')).toBe(100); // "100ml" of 500 ml
    expect(sug('Creme Fraiche')).toBe(1); // "1 pot" of 2 pot (same unit word)
    expect(sug('Chicken Breasts')).toBe(4);
    // Bacon is not a reviewed countable product, so its bare "4" is an unknown quantity.
    expect(sug('Bacon')).toBeNull();

    // "Topping" has no quantity: empty, asks the user, never guessed.
    for (const name of ['Parmesan', 'Spinach', 'Peas']) {
      const l = lineOf(lines, name);
      expect(l.lots[0].suggested).toBeNull();
      expect(l.needsAmount).toBe(true);
    }
    // Olive oil is a pantry staple: no suggestion, not asked as "quantity not verified".
    const oil = lines.find(l => l.name === 'Olive Oil');
    expect(oil).toBeUndefined(); // no oil lot in this inventory: nothing to reduce
  });

  it('converts into the lot unit: g to kg and l to ml', () => {
    const lots = [
      testLot('flour', 'Flour', 1, 'kg'),
      testLot('milk', 'Milk', 1, 'l'),
      testLot('juice', 'Juice', 750, 'ml'),
    ];
    const result = resultOf(
      [
        ['Flour', 500, 'g', '500g'],
        ['Milk', 250, 'ml', '250ml'],
        ['Juice', 0.5, 'l', '0.5 litre'],
      ],
      lots,
    );
    const lines = buildUsageLines(result, lots, TEST_NOW);
    expect(lineOf(lines, 'Flour').lots[0].suggested).toBe(0.5);
    expect(lineOf(lines, 'Milk').lots[0].suggested).toBe(0.25);
    expect(lineOf(lines, 'Juice').lots[0].suggested).toBe(500);
  });

  it('leaves the amount empty for incomparable units, no quantity, or a unit word that differs', () => {
    const lots = [
      testLot('rice', 'Rice', 500, 'g'),
      testLot('herb', 'Parsley', 1, 'pcs'),
      testLot('egg', 'Eggs', 6, 'pcs'),
      testLot('sauce', 'Soy sauce', 200, 'ml'),
    ];
    const result = resultOf(
      [
        ['Rice', 2, 'cup', '2 cups'], // cup is not g
        ['Parsley', null, 'pcs', 'Bunch'], // no quantity
        ['Eggs', 3, 'pcs', '3'],
        ['Soy sauce', 2, 'tbsp', '2 tbsp'], // spoons are not ml
      ],
      lots,
    );
    const lines = buildUsageLines(result, lots, TEST_NOW);
    expect(lineOf(lines, 'Rice').lots[0].suggested).toBeNull();
    expect(lineOf(lines, 'Parsley').lots[0].suggested).toBeNull();
    expect(lineOf(lines, 'Soy sauce').lots[0].suggested).toBeNull();
    expect(lineOf(lines, 'Eggs').lots[0].suggested).toBe(3);
    expect(lineOf(lines, 'Rice').needsAmount).toBe(true);
    const texts = initialAmountTexts(lines);
    expect(texts.rice).toBe('');
    expect(texts.herb).toBe('');
    expect(texts.sauce).toBe('');
    expect(texts.egg).toBe('3');
  });

  it('never suggests more than the lot holds and flags a recipe that needs more', () => {
    const lots = [testLot('sp', 'Spinach', 300, 'g')];
    const result = resultOf([['Spinach', 500, 'g', '500g']], lots);
    const line = buildUsageLines(result, lots, TEST_NOW)[0];
    expect(line.lots[0].suggested).toBe(300);
    expect(line.stockShort).toBe(true);
  });

  it('proposes the lot with the earliest date first and spills over to the next lot', () => {
    const later = testLot('sp-late', 'Spinach', 100, 'g', {
      expiryDate: testDay(5),
      dateType: 'useby',
    });
    const earlier = testLot('sp-early', 'Spinach', 200, 'g', {
      expiryDate: testDay(1),
      dateType: 'useby',
    });
    const inv = [later, earlier];
    const result = resultOf([['Spinach', 250, 'g', '250g']], inv);
    const line = buildUsageLines(result, inv, TEST_NOW)[0];
    expect(line.lots.map(r => r.lot.id)).toEqual(['sp-early', 'sp-late']);
    expect(line.lots.map(r => r.suggested)).toEqual([200, 50]);
    expect(line.stockShort).toBe(false);
  });

  it('does not offer an Expired_Use_By_Lot, an empty lot or a sample lot', () => {
    const ok = testLot('ok', 'Spinach', 100, 'g', {
      expiryDate: testDay(2),
      dateType: 'useby',
    });
    const expired = testLot('old', 'Spinach', 500, 'g', {
      expiryDate: testDay(-1),
      dateType: 'useby',
    });
    const empty = testLot('zero', 'Spinach', 0, 'g');
    const sample = testLot('demo', 'Spinach', 500, 'g', { isSample: true });
    const inv = [expired, empty, sample, ok];
    const result = resultOf([['Spinach', 80, 'g', '80g']], inv);
    const lines = buildUsageLines(result, inv, TEST_NOW);
    expect(lines).toHaveLength(1);
    expect(lines[0].lots.map(r => r.lot.id)).toEqual(['ok']);
  });

  it('keeps a passed Best before lot and an unknown-date lot offered', () => {
    const passed = testLot('bb', 'Rice', 100, 'g', {
      expiryDate: testDay(-3),
      dateType: 'bestbefore',
    });
    const nodate = testLot('nd', 'Rice', 100, 'g');
    const result = resultOf([['Rice', 150, 'g', '150g']], [passed, nodate]);
    const line = buildUsageLines(result, [passed, nodate], TEST_NOW)[0];
    expect(line.lots.map(r => r.lot.id)).toEqual(['bb', 'nd']);
    expect(line.lots.map(r => r.suggested)).toEqual([100, 50]);
  });

  it('leaves recipe lines without a saved lot out, and pantry staples without a suggestion', () => {
    const lots = [testLot('oil', 'Olive oil', 500, 'ml'), testLot('e', 'Eggs', 6, 'pcs')];
    const result = resultOf(
      [
        ['Olive oil', 30, 'ml', '30ml'],
        ['Eggs', 2, 'pcs', '2'],
        ['Saffron', 1, 'pcs', '1'], // not in the fridge
      ],
      lots,
    );
    const lines = buildUsageLines(result, lots, TEST_NOW);
    expect(lines.map(l => l.name)).toEqual(['Olive oil', 'Eggs']);
    const oil = lineOf(lines, 'Olive oil');
    expect(oil.isPantry).toBe(true);
    expect(oil.lots[0].suggested).toBeNull();
    expect(initialAmountTexts(lines).oil).toBe('');
  });

  it('with the pantry toggle off a staple is an ordinary line with a suggestion', () => {
    const lots = [testLot('oil', 'Olive oil', 500, 'ml')];
    const result = resultOf([['Olive oil', 30, 'ml', '30ml']], lots, false);
    const line = buildUsageLines(result, lots, TEST_NOW)[0];
    expect(line.isPantry).toBe(false);
    expect(line.lots[0].suggested).toBe(30);
  });

  it('merges duplicate recipe lines of one product into one position', () => {
    const lots = [testLot('p', 'Parmesan', 100, 'g')];
    const result = resultOf(
      [
        ['Parmesan', 20, 'g', '20g'],
        ['Parmesan', 10, 'g', '10g'],
      ],
      lots,
    );
    const lines = buildUsageLines(result, lots, TEST_NOW);
    expect(lines).toHaveLength(1);
    expect(lines[0].lots[0].suggested).toBe(30);
  });
});

describe('parseAmountText', () => {
  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['abc', 'invalid'],
    ['-5', 'invalid'],
    ['1e3', 'invalid'],
    ['5 g', 'invalid'],
    ['1.2.3', 'invalid'],
  ])('%j is %s', (text, kind) => {
    expect(parseAmountText(text).kind).toBe(kind);
  });

  it.each([
    ['50', 50],
    ['0', 0],
    ['12.5', 12.5],
    ['12,5', 12.5],
    ['.5', 0.5],
  ])('%j parses to %d', (text, value) => {
    expect(parseAmountText(text)).toEqual({ kind: 'ok', value });
  });
});

describe('buildUsagePlan', () => {
  const lots = [
    testLot('sp', 'Spinach', 200, 'g'),
    testLot('eg', 'Eggs', 6, 'pcs'),
    testLot('mk', 'Milk', 1, 'l'),
  ];
  const result = resultOf(
    [
      ['Spinach', 200, 'g', '200g'],
      ['Eggs', 4, 'pcs', '4'],
      ['Milk', null, 'pcs', 'splash'],
    ],
    lots,
  );
  const lines = buildUsageLines(result, lots, TEST_NOW);
  const texts = () => initialAmountTexts(lines);
  const checked = () => initialChecked(lines);

  it('lists exactly the prefilled changes with from and to', () => {
    const plan = buildUsagePlan(lines, texts(), checked());
    expect(plan.errors).toEqual({});
    expect(plan.amounts).toEqual({ sp: 200, eg: 4 });
    expect(plan.changes.map(changeSummaryText)).toEqual([
      'Spinach (Date not set): from 200 g to 0 g',
      'Eggs (Date not set): from 6 pcs to 2 pcs',
    ]);
  });

  it('treats an empty or zero amount as no change', () => {
    const t = { ...texts(), sp: '0', eg: '' };
    const plan = buildUsagePlan(lines, t, checked());
    expect(plan.amounts).toEqual({});
    expect(plan.changes).toEqual([]);
  });

  it('rejects an amount above the lot and lists no deduction for it', () => {
    const plan = buildUsagePlan(lines, { ...texts(), sp: '201' }, checked());
    expect(plan.errors.sp).toMatch(/only have 200 g/);
    expect(plan.amounts.sp).toBeUndefined();
  });

  it('allows exactly the lot quantity', () => {
    const plan = buildUsagePlan(lines, { ...texts(), eg: '6' }, checked());
    expect(plan.errors).toEqual({});
    expect(plan.amounts.eg).toBe(6);
  });

  it('rejects text that is not a number', () => {
    const plan = buildUsagePlan(lines, { ...texts(), mk: 'a lot' }, checked());
    expect(plan.errors.mk).toBe(AMOUNT_INVALID_TEXT);
  });

  it('ignores an unchecked line completely, even a wrong amount in it', () => {
    const plan = buildUsagePlan(
      lines,
      { ...texts(), sp: '9999' },
      { ...checked(), spinach: false },
    );
    expect(plan.errors).toEqual({});
    expect(plan.amounts).toEqual({ eg: 4 });
  });

  it('a free-text line yields a change only after the user enters an amount', () => {
    const plan = buildUsagePlan(lines, { ...texts(), mk: '0.1' }, checked());
    expect(plan.amounts.mk).toBe(0.1);
    expect(plan.changes.find(c => c.lotId === 'mk')?.to).toBe(0.9);
  });
});
