/**
 * DATA-05a: LocalCatalogAdapter over an ORIGINAL synthetic test catalog (src/testSupport).
 * axios and fetch are mocked to throw, so any network use fails the test. Proves the adapter,
 * search, N, save and re-read in Jest with the real SavedRecipesService over a fake table.
 * It does not prove real SQLite, a device, airplane mode or the app's default source (which is
 * still TheMealDB: nothing wires this adapter into the app).
 */
import axios from 'axios';
import {
  LocalCatalogAdapter,
  LocalCatalogError,
  validateLocalCatalog,
} from '../LocalCatalogAdapter';
import { searchBySelectedNames } from '../searchBySelection';
import { match } from '../../../domain/recipeMatching';
import { parseStoredRecipe, savedRecipeKey, serializeRecipe } from '../../../domain/savedRecipe';
import { creditLines, NO_PHOTO_CREDIT_TEXT } from '../../../domain/recipeDetailText';
import { createSavedRecipesService } from '../../../storage/SavedRecipesService';
import { createFakeSavedRecipesDb } from '../../../testSupport/fakeSavedRecipesDb';
import { GRATIN_ID, TEST_NOW, createFixtureProvider, testLot } from '../../../testSupport/fixtureRecipes';
import {
  EXCLUDED_ID,
  PASTA_ID,
  RICE_ID,
  TEST_SOURCE_NAME,
  TEST_TEXT_AUTHORS,
  TEST_TEXT_LICENSE,
  TOAST_ID,
  createTestCatalog,
} from '../../../testSupport/localTestCatalog';
import { Recipe, RecipeProviderError } from '../../../types';

