import {
  AllergenStatus,
  Ingredient,
  Recipe,
  RecipeIngredient,
} from '../../types';
import { match, MatchOptions } from '../recipeMatching';

// Local noon on 19 Nov 2026.
const NOW = new Date(2026, 10, 19, 12, 0, 0);
const day = (offset: number) => new Date(2026, 10, 19 + offset, 12, 0, 0);

let seq = 0;
function lot(
  name: string,
  quantity: number,
  unit: string,
  extra: Partial<Ingredient> = {},
): Ingredient {
  seq += 1;
  return {
    id: `lot-${seq}`,
    name,
    quantity,
    unit,
    expiryDate: null,
    manufactureDate: null,
    dateType: 'unknown',
    isSample: false,
    ...extra,
  };
}

function line(
  name: string,
  quantity: number | null,
  unit = 'pcs',
  allergenStatus: AllergenStatus = { type: 'unknown' },
): RecipeIngredient {
  return { name, quantity, unit, allergenStatus };
}

function recipe(id: string, ingredients: RecipeIngredient[]): Recipe {
  return {
    id,
    title: `Recipe ${id}`,
    imageURL: null,
    cookingTimeMinutes: null,
    servings: null,
    steps: [],
    ingredients,
    sourceURL: null,
    sourceName: 'test',
    isDemo: false,
    nutrition: null,
  };
}

const BASE: MatchOptions = {
  thresholdN: 0,
  pantryEnabled: true,
  allergyFilter: [],
};

describe('match: counting', () => {
  it('A05: needs 3 eggs, has 1: shortfall 2, missing count exactly 1', () => {
    const r = recipe('a', [line('Eggs', 3), line('Spinach', 100, 'g')]);
    const inv = [lot('egg', 1, 'pcs'), lot('Spinach', 200, 'g')];
    const out = match([r], inv, { ...BASE, thresholdN: 1 }, NOW);
    expect(out).toHaveLength(1);
    expect(out[0].missingCount).toBe(1);
    expect(out[0].shortfalls).toEqual([
      { ingredientName: 'Eggs', needed: 3, available: 1, unit: 'pcs' },
    ]);
    expect(out[0].lines[0].state).toBe('short');
    expect(out[0].lines[1].state).toBe('ok');
  });

  it('N=0 is strict: one short position excludes the recipe', () => {
    const r = recipe('a', [line('Eggs', 3)]);
    expect(match([r], [lot('Eggs', 1, 'pcs')], BASE, NOW)).toEqual([]);
    expect(match([r], [lot('Eggs', 3, 'pcs')], BASE, NOW)).toHaveLength(1);
  });

  it('counts an absent product once and several short positions separately', () => {
    const r = recipe('a', [
      line('Eggs', 3),
      line('Flour', 500, 'g'),
      line('Milk', 200, 'ml'),
    ]);
    const inv = [lot('Eggs', 1, 'pcs'), lot('Flour', 100, 'g')];
    const out = match([r], inv, { ...BASE, thresholdN: 3 }, NOW);
    expect(out[0].missingCount).toBe(3);
    expect(match([r], inv, { ...BASE, thresholdN: 2 }, NOW)).toEqual([]);
  });

  it('converts inside a family only: kg vs g, l vs ml', () => {
    const r = recipe('a', [line('Flour', 500, 'g'), line('Milk', 0.5, 'l')]);
    const inv = [lot('Flour', 1, 'kg'), lot('Milk', 600, 'ml')];
    expect(match([r], inv, BASE, NOW)[0].missingCount).toBe(0);
    const inv2 = [lot('Flour', 0.4, 'kg'), lot('Milk', 600, 'ml')];
    expect(match([r], inv2, BASE, NOW)).toEqual([]);
  });

  it('adds two lots of the same product', () => {
    const r = recipe('a', [line('Spinach', 300, 'g')]);
    const inv = [lot('Spinach', 200, 'g'), lot('spinach', 150, 'g')];
    expect(match([r], inv, BASE, NOW)).toHaveLength(1);
    const small = [lot('Spinach', 100, 'g'), lot('Spinach', 150, 'g')];
    expect(match([r], small, BASE, NOW)).toEqual([]);
  });

  it('counts duplicate recipe lines of one name as one position and adds them', () => {
    const r = recipe('a', [
      line('Parmesan', 50, 'g'),
      line('Parmesan', 50, 'g'),
    ]);
    const out = match(
      [r],
      [lot('Parmesan', 60, 'g')],
      { ...BASE, thresholdN: 5 },
      NOW,
    );
    expect(out[0].missingCount).toBe(1);
    expect(out[0].shortfalls).toHaveLength(1);
    expect(out[0].shortfalls[0]).toMatchObject({ needed: 100, available: 60 });
  });

  it('missing count never exceeds the number of recipe lines', () => {
    const r = recipe('a', [line('A', 1), line('B', 1), line('B', 2)]);
    const out = match([r], [], { ...BASE, thresholdN: 10 }, NOW);
    expect(out[0].missingCount).toBe(2);
    expect(out[0].missingCount).toBeLessThanOrEqual(r.ingredients.length);
  });
});

