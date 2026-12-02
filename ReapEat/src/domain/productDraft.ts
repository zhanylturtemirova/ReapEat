/**
 * Product_Draft rules for the manual add form (R21.4 to R21.6, R22.2, R22.4, R22.5).
 * Pure: no React, no storage. The form keeps raw text; this module decides what is
 * valid and builds the Ingredient. It never guesses a value (R21.5).
 */
import { DateType, Ingredient } from '../types';
import { isValidDate } from './nearDate';

/** A date typed as three text fields. */
export interface DateParts {
  day: string;
  month: string;
  year: string;
}

export interface ProductDraft {
  name: string;
  quantity: string;
  unit: string;
  dateType: DateType;
  expiry: DateParts;
  manufacture: DateParts;
}

export const EMPTY_DATE_PARTS: DateParts = { day: '', month: '', year: '' };

/** Documented defaults of the manual form: everything empty, unit empty, date type Unknown. */
export function emptyDraft(): ProductDraft {
  return {
    name: '',
    quantity: '',
    unit: '',
    dateType: 'unknown',
    expiry: { ...EMPTY_DATE_PARTS },
    manufacture: { ...EMPTY_DATE_PARTS },
  };
}

export const MIN_YEAR = 2000;
export const MAX_YEAR = 2100;

export type ParsedDate =
  | { status: 'empty' }
  | { status: 'invalid' }
  | { status: 'valid'; date: Date };

const DIGITS = /^\d+$/;

/**
 * empty: all three fields blank. valid: a real calendar day (no 31 Feb, four-digit year
 * between MIN_YEAR and MAX_YEAR). Anything else, including a partly filled date, is invalid.
 */
export function parseDateParts(parts: DateParts): ParsedDate {
  const day = parts.day.trim();
  const month = parts.month.trim();
  const year = parts.year.trim();
  if (day === '' && month === '' && year === '') {
    return { status: 'empty' };
  }
  if (!DIGITS.test(day) || !DIGITS.test(month) || !DIGITS.test(year)) {
    return { status: 'invalid' };
  }
  if (year.length !== 4) {
    return { status: 'invalid' };
  }
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (y < MIN_YEAR || y > MAX_YEAR || m < 1 || m > 12 || d < 1) {
    return { status: 'invalid' };
  }
  // Local noon is the storage convention; the round trip rejects 31 Feb and similar.
  const date = new Date(y, m - 1, d, 12, 0, 0);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return { status: 'invalid' };
  }
  return { status: 'valid', date };
}

/** A positive finite number. A comma is accepted as the decimal mark. Otherwise null. */
export function parseQuantity(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) {
    return null;
  }
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export interface DraftErrors {
  name?: string;
  quantity?: string;
  expiry?: string;
  manufacture?: string;
}

export interface DraftValidation {
  errors: DraftErrors;
  /** Save stays disabled while false. */
  canSave: boolean;
}

/**
 * Save needs: a name, a quantity above 0, a real Expiry_Date when the type is Use by or
 * Best before (R22.5), and a real Manufacture_Date if one was started.
 * `showEmptyErrors` is false while the user has not touched a field yet, so a fresh form
 * is disabled but not covered in red.
 */
export function validateDraft(
  draft: ProductDraft,
  showEmptyErrors = true,
): DraftValidation {
  const errors: DraftErrors = {};
  let canSave = true;

  if (draft.name.trim() === '') {
    canSave = false;
    if (showEmptyErrors) {
      errors.name = 'Enter a name.';
    }
  }

  if (parseQuantity(draft.quantity) === null) {
    canSave = false;
    if (showEmptyErrors || draft.quantity.trim() !== '') {
      errors.quantity = 'Enter a quantity above 0.';
    }
  }

  if (draft.dateType !== 'unknown') {
    const expiry = parseDateParts(draft.expiry);
    if (expiry.status !== 'valid') {
      canSave = false;
      if (showEmptyErrors || expiry.status === 'invalid') {
        errors.expiry =
          expiry.status === 'empty'
            ? 'Enter the date printed on the package.'
            : 'Enter a real date: day, month and a four-digit year.';
      }
    }
  }

  const manufacture = parseDateParts(draft.manufacture);
  if (manufacture.status === 'invalid') {
    canSave = false;
    errors.manufacture =
      'Enter a real date: day, month and a four-digit year, or clear it.';
  }

  return { errors, canSave };
}

