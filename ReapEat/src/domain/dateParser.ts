/**
 * DateParser (task 38.1, requirement 23). Pure: no React, no native module, no storage, no network.
 *
 * Reads date text out of recognised label lines and NEVER chooses between readings.
 * The result is `none`, `ok` (exactly one valid reading with a four-digit year and nothing
 * else to confirm) or `ambiguous` (the user confirms or types a date).
 *
 * Rules implemented (each one has a test in `__tests__/dateParser.test.ts`):
 *
 *  R1  Numeric dates: three groups with the separators `.`, `/`, `-`, spaces or a mix.
 *      Day and month have 1 or 2 digits, the year has 2 or 4 digits. A four-digit year in
 *      front is read as year-month-day; otherwise day-month-year AND month-day-year are both
 *      tried (two-digit years only in these two orders, never year-first).
 *  R2  English month names (`27 Mar 2027`, `Mar 27 2027`, `27MAR2027`, `March 27, 2027`).
 *  R3  Valid readings only: month 1..12, real day of that month (leap years), year 2000..2100.
 *      An impossible date (31/02/2026, 13/13/2026) gives no reading and no candidate.
 *  R4  `ok` needs exactly one reading and a four-digit year. A two-digit year gives
 *      `twoDigitYear`, two readings give `multipleReadings`, several dates give `multipleDates`,
 *      month and year only gives `noDay` (readings stay EMPTY, no day is invented).
 *  R5  Month and year only (`05/2026`, `Mar 2026`) is accepted without a keyword only with a
 *      four-digit year and a `.`, `/` or `-` separator (or a month name). A two-digit year
 *      (`12.26`, `10.34`) or a space-only separator is accepted ONLY directly after a date
 *      keyword (`EXP 12.26`). Reason: `12.26` and `10.34` look exactly like a time or a batch
 *      fragment; without a keyword they are not read as dates. Same for three groups with a
 *      two-digit year and only spaces (`1 2 26`).
 *  R6  A candidate is never read inside a longer digit run or a word: it must not touch a
 *      letter or digit, and it must not continue with a separator and another digit.
 *      So `L260316`, `203056`, `12.2620356`, barcodes and `85/A/03624` give nothing.
 *      A date glued to a letter (`EXP12.05.2026`) is therefore not found (conservative).
 *  R7  Colons are not separators (`14:30`, `10:34` are times).
 *  R8  Lines are not stitched, with one exception: exactly three consecutive lines that
 *      each hold only a short number (1 to 4 digits, with an optional leading or trailing
 *      `.`, `/` or `-`), where at least one fragment carries a separator, the first two have
 *      1 or 2 digits and the third has four. A run of two, four or more lines is ignored
 *      (a stray fragment in between, as in `27`, `.03`, `8`, `2027`, breaks it). A stitched
 *      date is never `ok`: it gets the reason `unreadable` so the user confirms it.
 *  R9  Keywords come from the `DATE_KEYWORDS` table (English only for now). A keyword
 *      attaches to the first date after it on the same line; else to the first date on the
 *      next line; else to the closest earlier date on its own line that has no keyword yet.
 *      Two different kinds on one date give `unknown`. No keyword gives `unknown`.
 *  R10 Identical dates found twice (same readings) are one candidate. If both carry
 *      different known kinds (MFG and EXP on the same day) both stay.
 *  R11 `now` is accepted for the interface but unused. Past dates are NOT dropped: an old
 *      date is still a date, and the Date_Rules_Module decides what a passed date means.
 *
 * Dates are returned at local 12:00 (the storage convention of `toStoredDay`).
 *
 * Adding a language: add rows to `DATE_KEYWORDS` (and month names to `MONTH_NAMES`).
 * German keywords (MHD, mindestens haltbar bis, verbrauchen bis, hergestellt) are an open
 * author decision (Q3) and are deliberately NOT in the table.
 */

export type DateKind = 'useby' | 'bestbefore' | 'manufacture' | 'unknown';

export type AmbiguityReason =
  | 'multipleReadings'
  | 'twoDigitYear'
  | 'multipleDates'
  | 'noDay'
  | 'unreadable';

export interface DateReading {
  date: Date;
  order: 'DMY' | 'MDY' | 'YMD';
}

export interface ParsedDateText {
  /** The text exactly as recognised (the date part only, without the keyword). */
  rawText: string;
  kind: DateKind;
  /** Every valid calendar reading. Empty for month and year only. */
  readings: DateReading[];
  twoDigitYear: boolean;
}

