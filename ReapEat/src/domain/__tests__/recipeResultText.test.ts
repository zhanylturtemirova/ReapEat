import { Ingredient, Recipe, RecipeIngredient } from '../../types';
import { match } from '../recipeMatching';
import {
  loadMoreFailedText,
  moreButtonLabel,
  noMatchText,
  progressText,
  skippedNamesNotice,
  missingItemTexts,
  missingSummary,
  quantityNotVerifiedTexts,
} from '../recipeResultText';

const NOW = new Date(2026, 10, 26, 12, 0, 0);
const day = (o: number) => new Date(2026, 10, 26 + o, 12, 0, 0);

function lot(
  name: string,
  quantity: number,
  unit: string,
  extra: Partial<Ingredient> = {},
): Ingredient {
  return {
    id: `id-${name}`,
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
function ing(
  name: string,
  quantity: number | null,
  unit: string,
  measureText?: string,
): RecipeIngredient {
  return {
    name,
    quantity,
    unit,
    measureText,
    allergenStatus: { type: 'unknown' },
  };
}
function recipe(ingredients: RecipeIngredient[]): Recipe {
  return {
    id: 'r1',
    title: 'Test',
    imageURL: null,
    cookingTimeMinutes: null,
    servings: null,
    steps: [],
    ingredients,
    sourceURL: null,
    sourceName: 'test.example',
    isDemo: false,
    nutrition: null,
  };
}
const OPTS = { thresholdN: 10, pantryEnabled: true, allergyFilter: [] };

describe('missingItemTexts', () => {
  it('names a shortfall with needed, available and short amounts', () => {
    const r = match(
      [recipe([ing('Spinach', 400, 'g', '400g')])],
      [lot('Spinach', 300, 'g')],
      OPTS,
      NOW,
    )[0];
    expect(r.missingCount).toBe(1);
    expect(missingItemTexts(r)).toEqual([
      'Spinach: need 400 g, have 300 g, short by 100 g',
    ]);
  });

  it('counts 3 eggs against 1 as one missing item with a shortfall of 2', () => {
    const r = match(
      [recipe([ing('Eggs', 3, 'pcs', '3')])],
      [lot('Eggs', 1, 'pcs')],
      OPTS,
      NOW,
    )[0];
    expect(r.missingCount).toBe(1);
    expect(missingItemTexts(r)).toEqual([
      'Eggs: need 3 pcs, have 1 pcs, short by 2 pcs',
    ]);
  });

  it('names an absent product with its measure as written (no amount, so no "needs")', () => {
    const r = match(
      [recipe([ing('Mozzarella', null, '', '2 sliced')])],
      [],
      OPTS,
      NOW,
    )[0];
    expect(missingItemTexts(r)).toEqual(['Mozzarella (2 sliced)']);
  });

  it('says "needs" when the measure has a usable amount', () => {
    const r = match(
      [recipe([ing('Potatoes', 800, 'g', '800g')])],
      [],
      OPTS,
      NOW,
    )[0];
    expect(missingItemTexts(r)).toEqual(['Potatoes (needs 800g)']);
  });

  it('says the date has passed when only an expired Use by lot exists', () => {
    const r = match(
      [recipe([ing('Milk', 1, 'l', '1 l')])],
      [lot('Milk', 2, 'l', { expiryDate: day(-1), dateType: 'useby' })],
      OPTS,
      NOW,
    )[0];
    expect(missingItemTexts(r)).toEqual([
      'Milk (needs 1 l). Your lot: Use by date has passed',
    ]);
  });

  it('lists a position once even when the recipe repeats it', () => {
    const r = match(
      [recipe([ing('Parmesan', 85, 'g'), ing('Parmesan', 100, 'g')])],
      [],
      OPTS,
      NOW,
    )[0];
    expect(missingItemTexts(r)).toHaveLength(1);
    expect(r.missingCount).toBe(1);
  });
});

describe('quantityNotVerifiedTexts', () => {
  it('marks a present product whose recipe quantity is free text, not as missing', () => {
    const r = match(
      [recipe([ing('Basil', null, '', 'Bunch')])],
      [lot('Basil', 1, 'pcs')],
      { ...OPTS, thresholdN: 0 },
      NOW,
    )[0];
    expect(r.missingCount).toBe(0);
    expect(quantityNotVerifiedTexts(r)).toEqual(['Basil (Bunch): no amount given']);
    expect(missingItemTexts(r)).toEqual([]);
  });
});

describe('missingSummary', () => {
  it('words 0, 1 and many', () => {
    expect(missingSummary(0)).toBe('Missing: nothing');
    expect(missingSummary(1)).toBe('Missing: 1 ingredient');
    expect(missingSummary(4)).toBe('Missing: 4 ingredients');
  });
});

describe('skippedNamesNotice (replaces cappedNotice; the "recipes not opened" part moved to progressText)', () => {
  it('is null when every chosen name was searched', () => {
    expect(
      skippedNamesNotice({ searchedNames: ['A'], skippedNames: [] }),
    ).toBeNull();
  });
  it('names skipped products', () => {
    const t = skippedNamesNotice({
      searchedNames: ['A', 'B', 'C'],
      skippedNames: ['D', 'E'],
    });
    expect(t).toMatch(
      /^The search was not complete: only 3 of 5 chosen products/,
    );
    expect(t).toContain('not searched: D, E');
  });
});

describe('progressText', () => {
  const base = {
    opened: 10,
    totalFound: 112,
    searchedNames: ['Milk'],
    skippedNames: [] as string[],
    stopReason: null as 'all' | 'cap' | null,
  };
  it('says how many were opened of how many were found, for one name', () => {
    expect(progressText(base)).toBe('Opened 10 of 112 recipes found for Milk.');
  });
  it('uses the merged total and every searched name for several names', () => {
    expect(
      progressText({
        ...base,
        totalFound: 140,
        searchedNames: ['Milk', 'Spinach'],
      }),
    ).toBe('Opened 10 of 140 recipes found for Milk, Spinach.');
  });
  it('says the stop message at the cap', () => {
    expect(progressText({ ...base, opened: 60, stopReason: 'cap' })).toBe(
      'Checked 60 of 112 recipes. The search stops here to protect the free recipe source.',
    );
  });
  it('claims "all" only when everything was opened', () => {
    expect(
      progressText({ ...base, totalFound: 25, opened: 25, stopReason: 'all' }),
    ).toBe('Checked all 25 recipes.');
    expect(progressText(base)).not.toMatch(/all|complete/i);
    expect(
      progressText({ ...base, opened: 60, stopReason: 'cap' }),
    ).not.toMatch(/all |complete/i);
  });
  it('limits an "all" claim to the searched names when a name was skipped', () => {
    expect(
      progressText({
        ...base,
        totalFound: 4,
        opened: 4,
        stopReason: 'all',
        searchedNames: ['A', 'B', 'C'],
        skippedNames: ['D'],
      }),
    ).toBe('Checked all 4 recipes found for A, B, C.');
  });
  it('handles one recipe and none', () => {
    expect(
      progressText({ ...base, totalFound: 1, opened: 1, stopReason: 'all' }),
    ).toBe('Checked the only recipe found.');
    expect(
      progressText({ ...base, totalFound: 0, opened: 0, stopReason: 'all' }),
    ).toBe('The recipe source returned no recipes for the chosen products.');
  });
});

describe('batch texts', () => {
  it('labels the button with the batch size', () => {
    expect(moreButtonLabel(10)).toBe('Check 10 more recipes');
    expect(moreButtonLabel(2)).toBe('Check 2 more recipes');
    expect(moreButtonLabel(1)).toBe('Check 1 more recipe');
  });
  it('words the failed-batch banner with the counts', () => {
    expect(loadMoreFailedText(10, 112)).toBe(
      'The last batch could not be loaded (network or provider). Showing the recipes checked so far (10 of 112).',
    );
  });
  it('words the no-match text with opened and total, never "found"', () => {
    const t = noMatchText(10, 112, 4);
    expect(t).toBe(
      'Opened 10 of 112 recipes, each needs more than 4 missing ingredients (or is excluded by your allergy filter).',
    );
    expect(t).not.toMatch(/were found|was found/);
    expect(noMatchText(3, 3, 1)).toContain('more than 1 missing ingredient ');
    expect(noMatchText(0, 0, 2)).toBe(
      'The recipe source returned no recipes for the chosen products.',
    );
  });
});
