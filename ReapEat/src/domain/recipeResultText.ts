/**
 * Plain-text pieces of a recipe result card (S07), pure so they can be tested without React.
 * Wording follows R27.4: it states facts about quantities and dates only. It never says a
 * food is safe, unsafe, spoiled or fresh, and never says a recipe is allergy-safe.
 */
import { MatchedLine, RecipeMatchResult } from '../types';
import { normalizeIngredientName } from './ingredientName';
import { formatQuantity, USE_BY_PASSED_NOTE } from './nearDate';

export const ALLERGEN_INCOMPLETE_BANNER = '⚠ Allergen info incomplete';

function keyOf(name: string): string {
  return normalizeIngredientName(name) || name.toLowerCase();
}

function distinctLines(
  lines: MatchedLine[],
  states: MatchedLine['state'][],
): MatchedLine[] {
  const seen = new Set<string>();
  const out: MatchedLine[] = [];
  for (const line of lines) {
    if (!states.includes(line.state)) {
      continue;
    }
    const key = `${line.state}|${keyOf(line.ingredient.name)}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(line);
    }
  }
  return out;
}

function withMeasure(name: string, measure: string | undefined): string {
  const m = (measure ?? '').trim();
  return m === '' ? name : `${name} (${m})`;
}

/** One entry per missing position, with the exact shortfall when the stock is too small. */
export function missingItemTexts(result: RecipeMatchResult): string[] {
  const texts: string[] = [];
  for (const line of distinctLines(result.lines, ['missing', 'short'])) {
    const name = line.ingredient.name;
    if (line.state === 'short') {
      const key = keyOf(name);
      const parts = result.shortfalls
        .filter(s => keyOf(s.ingredientName) === key)
        .map(
          s =>
            `need ${formatQuantity(s.needed, s.unit)}, have ${formatQuantity(
              s.available,
              s.unit,
            )}, short ${formatQuantity(s.needed - s.available, s.unit)}`,
        );
      texts.push(`${name}: ${parts.join('; ')}`);
    } else {
      const measure = (line.ingredient.measureText ?? '').trim();
      // Free text such as "Topping" is not an amount: show it as written, without "needs".
      const needs =
        measure === ''
          ? ''
          : line.ingredient.quantity === null
          ? ` (${measure})`
          : ` (needs ${measure})`;
      const expired = line.onlyExpiredLots
        ? `. Your lot: ${USE_BY_PASSED_NOTE}`
        : '';
      texts.push(`${name}${needs}${expired}`);
    }
  }
  return texts;
}

/** Lines whose recipe quantity could not be compared with the stock (R28.7). */
export function quantityNotVerifiedTexts(result: RecipeMatchResult): string[] {
  return distinctLines(result.lines, ['quantityNotVerified']).map(l =>
    withMeasure(l.ingredient.name, l.ingredient.measureText),
  );
}

/** Staples left out of the count because the pantry toggle is on. */
export function pantryTexts(result: RecipeMatchResult): string[] {
  return distinctLines(result.lines, ['pantry']).map(l => l.ingredient.name);
}

export function missingSummary(missingCount: number): string {
  if (missingCount === 0) {
    return 'Missing: nothing';
  }
  return missingCount === 1
    ? 'Missing: 1 ingredient'
    : `Missing: ${missingCount} ingredients`;
}

export interface NamesNoticeInput {
  searchedNames: string[];
  skippedNames: string[];
}

/** Notice for chosen products that were not searched by name (R28.8). Null when none was left out. */
export function skippedNamesNotice(info: NamesNoticeInput): string | null {
  if (info.skippedNames.length === 0) {
    return null;
  }
  const total = info.searchedNames.length + info.skippedNames.length;
  return `The search was not complete: only ${
    info.searchedNames.length
  } of ${total} chosen products were searched by name (not searched: ${info.skippedNames.join(
    ', ',
  )}). Each search is limited to protect the free recipe source.`;
}

export interface ProgressInput {
  /** Recipes opened and checked so far. */
  opened: number;
  /** Distinct recipes found (merged over all searched names). */
  totalFound: number;
  searchedNames: string[];
  skippedNames: string[];
  stopReason: 'all' | 'cap' | null;
}

const recipes = (n: number) => (n === 1 ? '1 recipe' : `${n} recipes`);

/**
 * The one summary line of S07 about how much was checked. It claims completeness ("all")
 * only when every found recipe was opened, and even then only for the searched names.
 */
export function progressText(p: ProgressInput): string {
  const forNames = p.searchedNames.join(', ');
  if (p.stopReason === 'all') {
    if (p.totalFound === 0) {
      return 'The recipe source returned no recipes for the chosen products.';
    }
    if (p.skippedNames.length > 0) {
      return `Checked all ${recipes(p.totalFound)} found for ${forNames}.`;
    }
    return p.totalFound === 1
      ? 'Checked the only recipe found.'
      : `Checked all ${p.totalFound} recipes.`;
  }
  if (p.stopReason === 'cap') {
    return `Checked ${p.opened} of ${p.totalFound} recipes. The search stops here to protect the free recipe source.`;
  }
  return `Opened ${p.opened} of ${p.totalFound} recipes found for ${forNames}.`;
}

export function moreButtonLabel(batchSize: number): string {
  return batchSize === 1
    ? 'Check 1 more recipe'
    : `Check ${batchSize} more recipes`;
}

export const MORE_LOADING_LABEL = 'Checking more recipes…';

/** Banner after a failed later batch. The search is never called complete then. */
export function loadMoreFailedText(opened: number, totalFound: number): string {
  return `The last batch could not be loaded (network or provider). Showing the recipes checked so far (${opened} of ${totalFound}).`;
}

export const NO_MATCH_TITLE = 'No recipe fits yet.';

/** Body of the no-match state. Counts opened recipes, never "found". */
export function noMatchText(
  opened: number,
  totalFound: number,
  thresholdN: number,
): string {
  if (totalFound === 0) {
    return 'The recipe source returned no recipes for the chosen products.';
  }
  return `Opened ${opened} of ${totalFound} recipes, each needs more than ${thresholdN} missing ${
    thresholdN === 1 ? 'ingredient' : 'ingredients'
  } (or is excluded by your allergy filter).`;
}