describe('match: dates (R27)', () => {
  const r = recipe('a', [line('Milk', 200, 'ml')]);

  it('keeps a Use by lot dated today', () => {
    const inv = [
      lot('Milk', 500, 'ml', { dateType: 'useby', expiryDate: day(0) }),
    ];
    expect(match([r], inv, BASE, NOW)).toHaveLength(1);
  });

  it('excludes an expired Use by lot and counts the product as missing', () => {
    const inv = [
      lot('Milk', 500, 'ml', { dateType: 'useby', expiryDate: day(-1) }),
    ];
    expect(match([r], inv, BASE, NOW)).toEqual([]);
    const out = match([r], inv, { ...BASE, thresholdN: 1 }, NOW);
    expect(out[0].missingCount).toBe(1);
    expect(out[0].lines[0]).toMatchObject({
      state: 'missing',
      onlyExpiredLots: true,
    });
  });

  it('uses the good lot when another lot is expired (stock counts only the good lot)', () => {
    const inv = [
      lot('Milk', 500, 'ml', { dateType: 'useby', expiryDate: day(-3) }),
      lot('Milk', 100, 'ml', { dateType: 'useby', expiryDate: day(2) }),
    ];
    const out = match([r], inv, { ...BASE, thresholdN: 1 }, NOW);
    expect(out[0].missingCount).toBe(1);
    expect(out[0].shortfalls[0]).toMatchObject({ needed: 200, available: 100 });
    expect(out[0].lines[0].onlyExpiredLots).toBe(false);
  });

  it('keeps passed Best before and unknown-date lots', () => {
    const bb = [
      lot('Milk', 500, 'ml', { dateType: 'bestbefore', expiryDate: day(-10) }),
    ];
    expect(match([r], bb, BASE, NOW)).toHaveLength(1);
    expect(match([r], [lot('Milk', 500, 'ml')], BASE, NOW)).toHaveLength(1);
  });

  it('adding an expired lot never lowers a missing count (R27.6)', () => {
    const base = [lot('Milk', 100, 'ml')];
    const more = [
      ...base,
      lot('Milk', 900, 'ml', { dateType: 'useby', expiryDate: day(-1) }),
    ];
    const opts = { ...BASE, thresholdN: 5 };
    expect(match([r], more, opts, NOW)[0].missingCount).toBe(
      match([r], base, opts, NOW)[0].missingCount,
    );
  });

  it('ignores sample lots and empty lots', () => {
    const inv = [
      lot('Milk', 500, 'ml', { isSample: true }),
      lot('Milk', 0, 'ml'),
    ];
    expect(match([r], inv, BASE, NOW)).toEqual([]);
  });
});

describe('match: unverifiable quantities (R28.7)', () => {
  it('present product with free-text quantity: flagged, not counted, not claimed enough', () => {
    const r = recipe('a', [line('Spinach', null, '')]);
    const out = match([r], [lot('Spinach', 50, 'g')], BASE, NOW);
    expect(out[0].missingCount).toBe(0);
    expect(out[0].lines[0].state).toBe('quantityNotVerified');
    expect(out[0].shortfalls).toEqual([]);
  });

  it('absent product with free-text quantity: missing and counted', () => {
    const r = recipe('a', [line('Spinach', null, '')]);
    expect(match([r], [], BASE, NOW)).toEqual([]);
    const out = match([r], [], { ...BASE, thresholdN: 1 }, NOW);
    expect(out[0].missingCount).toBe(1);
    expect(out[0].lines[0].state).toBe('missing');
  });

  it('incompatible units (g needed, pcs in stock): flagged, not counted', () => {
    const r = recipe('a', [line('Chicken Breast', 400, 'g')]);
    const out = match([r], [lot('Chicken breast', 2, 'pcs')], BASE, NOW);
    expect(out[0].missingCount).toBe(0);
    expect(out[0].lines[0].state).toBe('quantityNotVerified');
  });

  it('a verified shortfall still counts when another line of the product is unverified', () => {
    const r = recipe('a', [line('Oats', 500, 'g'), line('Oats', null, '')]);
    expect(match([r], [lot('Oats', 100, 'g')], BASE, NOW)).toEqual([]);
  });
});

