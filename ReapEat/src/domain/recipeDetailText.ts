/**
 * Plain-text pieces of the recipe detail screen (S08), pure so they can be tested without React.
 * Same wording rules as recipeResultText.ts (R27.4, R6.4): facts about quantities and dates
 * only. Never says a food is safe, unsafe, spoiled or fresh, and never says a recipe is
 * allergy-safe. No servings, no time, no scaling (author decision 2026-11-26).
 */
import { MatchedLine, RecipeMatchResult } from '../types';
import { normalizeIngredientName } from './ingredientName';
import { formatQuantity, USE_BY_PASSED_NOTE } from './nearDate';
import { missingSummary } from './recipeResultText';

export const ALLERGEN_UNKNOWN_TEXT = '⚠ Allergen status unknown';
export const ALLERGEN_PERSISTENT_NOTE =
  'Allergen information is incomplete. Check the ingredients yourself.';
export const NO_STEPS_TEXT =
  'The source gave no steps. Open the source link to read the recipe.';
export const NO_SOURCE_LINK_TEXT = 'The source gave no link for this recipe.';
export const LINK_FAILED_TEXT =
  'The link could not be opened. Nothing was changed. Try again later.';
export const EXPIRED_LOT_TEXT = `Your lot: ${USE_BY_PASSED_NOTE}`;

export interface DetailLineView {
  name: string;
  /** The provider's measure text exactly as written, or '' when there is none. */
  measure: string;
  /** Short word that carries the state (never colour alone). */
  stateWord: string;
  /** Extra fact for the state: the shortfall, or the expired-lot note. Null when none. */
  extra: string | null;
  /** True when the ingredient's allergen status is unknown (R8.4). */
  allergenUnknown: boolean;
  accessibilityLabel: string;
}

function keyOf(name: string): string {
  return normalizeIngredientName(name) || name.toLowerCase();
}

function shortfallText(result: RecipeMatchResult, name: string): string | null {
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
  return parts.length > 0 ? parts.join('; ') : null;
}

function stateWordOf(state: MatchedLine['state']): string {
  switch (state) {
    case 'ok':
      return '✓ Available';
    case 'short':
    case 'missing':
      return 'Missing';
    case 'quantityNotVerified':
      return 'Quantity not verified';
    case 'pantry':
      return 'Pantry staple assumed';
  }
}

export function detailLineViews(result: RecipeMatchResult): DetailLineView[] {
  return result.lines.map(line => {
    const name = line.ingredient.name;
    const measure = (line.ingredient.measureText ?? '').trim();
    const stateWord = stateWordOf(line.state);
    let extra: string | null = null;
    if (line.state === 'short') {
      extra = shortfallText(result, name) ?? 'not enough in stock';
    } else if (line.state === 'missing' && line.onlyExpiredLots) {
      extra = EXPIRED_LOT_TEXT;
    }
    const allergenUnknown = line.ingredient.allergenStatus.type === 'unknown';
    const label = [
      name,
      measure === '' ? null : measure,
      stateWord.replace('✓ ', '').toLowerCase(),
      extra,
      allergenUnknown ? 'allergen status unknown' : null,
    ]
      .filter((p): p is string => p !== null)
      .join(', ');
    return {
      name,
      measure,
      stateWord,
      extra,
      allergenUnknown,
      accessibilityLabel: label,
    };
  });
}

/** "Uses 2 of your 3 selected products: Spinach, Chicken breast. Missing: nothing". */
export function whySuggested(
  result: RecipeMatchResult,
  selectedCount: number,
): string {
  const used = result.usedSelectedNames;
  const uses = `Uses ${used.length} of your ${selectedCount} selected ${
    selectedCount === 1 ? 'product' : 'products'
  }`;
  const names = used.length > 0 ? `: ${used.join(', ')}` : '';
  return `${uses}${names}. ${missingSummary(result.missingCount)}.`;
}

/** Only web links are handed to the system browser. */
export function isWebURL(url: string | null | undefined): url is string {
  return typeof url === 'string' && /^https?:\/\/\S+$/i.test(url.trim());
}
