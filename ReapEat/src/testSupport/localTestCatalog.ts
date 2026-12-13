/**
 * Test support only (not imported by app code; releaseBundleGuard checks that). A tiny,
 * ORIGINAL, synthetic recipe catalog written for the DATA-05a tests. It contains no text or
 * photo from Wikibooks, TheMealDB or any other source, so it carries no third-party rights.
 * The credits are deliberately labelled as test data. It is not a recipe collection for users.
 */
import { Recipe, RecipeAttribution } from '../types';
import { LocalCatalog, LOCAL_CATALOG_FORMAT_VERSION } from '../integrations/recipes/LocalCatalogAdapter';

export const TEST_CATALOG_ID = 'localtest';
export const TEST_CATALOG_VERSION = '1';
export const TEST_TEXT_AUTHORS = 'ReapEat test fixture (synthetic, written for tests)';
export const TEST_TEXT_LICENSE = 'Synthetic test data, not for release';
export const TEST_SOURCE_NAME = 'ReapEat test catalog';

export const TOAST_ID = 'localtest:egg-toast';
export const RICE_ID = 'localtest:egg-rice';
export const PASTA_ID = 'localtest:tomato-pasta';
export const EXCLUDED_ID = 'localtest:excluded-egg-salad';

const credits = (over: Partial<RecipeAttribution> = {}): RecipeAttribution => ({
  catalogId: TEST_CATALOG_ID,
  catalogVersion: TEST_CATALOG_VERSION,
  sourceVersion: 'test-1',
  textAuthors: TEST_TEXT_AUTHORS,
  textLicense: TEST_TEXT_LICENSE,
  textLicenseURL: null,
  changes: null,
  photo: null,
  ...over,
});

const base = {
  cookingTimeMinutes: null,
  servings: null,
  sourceURL: null,
  sourceName: TEST_SOURCE_NAME,
  isDemo: false,
  nutrition: null,
};
const unknown = { type: 'unknown' as const };

/** Toast needs eggs, bread and butter. No photo. */
const toast: Recipe = {
  ...base,
  id: TOAST_ID,
  title: 'Test Egg Toast',
  imageURL: null,
  steps: ['Toast the bread.', 'Fry the eggs in the butter.', 'Put the eggs on the toast.'],
  ingredients: [
    { name: 'Eggs', quantity: 2, unit: 'pcs', measureText: '2', allergenStatus: unknown },
    { name: 'Bread', quantity: 2, unit: 'slice', measureText: '2 slices', allergenStatus: unknown },
    { name: 'Butter', quantity: 10, unit: 'g', measureText: '10 g', allergenStatus: unknown },
  ],
  attribution: credits(),
};

/** Rice bowl: soy sauce has no usable quantity ("to taste"), shown as written. */
const rice: Recipe = {
  ...base,
  id: RICE_ID,
  title: 'Test Egg Rice',
  imageURL: null,
  steps: ['Cook the rice.', 'Scramble the egg and stir it into the rice.', 'Add soy sauce.'],
  ingredients: [
    { name: 'Rice', quantity: 200, unit: 'g', measureText: '200 g', allergenStatus: unknown },
    { name: 'Egg', quantity: 1, unit: 'pcs', measureText: '1', allergenStatus: unknown },
    { name: 'Soy sauce', quantity: null, unit: '', measureText: 'to taste', allergenStatus: unknown },
  ],
  attribution: credits({ changes: 'Steps shortened for the test.' }),
};

/** Pasta: has a photo URL on a reserved test domain and photo credits; "olive oil", not "oil". */
const pasta: Recipe = {
  ...base,
  id: PASTA_ID,
  title: 'Test Tomato Pasta',
  imageURL: 'https://example.invalid/reapeat-test/tomato-pasta.jpg',
  sourceURL: 'https://example.invalid/reapeat-test/tomato-pasta',
  steps: ['Boil the pasta.', 'Warm the tomatoes in olive oil.', 'Mix and serve.'],
  ingredients: [
    { name: 'Pasta', quantity: 200, unit: 'g', measureText: '200 g', allergenStatus: unknown },
    { name: 'Tomatoes', quantity: 3, unit: 'pcs', measureText: '3', allergenStatus: unknown },
    { name: 'Olive oil', quantity: 1, unit: 'tbsp', measureText: '1 tbsp', allergenStatus: unknown },
  ],
  attribution: credits({
    photo: {
      author: 'ReapEat test fixture (no real photo)',
      license: TEST_TEXT_LICENSE,
      licenseURL: null,
      sourceURL: 'https://example.invalid/reapeat-test/photo',
    },
  }),
};

/** Not admitted (stands in for a blocked record such as Shanghai Noodles): never served. */
const excluded: Recipe = {
  ...base,
  id: EXCLUDED_ID,
  title: 'Test Excluded Egg Salad',
  imageURL: null,
  steps: ['Boil the eggs.', 'Chop and mix.'],
  ingredients: [
    { name: 'Eggs', quantity: 2, unit: 'pcs', measureText: '2', allergenStatus: unknown },
    { name: 'Bread', quantity: 1, unit: 'slice', measureText: '1 slice', allergenStatus: unknown },
  ],
  attribution: credits(),
};

export function createTestCatalog(): LocalCatalog {
  return {
    formatVersion: LOCAL_CATALOG_FORMAT_VERSION,
    catalogId: TEST_CATALOG_ID,
    catalogVersion: TEST_CATALOG_VERSION,
    entries: [
      { recipe: toast, admitted: true },
      { recipe: rice, admitted: true },
      { recipe: pasta, admitted: true },
      { recipe: excluded, admitted: false },
    ].map(e => ({ ...e, recipe: JSON.parse(JSON.stringify(e.recipe)) as Recipe })),
  };
}
