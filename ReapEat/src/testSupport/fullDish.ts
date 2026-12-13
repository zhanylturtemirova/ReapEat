/**
 * Test support only (not imported by the app). DATA-09: decides whether a match counts as a FULL DISH, by the rules
 * D1 to D4 of reapeat-catalog-research/data09-quality/CRITERIA.md (fixed before the candidate search):
 *  D1 the recipe is classed `main` in the hand-read registry (not a side, snack, sauce, drink, dessert, technique);
 *  D3 no required line is "quantity not verified", and every purchase has a stated amount;
 *  D4 a main product of the dish is a SELECTED product of the basket and its line is verified enough (`ok`).
 * D2 (fits at N <= 1) is the caller's job: it passes the matches of the real `match()` for that N.
 * It never changes a match, a limit, a unit or an allergy rule: it only says what is counted and why not.
 */
import { Ingredient, RecipeMatchResult } from '../types';
import { normalizeIngredientName } from '../domain/ingredientName';
import { buildShoppingList } from '../domain/shoppingList';

export interface DishEntry {
  title: string;
  class: string;
  mainProducts?: string[];
  reason: string;
  /** Servings as the source states them (text), recorded for new recipes. The app has no servings field. */
  servingsStated?: string | null;
}
export interface DishRegistry {
  recipes: Record<string, DishEntry>;
}

export interface Verdict {
  counted: boolean;
  /** Empty when counted. Each entry starts with the rule it breaks: "D1: ...". */
  failed: string[];
}

export function judgeFullDish(
  result: RecipeMatchResult,
  registry: DishRegistry,
  fridge: Ingredient[],
  now: Date,
): Verdict {
  const failed: string[] = [];
  const entry = registry.recipes[result.recipe.id];
  if (!entry) {
    failed.push('D1: not in the dish registry');
  } else if (entry.class !== 'main') {
    failed.push(`D1: ${entry.class}`);
  }

  const list = buildShoppingList(result, fridge, now);
  for (const p of list.toCheck) {
    failed.push(`D3: quantity not verified: ${p.name} (${p.recipeMeasure || 'no amount'})`);
  }
  for (const p of list.toBuy) {
    if (p.buy.length === 0 || p.amountUnknown) {
      failed.push(`D3: purchase without a stated amount: ${p.name}`);
    }
  }

  const main = new Set((entry?.mainProducts ?? []).map(n => normalizeIngredientName(n)));
  const anchored = result.lines.some(
    l => main.has(normalizeIngredientName(l.ingredient.name)) && l.selected && l.state === 'ok',
  );
  if (!anchored) {
    failed.push('D4: no selected main product with a verified amount in stock');
  }
  return { counted: failed.length === 0, failed };
}