export type DateParseResult =
  | { status: 'none' }
  | { status: 'ok'; date: ParsedDateText }
  | {
      status: 'ambiguous';
      reasons: AmbiguityReason[];
      dates: ParsedDateText[];
    };

export interface DateParser {
  parse(lines: string[], now: Date): DateParseResult;
}

export interface DateKeyword {
  /** Lower-case words. Spaces match any run of spaces and hyphens ("use by", "use-by"). */
  phrase: string;
  kind: Exclude<DateKind, 'unknown'>;
}

/** English keywords. To add a language, add rows here. */
export const DATE_KEYWORDS: readonly DateKeyword[] = [
  { phrase: 'use by', kind: 'useby' },
  { phrase: 'expiry', kind: 'useby' },
  { phrase: 'exp', kind: 'useby' },
  { phrase: 'best before end', kind: 'bestbefore' },
  { phrase: 'best before', kind: 'bestbefore' },
  { phrase: 'bbe', kind: 'bestbefore' },
  { phrase: 'bb', kind: 'bestbefore' },
  { phrase: 'mfg', kind: 'manufacture' },
  { phrase: 'mfd', kind: 'manufacture' },
  { phrase: 'manufactured', kind: 'manufacture' },
  { phrase: 'produced', kind: 'manufacture' },
  { phrase: 'prod', kind: 'manufacture' },
];

const MONTH_NAMES: ReadonlyArray<readonly [string, number]> = [
  ['january', 1],
  ['jan', 1],
  ['february', 2],
  ['feb', 2],
  ['march', 3],
  ['mar', 3],
  ['april', 4],
  ['apr', 4],
  ['may', 5],
  ['june', 6],
  ['jun', 6],
  ['july', 7],
  ['jul', 7],
  ['august', 8],
  ['aug', 8],
  ['september', 9],
  ['sept', 9],
  ['sep', 9],
  ['october', 10],
  ['oct', 10],
  ['november', 11],
  ['nov', 11],
  ['december', 12],
  ['dec', 12],
];

