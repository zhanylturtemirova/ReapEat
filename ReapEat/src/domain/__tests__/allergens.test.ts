import {
  addCustomAllergen,
  ALLERGY_HONESTY_TEXT,
  ALLERGY_LIMIT_TEXT,
  customAllergens,
  EU_ALLERGENS,
  isAllergenSelected,
  MAX_CUSTOM_ALLERGEN_LENGTH,
  removeAllergen,
  toggleAllergen,
} from '../allergens';
import {
  isPantryStaple,
  PANTRY_STAPLE_NAMES,
  normalizeIngredientName,
} from '../ingredientName';
import { hasFilteredAllergen, match } from '../recipeMatching';
import { Recipe } from '../../types';
import { testLot, TEST_NOW } from '../../testSupport/fixtureRecipes';

describe('EU allergen list', () => {
  it('has the 14 allergens with lower-case keys and distinct normalised forms', () => {
    expect(EU_ALLERGENS).toHaveLength(14);
    const norm = EU_ALLERGENS.map(a => normalizeIngredientName(a.key));
    expect(new Set(norm).size).toBe(14);
    for (const a of EU_ALLERGENS) {
      expect(a.key).toBe(a.key.toLowerCase());
    }
    expect(EU_ALLERGENS.map(a => a.label)).toEqual([
      'Cereals containing gluten',
      'Crustaceans',
      'Eggs',
      'Fish',
      'Peanuts',
      'Soy',
      'Milk',
      'Tree nuts',
      'Celery',
      'Mustard',
      'Sesame',
      'Sulphites',
      'Lupin',
      'Molluscs',
    ]);
  });

  it('keys work with the matcher: a recipe with a known allergen is excluded', () => {
    const recipe = recipeWith('r', [
      {
        name: 'Peanut butter',
        quantity: 1,
        unit: 'pcs',
        allergenStatus: { type: 'known', allergens: ['Peanuts'] },
      },
    ]);
    expect(hasFilteredAllergen(recipe, ['peanuts'])).toBe(true);
    expect(hasFilteredAllergen(recipe, ['milk'])).toBe(false);
  });
});

describe('toggle, add and remove', () => {
  it('toggles on and off by key', () => {
    const on = toggleAllergen([], 'gluten');
    expect(on).toEqual(['gluten']);
    expect(isAllergenSelected(on, 'gluten')).toBe(true);
    expect(toggleAllergen(on, 'gluten')).toEqual([]);
  });

  it('adds a trimmed lower-case custom allergen and lists it as custom', () => {
    const r = addCustomAllergen(['milk'], '  Kiwi  ');
    expect(r).toEqual({ ok: true, filter: ['milk', 'kiwi'], added: 'kiwi' });
    expect(customAllergens(['milk', 'kiwi'])).toEqual(['kiwi']);
  });

  it('rejects empty, too long and duplicate entries', () => {
    expect(addCustomAllergen([], '   ')).toEqual({ ok: false, error: 'empty' });
    expect(
      addCustomAllergen([], 'x'.repeat(MAX_CUSTOM_ALLERGEN_LENGTH + 1)),
    ).toEqual({ ok: false, error: 'tooLong' });
    expect(addCustomAllergen(['kiwi'], ' KIWI ')).toEqual({
      ok: false,
      error: 'duplicate',
    });
    // typing a listed allergen by hand is the same allergen
    expect(addCustomAllergen([], 'Peanut')).toEqual({
      ok: false,
      error: 'duplicate',
    });
  });

  it('removes only the named entry', () => {
    expect(removeAllergen(['milk', 'kiwi'], 'kiwi')).toEqual(['milk']);
  });
});

describe('honesty texts', () => {
  it('say what the filter cannot do and never claim safety', () => {
    expect(ALLERGY_HONESTY_TEXT).toMatch(/never says a recipe is allergy-safe/);
    expect(ALLERGY_LIMIT_TEXT).toMatch(/TheMealDB.*no allergen data/);
  });
});

// ─── Pantry rule changes the next match (R5.6) ───────────────────────────────────────────

function recipeWith(
  id: string,
  ingredients: Array<{
    name: string;
    quantity: number | null;
    unit: string;
    allergenStatus?: Recipe['ingredients'][number]['allergenStatus'];
  }>,
): Recipe {
  return {
    id,
    title: `Recipe ${id}`,
    imageURL: null,
    cookingTimeMinutes: null,
    servings: null,
    steps: ['Cook.'],
    ingredients: ingredients.map(i => ({
      name: i.name,
      quantity: i.quantity,
      unit: i.unit,
      allergenStatus: i.allergenStatus ?? { type: 'unknown' },
    })),
    sourceURL: null,
    sourceName: 'test',
    isDemo: false,
    nutrition: null,
  };
}

describe('pantry toggle with the real match()', () => {
  const saltOnly = recipeWith('salty', [
    { name: 'Eggs', quantity: 2, unit: 'pcs' },
    { name: 'Salt', quantity: 5, unit: 'g' },
  ]);
  const stock = [testLot('l-eggs', 'Eggs', 6, 'pcs')];
  const opts = (pantryEnabled: boolean) => ({
    thresholdN: 0,
    pantryEnabled,
    allergyFilter: [] as string[],
    selectedNames: ['Eggs'],
  });

  it('passes N=0 when staples are assumed and fails when they are not', () => {
    expect(match([saltOnly], stock, opts(true), TEST_NOW)).toHaveLength(1);
    expect(match([saltOnly], stock, opts(false), TEST_NOW)).toHaveLength(0);
  });
});

describe('staples shown in Settings come from the one list in the code', () => {
  it('every displayed staple is a staple, and the label words are included', () => {
    for (const name of PANTRY_STAPLE_NAMES) {
      expect(isPantryStaple(name)).toBe(true);
    }
    for (const word of ['salt', 'pepper', 'oil', 'sugar', 'water']) {
      expect(PANTRY_STAPLE_NAMES).toContain(word);
    }
  });
});
