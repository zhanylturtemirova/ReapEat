/**
 * Date_Rules_Module: the single source of every date decision (no React, no native modules).
 * Inputs are `Pick<Ingredient, 'expiryDate' | 'dateType'>`; manufactureDate is deliberately
 * not part of the type, so no rule can read it (R22.3).
 * Thresholds: Use by within 2 days, Best before within 3 days (requirement B7).
 * A date that has already passed also counts as "near": the ghost stays, and the
 * card shows the visible text "Date has passed" (author decision 2026-11-19). The
 * text states a fact only; it never says the food is spoiled or unsafe.
 */
import { Ingredient } from '../types';

export const DATE_PASSED_NOTE = 'Date has passed';

export const USE_BY_PASSED_NOTE = 'Use by date has passed';
export const BEST_BEFORE_PASSED_NOTE =
  'Best before date has passed. Check the product yourself.';

export const NEAR_DATE_THRESHOLD_DAYS = { useby: 2, bestbefore: 3 } as const;

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const MS_PER_DAY = 86400000;

type DateFields = Pick<Ingredient, 'expiryDate' | 'dateType'>;

function startOfLocalDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** True when both dates fall on the same local calendar day (time of day ignored). */
export function isSameCalendarDay(a: Date, b: Date): boolean {
  return startOfLocalDay(a) === startOfLocalDay(b);
}

/** The date is usable only if the type is known and the date parses. */
export function getUsableDate(item: DateFields): Date | null {
  if (item.dateType === 'unknown') {
    return null;
  }
  const date = item.expiryDate;
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

/** Whole calendar days from `now` to `date` (negative if the date has passed). */
export function daysUntil(date: Date, now: Date): number {
  return Math.round(
    (startOfLocalDay(date) - startOfLocalDay(now)) / MS_PER_DAY,
  );
}

export function isPastDate(item: DateFields, now: Date): boolean {
  return getExpiryState(item, now) === 'passed';
}

/** Ghost shown: near or passed (R4.7). */
export function isNearDate(item: DateFields, now: Date): boolean {
  const state = getExpiryState(item, now);
  return state === 'near' || state === 'passed';
}

export type ExpiryState = 'none' | 'ok' | 'near' | 'passed';

/** none: no usable date. passed: calendar day before today. near: within the threshold. */
export function getExpiryState(item: DateFields, now: Date): ExpiryState {
  const date = getUsableDate(item);
  if (date === null || item.dateType === 'unknown') {
    return 'none';
  }
  const days = daysUntil(date, now);
  if (days < 0) {
    return 'passed';
  }
  return days <= NEAR_DATE_THRESHOLD_DAYS[item.dateType] ? 'near' : 'ok';
}

export function isExpiredUseBy(item: DateFields, now: Date): boolean {
  return item.dateType === 'useby' && getExpiryState(item, now) === 'passed';
}

export function isPassedBestBefore(item: DateFields, now: Date): boolean {
  return (
    item.dateType === 'bestbefore' && getExpiryState(item, now) === 'passed'
  );
}

/** False only for an expired Use by lot. A Use by date equal to today is selectable. */
export function isSelectableForCooking(item: DateFields, now: Date): boolean {
  return !isExpiredUseBy(item, now);
}

/** Warning text for a passed date, or null. Plain facts only (R27.4). */
export function passedNote(item: DateFields, now: Date): string | null {
  if (isExpiredUseBy(item, now)) {
    return USE_BY_PASSED_NOTE;
  }
  if (isPassedBestBefore(item, now)) {
    return BEST_BEFORE_PASSED_NOTE;
  }
  return null;
}

/** Local calendar day at 12:00 local time: the storage convention for dates (Q5). */
export function toStoredDay(date: Date): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    12,
    0,
    0,
  );
}

/** Unix seconds of the stored day (local 12:00), or null for a missing or invalid date. */
export function toStoredSeconds(date: Date | null): number | null {
  return isValidDate(date)
    ? Math.floor(toStoredDay(date).getTime() / 1000)
    : null;
}

/** Reads stored Unix seconds back as the local calendar day at 12:00. */
export function fromStoredSeconds(seconds: number | null): Date | null {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return null;
  }
  return toStoredDay(new Date(seconds * 1000));
}

/** Unix seconds of an instant (for example "saved at"). Not a date rule input. */
export function toUnixSeconds(instant: Date): number {
  return Math.floor(instant.getTime() / 1000);
}

/** The instant for stored Unix seconds. */
export function fromUnixSeconds(seconds: number): Date {
  return new Date(seconds * 1000);
}

export function isValidDate(date: unknown): date is Date {
  return date instanceof Date && !Number.isNaN(date.getTime());
}

export function formatShortDate(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "7 Nov 2026". Used where two dates must be told apart (the date review of R25.8). */
export function formatLongDate(date: Date): string {
  return `${formatShortDate(date)} ${date.getFullYear()}`;
}

/** "Use by 7 Nov", "Best before 14 Nov" or "Date not set". Never invents a date. */
export function dateLabel(item: DateFields): string {
  const date = getUsableDate(item);
  if (date === null || item.dateType === 'unknown') {
    return 'Date not set';
  }
  const prefix = item.dateType === 'useby' ? 'Use by' : 'Best before';
  return `${prefix} ${formatShortDate(date)}`;
}

export function formatQuantity(quantity: number, unit: string): string {
  const rounded = Math.round(quantity * 100) / 100;
  return `${rounded} ${unit}`.trim();
}

/** Dated items first, soonest first. Items without a usable date keep their order at the end. */
export function sortByDate(items: Ingredient[]): Ingredient[] {
  const dated: Ingredient[] = [];
  const undated: Ingredient[] = [];
  for (const item of items) {
    (getUsableDate(item) ? dated : undated).push(item);
  }
  dated.sort(
    (a, b) =>
      (getUsableDate(a) as Date).getTime() -
      (getUsableDate(b) as Date).getTime(),
  );
  return [...dated, ...undated];
}
