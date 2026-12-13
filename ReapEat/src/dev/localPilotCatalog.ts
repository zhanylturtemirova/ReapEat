/**
 * DEBUG ONLY. Five short, ORIGINAL recipes written for the ReapEat project to try the local
 * recipe source in the simulator. No text or photo from Wikibooks, TheMealDB or anyone else, and
 * no photos at all. Loaded only through a `require` inside an `__DEV__` conditional
 * (devRecipeSource.ts via DevRecipeSourceBox / CookScreen), so Metro drops it from a production
 * bundle; releaseBundleGuard checks the require pattern. Not a recipe collection for users and
 * not reviewed for cooking safety beyond common sense.
 */
import { Recipe, RecipeAttribution, RecipeIngredient } from '../types';
import {
  LOCAL_CATALOG_FORMAT_VERSION,
  LocalCatalog,
} from '../integrations/recipes/LocalCatalogAdapter';

export const PILOT_CATALOG_ID = 'devpilot';
export const PILOT_CATALOG_VERSION = '1';
export const PILOT_SOURCE_NAME = 'ReapEat Debug pilot catalog';

const credits: RecipeAttribution = {
  catalogId: PILOT_CATALOG_ID,
  catalogVersion: PILOT_CATALOG_VERSION,
  sourceVersion: null,
  textAuthors: 'ReapEat project (original test recipes)',
  textLicense: 'Original test text for the Debug pilot, not for release',
  textLicenseURL: null,
  changes: null,
  photo: null,
};

const line = (
  name: string,
  quantity: number | null,
  unit: string,
  measureText: string,
): RecipeIngredient => ({
  name,
  quantity,
  unit,
  measureText,
  allergenStatus: { type: 'unknown' },
});

const recipe = (
  slug: string,
  title: string,
  ingredients: RecipeIngredient[],
  steps: string[],
): Recipe => ({
  id: `${PILOT_CATALOG_ID}:${slug}`,
  title,
  imageURL: null,
  cookingTimeMinutes: null,
  servings: null,
  steps,
  ingredients,
  sourceURL: null,
  sourceName: PILOT_SOURCE_NAME,
  isDemo: false,
  nutrition: null,
  attribution: credits,
});

export const PILOT_RECIPES: Recipe[] = [
  recipe(
    'cheese-omelette',
    'Pilot Cheese Omelette',
    [
      line('Eggs', 3, 'pcs', '3'),
      line('Cheese', 50, 'g', '50 g, grated'),
      line('Butter', 10, 'g', '10 g'),
    ],
    [
      'Beat the eggs in a bowl.',
      'Melt the butter in a frying pan over medium heat.',
      'Pour in the eggs and cook until they are set.',
      'Scatter the cheese over one half, fold the omelette and serve.',
    ],
  ),
  recipe(
    'egg-fried-rice',
    'Pilot Egg Fried Rice',
    [
      line('Rice', 200, 'g', '200 g, cooked and cooled'),
      line('Eggs', 2, 'pcs', '2'),
      line('Peas', 100, 'g', '100 g'),
      line('Soy sauce', 2, 'tbsp', '2 tbsp'),
    ],
    [
      'Heat a pan with a little oil.',
      'Scramble the eggs until cooked through, then push them to the side.',
      'Add the rice and peas and stir-fry until hot.',
      'Stir in the soy sauce and the eggs, then serve.',
    ],
  ),
  recipe(
    'tomato-rice',
    'Pilot Tomato Rice',
    [
      line('Rice', 200, 'g', '200 g'),
      line('Tomatoes', 2, 'pcs', '2, chopped'),
      line('Onion', 1, 'pcs', '1, chopped'),
    ],
    [
      'Soften the onion in a pot with a little oil.',
      'Add the tomatoes and cook for 5 minutes.',
      'Add the rice and twice its volume of water.',
      'Cover and simmer until the rice is tender.',
    ],
  ),
  recipe(
    'banana-oat-porridge',
    'Pilot Banana Oat Porridge',
    [
      line('Oats', 80, 'g', '80 g'),
      line('Milk', 250, 'ml', '250 ml'),
      line('Banana', 1, 'pcs', '1, sliced'),
    ],
    [
      'Bring the milk to a simmer in a small pot.',
      'Stir in the oats and cook, stirring, until thick.',
      'Top with the banana.',
    ],
  ),
  recipe(
    'potato-soup',
    'Pilot Potato Soup',
    [
      line('Potatoes', 500, 'g', '500 g, diced'),
      line('Onion', 1, 'pcs', '1, chopped'),
      line('Carrot', 1, 'pcs', '1, diced'),
    ],
    [
      'Soften the onion in a pot with a little oil.',
      'Add the potatoes, the carrot and enough water to cover.',
      'Simmer until the vegetables are soft.',
      'Mash or blend and season to taste.',
    ],
  ),
];

export function createPilotCatalog(): LocalCatalog {
  return {
    formatVersion: LOCAL_CATALOG_FORMAT_VERSION,
    catalogId: PILOT_CATALOG_ID,
    catalogVersion: PILOT_CATALOG_VERSION,
    entries: PILOT_RECIPES.map(r => ({ recipe: r, admitted: true })),
  };
}