describe('match: pantry', () => {
  const r = recipe('a', [
    line('Olive Oil', 2, 'tbsp'),
    line('Salt', null, ''),
    line('Spinach', 100, 'g'),
  ]);
  const inv = [lot('Spinach', 100, 'g')];

  it('excludes staples from the count when the toggle is on', () => {
    const out = match([r], inv, { ...BASE, pantryEnabled: true }, NOW);
    expect(out[0].missingCount).toBe(0);
    expect(out[0].lines.map(l => l.state)).toEqual(['pantry', 'pantry', 'ok']);
  });

  it('treats staples as normal ingredients when the toggle is off', () => {
    expect(match([r], inv, { ...BASE, pantryEnabled: false }, NOW)).toEqual([]);
    const out = match(
      [r],
      inv,
      { ...BASE, pantryEnabled: false, thresholdN: 2 },
      NOW,
    );
    expect(out[0].missingCount).toBe(2);
  });
});

describe('match: allergies (R6)', () => {
  const nuts: AllergenStatus = { type: 'known', allergens: ['Peanut'] };
  const withNuts = recipe('nuts', [line('Satay', 1, 'pcs', nuts)]);
  const unknown = recipe('unk', [line('Rice', 1)]);
  const free = recipe('free', [line('Rice', 1, 'pcs', { type: 'free' })]);
  const inv = [lot('Satay', 1, 'pcs'), lot('Rice', 1, 'pcs')];

  it('excludes a known matching allergen, case-insensitively', () => {
    const out = match(
      [withNuts, unknown, free],
      inv,
      { ...BASE, allergyFilter: ['peanut'] },
      NOW,
    );
    expect(out.map(r => r.recipe.id)).toEqual(['unk', 'free']);
  });

  it('keeps a recipe with unknown composition and flags it', () => {
    const out = match(
      [unknown, free],
      inv,
      { ...BASE, allergyFilter: ['peanut'] },
      NOW,
    );
    expect(out.find(r => r.recipe.id === 'unk')?.allergenIncomplete).toBe(true);
    expect(out.find(r => r.recipe.id === 'free')?.allergenIncomplete).toBe(
      false,
    );
  });

  it('never relaxes the filter when the result is empty', () => {
    const opts = { ...BASE, allergyFilter: ['peanut'] };
    expect(match([withNuts], inv, opts, NOW)).toEqual([]);
    expect(opts.allergyFilter).toEqual(['peanut']);
  });
});

describe('match: ranking', () => {
  it('ranks more selected products first, then lower missing count', () => {
    const one = recipe('one', [line('Spinach', 1)]);
    const both = recipe('both', [
      line('Spinach', 1),
      line('Chicken Breast', 1),
      line('Leek', 1),
    ]);
    const none = recipe('none', [line('Rice', 1)]);
    const inv = [
      lot('Spinach', 5, 'pcs'),
      lot('Chicken breast', 5, 'pcs'),
      lot('Rice', 5, 'pcs'),
    ];
    const out = match(
      [none, one, both],
      inv,
      { ...BASE, thresholdN: 1, selectedNames: ['spinach', 'chicken_breast'] },
      NOW,
    );
    expect(out.map(r => r.recipe.id)).toEqual(['both', 'one', 'none']);
    expect(out[0].usedSelectedNames).toEqual(['spinach', 'chicken_breast']);
    expect(out[0].missingCount).toBe(1);
  });

  it('lower missing count wins on equal selected use', () => {
    const a = recipe('a', [line('Spinach', 1), line('Leek', 1)]);
    const b = recipe('b', [line('Spinach', 1)]);
    const out = match(
      [a, b],
      [lot('Spinach', 1, 'pcs')],
      { ...BASE, thresholdN: 1, selectedNames: ['spinach'] },
      NOW,
    );
    expect(out.map(r => r.recipe.id)).toEqual(['b', 'a']);
  });

  it('does not count a selected product that is only available as an expired lot', () => {
    const r = recipe('a', [line('Spinach', 1)]);
    const inv = [
      lot('Spinach', 1, 'pcs', { dateType: 'useby', expiryDate: day(-1) }),
    ];
    const out = match(
      [r],
      inv,
      { ...BASE, thresholdN: 1, selectedNames: ['spinach'] },
      NOW,
    );
    expect(out[0].usedSelectedNames).toEqual([]);
  });
});