/**
 * Builds the fields of exactly one Ingredient (the id comes from InventoryService.createNew),
 * or null when the draft is not valid.
 * Date type Unknown stores no expiry date even if one was typed before switching (R22.4).
 * A Manufacture_Date alone leaves the type Unknown and sets no expiry (R22.2, R22.3).
 */
export function buildIngredient(
  draft: ProductDraft,
): Omit<Ingredient, 'id'> | null {
  if (!validateDraft(draft).canSave) {
    return null;
  }
  const quantity = parseQuantity(draft.quantity) as number;
  const expiry = parseDateParts(draft.expiry);
  const manufacture = parseDateParts(draft.manufacture);
  const hasExpiry = draft.dateType !== 'unknown' && expiry.status === 'valid';
  return {
    name: draft.name.trim(),
    quantity,
    unit: draft.unit.trim(),
    dateType: hasExpiry ? draft.dateType : 'unknown',
    expiryDate: hasExpiry && expiry.status === 'valid' ? expiry.date : null,
    manufactureDate: manufacture.status === 'valid' ? manufacture.date : null,
    isSample: false,
  };
}

/** True when the user changed anything: used to decide whether leaving needs a confirmation. */
export function isDirty(draft: ProductDraft): boolean {
  const empty = emptyDraft();
  const same = (a: DateParts, b: DateParts) =>
    a.day === b.day && a.month === b.month && a.year === b.year;
  return !(
    draft.name === empty.name &&
    draft.quantity === empty.quantity &&
    draft.unit === empty.unit &&
    draft.dateType === empty.dateType &&
    same(draft.expiry, empty.expiry) &&
    same(draft.manufacture, empty.manufacture)
  );
}

// ─── Editing a saved lot (S05, R3.2, R3.3, R3.7) ───────────────────────────

const partsOf = (date: Date | null): DateParts =>
  isValidDate(date)
    ? {
        day: String(date.getDate()),
        month: String(date.getMonth() + 1),
        year: String(date.getFullYear()),
      }
    : { ...EMPTY_DATE_PARTS };

/**
 * The form draft of a saved lot, with exactly the saved values and nothing invented.
 * A lot whose type is Unknown shows no expiry date. The quantity is shown with at most
 * three decimals, so a stored 0.30000000000000004 reads "0.3".
 */
export function draftFromIngredient(lot: Ingredient): ProductDraft {
  const hasType = lot.dateType !== 'unknown';
  return {
    name: lot.name,
    quantity: String(Math.round(lot.quantity * 1000) / 1000),
    unit: lot.unit,
    dateType: lot.dateType,
    expiry: hasType ? partsOf(lot.expiryDate) : { ...EMPTY_DATE_PARTS },
    manufacture: partsOf(lot.manufactureDate),
  };
}

const sameParts = (a: DateParts, b: DateParts) =>
  a.day === b.day && a.month === b.month && a.year === b.year;

/** True when the two drafts differ in any field the user can edit. */
export function draftsDiffer(a: ProductDraft, b: ProductDraft): boolean {
  return !(
    a.name === b.name &&
    a.quantity === b.quantity &&
    a.unit === b.unit &&
    a.dateType === b.dateType &&
    sameParts(a.expiry, b.expiry) &&
    sameParts(a.manufacture, b.manufacture)
  );
}

/**
 * The lot to save for an edit: the SAME id, isSample false, the edited values. Null when the
 * draft is not valid. An untouched quantity text keeps the stored number exactly.
 */
export function buildEditedIngredient(
  original: Ingredient,
  draft: ProductDraft,
): Ingredient | null {
  const fields = buildIngredient(draft);
  if (fields === null) {
    return null;
  }
  const quantity =
    draft.quantity === draftFromIngredient(original).quantity
      ? original.quantity
      : fields.quantity;
  return { ...fields, quantity, id: original.id, isSample: false };
}
