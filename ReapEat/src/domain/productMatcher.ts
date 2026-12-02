/**
 * ProductMatcher (task 39.1, requirement 25). Pure: no React, no native module, no storage.
 *
 * It READS the inventory it is given and returns a proposal. It has no write path and imports
 * no storage code (R25.6); `src/__tests__/scanGuard.test.ts` enforces both.
 *
 * Name rule (Q12 is still open, so this is the minimum): two names are the same product when,
 * after `productNameTokens` (lower case, accents folded, size tokens and punctuation dropped,
 * singular words), one of these holds:
 *   1. the token lists are equal,
 *   2. the token SETS are equal (word order differs), or
 *   3. every token of one name is a token of the other (whole-word containment). The shorter
 *      name must have at least 3 characters.
 * Not done on purpose: no edit distance or other fuzzy match, no translation, no compound-word
 * splitting. "Vollmilch" does not match "milk" and "Milch" does not match "Vollmilch".
 * A misread ("Kärtnermilch" for "Kärntnermilch") does not match. Substring containment is not
 * used because "ei" would match "reis".
 *
 * Result:
 *  - `none`: no candidate lot has a matching name.
 *  - `single`: exactly one lot matches. The caller shows it as a PROPOSAL and waits for a tap.
 *  - `multiple`: several lots match. Nothing is pre-selected. A lot whose stored date is the
 *    scanned calendar day comes first (`dateStatus: 'equal'`), then the rest by stored date,
 *    lots without a usable date last. The user still picks the exact lot (R25.3, R25.4).
 *
 * Candidates are saved (non-sample) lots with quantity above 0. An Expired_Use_By_Lot stays in
 * the list because the scanned package may be that expired product, but every result carries
 * `isExpiredUseBy` so the UI can say "Use by date has passed" and refuse to select it (R25.9).
 * A Passed_Best_Before_Lot is a normal candidate (R25.10).
 *
 * `dateStatus` compares calendar days, through `isSameCalendarDay` in nearDate.ts:
 *  - `notRead`: the scan produced no date (checked first, even when the stored date is unknown),
 *  - `storedUnknown`: the lot has no usable Expiry_Date,
 *  - `equal` / `differs`: both dates exist. `differs` opens the review of R25.8.
 */
import { Ingredient } from '../types';
import { productNameTokens } from './ingredientName';
import {
  getUsableDate,
  isExpiredUseBy,
  isSameCalendarDay,
  sortByDate,
} from './nearDate';

export type DateStatus = 'equal' | 'differs' | 'notRead' | 'storedUnknown';

export interface ProductMatchCandidate {
  lot: Ingredient;
  dateStatus: DateStatus;
  /** True for an Expired_Use_By_Lot: show "Use by date has passed", do not select. */
  isExpiredUseBy: boolean;
}

export type ProductMatchResult =
  | { status: 'none' }
  | {
      status: 'single';
      candidate: Ingredient;
      dateStatus: DateStatus;
      isExpiredUseBy: boolean;
    }
  | { status: 'multiple'; candidates: ProductMatchCandidate[] };

export interface ProductMatchQuery {
  name: string;
  expiryDate: Date | null;
}

export interface ProductMatcher {
  match(
    query: ProductMatchQuery,
    inventory: Ingredient[],
    now: Date,
  ): ProductMatchResult;
}

const MIN_CONTAINED_NAME_LENGTH = 3;

function isSubset(small: string[], large: string[]): boolean {
  return small.every(t => large.includes(t));
}

/** The name rule above, on two raw names. False when either name has no tokens. */
export function namesMatch(a: string, b: string): boolean {
  return tokensMatch(productNameTokens(a), productNameTokens(b));
}

function tokensMatch(ta: string[], tb: string[]): boolean {
  if (ta.length === 0 || tb.length === 0) {
    return false;
  }
  if (ta.join(' ') === tb.join(' ')) {
    return true;
  }
  const [small, large] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  if (!isSubset(small, large)) {
    return false;
  }
  // Equal token sets (any order) pass here too. A proper subset needs a name of some length.
  return small.join('').length >= MIN_CONTAINED_NAME_LENGTH;
}

function dateStatusOf(lot: Ingredient, scanned: Date | null): DateStatus {
  if (scanned === null) {
    return 'notRead';
  }
  const stored = getUsableDate(lot);
  if (stored === null) {
    return 'storedUnknown';
  }
  return isSameCalendarDay(stored, scanned) ? 'equal' : 'differs';
}

export function matchProduct(
  query: ProductMatchQuery,
  inventory: Ingredient[],
  now: Date,
): ProductMatchResult {
  const queryTokens = productNameTokens(query.name);
  if (queryTokens.length === 0) {
    return { status: 'none' };
  }
  const named = inventory.filter(
    lot =>
      !lot.isSample &&
      lot.quantity > 0 &&
      tokensMatch(queryTokens, productNameTokens(lot.name)),
  );
  const candidates: ProductMatchCandidate[] = sortByDate(named).map(lot => ({
    lot,
    dateStatus: dateStatusOf(lot, query.expiryDate),
    isExpiredUseBy: isExpiredUseBy(lot, now),
  }));
  if (candidates.length === 0) {
    return { status: 'none' };
  }
  if (candidates.length === 1) {
    const only = candidates[0];
    return {
      status: 'single',
      candidate: only.lot,
      dateStatus: only.dateStatus,
      isExpiredUseBy: only.isExpiredUseBy,
    };
  }
  // Stable partition: lots with the scanned date first, stored-date order kept inside each part.
  const equal = candidates.filter(c => c.dateStatus === 'equal');
  const rest = candidates.filter(c => c.dateStatus !== 'equal');
  return { status: 'multiple', candidates: [...equal, ...rest] };
}

export const productMatcher: ProductMatcher = { match: matchProduct };
