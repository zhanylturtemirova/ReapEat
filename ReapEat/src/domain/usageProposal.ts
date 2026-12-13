/**
 * Confirm Usage (S10) proposal and validation, pure: no React, no storage, no network.
 *
 * S10 only PROPOSES. Nothing here changes stock. A suggested amount is prefilled only when
 * the recipe quantity was parsed AND is comparable with the lot's unit (g/kg, ml/l, counts,
 * or the same unit word), converted into the lot's own unit. Otherwise the amount stays empty
 * and the screen says "Enter the amount you used". No guessing, no servings, no scaling.
 *
 * Lots offered: saved lots with stock left that are not Expired_Use_By_Lots (availableLots).
 * With several lots of one product the earliest usable date is proposed first (sortByDate from
 * the Date_Rules_Module; no date comparison is written here). The user may change it.
 * Pantry staples (match state 'pantry') get no suggestion: they change only when the user
 * types an amount.
 */
import { Ingredient, MatchLineState, RecipeMatchResult } from '../types';
import { normalizeIngredientName } from './ingredientName';
import { dateLabel, formatQuantity, sortByDate } from './nearDate';
import { availableLots, familyOf, lineAmount } from './recipeMatching';

export interface UsageLotRow {
  lot: Ingredient;
  /** Suggested amount in the lot's own unit, or null when nothing can be suggested. */
  suggested: number | null;
}

