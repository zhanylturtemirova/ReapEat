/**
 * Builds a `RecognizedProductDraft` from recognised lines (task 10.1). Pure: no React, no native module.
 * The adapter in `src/integrations/recognition/` does the recognising; this file only decides
 * what the lines mean, so Jest can run it on recorded lines without any mock.
 *
 * NOTHING IS INVENTED. Every field the lines do not support stays null (R21.5).
 *
 * Name: only from the label photo. The chips are up to 4 single lines plus one joined title
 * block; the name field is prefilled only when ONE unit clearly dominates (see labelExtractor.ts).
 * Otherwise `name` stays null and the candidates are the user's choices.
 * Quantity: from both photos; set only when exactly one distinct quantity was read. Two
 * (for example "350 g e/330 ml") leave `quantity` null and stay in `quantityCandidates`.
 *
 * Dates: the date photo is parsed first. Only when it yields nothing is the label photo parsed
 * (a stamp can sit on the label face). The two photos are never joined into one text.
 *  - `ambiguous`: `expiryDate`, `manufactureDate` and `foundDate` stay null; `dateParse` carries
 *    every reading for the form. The parser never chooses.
 *  - `ok` with a 'manufacture' keyword: `manufactureDate` only.
 *  - `ok` with an English Use by / Best before keyword: `expiryDate`, `dateType` and `foundDate`.
 *  - `ok` without a keyword: `foundDate` with kind 'unknown'; `dateType` stays 'unknown' and
 *    `expiryDate` stays null. R22.5 allows an expiry date only together with a type, and
 *    R22.4 stores no date for type Unknown, so the review form must make the user pick the type
 *    (this makes the found date the Expiry_Date) or discard the date explicitly.
 *  - `none`: all null.
 */
import { RecognizedProductDraft, DateType } from '../types';
import { DateParseResult, dateParser } from './dateParser';
import {
  LabelLine,
  extractNames,
  extractQuantityCandidates,
  mergeQuantityCandidates,
} from './labelExtractor';

export interface RecognizedDraftInput {
  labelPhotoUri: string;
  labelLines: LabelLine[];
  /** null when the user took no date photo. */
  dateLines: LabelLine[] | null;
  now: Date;
}

type DateFields = Pick<
  RecognizedProductDraft,
  'dateType' | 'expiryDate' | 'manufactureDate' | 'foundDate'
>;

const NO_DATE_FIELDS: DateFields = {
  dateType: 'unknown',
  expiryDate: null,
  manufactureDate: null,
  foundDate: null,
};

function texts(lines: LabelLine[]): string[] {
  return lines.map(l => l.text);
}

function datesFrom(result: DateParseResult): DateFields {
  if (result.status !== 'ok') {
    return NO_DATE_FIELDS;
  }
  const { date } = result;
  const reading = date.readings[0];
  if (!reading || date.readings.length !== 1) {
    return NO_DATE_FIELDS;
  }
  if (date.kind === 'manufacture') {
    return { ...NO_DATE_FIELDS, manufactureDate: reading.date };
  }
  const kind: DateType = date.kind;
  const foundDate = { date: reading.date, rawText: date.rawText, kind };
  if (kind === 'unknown') {
    return { ...NO_DATE_FIELDS, foundDate };
  }
  return {
    dateType: kind,
    expiryDate: reading.date,
    manufactureDate: null,
    foundDate,
  };
}

export function buildRecognizedDraft(
  input: RecognizedDraftInput,
): RecognizedProductDraft {
  const { labelLines, dateLines, now } = input;

  const { candidates: nameCandidates, suggestion: top } =
    extractNames(labelLines);

  const quantityCandidates = mergeQuantityCandidates([
    ...extractQuantityCandidates(labelLines),
    ...extractQuantityCandidates(dateLines ?? []),
  ]);
  const onlyQuantity =
    quantityCandidates.length === 1 ? quantityCandidates[0] : null;

  let dateParse: DateParseResult = { status: 'none' };
  if (dateLines !== null) {
    dateParse = dateParser.parse(texts(dateLines), now);
  }
  if (dateParse.status === 'none') {
    dateParse = dateParser.parse(texts(labelLines), now);
  }

  return {
    photoUri: input.labelPhotoUri,
    name: top ? top.text : null,
    nameConfidence: top ? top.confidence : 0,
    nameCandidates,
    quantity: onlyQuantity ? onlyQuantity.quantity : null,
    unit: onlyQuantity ? onlyQuantity.unit : null,
    quantityConfidence: onlyQuantity ? onlyQuantity.confidence : null,
    quantityCandidates,
    ...datesFrom(dateParse),
    dateParse,
    rawLines: [...texts(labelLines), ...texts(dateLines ?? [])],
  };
}
