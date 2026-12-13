/**
 * RecipeMatchingService (task 14.3), pure: no React, no native modules, no network.
 * No portion scaling and no time filter: author decision 2026-11-26 (task 14.1 stays open).
 * Quantities are compared as written in the recipe; servings are not used.
 *
 * Order: build the available inventory, apply the allergy filter, evaluate every recipe line,
 * count missing positions, apply N, rank.
 *
 * Available inventory (R27): saved lots only (isSample false) with quantity > 0, minus every
 * Expired_Use_By_Lot (Date_Rules_Module). A Use by date equal to today stays. Passed Best before
 * and unknown-date lots stay. A product whose only lots are expired counts as missing.
 *
 * Missing count: the number of distinct recipe positions (one normalised name = one position)
 * that are missing or short. A shortfall of any size counts once (R5.7).
 *
 * Unverifiable quantity rule (R28.7, decision Q11 is a proposal until the author confirms):
 *  - product absent from the available inventory: missing, counted, and the line keeps its
 *    unknown quantity;
 *  - product present, recipe quantity unknown (free text) or in a unit that cannot be compared
 *    with the stock (g vs pcs, tbsp vs ml): the line is 'quantityNotVerified'. It is treated as
 *    available but flagged. It is never counted as missing and never counted as enough.
 *  - a position with one verified shortfall is missing even if another line is unverified.
 * Comparable families: g and kg, ml and l, counts (pcs). Every other unit compares only with
 * the same unit word.
 *
 * Duplicate recipe lines for one name (TheMealDB can repeat Parmesan) are one position: their
 * quantities are added inside one family before the stock check.
 */
import {
  CookPreferences,
  Ingredient,
  IngredientShortfall,
  MatchedLine,
  MatchLineState,
  Recipe,
  RecipeIngredient,
  RecipeMatchResult,
} from '../types';
import { isPantryStaple, normalizeIngredientName } from './ingredientName';
import { isCountableProduct } from './countableProducts';
import { normalizeUnit } from './measureParser';
import { isExpiredUseBy } from './nearDate';

export interface MatchOptions
  extends Pick<
    CookPreferences,
    'thresholdN' | 'pantryEnabled' | 'allergyFilter'
  > {
  /** Names of the products the user selected. They drive ranking only. */
  selectedNames?: string[];
}

export interface Family {
  key: string; // 'mass' | 'volume' | 'count' | 'unit:<word>'
  factor: number; // multiply to reach the base unit of the family
  baseUnit: string;
}

const EPS = 1e-9;

export function familyOf(rawUnit: string): Family {
  const unit = normalizeUnit(rawUnit);
  switch (unit) {
    case 'g':
      return { key: 'mass', factor: 1, baseUnit: 'g' };
    case 'kg':
      return { key: 'mass', factor: 1000, baseUnit: 'g' };
    case 'mg':
      return { key: 'mass', factor: 0.001, baseUnit: 'g' };
    // A pound is a unit of mass by definition (453.59237 g). Ounces are NOT converted: in recipes
    // "oz" can be a weight or a fluid ounce.
    case 'lb':
      return { key: 'mass', factor: 453.59237, baseUnit: 'g' };
    case 'ml':
      return { key: 'volume', factor: 1, baseUnit: 'ml' };
    case 'l':
      return { key: 'volume', factor: 1000, baseUnit: 'ml' };
    case 'pcs':
      return { key: 'count', factor: 1, baseUnit: 'pcs' };
    default:
      return { key: `unit:${unit}`, factor: 1, baseUnit: unit };
  }
}

/** The lots a recipe may use (R27.1, R27.3). Exposed so screens and tests share one rule. */
export function availableLots(
  inventory: Ingredient[],
  now: Date,
): Ingredient[] {
  return inventory.filter(
    lot => !lot.isSample && lot.quantity > 0 && !isExpiredUseBy(lot, now),
  );
}

function sumByFamily(
  lots: Ingredient[],
): Map<string, { total: number; baseUnit: string }> {
  const sums = new Map<string, { total: number; baseUnit: string }>();
  for (const lot of lots) {
    const f = familyOf(lot.unit);
    const cur = sums.get(f.key) ?? { total: 0, baseUnit: f.baseUnit };
    cur.total += lot.quantity * f.factor;
    sums.set(f.key, cur);
  }
  return sums;
}

function groupByName(items: Ingredient[]): Map<string, Ingredient[]> {
  const map = new Map<string, Ingredient[]>();
  for (const item of items) {
    const key = normalizeIngredientName(item.name);
    if (key === '') {
      continue;
    }
    map.set(key, [...(map.get(key) ?? []), item]);
  }
  return map;
}

