/**
 * Review state of one recognised product (S04, tasks 11.1, R2.2 to R2.8, R21.3 to R21.6,
 * R22.4, R22.5, R23.x). Pure: no React, no storage, no native module.
 *
 * It turns a `RecognizedProductDraft` into the string-based form draft (`ProductDraft` of
 * productDraft.ts) and tracks the one decision recognition cannot make: what a printed date is.
 *
 * NOTHING IS INVENTED. The form gets only what recognition returned. Date rules:
 *  - A date with a Use by / Best before keyword is prefilled with its type.
 *  - A manufacture-keyword date goes to Manufacture_Date only.
 *  - A FOUND date with no keyword ("27.03.2027") is NOT typed into the form. The user must
 *    say Use by, Best before, or "not an expiry date" (discard). Until then `canSaveReview`
 *    is false, so the date is never dropped and never typed silently (R22.4, R22.5).
 *  - An AMBIGUOUS result leaves Expiry_Date empty. Every reading is offered as a candidate; a
 *    candidate is applied only when the user taps it. A two-digit-year reading is a candidate,
 *    never prefilled. The user may also "type a date" or discard.
 */
import { DateType, RecognizedProductDraft } from '../types';
import { DateKind, formatCanonical } from './dateParser';
import {
  DateParts,
  EMPTY_DATE_PARTS,
  ProductDraft,
  emptyDraft,
  validateDraft,
} from './productDraft';

/** Below this the field gets the "Check this" marker (design.md S04). Advisory only. */
export const LOW_CONFIDENCE = 0.6;

export type DateChoice = 'useby' | 'bestbefore' | 'discard';

export interface DateCandidate {
  key: string;
  date: Date;
  /** "13 Dec 2026" */
  label: string;
  kind: DateKind;
}

export interface DateGroup {
  /** The date text as recognised, for example "13.12.26". */
  rawText: string;
  kind: DateKind;
  twoDigitYear: boolean;
  candidates: DateCandidate[];
}

export interface DateReview {
  mode: 'none' | 'found' | 'ambiguous';
  groups: DateGroup[];
  /** Why the parser would not choose (ambiguous only). */
  reasons: string[];
  selectedKey: string | null;
  choice: DateChoice | null;
  /** The user typed the date in the form himself (ambiguous only). */
  typedByUser: boolean;
  /** False while the user still has to decide. Save stays disabled. */
  resolved: boolean;
}

export interface ReviewState {
  form: ProductDraft;
  date: DateReview;
  /** "Check this" markers, cleared when the user edits the field. */
  uncertain: { name: boolean; quantity: boolean };
}

export function datePartsOf(date: Date): DateParts {
  return {
    day: String(date.getDate()).padStart(2, '0'),
    month: String(date.getMonth() + 1).padStart(2, '0'),
    year: String(date.getFullYear()),
  };
}

const NO_REVIEW: DateReview = {
  mode: 'none',
  groups: [],
  reasons: [],
  selectedKey: null,
  choice: null,
  typedByUser: false,
  resolved: true,
};

export function kindLabel(kind: DateKind): string {
  switch (kind) {
    case 'useby':
      return 'Use by';
    case 'bestbefore':
      return 'Best before';
    case 'manufacture':
      return 'Manufacture date';
    default:
      return 'Date type not printed';
  }
}

export function buildReview(rec: RecognizedProductDraft): ReviewState {
  const form = emptyDraft();
  if (rec.name !== null) {
    form.name = rec.name;
  }
  if (rec.quantity !== null) {
    form.quantity = String(rec.quantity);
    form.unit = rec.unit ?? '';
  }
  if (rec.manufactureDate) {
    form.manufacture = datePartsOf(rec.manufactureDate);
  }
  if (rec.expiryDate && rec.dateType !== 'unknown') {
    form.dateType = rec.dateType;
    form.expiry = datePartsOf(rec.expiryDate);
  }

  let date: DateReview = NO_REVIEW;
  if (rec.dateParse.status === 'ambiguous') {
    const groups: DateGroup[] = rec.dateParse.dates.map((d, gi) => ({
      rawText: d.rawText,
      kind: d.kind,
      twoDigitYear: d.twoDigitYear,
      candidates: d.readings.map((r, ri) => ({
        key: `${gi}-${ri}`,
        date: r.date,
        label: formatCanonical(r.date),
        kind: d.kind,
      })),
    }));
    date = {
      ...NO_REVIEW,
      mode: 'ambiguous',
      groups,
      reasons: [...rec.dateParse.reasons],
      resolved: false,
    };
  } else if (rec.foundDate && rec.foundDate.kind === 'unknown') {
    const candidate: DateCandidate = {
      key: '0-0',
      date: rec.foundDate.date,
      label: formatCanonical(rec.foundDate.date),
      kind: 'unknown',
    };
    date = {
      ...NO_REVIEW,
      mode: 'found',
      groups: [
        {
          rawText: rec.foundDate.rawText,
          kind: 'unknown',
          twoDigitYear: false,
          candidates: [candidate],
        },
      ],
      selectedKey: candidate.key,
      resolved: false,
    };
  }

  return {
    form,
    date,
    uncertain: {
      name: rec.name !== null && rec.nameConfidence < LOW_CONFIDENCE,
      quantity:
        rec.quantity !== null &&
        rec.quantityConfidence !== null &&
        rec.quantityConfidence < LOW_CONFIDENCE,
    },
  };
}

