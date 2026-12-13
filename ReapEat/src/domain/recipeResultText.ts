/**
 * Plain-text pieces of a recipe result card (S07), pure so they can be tested without React.
 * Wording follows R27.4: it states facts about quantities and dates only. It never says a
 * food is safe, unsafe, spoiled or fresh, and never says a recipe is allergy-safe.
 */
import { IngredientShortfall, MatchedLine, RecipeMatchResult } from '../types';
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

export const NO_AMOUNT_TEXT = 'no amount given';

/** The source equivalent that was compared, or null when the main measure was used. */
export function equivalentNote(line: MatchedLine): string | null {
  if (!line.usedEquivalent || !line.comparedWith) {
    return null;
  }
  return `compared using source equivalent ${formatQuantity(
    line.comparedWith.quantity,
    line.comparedWith.unit,
  )}`;
}

/** Why a 'quantityNotVerified' line could not be compared. Null for other lines. */
export function unverifiedReasonText(line: MatchedLine): string | null {
  if (line.unverifiedReason === 'noQuantity') {
    return NO_AMOUNT_TEXT;
  }
  if (line.unverifiedReason === 'unitNotComparable') {
    const eq = line.ingredient.equivalents ?? [];
    const stock = (line.stockUnits ?? []).join(' and ') || 'another unit';
    const tail =
      eq.length > 0
        ? `stated equivalent ${eq
            .map(e => formatQuantity(e.quantity, e.unit))
            .join(' / ')} does not match your stock`
        : 'no equivalent given';
    return `recipe in ${line.ingredient.unit}, your stock in ${stock}; ${tail}`;
  }
  return null;
}

/**
 * One shortfall as text. One line: "need 2 pcs, have 1 pcs, short by 1 pcs". Several lines of
 * the same product added up: "need 4 pcs in total (3 pcs + 1 pcs), have 2 pcs, short by 2 pcs".
 */
export function shortfallSentence(s: IngredientShortfall): string {
  const need =
    s.parts && s.parts.length > 1
      ? `need ${formatQuantity(s.needed, s.unit)} in total (${s.parts
          .map(p => formatQuantity(p, s.unit))
          .join(' + ')})`
      : `need ${formatQuantity(s.needed, s.unit)}`;
  return `${need}, have ${formatQuantity(s.available, s.unit)}, short by ${formatQuantity(
    s.needed - s.available,
    s.unit,
  )}`;
}

/** One entry per missing position, with the exact shortfall when the stock is too small. */
export function missingItemTexts(result: RecipeMatchResult): string[] {
  const texts: string[] = [];
  for (const line of distinctLines(result.lines.filter(l => !l.optional), ['missing', 'short'])) {
    const name = line.ingredient.name;
    if (line.state === 'short') {
      const key = keyOf(name);
      const parts = result.shortfalls
        .filter(s => keyOf(s.ingredientName) === key)
        .map(shortfallSentence);
      const eqNote = result.lines
        .filter(l => keyOf(l.ingredient.name) === key)
        .map(equivalentNote)
        .find(n => n !== null);
      texts.push(
        `${name}: ${parts.join('; ')}${eqNote ? ` (${eqNote})` : ''}`,
      );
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
  return distinctLines(result.lines.filter(l => !l.optional), ['quantityNotVerified']).map(l => {
    const reason = unverifiedReasonText(l);
    const base = withMeasure(l.ingredient.name, l.ingredient.measureText);
    return reason ? `${base}: ${reason}` : base;
  });
}

/** Staples left out of the count because the pantry toggle is on. */
export function pantryTexts(result: RecipeMatchResult): string[] {
  return distinctLines(result.lines.filter(l => !l.optional), ['pantry']).map(l => l.ingredient.name);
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

// ─── Groups of a match (S07 card and S08 opened from the search) ────────────

export const USES_SELECTED_LABEL = 'Uses selected';
export const ALSO_USES_LABEL = 'Also uses from your fridge';
export const IN_FRIDGE_LABEL = 'In your fridge';
export const MISSING_LABEL = 'Missing';
export const OPTIONAL_LABEL = 'Optional (not counted)';

/** One entry per optional position: the source line and whether the fridge covers it. */
export function optionalItemTexts(result: RecipeMatchResult): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of result.lines) {
    if (!line.optional) continue;
    const k = keyOf(line.ingredient.name);
    if (seen.has(k)) continue;
    seen.add(k);
    const lines = result.lines.filter(l => l.optional && keyOf(l.ingredient.name) === k);
    const state = lines.every(l => l.state === 'ok') ? 'in your fridge'
      : lines.some(l => l.state === 'missing') ? 'not in your fridge'
      : lines.some(l => l.state === 'short') ? 'not enough in your fridge'
      : lines.some(l => l.state === 'pantry') ? 'pantry staple'
      : 'quantity not verified';
    out.push(`${withMeasure(line.ingredient.name, line.ingredient.measureText)}: ${state}`);
  }
  return out;
}

/** 'search': the user selected products. 'saved': opened outside a search, nothing selected. */
export type MatchContext = 'search' | 'saved';

export interface MatchGroup {
  key: 'usesSelected' | 'alsoUses' | 'inFridge' | 'missing' | 'optional';
  label: string;
  items: string[];
}

/**
 * The groups shown for a match result, read from match() itself: no names are compared again
 * here. One entry per recipe position (lines with the same normalised name are one position).
 * - A position with any 'missing' or 'short' line goes to Missing (shortfall text from
 *   missingItemTexts, so the stock, date and unit rules of match() apply).
 * - Otherwise a position whose lines are all 'ok' (enough in stock) is "Uses selected" when its line
 *   is selected, else "Also uses from your fridge". In the saved context there is no selection:
 *   every such position is "In your fridge".
 * - 'quantityNotVerified' and 'pantry' positions stay in their own notes (unchanged rules).
 * Empty groups are left out.
 */
export function matchGroups(
  result: RecipeMatchResult,
  context: MatchContext,
): MatchGroup[] {
  const byKey = new Map<string, MatchedLine[]>();
  for (const line of result.lines) {
    const k = keyOf(line.ingredient.name);
    byKey.set(k, [...(byKey.get(k) ?? []), line]);
  }
  const usesSelected: string[] = [];
  const alsoUses: string[] = [];
  byKey.forEach(lines => {
    if (lines.every(l => l.optional)) {
      return;
    }
    if (lines.some(l => l.state === 'missing' || l.state === 'short')) {
      return;
    }
    // Only a position whose every line is 'ok' has proven enough stock. One unverified line
    // ("Cheese, to serve") keeps the whole position in the "Quantity not verified" note, so it is
    // never listed as enough and as unverified at the same time.
    if (!lines.every(l => l.state === 'ok')) {
      return;
    }
    const ok = lines[0];
    const isSelected = context === 'search' && lines.some(l => l.selected);
    (isSelected ? usesSelected : alsoUses).push(ok.ingredient.name);
  });
  const groups: MatchGroup[] =
    context === 'search'
      ? [
          { key: 'usesSelected', label: USES_SELECTED_LABEL, items: usesSelected },
          { key: 'alsoUses', label: ALSO_USES_LABEL, items: alsoUses },
        ]
      : [{ key: 'inFridge', label: IN_FRIDGE_LABEL, items: alsoUses }];
  groups.push({ key: 'missing', label: MISSING_LABEL, items: missingItemTexts(result) });
  groups.push({ key: 'optional', label: OPTIONAL_LABEL, items: optionalItemTexts(result) });
  return groups.filter(g => g.items.length > 0);
}
