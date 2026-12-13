/**
 * Rules for the "Cook with this" action on a Fridge card. Pure. The date rules are the existing
 * ones (nearDate.ts): the action belongs to a highlighted product (the ghost: near date or a passed
 * date) that can still be cooked with, so a lot with an expired Use by date never gets it.
 */
import { Ingredient } from '../types';
import { isNearDate, isSelectableForCooking } from './nearDate';

/** A saved lot with stock that may be cooked with today (not an expired Use by lot). */
export function isCookableLot(
  lot: Ingredient | undefined | null,
  now: Date,
): lot is Ingredient {
  return (
    lot !== undefined &&
    lot !== null &&
    !lot.isSample &&
    lot.quantity > 0 &&
    isSelectableForCooking(lot, now)
  );
}

/** True when the Fridge card of this lot shows "Cook with this". */
export function canCookWith(lot: Ingredient, now: Date): boolean {
  return isCookableLot(lot, now) && isNearDate(lot, now);
}

export const COOK_WITH_LABEL = 'Cook with this';
export const COOK_WITH_GONE_TEXT =
  'That product can no longer be cooked with (used up or its Use by date has passed). Nothing was searched. Choose another product.';