export interface UsageLine {
  /** Normalised product name: one line per recipe position. */
  key: string;
  name: string;
  /** The recipe's measure texts as written, joined. May be ''. */
  measureText: string;
  state: MatchLineState;
  isPantry: boolean;
  lots: UsageLotRow[];
  /** True when no lot has a suggestion: the screen asks "Enter the amount you used". */
  needsAmount: boolean;
  /** True when the recipe needs more than the available lots hold. */
  stockShort: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Recipe lines that matched a saved, usable lot, as editable proposals. Missing lines are left out. */
export function buildUsageLines(
  result: RecipeMatchResult,
  inventory: readonly Ingredient[],
  now: Date,
): UsageLine[] {
  const usable = availableLots([...inventory], now);
  const groups = new Map<string, MatchedGroup>();
  for (const line of result.lines) {
    const key =
      normalizeIngredientName(line.ingredient.name) || line.ingredient.name;
    const g = groups.get(key) ?? { name: line.ingredient.name, lines: [] };
    g.lines.push(line);
    groups.set(key, g);
  }

  const out: UsageLine[] = [];
  groups.forEach((g, key) => {
    const lots = sortByDate(
      usable.filter(l => normalizeIngredientName(l.name) === key),
    );
    if (lots.length === 0) {
      return;
    }
    const isPantry = g.lines.some(l => l.state === 'pantry');

    // Recipe need per unit family, only from lines with a parsed quantity.
    const need = new Map<string, number>();
    for (const l of g.lines) {
      // A bare number counts as pieces only for a reviewed countable product (lineAmount).
      const amt = lineAmount(l.ingredient);
      const q = amt === null ? null : amt.quantity;
      if (amt === null || q === null || !(q > 0)) {
        continue;
      }
      const f = familyOf(amt.unit);
      need.set(f.key, (need.get(f.key) ?? 0) + q * f.factor);
    }

    const rows: UsageLotRow[] = lots.map(lot => ({ lot, suggested: null }));
    if (!isPantry) {
      for (const row of rows) {
        const f = familyOf(row.lot.unit);
        const remaining = need.get(f.key);
        if (remaining === undefined || remaining <= 0) {
          continue;
        }
        const takeBase = Math.min(remaining, row.lot.quantity * f.factor);
        const amount = Math.min(round2(takeBase / f.factor), row.lot.quantity);
        if (amount > 0) {
          row.suggested = amount;
          need.set(f.key, remaining - takeBase);
        }
      }
    }
    const leftover = Array.from(need.values()).some(v => v > 1e-9);
    out.push({
      key,
      name: g.name,
      measureText: g.lines
        .map(l => (l.ingredient.measureText ?? '').trim())
        .filter(t => t !== '')
        .join(', '),
      state: g.lines[0].state,
      isPantry,
      lots: rows,
      needsAmount: rows.every(r => r.suggested === null),
      stockShort: !isPantry && leftover && rows.some(r => r.suggested !== null),
    });
  });
  return out;
}

interface MatchedGroup {
  name: string;
  lines: RecipeMatchResult['lines'];
}

/** Starting text of every amount field: the suggestion, or '' (the user must enter it). */
export function initialAmountTexts(lines: UsageLine[]): Record<string, string> {
  const texts: Record<string, string> = {};
  for (const line of lines) {
    for (const row of line.lots) {
      texts[row.lot.id] = row.suggested === null ? '' : String(row.suggested);
    }
  }
  return texts;
}

/** Lines start checked, except pantry staples, which change only when the user adds an amount. */
export function initialChecked(lines: UsageLine[]): Record<string, boolean> {
  const checked: Record<string, boolean> = {};
  for (const line of lines) {
    checked[line.key] = true;
  }
  return checked;
}

export type AmountParse =
  | { kind: 'empty' }
  | { kind: 'ok'; value: number }
  | { kind: 'invalid' };

/** '' means no change. Accepts "12", "12.5", "12,5", ".5". Everything else is invalid. */
export function parseAmountText(text: string): AmountParse {
  const t = text.trim();
  if (t === '') {
    return { kind: 'empty' };
  }
  if (!/^(\d+([.,]\d+)?|[.,]\d+)$/.test(t)) {
    return { kind: 'invalid' };
  }
  const value = Number(t.replace(',', '.'));
  return Number.isFinite(value) ? { kind: 'ok', value } : { kind: 'invalid' };
}

export const AMOUNT_INVALID_TEXT = 'Enter a number, for example 50.';
export const amountTooMuchText = (lot: Ingredient) =>
  `You only have ${formatQuantity(lot.quantity, lot.unit)} in this lot.`;

export interface UsageChange {
  lotId: string;
  name: string;
  unit: string;
  dateText: string;
  amount: number;
  from: number;
  to: number;
}

export interface UsagePlan {
  changes: UsageChange[];
  /** lot id -> inline error text, for checked lines only. */
  errors: Record<string, string>;
  /** The exact argument for InventoryService.deduct: only amounts above 0. */
  amounts: Record<string, number>;
}

export function buildUsagePlan(
  lines: UsageLine[],
  texts: Record<string, string>,
  checked: Record<string, boolean>,
): UsagePlan {
  const changes: UsageChange[] = [];
  const errors: Record<string, string> = {};
  const amounts: Record<string, number> = {};
  for (const line of lines) {
    if (checked[line.key] !== true) {
      continue;
    }
    for (const { lot } of line.lots) {
      const parsed = parseAmountText(texts[lot.id] ?? '');
      if (parsed.kind === 'invalid') {
        errors[lot.id] = AMOUNT_INVALID_TEXT;
      } else if (parsed.kind === 'ok') {
        if (parsed.value > lot.quantity) {
          errors[lot.id] = amountTooMuchText(lot);
        } else if (parsed.value > 0) {
          amounts[lot.id] = parsed.value;
          changes.push({
            lotId: lot.id,
            name: lot.name,
            unit: lot.unit,
            dateText: dateLabel(lot),
            amount: parsed.value,
            from: lot.quantity,
            to: Math.round((lot.quantity - parsed.value) * 1e6) / 1e6,
          });
        }
      }
    }
  }
  return { changes, errors, amounts };
}

/** "Spinach (Use by 7 Nov): from 300 g to 200 g". */
export function changeSummaryText(c: UsageChange): string {
  return `${c.name} (${c.dateText}): from ${formatQuantity(
    c.from,
    c.unit,
  )} to ${formatQuantity(c.to, c.unit)}`;
}
