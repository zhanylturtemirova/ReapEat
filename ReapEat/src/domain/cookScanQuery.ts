/**
 * Cook scan: turns a recognised draft into a matcher query (requirement 25). Pure: no React,
 * no native module, no storage.
 *
 * Name: the suggested name, or a name the user tapped on a chip. Never translated or
 * corrected here.
 * Date: used ONLY when the DateParser result is `ok` with exactly one reading and that reading
 * is not a manufacture date. An ambiguous or missing date is passed as "not read" (null):
 * the app never guesses between readings, and a manufacture date says nothing about the
 * stored Expiry_Date.
 */
import { RecognizedProductDraft } from '../types';
import { ProductMatchQuery } from './productMatcher';

/** The one scanned date that may be compared with a stored lot, or null (= not read). */
export function scannedDateOf(draft: RecognizedProductDraft): Date | null {
  const parse = draft.dateParse;
  if (parse.status !== 'ok') {
    return null;
  }
  const { date } = parse;
  if (date.kind === 'manufacture' || date.readings.length !== 1) {
    return null;
  }
  return date.readings[0].date;
}

/** The suggested name first, then the other candidates, without repeats (case-insensitive). */
export function nameOptionsOf(draft: RecognizedProductDraft): string[] {
  const seen: string[] = [];
  const out: string[] = [];
  const raw = [draft.name, ...draft.nameCandidates.map(c => c.text)];
  for (const text of raw) {
    const name = (text ?? '').trim();
    const key = name.toLowerCase();
    if (name.length > 0 && !seen.includes(key)) {
      seen.push(key);
      out.push(name);
    }
  }
  return out;
}

export function buildScanQuery(
  name: string,
  draft: RecognizedProductDraft,
): ProductMatchQuery {
  return { name, expiryDate: scannedDateOf(draft) };
}
