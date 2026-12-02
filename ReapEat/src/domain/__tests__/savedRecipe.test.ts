/**
 * Pure rules for saved recipes, on real recipes recorded from TheMealDB (through the real
 * adapter). Proves the rules in Jest only.
 */
import { Recipe } from '../../types';
import {
  parseStoredRecipe,
  recomputeSavedMatch,
  savedAllergenWarning,
  savedRecipeKey,
  serializeRecipe,
  unreadableText,
} from '../savedRecipe';
import {
  CANNELLONI_ID,
  GRATIN_ID,
  TEST_NOW,
  createFixtureProvider,
  gratinInventory,
  testDay,
  testLot,
} from '../../testSupport/fixtureRecipes';

async function gratin(): Promise<Recipe> {
  return createFixtureProvider().adapter.getRecipeDetail(GRATIN_ID);
}

describe('savedRecipeKey', () => {
  it('prefixes the provider so a bare id cannot collide with another provider', async () => {
    const r = await gratin();
    expect(savedRecipeKey(r)).toBe('themealdb:52780');
    expect(savedRecipeKey({ id: '52780', isDemo: true })).toBe('demo:52780');
    expect(savedRecipeKey({ id: 'other:9', isDemo: false })).toBe('other:9');
  });
});

describe('serialize and parse', () => {
  it('round-trips every field of a real recipe, incl. measureText and allergenStatus', async () => {
    const r = await createFixtureProvider().adapter.getRecipeDetail(
      CANNELLONI_ID,
    );
    const back = parseStoredRecipe(serializeRecipe(r));
    expect(back).toEqual(r);
    expect(back.ingredients.some(i => (i.measureText ?? '') !== '')).toBe(true);
    expect(back.ingredients[0].allergenStatus).toEqual({ type: 'unknown' });
  });

  it('keeps known and free allergen statuses', async () => {
    const r = await gratin();
    const edited: Recipe = {
      ...r,
      ingredients: [
        { ...r.ingredients[0], allergenStatus: { type: 'known', allergens: ['milk'] } },
        { ...r.ingredients[1], allergenStatus: { type: 'free' } },
      ],
    };
    expect(parseStoredRecipe(serializeRecipe(edited))).toEqual(edited);
  });

  it.each([
    ['not JSON', '{oops'],
    ['not an object', '[1,2]'],
    ['no title', JSON.stringify({ id: 'x', steps: [], ingredients: [] })],
    [
      'bad ingredient',
      JSON.stringify({
        id: 'x',
        title: 't',
        imageURL: null,
        steps: [],
        ingredients: [{ name: 1 }],
        sourceURL: null,
        sourceName: 's',
        isDemo: false,
      }),
    ],
  ])('rejects a corrupt row (%s)', (_n, json) => {
    expect(() => parseStoredRecipe(json)).toThrow();
  });
});

describe('Property 12: the match follows the current inventory', () => {
  it('changes when a lot is added and again when it expires; never cached', async () => {
    const r = await gratin();
    const inv = gratinInventory();
    const withoutPeas = inv.all.filter(l => l.name !== 'Peas');

    const before = recomputeSavedMatch(r, withoutPeas, true, TEST_NOW);
    const withPeas = recomputeSavedMatch(r, inv.all, true, TEST_NOW);
    const expiredPeas = inv.all.map(l =>
      l.name === 'Peas'
        ? { ...l, expiryDate: testDay(-1), dateType: 'useby' as const }
        : l,
    );
    const afterExpiry = recomputeSavedMatch(r, expiredPeas, true, TEST_NOW);

    expect(withPeas.missingCount).toBe(0);
    expect(before.missingCount).toBe(1);
    expect(afterExpiry.missingCount).toBe(1);
    const peasLine = (x: typeof before) =>
      x.lines.find(l => l.ingredient.name.toLowerCase().includes('pea'));
    expect(peasLine(before)?.state).toBe('missing');
    // The recipe gives no comparable quantity for peas: present, so not missing.
    expect(peasLine(withPeas)?.state).toBe('quantityNotVerified');
    expect(peasLine(afterExpiry)?.state).toBe('missing');
    expect(peasLine(afterExpiry)?.onlyExpiredLots).toBe(true);
    // Calling again with the first inventory gives the first answer again: no cache.
    expect(recomputeSavedMatch(r, withoutPeas, true, TEST_NOW).missingCount).toBe(1);
  });

  it('never drops the recipe, however many ingredients are missing', async () => {
    const r = await gratin();
    const res = recomputeSavedMatch(r, [], true, TEST_NOW);
    expect(res.recipe).toBe(r);
    expect(res.missingCount).toBeGreaterThan(3);
    expect(res.missingCount).toBeLessThanOrEqual(r.ingredients.length);
  });

  it('honours the pantry preference', async () => {
    const r = await gratin();
    const lots = [testLot('l', 'Spinach', 1, 'g')];
    const on = recomputeSavedMatch(r, lots, true, TEST_NOW);
    const off = recomputeSavedMatch(r, lots, false, TEST_NOW);
    expect(off.missingCount).toBeGreaterThanOrEqual(on.missingCount);
  });
});

describe('savedAllergenWarning', () => {
  const withKnown = async (): Promise<Recipe> => {
    const r = await gratin();
    return {
      ...r,
      ingredients: r.ingredients.map((ing, i) =>
        i === 0
          ? { ...ing, allergenStatus: { type: 'known', allergens: ['Milk', 'eggs'] } }
          : ing,
      ),
    };
  };

  it('names the intersecting known allergens', async () => {
    expect(savedAllergenWarning(await withKnown(), ['milk'])).toBe(
      'This recipe lists an allergen you excluded: Milk.',
    );
    expect(savedAllergenWarning(await withKnown(), ['eggs', 'MILK'])).toBe(
      'This recipe lists an allergen you excluded: Milk, eggs.',
    );
  });

  it('is null with no filter, no intersection, or only unknown composition', async () => {
    expect(savedAllergenWarning(await withKnown(), [])).toBeNull();
    expect(savedAllergenWarning(await withKnown(), ['peanuts'])).toBeNull();
    expect(savedAllergenWarning(await gratin(), ['milk', 'gluten'])).toBeNull();
  });

  it('never claims safety', async () => {
    const text = [
      savedAllergenWarning(await withKnown(), ['milk']),
      unreadableText(1),
    ].join(' ');
    expect(text).not.toMatch(/\bsafe\b/i);
  });
});

describe('unreadableText', () => {
  it('is honest and singular for one', () => {
    expect(unreadableText(1)).toBe('One saved recipe could not be read.');
    expect(unreadableText(3)).toBe('3 saved recipes could not be read.');
  });
});
