/**
 * Pure shopping list (no React, no storage, no Debug imports). Builds one shopping list from ONE RecipeMatchResult of
 * the existing match() engine plus the stock it ran on. Nothing is stored. Used by the
 * recipe card, the recipe screen and (in Debug) the Shopping Call simulation's spoken answers.
 *
 * It reads match()'s own verdicts (line.state, result.shortfalls) and does not decide whether a
 * product is enough by itself. The stock figures are summed with the same helpers the engine uses
 * (availableLots, familyOf), so the dates and units rules are the engine's.
 *
 * Rules:
 *  - a required position that is 'missing' or 'short' goes to `toBuy`. The amount to buy is the
 *    engine's shortfall (needed - available) or, for a product that is not in stock at all, the
 *    recipe's own amount. If the recipe gives no usable amount the item is still listed, with
 *    `amountUnknown`, and no amount is invented.
 *  - a position the engine could not compare ('quantityNotVerified') goes to `toCheck` with the
 *    recipe's own measure. It is never listed as enough.
 *  - explicitly optional positions are kept apart and are never in `toBuy`.
 */
import { Ingredient, RecipeMatchResult } from '../types';
import { availableLots, familyOf, lineAmount } from './recipeMatching';
import { normalizeIngredientName } from './ingredientName';
import {
  matchGroups,
  optionalItemTexts,
  unverifiedReasonText,
} from './recipeResultText';
import { formatQuantity, USE_BY_PASSED_NOTE } from './nearDate';

export interface Amount {
  quantity: number;
  /** Base unit of the family: g, ml, pcs, or the recipe's own unit word. */
  unit: string;
}

export type PositionStatus =
  | 'enough'
  | 'short'
  | 'missing'
  | 'unverified'
  | 'pantry';

export interface ShoppingPosition {
  key: string;
  name: string;
  status: PositionStatus;
  /** True when the user selected this product for the search. */
  selected: boolean;
  /** The recipe's measure as written, e.g. "50 g". Empty when the recipe gives none. */
  recipeMeasure: string;
  /** Amount the recipe needs, summed per unit family (null when the recipe gives no usable amount). */
  need: Amount[];
  /** What the stock holds today (available lots only), per unit family. Empty when none. */
  have: Amount[];
  /** Confirmed amounts to buy. Empty for 'enough', 'unverified' and 'pantry'. */
  buy: Amount[];
  /** True for a missing product whose amount the recipe does not state. */
  amountUnknown: boolean;
  /** Why the engine could not compare ('unverified' only). */
  unverifiedReason: string | null;
  /** True when the product is in stock only as lots past their Use by date. */
  expiredOnly: boolean;
}

export interface ShoppingList {
  recipeId: string;
  recipeTitle: string;
  /** From match(): positions that are missing or short. */
  missingCount: number;
  /** Required positions, in recipe order. */
  positions: ShoppingPosition[];
  /** Explicit optional positions as text (not counted, never bought by this list). */
  optional: string[];
  /** Selected products the recipe uses and the stock has. */
  selectedUsed: string[];
  /** Required products that are enough at home and were not selected. */
  alreadyHave: string[];
  /** Positions to buy: short or missing. */
  toBuy: ShoppingPosition[];
  /** Positions whose quantity could not be compared. */
  toCheck: ShoppingPosition[];
}

const round = (n: number) => Math.round(n * 100) / 100;

const keyOf = (name: string) => normalizeIngredientName(name) || name.toLowerCase();

function sumByFamily(items: Array<{ quantity: number; unit: string }>): Amount[] {
  const map = new Map<string, Amount>();
  for (const it of items) {
    const f = familyOf(it.unit);
    const cur = map.get(f.key) ?? { quantity: 0, unit: f.baseUnit };
    cur.quantity += it.quantity * f.factor;
    map.set(f.key, cur);
  }
  return Array.from(map.values()).map(a => ({ quantity: round(a.quantity), unit: a.unit }));
}

