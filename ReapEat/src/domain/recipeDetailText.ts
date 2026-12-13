/**
 * Plain-text pieces of the recipe detail screen (S08), pure so they can be tested without React.
 * Same wording rules as recipeResultText.ts (R27.4, R6.4): facts about quantities and dates
 * only. Never says a food is safe, unsafe, spoiled or fresh, and never says a recipe is
 * allergy-safe. No servings, no time, no scaling (author decision 2026-11-26).
 */
import { MatchedLine, RecipeAttribution, RecipeMatchResult } from '../types';
import { safeHttpsURL } from './externalLink';
import { normalizeIngredientName } from './ingredientName';
import { USE_BY_PASSED_NOTE } from './nearDate';
import {
  equivalentNote,
  missingSummary,
  shortfallSentence,
  unverifiedReasonText,
} from './recipeResultText';

export const ALLERGEN_UNKNOWN_TEXT = '⚠ Allergen status unknown';
export const ALLERGEN_PERSISTENT_NOTE =
  'Allergen information is incomplete. Check the ingredients yourself.';
export const NO_STEPS_TEXT =
  'The source gave no steps. Open the source link to read the recipe.';
export const NO_SOURCE_LINK_TEXT = 'The source gave no link for this recipe.';
/** A link was given but it is not a secure https link, so it is not offered (SEC-02B). */
export const INSECURE_SOURCE_LINK_TEXT =
  'The source link is not a secure (https) link, so it is not opened from the app.';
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
    .map(shortfallSentence);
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

export const PART_OF_TOTAL_WORD = 'Part of a total shortage';
export const SEE_TOTAL_TEXT = 'see the total above';

export function detailLineViews(result: RecipeMatchResult): DetailLineView[] {
  // A product short because several lines add up: the total is said once, on its first short
  // line. A line that fits alone is not called missing on its own.
  const firstShort = new Map<string, MatchedLine>();
  for (const l of result.lines) {
    if (l.state === 'short' && !firstShort.has(keyOf(l.ingredient.name))) {
      firstShort.set(keyOf(l.ingredient.name), l);
    }
  }
  const hasTotal = (name: string) =>
    result.shortfalls.some(
      s => keyOf(s.ingredientName) === keyOf(name) && (s.parts?.length ?? 0) > 1,
    );
  return result.lines.map(line => {
    const name = line.ingredient.name;
    const measure = (line.ingredient.measureText ?? '').trim();
    const partOfTotal = line.state === 'short' && line.shortAlone === false && !line.optional;
    const stateWord = partOfTotal
      ? PART_OF_TOTAL_WORD
      : line.optional
      ? `Optional · ${line.state === 'ok' ? 'in your fridge' : line.state === 'missing' ? 'not in your fridge' : line.state === 'short' ? 'not enough in your fridge' : stateWordOf(line.state)}`
      : stateWordOf(line.state);
    let extra: string | null = null;
    if (line.state === 'short') {
      const total = shortfallText(result, name) ?? 'not enough in stock';
      extra =
        hasTotal(name) && firstShort.get(keyOf(name)) !== line ? SEE_TOTAL_TEXT : total;
    } else if (line.state === 'missing' && line.onlyExpiredLots) {
      extra = EXPIRED_LOT_TEXT;
    } else if (line.state === 'quantityNotVerified') {
      extra = unverifiedReasonText(line);
    }
    const eqNote = equivalentNote(line);
    if (eqNote && (line.state === 'ok' || line.state === 'short')) {
      extra = extra ? `${extra} (${eqNote})` : eqNote;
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

/**
 * True when the link may be handed to the system browser. SEC-02B: https with a real host only; the one rule is
 * `safeHttpsURL` in externalLink.ts (this is a thin wrapper, kept for readability at call sites).
 */
export function isWebURL(url: string | null | undefined): url is string {
  return safeHttpsURL(url) !== null;
}

export const NO_PHOTO_CREDIT_TEXT = 'No photo for this recipe.';

/**
 * "Sources & credits" lines for a recipe that carries attribution (local catalog, DATA-05a).
 * Plain text, readable offline. Empty for recipes without attribution (TheMealDB, older rows),
 * which keep showing only "Source: ...".
 */
export function creditLines(a: RecipeAttribution | undefined): string[] {
  if (!a) {
    return [];
  }
  const lines = [
    `Text: ${a.textAuthors}. Licence: ${a.textLicense}${a.textLicenseURL ? ` (${a.textLicenseURL})` : ''}.`,
    `Version: ${a.catalogId} ${a.catalogVersion}${a.sourceVersion ? `, source version ${a.sourceVersion}` : ''}.`,
    a.changes ? `Changes: ${a.changes}` : 'Changes: none recorded.',
  ];
  lines.push(
    a.photo
      ? `Photo: ${a.photo.author}. Licence: ${a.photo.license}${a.photo.licenseURL ? ` (${a.photo.licenseURL})` : ''}.`
      : NO_PHOTO_CREDIT_TEXT,
  );
  return lines;
}