function lowerSet(values: string[]): Set<string> {
  return new Set(values.map(v => normalizeIngredientName(v)).filter(v => v));
}

/** True when a known allergen of any ingredient is in the filter. Unknown never excludes (R6.4). */
export function hasFilteredAllergen(
  recipe: Recipe,
  allergyFilter: string[],
): boolean {
  const filter = lowerSet(allergyFilter);
  if (filter.size === 0) {
    return false;
  }
  return recipe.ingredients.some(
    ing =>
      ing.allergenStatus.type === 'known' &&
      ing.allergenStatus.allergens.some(a =>
        filter.has(normalizeIngredientName(a)),
      ),
  );
}

/**
 * The amount of a line that may be compared. A quantity with no unit is a bare number: pieces
 * only for a reviewed countable product (countableProducts.ts), else unknown (null).
 */
export function lineAmount(l: RecipeIngredient): { quantity: number; unit: string } | null {
  if (l.quantity === null) {
    return null;
  }
  if (l.unit.trim() === '') {
    return isCountableProduct(l.name) ? { quantity: l.quantity, unit: 'pcs' } : null;
  }
  return { quantity: l.quantity, unit: l.unit };
}

interface Evaluated {
  lines: MatchedLine[];
  missingCount: number;
  shortfalls: IngredientShortfall[];
  usedSelected: string[];
}

function evaluate(
  recipe: Recipe,
  stock: Map<string, Ingredient[]>,
  expiredNames: Set<string>,
  options: MatchOptions,
  selected: { raw: string; norm: string }[],
): Evaluated {
  // Positions in order of first appearance.
  const positions = new Map<string, RecipeIngredient[]>();
  for (const ing of recipe.ingredients) {
    const key = normalizeIngredientName(ing.name) || ing.name;
    positions.set(key, [...(positions.get(key) ?? []), ing]);
  }

  const states = new Map<RecipeIngredient, MatchLineState>();
  const expiredOnly = new Map<RecipeIngredient, boolean>();
  const selectedLine = new Set<RecipeIngredient>();
  const optionalLine = new Set<RecipeIngredient>();
  const unverified = new Map<RecipeIngredient, { reason: 'noQuantity' | 'unitNotComparable'; stockUnits?: string[] }>();
  const usedEquivalent = new Map<RecipeIngredient, { quantity: number; unit: string }>();
  const shortAlone = new Map<RecipeIngredient, boolean>();
  const shortfalls: IngredientShortfall[] = [];
  let missingCount = 0;
  const usedSelected: string[] = [];

  positions.forEach((lines, key) => {
    const lots = stock.get(key);
    const isStaple = options.pantryEnabled && isPantryStaple(lines[0].name);
    if (selected.some(s => s.norm === key)) {
      lines.forEach(l => selectedLine.add(l));
    }
    // A position is optional only when every one of its lines says so (DATA-06 follow-up).
    const isOptional = lines.every(l => l.optional === true);
    if (isOptional) {
      lines.forEach(l => optionalLine.add(l));
    }

    if (lots && selected.some(s => s.norm === key)) {
      for (const s of selected) {
        if (s.norm === key && !usedSelected.includes(s.raw)) {
          usedSelected.push(s.raw);
        }
      }
    }

    if (isStaple) {
      lines.forEach(l => states.set(l, 'pantry'));
      return;
    }
    if (!lots) {
      lines.forEach(l => {
        states.set(l, 'missing');
        expiredOnly.set(l, expiredNames.has(key));
      });
      if (!isOptional) {
        missingCount += 1;
      }
      return;
    }

    const have = sumByFamily(lots);
    // The amount compared for each line: the main measure when the stock has its kind, else the
    // first equivalent the source states whose kind the stock has. Never a density or spoon size.
    const chosen = new Map<RecipeIngredient, { quantity: number; unit: string; equivalent: boolean }>();
    for (const l of lines) {
      const amt = lineAmount(l);
      if (amt !== null && have.has(familyOf(amt.unit).key)) {
        chosen.set(l, { quantity: amt.quantity, unit: amt.unit, equivalent: false });
        continue;
      }
      const eq = (l.equivalents ?? []).find(e => have.has(familyOf(e.unit).key));
      if (eq) {
        chosen.set(l, { quantity: eq.quantity, unit: eq.unit, equivalent: true });
      }
    }
    // Needed per family, over the compared amounts.
    const need = new Map<string, { total: number; baseUnit: string; parts: number[] }>();
    chosen.forEach(m => {
      const f = familyOf(m.unit);
      const cur = need.get(f.key) ?? { total: 0, baseUnit: f.baseUnit, parts: [] };
      cur.total += m.quantity * f.factor;
      cur.parts.push(m.quantity * f.factor);
      need.set(f.key, cur);
    });

    let short = false;
    need.forEach((n, famKey) => {
      const h = have.get(famKey);
      if (h && n.total > h.total + EPS) {
        short = true;
        shortfalls.push({
          ingredientName: lines[0].name,
          needed: n.total,
          available: h.total,
          unit: n.baseUnit,
          ...(n.parts.length > 1 ? { parts: n.parts } : {}),
        });
      }
    });

    const stockUnits = Array.from(have.values()).map(h => h.baseUnit);
    for (const l of lines) {
      const m = chosen.get(l);
      if (!m) {
        states.set(l, 'quantityNotVerified');
        const noAmount = lineAmount(l) === null && (l.equivalents ?? []).length === 0;
        unverified.set(l, noAmount ? { reason: 'noQuantity' } : { reason: 'unitNotComparable', stockUnits });
        continue;
      }
      if (m.equivalent) {
        usedEquivalent.set(l, { quantity: m.quantity, unit: normalizeUnit(m.unit) });
      }
      const fam = familyOf(m.unit).key;
      {
        const n = need.get(fam);
        const h = have.get(fam);
        const lineShort = n && h ? n.total > h.total + EPS : false;
        states.set(l, lineShort ? 'short' : 'ok');
        if (lineShort && h) {
          // Short only together with the other lines of this product when its own amount fits.
          shortAlone.set(l, m.quantity * familyOf(m.unit).factor > h.total + EPS);
        }
      }
    }
    if (short && !isOptional) {
      missingCount += 1;
    }
  });

  return {
    lines: recipe.ingredients.map(ingredient => ({
      ingredient,
      state: states.get(ingredient) ?? 'ok',
      onlyExpiredLots: expiredOnly.get(ingredient) ?? false,
      selected: selectedLine.has(ingredient),
      ...(shortAlone.has(ingredient) ? { shortAlone: shortAlone.get(ingredient) } : {}),
      optional: optionalLine.has(ingredient),
      ...(unverified.has(ingredient)
        ? {
            unverifiedReason: unverified.get(ingredient)!.reason,
            ...(unverified.get(ingredient)!.stockUnits ? { stockUnits: unverified.get(ingredient)!.stockUnits } : {}),
          }
        : {}),
      ...(usedEquivalent.has(ingredient)
        ? { usedEquivalent: true, comparedWith: usedEquivalent.get(ingredient) }
        : {}),
    })),
    missingCount,
    shortfalls,
    usedSelected,
  };
}

