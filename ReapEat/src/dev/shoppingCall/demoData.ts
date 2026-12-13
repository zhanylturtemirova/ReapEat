/**
 * DEBUG ONLY (Shopping Call simulation). Isolated demo data: an in-memory stock and two ORIGINAL
 * test recipes written for this simulation on 2026-12-11 (not from TheMealDB, the pilot catalog or
 * any website). Nothing here touches the user's fridge, AsyncStorage or SQLite: the stock is built
 * in memory and passed to the existing match() as a plain array.
 */
import { Ingredient, Recipe, RecipeIngredient, RecipeMatchResult } from '../../types';
import { match } from '../../domain/recipeMatching';

export const DEMO_NOW = new Date(2026, 11, 11, 12, 0, 0);
/** The product the user picked for the search. */
export const DEMO_SELECTED_NAMES = ['Eggs'];

export interface DemoStockOptions {
  /** Grams of cheese at home. Default 50. */
  cheeseGrams?: number;
}

const lot = (id: string, name: string, quantity: number, unit: string): Ingredient => ({
  id,
  name,
  quantity,
  unit,
  expiryDate: null,
  manufactureDate: null,
  dateType: 'unknown',
  isSample: false,
});

/** Base basket: 3 eggs (selected), 50 g cheese (at home, not selected), no butter. */
export function demoInventory(options: DemoStockOptions = {}): Ingredient[] {
  return [
    lot('demo-eggs', 'Eggs', 3, 'pcs'),
    lot('demo-cheese', 'Cheese', options.cheeseGrams ?? 50, 'g'),
  ];
}

const ing = (
  name: string,
  quantity: number,
  unit: string,
  measureText: string,
  allergens: string[],
): RecipeIngredient => ({
  name,
  quantity,
  unit,
  measureText,
  allergenStatus: allergens.length > 0 ? { type: 'known', allergens } : { type: 'free' },
});

const base = {
  imageURL: null,
  cookingTimeMinutes: null,
  servings: null,
  sourceURL: null,
  sourceName: 'Original demo recipe (Shopping Call simulation)',
  isDemo: true,
  nutrition: null,
};

export const CHEESE_OMELETTE: Recipe = {
  ...base,
  id: 'demo-cheese-omelette',
  title: 'Cheese omelette',
  steps: ['Beat the eggs.', 'Melt the butter in a pan.', 'Pour in the eggs, add the cheese, fold and serve.'],
  ingredients: [
    ing('Eggs', 3, 'pcs', '3 eggs', ['eggs']),
    ing('Cheese', 50, 'g', '50 g', ['milk']),
    ing('Butter', 10, 'g', '10 g', ['milk']),
  ],
};

export const SIMPLE_OMELETTE: Recipe = {
  ...base,
  id: 'demo-simple-omelette',
  title: 'Simple omelette',
  steps: ['Beat the eggs.', 'Cook them in a dry non-stick pan, fold and serve.'],
  ingredients: [ing('Eggs', 2, 'pcs', '2 eggs', ['eggs'])],
};

export const DEMO_RECIPES: Recipe[] = [CHEESE_OMELETTE, SIMPLE_OMELETTE];

export interface DemoSearchOptions extends DemoStockOptions {
  thresholdN: number;
  recipes?: Recipe[];
  inventory?: Ingredient[];
  pantryEnabled?: boolean;
  allergyFilter?: string[];
}

/** The existing matcher on the demo data. No pre-written answer. */
export function runDemoSearch(options: DemoSearchOptions): RecipeMatchResult[] {
  return match(
    options.recipes ?? DEMO_RECIPES,
    options.inventory ?? demoInventory(options),
    {
      thresholdN: options.thresholdN,
      pantryEnabled: options.pantryEnabled ?? true,
      allergyFilter: options.allergyFilter ?? [],
      selectedNames: DEMO_SELECTED_NAMES,
    },
    DEMO_NOW,
  );
}