const MONTH_ABBREVIATIONS = [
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

const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

// ---------------------------------------------------------------------------------------
// Calendar helpers

function makeDate(year: number, month: number, day: number): Date | null {
  if (
    year < MIN_YEAR ||
    year > MAX_YEAR ||
    month < 1 ||
    month > 12 ||
    day < 1
  ) {
    return null;
  }
  const daysInMonth = new Date(year, month, 0).getDate();
  if (day > daysInMonth) {
    return null;
  }
  return new Date(year, month - 1, day, 12, 0, 0);
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function dmyAndMdyReadings(a: number, b: number, year: number): DateReading[] {
  const out: DateReading[] = [];
  const dmy = makeDate(year, b, a);
  if (dmy) {
    out.push({ date: dmy, order: 'DMY' });
  }
  const mdy = makeDate(year, a, b);
  if (mdy && !(dmy && dayKey(dmy) === dayKey(mdy))) {
    out.push({ date: mdy, order: 'MDY' });
  }
  return out;
}

/** "03 Apr 2026": two-digit day, English month abbreviation, four-digit year (local calendar day). */
export function formatCanonical(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  return `${day} ${
    MONTH_ABBREVIATIONS[date.getMonth()]
  } ${date.getFullYear()}`;
}

// ---------------------------------------------------------------------------------------
// Keywords

interface KeywordHit {
  line: number;
  start: number;
  end: number;
  kind: Exclude<DateKind, 'unknown'>;
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const KEYWORDS_BY_LENGTH = [...DATE_KEYWORDS].sort(
  (a, b) => b.phrase.length - a.phrase.length,
);

function buildKeywordRegex(): RegExp {
  const parts = KEYWORDS_BY_LENGTH.map(
    k => `(${escapeRegex(k.phrase).replace(/ /g, '[\\s-]*')})`,
  );
  return new RegExp(`(^|[^a-z])(?:${parts.join('|')})(?![a-z])`, 'gi');
}

const KEYWORD_REGEX = buildKeywordRegex();

function findKeywords(line: string, lineIndex: number): KeywordHit[] {
  const hits: KeywordHit[] = [];
  KEYWORD_REGEX.lastIndex = 0;
  let m = KEYWORD_REGEX.exec(line);
  while (m !== null) {
    for (let g = 2; g < m.length; g++) {
      const text = m[g];
      if (text !== undefined) {
        const start = m.index + m[1].length;
        hits.push({
          line: lineIndex,
          start,
          end: start + text.length,
          kind: KEYWORDS_BY_LENGTH[g - 2].kind,
        });
        break;
      }
    }
    m = KEYWORD_REGEX.exec(line);
  }
  return hits;
}

// ---------------------------------------------------------------------------------------
// Candidates

interface Found {
  line: number;
  start: number;
  end: number;
  rawText: string;
  readings: DateReading[];
  twoDigitYear: boolean;
  noDay: boolean;
  stitched: boolean;
  /** Identity of the date for duplicate removal. */
  signature: string;
  kinds: Array<Exclude<DateKind, 'unknown'>>;
}

const SEP = '(?:\\s*[./-]\\s*|\\s+)';
const RE_YMD = new RegExp(`(\\d{4})(${SEP})(\\d{1,2})(${SEP})(\\d{1,2})`, 'y');
const RE_DMY = new RegExp(
  `(\\d{1,2})(${SEP})(\\d{1,2})(${SEP})(\\d{4}|\\d{2})`,
  'y',
);
const RE_MY = new RegExp(`(\\d{1,2})(${SEP})(\\d{4}|\\d{2})`, 'y');

const MONTH_PATTERN = [...MONTH_NAMES]
  .sort((a, b) => b[0].length - a[0].length)
  .map(([name]) => name)
  .join('|');
const RE_NAMED_DMY = new RegExp(
  `(\\d{1,2})(?:st|nd|rd|th)?[\\s./-]*(${MONTH_PATTERN})\\.?[\\s./,-]*(\\d{4}|\\d{2})`,
  'iy',
);
const RE_NAMED_MDY = new RegExp(
  `(${MONTH_PATTERN})\\.?[\\s./-]*(\\d{1,2})(?:st|nd|rd|th)?[\\s,./-]+(\\d{4})`,
  'iy',
);
const RE_NAMED_MY = new RegExp(
  `(${MONTH_PATTERN})\\.?[\\s./,-]*(\\d{4}|\\d{2})`,
  'iy',
);

const DAY_BEFORE = /(?:^|[\s./-])\d{1,2}[\s./-]*$/;
const ALNUM = /[0-9A-Za-z\u00C0-\u024F]/;
const SEPARATOR_CHARS = /[./-]/;
const DIGIT = /\d/;

function monthNumber(name: string): number {
  const lower = name.toLowerCase();
  const hit = MONTH_NAMES.find(([n]) => n === lower);
  return hit ? hit[1] : 0;
}

function yearFromText(text: string): number {
  return text.length === 2 ? 2000 + Number(text) : Number(text);
}

function leftBoundaryOk(line: string, index: number): boolean {
  if (index === 0) {
    return true;
  }
  const prev = line.charAt(index - 1);
  if (ALNUM.test(prev)) {
    return false;
  }
  return !(SEPARATOR_CHARS.test(prev) && DIGIT.test(line.charAt(index - 2)));
}

function rightBoundaryOk(line: string, end: number): boolean {
  const next = line.charAt(end);
  if (next !== '' && ALNUM.test(next)) {
    return false;
  }
  return !(SEPARATOR_CHARS.test(next) && DIGIT.test(line.charAt(end + 1)));
}

function monthYearSignature(year: number, month: number): string {
  return `MY:${year}-${month}`;
}

function readingsSignature(readings: DateReading[]): string {
  return `D:${readings
    .map(r => dayKey(r.date))
    .sort()
    .join(',')}`;
}

interface Match {
  end: number;
  readings: DateReading[];
  twoDigitYear: boolean;
  noDay: boolean;
  needsKeyword: boolean;
  signature: string;
}

function dateMatch(
  end: number,
  readings: DateReading[],
  twoDigitYear: boolean,
  needsKeyword: boolean,
): Match | null {
  if (readings.length === 0) {
    return null;
  }
  return {
    end,
    readings,
    twoDigitYear,
    noDay: false,
    needsKeyword,
    signature: readingsSignature(readings),
  };
}

function monthYearMatch(
  end: number,
  month: number,
  yearText: string,
  needsKeyword: boolean,
): Match | null {
  const year = yearFromText(yearText);
  if (month < 1 || month > 12 || year < MIN_YEAR || year > MAX_YEAR) {
    return null;
  }
  return {
    end,
    readings: [],
    twoDigitYear: yearText.length === 2,
    noDay: true,
    needsKeyword: needsKeyword || yearText.length === 2,
    signature: monthYearSignature(year, month),
  };
}

function sticky(re: RegExp, line: string, index: number): RegExpExecArray | null {
  re.lastIndex = index;
  return re.exec(line);
}

/** Tries every format at `index`, most specific first. Returns every structurally valid match. */
function matchesAt(line: string, index: number): Match[] {
  const out: Array<Match | null> = [];
  let m = sticky(RE_NAMED_DMY, line, index);
  if (m) {
    const year = yearFromText(m[3]);
    const date = makeDate(year, monthNumber(m[2]), Number(m[1]));
    out.push(
      dateMatch(
        index + m[0].length,
        date ? [{ date, order: 'DMY' }] : [],
        m[3].length === 2,
        false,
      ),
    );
  }
  // A month name right after a one or two digit number is the tail of a day-month-year
  // that failed above (31 Feb 2026): do not read its "Feb 2026" part as a month and year.
  const dayBefore = DAY_BEFORE.test(line.slice(0, index));
  m = dayBefore ? null : sticky(RE_NAMED_MDY, line, index);
  if (m) {
    const date = makeDate(Number(m[3]), monthNumber(m[1]), Number(m[2]));
    out.push(
      dateMatch(
        index + m[0].length,
        date ? [{ date, order: 'MDY' }] : [],
        false,
        false,
      ),
    );
  }
  m = dayBefore ? null : sticky(RE_NAMED_MY, line, index);
  if (m) {
    out.push(
      monthYearMatch(index + m[0].length, monthNumber(m[1]), m[2], false),
    );
  }
  m = sticky(RE_YMD, line, index);
  if (m) {
    const date = makeDate(Number(m[1]), Number(m[3]), Number(m[5]));
    out.push(
      dateMatch(
        index + m[0].length,
        date ? [{ date, order: 'YMD' }] : [],
        false,
        false,
      ),
    );
  }
  m = sticky(RE_DMY, line, index);
  if (m) {
    const twoDigit = m[5].length === 2;
    const spacesOnly = !SEPARATOR_CHARS.test(m[2] + m[4]);
    out.push(
      dateMatch(
        index + m[0].length,
        dmyAndMdyReadings(Number(m[1]), Number(m[3]), yearFromText(m[5])),
        twoDigit,
        twoDigit && spacesOnly,
      ),
    );
  }
  m = sticky(RE_MY, line, index);
  if (m) {
    out.push(
      monthYearMatch(
        index + m[0].length,
        Number(m[1]),
        m[3],
        !SEPARATOR_CHARS.test(m[2]),
      ),
    );
  }
  return out.filter((x): x is Match => x !== null);
}

const KEYWORD_GAP = /^[\s:.=-]*$/;

function keywordDirectlyBefore(
  lines: string[],
  keywords: KeywordHit[],
  lineIndex: number,
  start: number,
): boolean {
  const line = lines[lineIndex];
  for (const k of keywords) {
    if (
      k.line === lineIndex &&
      k.end <= start &&
      KEYWORD_GAP.test(line.slice(k.end, start))
    ) {
      return true;
    }
  }
  if (lineIndex > 0 && line.slice(0, start).trim() === '') {
    const previous = lines[lineIndex - 1];
    for (const k of keywords) {
      if (k.line === lineIndex - 1 && KEYWORD_GAP.test(previous.slice(k.end))) {
        return true;
      }
    }
  }
  return false;
}

function scanLine(
  lines: string[],
  lineIndex: number,
  keywords: KeywordHit[],
): Found[] {
  const line = lines[lineIndex];
  const found: Found[] = [];
  let i = 0;
  while (i < line.length) {
    if (!ALNUM.test(line.charAt(i)) || !leftBoundaryOk(line, i)) {
      i += 1;
      continue;
    }
    const accepted = matchesAt(line, i).find(
      match =>
        rightBoundaryOk(line, match.end) &&
        (!match.needsKeyword ||
          keywordDirectlyBefore(lines, keywords, lineIndex, i)),
    );
    if (accepted) {
      found.push({
        line: lineIndex,
        start: i,
        end: accepted.end,
        rawText: line.slice(i, accepted.end),
        readings: accepted.readings,
        twoDigitYear: accepted.twoDigitYear,
        noDay: accepted.noDay,
        stitched: false,
        signature: accepted.signature,
        kinds: [],
      });
      i = accepted.end;
    } else {
      i += 1;
    }
  }
  return found;
}

const FRAGMENT_LINE = /^\s*[./-]?\s*\d{1,4}\s*[./-]?\s*$/;

/** R8: exactly three consecutive number-only lines that clearly read day, month, year. */
function stitchFragments(lines: string[]): Found[] {
  const found: Found[] = [];
  let i = 0;
  while (i < lines.length) {
    if (!FRAGMENT_LINE.test(lines[i])) {
      i += 1;
      continue;
    }
    let j = i;
    while (j < lines.length && FRAGMENT_LINE.test(lines[j])) {
      j += 1;
    }
    if (j - i === 3) {
      const parts = lines.slice(i, j);
      const digits = parts.map(p => (p.match(/\d+/) as RegExpMatchArray)[0]);
      const hasSeparator = parts.some(p => SEPARATOR_CHARS.test(p));
      if (
        hasSeparator &&
        digits[0].length <= 2 &&
        digits[1].length <= 2 &&
        digits[2].length === 4
      ) {
        const readings = dmyAndMdyReadings(
          Number(digits[0]),
          Number(digits[1]),
          Number(digits[2]),
        );
        if (readings.length > 0) {
          found.push({
            line: i,
            start: 0,
            end: lines[i].length,
            rawText: parts.map(p => p.trim()).join(' '),
            readings,
            twoDigitYear: false,
            noDay: false,
            stitched: true,
            signature: readingsSignature(readings),
            kinds: [],
          });
        }
      }
    }
    i = j;
  }
  return found;
}

function attachKeywords(found: Found[], keywords: KeywordHit[]): void {
  for (const k of keywords) {
    const sameLineAfter = found
      .filter(f => f.line === k.line && f.start >= k.end)
      .sort((a, b) => a.start - b.start)[0];
    const nextLine = found
      .filter(f => f.line === k.line + 1)
      .sort((a, b) => a.start - b.start)[0];
    const sameLineBefore = found
      .filter(f => f.line === k.line && f.end <= k.start && f.kinds.length === 0)
      .sort((a, b) => b.start - a.start)[0];
    const target = sameLineAfter ?? nextLine ?? sameLineBefore;
    if (target) {
      target.kinds.push(k.kind);
    }
  }
}

function kindOf(f: Found): DateKind {
  if (f.kinds.length === 0) {
    return 'unknown';
  }
  return f.kinds.every(k => k === f.kinds[0]) ? f.kinds[0] : 'unknown';
}

function removeDuplicates(found: Found[]): Found[] {
  const kept: Found[] = [];
  for (const f of found) {
    const twin = kept.find(
      e =>
        e.signature === f.signature &&
        e.twoDigitYear === f.twoDigitYear &&
        (kindOf(e) === kindOf(f) ||
          kindOf(e) === 'unknown' ||
          kindOf(f) === 'unknown'),
    );
    if (twin) {
      if (kindOf(twin) === 'unknown') {
        twin.kinds = f.kinds;
      }
    } else {
      kept.push(f);
    }
  }
  return kept;
}

function toParsed(f: Found): ParsedDateText {
  return {
    rawText: f.rawText,
    kind: kindOf(f),
    readings: f.readings,
    twoDigitYear: f.twoDigitYear,
  };
}

function reasonsOf(f: Found): AmbiguityReason[] {
  const reasons: AmbiguityReason[] = [];
  if (f.noDay) {
    reasons.push('noDay');
  }
  if (f.twoDigitYear) {
    reasons.push('twoDigitYear');
  }
  if (f.readings.length > 1) {
    reasons.push('multipleReadings');
  }
  if (f.stitched) {
    reasons.push('unreadable');
  }
  return reasons;
}

// R11: `_now` is deliberately unused. Past dates stay dates.
export function parseDates(lines: string[], _now: Date): DateParseResult {
  const keywords = lines.flatMap((line, index) => findKeywords(line, index));
  const found: Found[] = [
    ...lines.flatMap((_line, index) => scanLine(lines, index, keywords)),
    ...stitchFragments(lines),
  ].sort((a, b) => a.line - b.line || a.start - b.start);

  attachKeywords(found, keywords);
  const candidates = removeDuplicates(found);

  if (candidates.length === 0) {
    return { status: 'none' };
  }

  const reasons: AmbiguityReason[] = [];
  if (candidates.length > 1) {
    reasons.push('multipleDates');
  }
  for (const c of candidates) {
    for (const r of reasonsOf(c)) {
      if (!reasons.includes(r)) {
        reasons.push(r);
      }
    }
  }
  const dates = candidates.map(toParsed);
  if (reasons.length === 0) {
    return { status: 'ok', date: dates[0] };
  }
  return { status: 'ambiguous', reasons, dates };
}

export const dateParser: DateParser = { parse: parseDates };