/**
 * Returns the recipes that pass the allergy filter and have missingCount <= thresholdN,
 * ranked: more selected products used first, then lower missingCount, then input order.
 * Never relaxes the allergy filter or N. An empty result is an honest empty result.
 */
export function match(
  recipes: Recipe[],
  inventory: Ingredient[],
  options: MatchOptions,
  now: Date,
): RecipeMatchResult[] {
  const lots = availableLots(inventory, now);
  const stock = groupByName(lots);

  // Names whose saved lots exist only as Expired_Use_By_Lots (R27.5).
  const expiredNames = new Set<string>();
  groupByName(
    inventory.filter(
      lot => !lot.isSample && lot.quantity > 0 && isExpiredUseBy(lot, now),
    ),
  ).forEach((_v, k) => {
    if (!stock.has(k)) {
      expiredNames.add(k);
    }
  });

  const selected = (options.selectedNames ?? [])
    .map(raw => ({ raw, norm: normalizeIngredientName(raw) }))
    .filter(s => s.norm !== '');

  const results: RecipeMatchResult[] = [];
  for (const recipe of recipes) {
    if (hasFilteredAllergen(recipe, options.allergyFilter)) {
      continue;
    }
    const ev = evaluate(recipe, stock, expiredNames, options, selected);
    if (ev.missingCount > options.thresholdN) {
      continue;
    }
    results.push({
      recipe,
      lines: ev.lines,
      missingCount: ev.missingCount,
      shortfalls: ev.shortfalls,
      usedSelectedNames: ev.usedSelected,
      allergenIncomplete:
        recipe.ingredients.length === 0 ||
        recipe.ingredients.some(i => i.allergenStatus.type === 'unknown'),
    });
  }

  return results
    .map((r, index) => ({ r, index }))
    .sort(
      (a, b) =>
        b.r.usedSelectedNames.length - a.r.usedSelectedNames.length ||
        a.r.missingCount - b.r.missingCount ||
        a.index - b.index,
    )
    .map(x => x.r);
}