jest.mock('axios', () => ({
  __esModule: true,
  default: { get: jest.fn(() => { throw new Error('network must not be used'); }) },
}));
const fetchMock = jest.fn(() => { throw new Error('network must not be used'); });
beforeEach(() => {
  (axios.get as jest.Mock).mockClear();
  fetchMock.mockClear();
  (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
});
afterEach(() => {
  expect(axios.get as jest.Mock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

const adapter = () => new LocalCatalogAdapter(createTestCatalog());
const opts = (thresholdN: number) => ({ thresholdN, pantryEnabled: false, allergyFilter: [], selectedNames: ['Eggs'] });

describe('catalog validation', () => {
  it('accepts the test catalog and admits only allowlisted entries', () => {
    const entries = validateLocalCatalog(createTestCatalog());
    expect(entries.map(e => [e.recipe.id, e.admitted])).toEqual([
      [TOAST_ID, true], [RICE_ID, true], [PASTA_ID, true], [EXCLUDED_ID, false],
    ]);
    expect(adapter().size).toBe(3);
  });
  it('treats a missing admitted flag as not admitted', () => {
    const c = createTestCatalog();
    (c.entries[0] as { admitted?: boolean }).admitted = undefined;
    expect(new LocalCatalogAdapter(c).size).toBe(2);
  });
  it.each([
    ['format version', (c: ReturnType<typeof createTestCatalog>) => { c.formatVersion = 2; }],
    ['catalog id', (c: ReturnType<typeof createTestCatalog>) => { c.catalogId = 'Bad Id'; }],
    ['missing attribution', (c: ReturnType<typeof createTestCatalog>) => { delete c.entries[0].recipe.attribution; }],
    ['empty licence', (c: ReturnType<typeof createTestCatalog>) => { c.entries[0].recipe.attribution!.textLicense = ' '; }],
    ['attribution of another catalog', (c: ReturnType<typeof createTestCatalog>) => { c.entries[1].recipe.attribution!.catalogVersion = '9'; }],
    ['id without catalog prefix', (c: ReturnType<typeof createTestCatalog>) => { c.entries[0].recipe.id = 'egg-toast'; }],
    ['duplicate id', (c: ReturnType<typeof createTestCatalog>) => { c.entries[1].recipe.id = TOAST_ID; }],
    ['photo without credits', (c: ReturnType<typeof createTestCatalog>) => { c.entries[2].recipe.attribution!.photo = null; }],
    ['credits without photo', (c: ReturnType<typeof createTestCatalog>) => { c.entries[2].recipe.imageURL = null; }],
    ['broken ingredient', (c: ReturnType<typeof createTestCatalog>) => { (c.entries[0].recipe.ingredients[0] as { quantity: unknown }).quantity = 'two'; }],
  ])('rejects the whole catalog for: %s', (_, breakIt) => {
    const c = createTestCatalog();
    breakIt(c);
    expect(() => new LocalCatalogAdapter(c)).toThrow(LocalCatalogError);
  });
});

describe('optional field', () => {
  it('is kept when the catalog is loaded and returned; a non-boolean value rejects the catalog', async () => {
    const c = createTestCatalog();
    c.entries[0].recipe.ingredients[2].optional = true;
    const r = await new LocalCatalogAdapter(c).getRecipeDetail(TOAST_ID);
    expect(r.ingredients.map(i => i.optional)).toEqual([undefined, undefined, true]);
    const bad = createTestCatalog();
    (bad.entries[0].recipe.ingredients[2] as unknown as { optional: unknown }).optional = 'yes';
    expect(() => new LocalCatalogAdapter(bad)).toThrow(LocalCatalogError);
  });
});

describe('search by product', () => {
  it('finds recipes by whole normalised ingredient name, never the excluded one', async () => {
    const a = adapter();
    for (const q of ['Eggs', 'egg', ' EGG ']) {
      expect((await a.searchByIngredient(q)).map(s => s.id)).toEqual([TOAST_ID, RICE_ID]);
    }
    expect((await a.searchByIngredient('tomato')).map(s => s.id)).toEqual([PASTA_ID]);
  });
  it('does not count a one-word or partial match', async () => {
    const a = adapter();
    expect(await a.searchByIngredient('oil')).toEqual([]);
    expect(await a.searchByIngredient('bre')).toEqual([]);
    expect(await a.searchByIngredient('soy')).toEqual([]);
    expect((await a.searchByIngredient('olive oil')).map(s => s.id)).toEqual([PASTA_ID]);
    expect(await a.searchByIngredient('')).toEqual([]);
  });
  it('opens an admitted recipe as a copy and refuses unknown or excluded ids', async () => {
    const a = adapter();
    const r = await a.getRecipeDetail(TOAST_ID);
    r.title = 'changed';
    r.attribution!.textAuthors = 'changed';
    expect((await a.getRecipeDetail(TOAST_ID)).title).toBe('Test Egg Toast');
    expect((await a.getRecipeDetail(TOAST_ID)).attribution!.textAuthors).toBe(TEST_TEXT_AUTHORS);
    await expect(a.getRecipeDetail(EXCLUDED_ID)).rejects.toBeInstanceOf(RecipeProviderError);
    await expect(a.getRecipeDetail('localtest:nope')).rejects.toBeInstanceOf(RecipeProviderError);
  });
});

describe('search, then N=0 and N=1 with the existing matcher', () => {
  // Eggs 2 pcs and bread 2 slices, no butter, no soy sauce, rice 500 g.
  const inventory = [
    testLot('l-eggs', 'Eggs', 2, 'pcs'),
    testLot('l-bread', 'Bread', 2, 'slice'),
    testLot('l-rice', 'Rice', 500, 'g'),
  ];
  async function found(): Promise<Recipe[]> {
    const res = await searchBySelectedNames(adapter(), ['Eggs']);
    expect(res.capped).toBe(false);
    return res.candidates.map(c => c.recipe);
  }
  it('N=0 excludes both recipes: each has exactly one missing position', async () => {
    const recipes = await found();
    expect(recipes.map(r => r.id)).toEqual([TOAST_ID, RICE_ID]);
    expect(match(recipes, inventory, opts(0), TEST_NOW)).toEqual([]);
  });
  it('N=1 includes both, missing butter (toast) and soy sauce (rice), each counted once', async () => {
    const out = match(await found(), inventory, opts(1), TEST_NOW);
    expect(out.map(r => [r.recipe.id, r.missingCount])).toEqual([[TOAST_ID, 1], [RICE_ID, 1]]);
    const missing = (id: string) => out.find(r => r.recipe.id === id)!.lines.filter(l => l.state === 'missing').map(l => l.ingredient.name);
    expect(missing(TOAST_ID)).toEqual(['Butter']);
    expect(missing(RICE_ID)).toEqual(['Soy sauce']);
  });
  it('a shortage of units counts once (1 egg in stock for 2 needed)', async () => {
    const out = match(await found(), [testLot('l-e', 'Eggs', 1, 'pcs'), inventory[1]], opts(1), TEST_NOW);
    expect(out.map(r => r.recipe.id)).toEqual([]); // toast: eggs short + butter missing = 2
    const out2 = match(await found(), [testLot('l-e', 'Eggs', 1, 'pcs'), inventory[1]], opts(2), TEST_NOW);
    expect(out2.find(r => r.recipe.id === TOAST_ID)!.missingCount).toBe(2);
  });
  it('keeps the measure text as written; recipes carry no servings or time', async () => {
    const rice = (await found())[1];
    expect(rice.ingredients[2]).toMatchObject({ name: 'Soy sauce', quantity: null, measureText: 'to taste' });
    expect([rice.servings, rice.cookingTimeMinutes]).toEqual([null, null]);
  });
});

describe('save, restart and read offline with source and licence', () => {
  it('keeps attribution after saving and re-reading through a new service instance', async () => {
    const fake = createFakeSavedRecipesDb();
    const local = await adapter().getRecipeDetail(PASTA_ID);
    const toast = await adapter().getRecipeDetail(TOAST_ID);
    const mealdb = await createFixtureProvider().adapter.getRecipeDetail(GRATIN_ID);
    await createSavedRecipesService(async () => fake.db).save(mealdb);
    await createSavedRecipesService(async () => fake.db).save(local);
    await createSavedRecipesService(async () => fake.db).save(toast);
    // "Restart": a fresh service over the same table, network mocked to throw.
    const list = await createSavedRecipesService(async () => fake.db).list();
    expect(list.unreadable).toBe(0);
    expect(list.recipes.map(r => r.key).sort()).toEqual([PASTA_ID, TOAST_ID, 'themealdb:52780'].sort());
    const pasta = list.recipes.find(r => r.key === PASTA_ID)!.recipe;
    expect(pasta.sourceName).toBe(TEST_SOURCE_NAME);
    expect(pasta.attribution).toEqual(local.attribution);
    expect(creditLines(pasta.attribution)).toEqual([
      `Text: ${TEST_TEXT_AUTHORS}. Licence: ${TEST_TEXT_LICENSE}.`,
      'Version: localtest 1, source version test-1.',
      'Changes: none recorded.',
      `Photo: ReapEat test fixture (no real photo). Licence: ${TEST_TEXT_LICENSE}.`,
    ]);
    const t = list.recipes.find(r => r.key === TOAST_ID)!.recipe;
    expect(t.imageURL).toBeNull();
    expect(creditLines(t.attribution)[3]).toBe(NO_PHOTO_CREDIT_TEXT);
    // Existing TheMealDB recipe is unchanged and has no credits block.
    const m = list.recipes.find(r => r.key === 'themealdb:52780')!.recipe;
    expect(m).toEqual(mealdb);
    expect(m.attribution).toBeUndefined();
    expect(creditLines(m.attribution)).toEqual([]);
  });
  it('the storage key of a local recipe is its own prefixed id', () => {
    expect(savedRecipeKey({ id: TOAST_ID, isDemo: false })).toBe(TOAST_ID);
  });
  it('a row saved before attribution existed still parses; a broken attribution is unreadable', async () => {
    const mealdb = await createFixtureProvider().adapter.getRecipeDetail(GRATIN_ID);
    expect(parseStoredRecipe(serializeRecipe(mealdb))).toEqual(mealdb);
    const local = await adapter().getRecipeDetail(TOAST_ID);
    const broken = JSON.parse(serializeRecipe(local));
    broken.attribution.textLicense = 7;
    expect(() => parseStoredRecipe(JSON.stringify(broken))).toThrow();
    const fake = createFakeSavedRecipesDb();
    fake.insertRaw(TOAST_ID, JSON.stringify(broken), 1);
    await createSavedRecipesService(async () => fake.db).save(mealdb);
    const list = await createSavedRecipesService(async () => fake.db).list();
    expect([list.unreadable, list.recipes.length, fake.count()]).toEqual([1, 1, 2]);
  });
});