export function findCandidate(
  review: DateReview,
  key: string | null,
): DateCandidate | null {
  if (key === null) {
    return null;
  }
  for (const g of review.groups) {
    const c = g.candidates.find(x => x.key === key);
    if (c) {
      return c;
    }
  }
  return null;
}

/** The candidate that still needs a type from the user, or null. */
export function candidateNeedingType(state: ReviewState): DateCandidate | null {
  const c = findCandidate(state.date, state.date.selectedKey);
  return c && c.kind === 'unknown' && state.date.choice === null ? c : null;
}

/** The question shown for a date whose type is not printed. */
export function typeQuestion(state: ReviewState): string | null {
  const c = findCandidate(state.date, state.date.selectedKey);
  if (!c || c.kind !== 'unknown') {
    return null;
  }
  if (state.date.mode === 'found') {
    const raw = state.date.groups[0]?.rawText ?? c.label;
    return `We found ${raw}. Is this Use by or Best before?`;
  }
  return `You picked ${c.label}. Is this Use by or Best before?`;
}

function undoSelection(state: ReviewState): ProductDraft {
  const prev = findCandidate(state.date, state.date.selectedKey);
  let form = state.form;
  if (state.date.mode === 'ambiguous' && prev) {
    if (prev.kind === 'manufacture') {
      form = { ...form, manufacture: { ...EMPTY_DATE_PARTS } };
    } else if (state.date.choice !== 'discard' && !state.date.typedByUser) {
      form = {
        ...form,
        dateType: 'unknown',
        expiry: { ...EMPTY_DATE_PARTS },
      };
    }
  }
  return form;
}

/** The user tapped a date chip (ambiguous result). Applies only what the printed keyword says. */
export function selectCandidate(state: ReviewState, key: string): ReviewState {
  const c = findCandidate(state.date, key);
  if (!c || state.date.mode !== 'ambiguous') {
    return state;
  }
  let form = undoSelection(state);
  let resolved = false;
  if (c.kind === 'manufacture') {
    form = { ...form, manufacture: datePartsOf(c.date) };
    resolved = true;
  } else if (c.kind === 'useby' || c.kind === 'bestbefore') {
    form = { ...form, dateType: c.kind, expiry: datePartsOf(c.date) };
    resolved = true;
  }
  return {
    ...state,
    form,
    date: {
      ...state.date,
      selectedKey: key,
      choice: null,
      typedByUser: false,
      resolved,
    },
  };
}

/** The user answered "Use by / Best before / not an expiry date" for the selected date. */
export function chooseType(
  state: ReviewState,
  choice: DateChoice,
): ReviewState {
  const c = findCandidate(state.date, state.date.selectedKey);
  if (!c || c.kind !== 'unknown') {
    return state;
  }
  if (choice === 'discard') {
    return {
      ...state,
      form: {
        ...state.form,
        dateType: 'unknown',
        expiry: { ...EMPTY_DATE_PARTS },
      },
      date: { ...state.date, choice, resolved: true },
    };
  }
  const dateType: DateType = choice;
  return {
    ...state,
    form: { ...state.form, dateType, expiry: datePartsOf(c.date) },
    date: { ...state.date, choice, resolved: true },
  };
}

/** Ambiguous result: the user will type the date (and pick the type) in the form. */
export function typeDateMyself(state: ReviewState): ReviewState {
  if (state.date.mode !== 'ambiguous') {
    return state;
  }
  const form = undoSelection(state);
  return {
    ...state,
    form,
    date: {
      ...state.date,
      selectedKey: null,
      choice: null,
      typedByUser: true,
      resolved: true,
    },
  };
}

/** Ambiguous result: none of the readings is an expiry date. An explicit choice, not a drop. */
export function discardDates(state: ReviewState): ReviewState {
  if (state.date.mode !== 'ambiguous') {
    return state;
  }
  const form = undoSelection(state);
  return {
    ...state,
    form,
    date: {
      ...state.date,
      selectedKey: null,
      choice: 'discard',
      typedByUser: false,
      resolved: true,
    },
  };
}

/** The user edited the form. Edited fields lose their "Check this" marker. */
export function applyFormChange(
  state: ReviewState,
  next: ProductDraft,
): ReviewState {
  return {
    ...state,
    form: next,
    uncertain: {
      name: state.uncertain.name && next.name === state.form.name,
      quantity:
        state.uncertain.quantity &&
        next.quantity === state.form.quantity &&
        next.unit === state.form.unit,
    },
  };
}

export function chooseNameCandidate(
  state: ReviewState,
  name: string,
): ReviewState {
  return applyFormChange(state, { ...state.form, name });
}

export function chooseQuantityCandidate(
  state: ReviewState,
  quantity: number,
  unit: string,
): ReviewState {
  return applyFormChange(state, {
    ...state.form,
    quantity: String(quantity),
    unit,
  });
}

/** Save needs the form rules AND a decision about every date that was found. */
export function canSaveReview(state: ReviewState): boolean {
  return state.date.resolved && validateDraft(state.form).canSave;
}

/** True once the user changed anything compared with the state recognition produced. */
export function isReviewDirty(
  initial: ReviewState,
  current: ReviewState,
): boolean {
  return (
    JSON.stringify({ f: current.form, d: current.date }) !==
    JSON.stringify({ f: initial.form, d: initial.date })
  );
}