export function buildShoppingList(
  result: RecipeMatchResult,
  inventory: readonly Ingredient[] = [],
  now: Date = new Date(),
): ShoppingList {
  const lots = availableLots([...inventory], now);
  const byKey = new Map<string, typeof result.lines>();
  for (const line of result.lines) {
    const k = keyOf(line.ingredient.name);
    byKey.set(k, [...(byKey.get(k) ?? []), line]);
  }

  const positions: ShoppingPosition[] = [];
  byKey.forEach((lines, key) => {
    if (lines.every(l => l.optional)) {
      return;
    }
    const name = lines[0].ingredient.name;
    const states = lines.map(l => l.state);
    let status: PositionStatus;
    if (states.includes('missing')) {
      status = 'missing';
    } else if (states.includes('short')) {
      status = 'short';
    } else if (states.every(s => s === 'pantry')) {
      status = 'pantry';
    } else if (states.includes('quantityNotVerified')) {
      status = 'unverified';
    } else {
      status = 'enough';
    }

    const amounts = lines
      .map(l => lineAmount(l.ingredient))
      .filter((a): a is { quantity: number; unit: string } => a !== null);
    let have = sumByFamily(lots.filter(l => keyOf(l.name) === key));
    if (have.length === 0 && status === 'short') {
      // No stock list given: the engine's own figure is the stock it compared.
      have = result.shortfalls
        .filter(s => keyOf(s.ingredientName) === key)
        .map(s => ({ quantity: round(s.available), unit: s.unit }));
    }
    const measures = lines
      .map(l => (l.ingredient.measureText ?? '').trim())
      .filter(m => m !== '');

    let buy: Amount[] = [];
    let amountUnknown = false;
    if (status === 'short') {
      buy = result.shortfalls
        .filter(s => keyOf(s.ingredientName) === key)
        .map(s => ({ quantity: round(s.needed - s.available), unit: s.unit }));
    } else if (status === 'missing') {
      buy = sumByFamily(amounts);
      amountUnknown = amounts.length < lines.length;
    }

    const unverifiedLine = lines.find(l => l.state === 'quantityNotVerified');
    positions.push({
      key,
      name,
      status,
      selected: lines.some(l => l.selected),
      recipeMeasure: measures.join(' + '),
      need: sumByFamily(amounts),
      have,
      buy,
      amountUnknown,
      unverifiedReason: unverifiedLine ? unverifiedReasonText(unverifiedLine) : null,
      expiredOnly: lines.some(l => l.onlyExpiredLots),
    });
  });

  return {
    recipeId: result.recipe.id,
    recipeTitle: result.recipe.title,
    missingCount: result.missingCount,
    positions,
    optional: optionalItemTexts(result),
    selectedUsed: positions
      .filter(p => p.selected && (p.status === 'enough' || p.status === 'short' || p.status === 'unverified'))
      .map(p => p.name),
    alreadyHave: positions.filter(p => p.status === 'enough' && !p.selected).map(p => p.name),
    toBuy: positions.filter(p => p.status === 'missing' || p.status === 'short'),
    toCheck: positions.filter(p => p.status === 'unverified'),
  };
}

// ─── Text, shared by the screen and by the spoken answers ──────────────────────────────

/** "10 g", "3 pcs". Used on screen. */
export function amountText(a: Amount): string {
  return formatQuantity(a.quantity, a.unit);
}

export function amountsText(list: Amount[]): string {
  return list.map(amountText).join(' + ');
}

/** One line of the visible list: "Butter: 10 g". */
export function buyLineText(p: ShoppingPosition): string {
  if (p.buy.length === 0) {
    return `${p.name}: amount not stated in the recipe`;
  }
  const extra = p.amountUnknown ? ' (+ more, amount not stated)' : '';
  return `${p.name}: ${amountsText(p.buy)}${extra}`;
}

/** One line of the "check" list: shows the recipe's own measure and says it needs checking. */
export function checkLineText(p: ShoppingPosition): string {
  const measure = p.recipeMeasure === '' ? 'no amount given' : p.recipeMeasure;
  const have = p.have.length > 0 ? `; at home: ${amountsText(p.have)}` : '';
  return `${p.name} (${measure}${have}): quantity needs checking${
    p.unverifiedReason ? ` (${p.unverifiedReason})` : ''
  }`;
}

// ─── Groups for the recipe card and the recipe screen ─────────────────────────────────

export interface ShoppingGroup {
  key: 'usesSelected' | 'alsoUses' | 'toBuy' | 'check' | 'optional';
  label: string;
  items: string[];
}

export const TO_BUY_LABEL = 'To buy';
export const CHECK_QUANTITY_LABEL = 'Check quantity';

/** One "To buy" entry: "Butter: 10 g" or, when some is at home, "Cheese: 30 g (have 20 g, need 50 g)". */
export function toBuyLineText(p: ShoppingPosition): string {
  const base = buyLineText(p);
  if (p.status === 'short' && p.have.length > 0 && p.need.length > 0) {
    return `${base} (have ${amountsText(p.have)}, need ${amountsText(p.need)})`;
  }
  if (p.expiredOnly) {
    return `${base} (your lot: ${USE_BY_PASSED_NOTE.toLowerCase()})`;
  }
  return base;
}

/**
 * The groups of a result for "Cook with this": Uses selected and Also uses from your fridge come
 * from matchGroups (the engine), To buy and Check quantity from the shopping list built from the
 * same result. Empty groups are left out. Optional products stay in their own group.
 */
export function shoppingGroups(
  result: RecipeMatchResult,
  inventory: readonly Ingredient[] = [],
  now: Date = new Date(),
): ShoppingGroup[] {
  const list = buildShoppingList(result, inventory, now);
  const base = matchGroups(result, 'search');
  const pick = (key: 'usesSelected' | 'alsoUses' | 'optional'): ShoppingGroup[] =>
    base
      .filter(g => g.key === key)
      .map(g => ({ key, label: g.label, items: g.items }));
  const toBuy: ShoppingGroup = {
    key: 'toBuy',
    label: TO_BUY_LABEL,
    items: list.toBuy.map(toBuyLineText),
  };
  const check: ShoppingGroup = {
    key: 'check',
    label: CHECK_QUANTITY_LABEL,
    items: list.toCheck.map(checkLineText),
  };
  return [
    ...pick('usesSelected'),
    ...pick('alsoUses'),
    toBuy,
    check,
    ...pick('optional'),
  ].filter(g => g.items.length > 0);
}
