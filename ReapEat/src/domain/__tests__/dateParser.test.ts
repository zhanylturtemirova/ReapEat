/**
 * Example-based tests for the DateParser (task 38.1, and 38.2/38.3 as examples only:
 * `fast-check` is not installed, so Properties 17 and 18 are covered by loops over
 * explicit inputs, not by 100 random iterations).
 *
 * Evidence: Jest on recorded real OCR lines (Mac Apple Vision output, see the fixture
 * provenance). Not the simulator, not a physical iPhone.
 */
import {
  DATE_KEYWORDS,
  dateParser,
  formatCanonical,
  parseDates,
  type DateParseResult,
  type ParsedDateText,
} from '../dateParser';
import ocrFixture from './fixtures/ocr-date-lines.json';

const NOW = new Date(2026, 10, 30, 12, 0, 0);

function parse(...lines: string[]): DateParseResult {
  return dateParser.parse(lines, NOW);
}

function ymd(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

function readings(p: ParsedDateText): string[] {
  return p.readings.map(r => `${ymd(r.date)} ${r.order}`);
}

function onlyDate(result: DateParseResult): ParsedDateText {
  if (result.status === 'ok') {
    return result.date;
  }
  if (result.status === 'ambiguous' && result.dates.length === 1) {
    return result.dates[0];
  }
  throw new Error(`expected exactly one date, got ${JSON.stringify(result)}`);
}

describe('formatCanonical', () => {
  it('formats with a two-digit day and an English month', () => {
    expect(formatCanonical(new Date(2026, 3, 3))).toBe('03 Apr 2026');
    expect(formatCanonical(new Date(2000, 0, 1))).toBe('01 Jan 2000');
    expect(formatCanonical(new Date(2099, 11, 31))).toBe('31 Dec 2099');
  });
});

describe('task 38.2 examples', () => {
  it('"03/04/26" has two readings, a two-digit year and two reasons', () => {
    const r = parse('03/04/26');
    expect(r.status).toBe('ambiguous');
    if (r.status !== 'ambiguous') {
      return;
    }
    expect(r.reasons).toEqual(
      expect.arrayContaining(['twoDigitYear', 'multipleReadings']),
    );
    expect(r.dates).toHaveLength(1);
    expect(r.dates[0].rawText).toBe('03/04/26');
    expect(r.dates[0].twoDigitYear).toBe(true);
    expect(readings(r.dates[0])).toEqual([
      '2026-04-03 DMY',
      '2026-03-04 MDY',
    ]);
  });

  it('"31/02/2026" gives none', () => {
    expect(parse('31/02/2026')).toEqual({ status: 'none' });
  });

  it('"BEST BEFORE 12 MAY 2026" is ok with kind bestbefore', () => {
    const r = parse('BEST BEFORE 12 MAY 2026');
    expect(r.status).toBe('ok');
    const d = onlyDate(r);
    expect(d.kind).toBe('bestbefore');
    expect(d.rawText).toBe('12 MAY 2026');
    expect(readings(d)).toEqual(['2026-05-12 DMY']);
  });

  it('"MFG 01/03/2026 EXP 01/09/2026" gives two dates and multipleDates', () => {
    const r = parse('MFG 01/03/2026 EXP 01/09/2026');
    expect(r.status).toBe('ambiguous');
    if (r.status !== 'ambiguous') {
      return;
    }
    expect(r.reasons).toContain('multipleDates');
    expect(r.dates.map(d => d.kind)).toEqual(['manufacture', 'useby']);
    expect(r.dates.map(d => d.rawText)).toEqual(['01/03/2026', '01/09/2026']);
  });

  it('unambiguous manufacture and expiry give exactly multipleDates', () => {
    const r = parse('MFG 15/03/2026 EXP 15/09/2026');
    expect(r).toMatchObject({
      status: 'ambiguous',
      reasons: ['multipleDates'],
    });
  });
});

describe('accepted formats', () => {
  it.each([
    ['27.03.2027', '2027-03-27 DMY'],
    ['27/03/2027', '2027-03-27 DMY'],
    ['27-03-2027', '2027-03-27 DMY'],
    ['27 03 2027', '2027-03-27 DMY'],
    ['29 10 2028', '2028-10-29 DMY'],
    ['27-03.2027', '2027-03-27 DMY'],
    ['27 . 03 . 2027', '2027-03-27 DMY'],
    ['3.7.2027', null],
    ['2027-03-27', '2027-03-27 YMD'],
    ['2027/03/27', '2027-03-27 YMD'],
    ['2027.03.27', '2027-03-27 YMD'],
    ['2027 03 27', '2027-03-27 YMD'],
    ['05/05/2026', '2026-05-05 DMY'],
    ['12/25/2026', '2026-12-25 MDY'],
    ['27 Mar 2027', '2027-03-27 DMY'],
    ['27 MARCH 2027', '2027-03-27 DMY'],
    ['27MAR2027', '2027-03-27 DMY'],
    ['27-Mar-2027', '2027-03-27 DMY'],
    ['27th March 2027', '2027-03-27 DMY'],
    ['Mar 27 2027', '2027-03-27 MDY'],
    ['March 27, 2027', '2027-03-27 MDY'],
    ['Sept 1 2027', '2027-09-01 MDY'],
  ])('%s', (text, expected) => {
    const r = parse(text);
    if (expected === null) {
      // 3.7.2027 can be 3 July or 7 March: two readings, not ok.
      expect(r.status).toBe('ambiguous');
      return;
    }
    expect(r.status).toBe('ok');
    const d = onlyDate(r);
    expect(readings(d)).toEqual([expected]);
    expect(d.rawText).toBe(text);
    expect(d.twoDigitYear).toBe(false);
  });

  it('finds a date inside surrounding text and keeps only the date as raw text', () => {
    const r = parse('29 10 2028 LR302');
    expect(r.status).toBe('ok');
    expect(onlyDate(r).rawText).toBe('29 10 2028');
    const r2 = parse('L6258B11 27.03.2027 14:30');
    expect(r2.status).toBe('ok');
    expect(onlyDate(r2).rawText).toBe('27.03.2027');
  });

  it('trims nothing inside the raw text and ignores surrounding spaces', () => {
    const r = parse('   13.12.26   ');
    expect(onlyDate(r).rawText).toBe('13.12.26');
  });

  it('accepts mixed separators with a two-digit year and stays ambiguous', () => {
    const r = parse('13-12.26 653052');
    expect(r.status).toBe('ambiguous');
    expect(onlyDate(r).rawText).toBe('13-12.26');
    expect(readings(onlyDate(r))).toEqual(['2026-12-13 DMY']);
  });
});

describe('ambiguity is never resolved silently (Property 17 examples)', () => {
  it('two readings with a four-digit year: multipleReadings, both listed', () => {
    const r = parse('03/04/2027');
    expect(r).toMatchObject({
      status: 'ambiguous',
      reasons: ['multipleReadings'],
    });
    expect(readings(onlyDate(r))).toEqual([
      '2027-04-03 DMY',
      '2027-03-04 MDY',
    ]);
  });

  it('a two-digit year with one valid order is ambiguous (twoDigitYear only)', () => {
    const r = parse('13.12.26');
    expect(r).toMatchObject({
      status: 'ambiguous',
      reasons: ['twoDigitYear'],
    });
    expect(readings(onlyDate(r))).toEqual(['2026-12-13 DMY']);
  });

  it('every dd.mm.yy of 2026 is ambiguous, never ok', () => {
    for (let month = 0; month < 12; month++) {
      const last = new Date(2026, month + 1, 0).getDate();
      for (let day = 1; day <= last; day++) {
        const text = `${String(day).padStart(2, '0')}.${String(
          month + 1,
        ).padStart(2, '0')}.26`;
        const r = parse(text);
        expect(r.status).toBe('ambiguous');
      }
    }
  });

  it('every dd/mm/yyyy with day and month both 1..12 and different is ambiguous with two readings', () => {
    for (let a = 1; a <= 12; a++) {
      for (let b = 1; b <= 12; b++) {
        const text = `${String(a).padStart(2, '0')}/${String(b).padStart(
          2,
          '0',
        )}/2026`;
        const r = parse(text);
        if (a === b) {
          expect(r.status).toBe('ok');
        } else {
          expect(r.status).toBe('ambiguous');
          expect(onlyDate(r).readings).toHaveLength(2);
        }
      }
    }
  });

  it('month and year only: noDay, no day is invented', () => {
    for (const text of ['05/2026', '05.2026', '5-2026', 'Mar 2026', 'MARCH 2026']) {
      const r = parse(text);
      expect(r).toMatchObject({ status: 'ambiguous', reasons: ['noDay'] });
      expect(onlyDate(r).readings).toEqual([]);
      expect(onlyDate(r).twoDigitYear).toBe(false);
    }
  });

  it('month and two-digit year is read only directly after a keyword', () => {
    expect(parse('12.26')).toEqual({ status: 'none' });
    expect(parse('10.34')).toEqual({ status: 'none' });
    expect(parse('12/26')).toEqual({ status: 'none' });
    expect(parse('12 2026')).toEqual({ status: 'none' });
    const r = parse('EXP 12.26');
    expect(r).toMatchObject({ status: 'ambiguous' });
    if (r.status === 'ambiguous') {
      expect(r.reasons).toEqual(['noDay', 'twoDigitYear']);
    }
    expect(onlyDate(r).readings).toEqual([]);
    expect(onlyDate(r).kind).toBe('useby');
    expect(onlyDate(parse('BEST BEFORE 12 2026')).readings).toEqual([]);
  });

  it('a damaged line with the day lost is none, never a date', () => {
    expect(parse('12.26 203056')).toEqual({ status: 'none' });
    expect(parse('12.2620356')).toEqual({ status: 'none' });
  });

  it('impossible dates give no reading', () => {
    for (const text of [
      '31/02/2026',
      '13/13/2026',
      '29/02/2026',
      '29/02/2100',
      '31/04/2026',
      '00/05/2026',
      '32/01/2026',
      '2026-02-30',
      '31 Feb 2026',
      '30 Feb 2024',
    ]) {
      expect(parse(text)).toEqual({ status: 'none' });
    }
  });

  it('accepts leap days and the year bounds, rejects years outside 2000 to 2100', () => {
    expect(parse('29/02/2024').status).toBe('ok');
    expect(parse('29/02/2000').status).toBe('ok');
    expect(parse('31/12/2100').status).toBe('ok');
    expect(parse('01/01/2101')).toEqual({ status: 'none' });
    expect(parse('31/12/1999')).toEqual({ status: 'none' });
    expect(parse('27 Mar 1999')).toEqual({ status: 'none' });
    expect(parse('Mar 2101')).toEqual({ status: 'none' });
  });

  it('several different dates: multipleDates, all listed in reading order', () => {
    const r = parse('15.03.2026', 'text', '20.09.2026');
    expect(r).toMatchObject({
      status: 'ambiguous',
      reasons: ['multipleDates'],
    });
    if (r.status === 'ambiguous') {
      expect(r.dates.map(d => d.rawText)).toEqual(['15.03.2026', '20.09.2026']);
    }
  });

  it('the same date twice is one date', () => {
    expect(parse('27.03.2027', '27.03.2027').status).toBe('ok');
    expect(parse('27.03.2027', 'X 27/03/2027').status).toBe('ok');
  });

  it('the same day under two different known kinds stays two dates', () => {
    const r = parse('MFG 15.03.2026 EXP 15.03.2026');
    expect(r.status).toBe('ambiguous');
    if (r.status === 'ambiguous') {
      expect(r.reasons).toContain('multipleDates');
      expect(r.dates.map(d => d.kind)).toEqual(['manufacture', 'useby']);
    }
  });

  it('a two-digit-year suggestion and a full date together are listed together', () => {
    const r = parse('13.12.26', 'EXP 27.03.2027');
    expect(r.status).toBe('ambiguous');
    if (r.status === 'ambiguous') {
      expect(r.reasons).toEqual(['multipleDates', 'twoDigitYear']);
      expect(r.dates).toHaveLength(2);
    }
  });
});

describe('keywords', () => {
  it.each([
    ['USE BY 27.03.2027', 'useby'],
    ['Use-by: 27.03.2027', 'useby'],
    ['EXP 27.03.2027', 'useby'],
    ['EXP: 27.03.2027', 'useby'],
    ['Expiry 27.03.2027', 'useby'],
    ['BEST BEFORE 27.03.2027', 'bestbefore'],
    ['Best before end 27.03.2027', 'bestbefore'],
    ['BB 27.03.2027', 'bestbefore'],
    ['BBE 27.03.2027', 'bestbefore'],
    ['MFG 27.03.2027', 'manufacture'],
    ['MFD 27.03.2027', 'manufacture'],
    ['Manufactured 27.03.2027', 'manufacture'],
    ['Produced 27.03.2027', 'manufacture'],
    ['PROD. 27.03.2027', 'manufacture'],
    ['27.03.2027', 'unknown'],
    ['27.03.2027 EXP', 'useby'],
  ])('%s', (line, kind) => {
    const r = parse(line);
    expect(r.status).toBe('ok');
    expect(onlyDate(r).kind).toBe(kind);
    expect(onlyDate(r).rawText).toBe('27.03.2027');
  });

  it('attaches a keyword on the previous line to the first date on the next line', () => {
    expect(onlyDate(parse('USE BY', '27.03.2027')).kind).toBe('useby');
    expect(onlyDate(parse('BEST BEFORE END', '27.03.2027')).kind).toBe(
      'bestbefore',
    );
  });

  it('does not attach a keyword to a date on an earlier line', () => {
    expect(onlyDate(parse('27.03.2027', 'USE BY')).kind).toBe('unknown');
  });

  it('attaches each keyword to its own date on different lines', () => {
    const r = parse('EXP 27.03.2027', 'MFG 01.01.2026');
    expect(r.status).toBe('ambiguous');
    if (r.status === 'ambiguous') {
      expect(r.dates.map(d => d.kind)).toEqual(['useby', 'manufacture']);
    }
  });

  it('does not match keywords inside other words', () => {
    expect(onlyDate(parse('Express 27.03.2027')).kind).toBe('unknown');
    expect(onlyDate(parse('Produkt 27.03.2027')).kind).toBe('unknown');
    expect(onlyDate(parse('Abbey 27.03.2027')).kind).toBe('unknown');
  });

  it('two different keywords on one date give unknown', () => {
    expect(onlyDate(parse('MFG EXP 27.03.2027')).kind).toBe('unknown');
  });

  it('German keywords are not in the table (open decision Q3); the date is still found', () => {
    const phrases = DATE_KEYWORDS.map(k => k.phrase);
    for (const german of ['mhd', 'mindestens haltbar bis', 'verbrauchen bis', 'hergestellt']) {
      expect(phrases).not.toContain(german);
    }
    const r = parse('MHD 27.03.2027');
    expect(r.status).toBe('ok');
    expect(onlyDate(r).kind).toBe('unknown');
  });

  it('keeps the table to the agreed English phrases', () => {
    expect(DATE_KEYWORDS.map(k => k.phrase).sort()).toEqual(
      [
        'use by',
        'expiry',
        'exp',
        'best before',
        'best before end',
        'bb',
        'bbe',
        'mfg',
        'mfd',
        'manufactured',
        'produced',
        'prod',
      ].sort(),
    );
  });
});

describe('strings that are NOT dates (Results 1, 3 and 4 of the OCR record)', () => {
  const NOT_DATES = [
    '14:30',
    '10:34',
    '10.34',
    '10:34 FD5 NA32',
    '10.34 FD5 NA32',
    'L6258B11',
    'L6258B11 14:30',
    'LR302',
    'LR 302',
    'L260316',
    'L260316 10',
    'L260316 /0',
    'FD5 NA32',
    '85/A/03624',
    '85/P/03624',
    '/0',
    '9 010437 004275',
    '010437 004275',
    '9 004283 008402',
    '2044 8721',
    '~170677172~',
    '10053053',
    '203056',
    '95190S',
    '9SL90S',
    'BY 70025',
    '12.2620356',
    '12.26 203056',
    '1206 kJ/291 kcal',
    '8400 kJ/2000 kcal',
    'Erwachsenen (8400 kJ/2000 kcal).',
    '100 g',
    '100 g enthalten durchschnittlich:',
    '800W',
    '800 W',
    '1-2 Min.',
    'ca. 1-2 Minuten',
    'ca. 5 Min.',
    '4 Tagen',
    '3,5%',
    '15 %',
    '350 g',
    '350 g e/330 ml',
    '330 ml',
    '500 ml',
    'e 250 g',
    '7,0 g',
    '8 Eckerl =',
  ];

  it.each(NOT_DATES)('%s gives none', text => {
    expect(parse(text)).toEqual({ status: 'none' });
  });

  it('all of them together, in one label, still give none', () => {
    expect(parse(...NOT_DATES)).toEqual({ status: 'none' });
  });

  it('a keyword in front does not turn a time or a batch code into a date', () => {
    expect(parse('EXP 14:30')).toEqual({ status: 'none' });
    expect(parse('EXP L260316')).toEqual({ status: 'none' });
    expect(parse('BB 203056')).toEqual({ status: 'none' });
    expect(parse('MFG 9 010437 004275')).toEqual({ status: 'none' });
  });

  it('empty input gives none', () => {
    expect(parse()).toEqual({ status: 'none' });
    expect(parse('', '   ')).toEqual({ status: 'none' });
  });
});

describe('stitching of number-only lines (R8)', () => {
  it('joins exactly three short number-only lines that clearly read day, month, year', () => {
    const r = parse('27', '.03', '2027');
    expect(r).toMatchObject({ status: 'ambiguous', reasons: ['unreadable'] });
    const d = onlyDate(r);
    expect(d.rawText).toBe('27 .03 2027');
    expect(readings(d)).toEqual(['2027-03-27 DMY']);
  });

  it('accepts a trailing separator and takes a keyword from the previous line', () => {
    const r = parse('EXP', '27.', '03.', '2027');
    expect(r).toMatchObject({ status: 'ambiguous', reasons: ['unreadable'] });
    expect(onlyDate(r).kind).toBe('useby');
  });

  it('does not stitch a run of four with a stray fragment (the real cheese photo)', () => {
    expect(parse('27', '.03', '8', '2027')).toEqual({ status: 'none' });
  });

  it('does not stitch two lines, or a run broken by text', () => {
    expect(parse('27', '2027')).toEqual({ status: 'none' });
    expect(parse('03', '.2027')).toEqual({ status: 'none' });
    expect(parse('27', '.03', 'EG', '2027')).toEqual({ status: 'none' });
  });

  it('does not stitch without any separator, or with a two-digit year', () => {
    expect(parse('27', '03', '2027')).toEqual({ status: 'none' });
    expect(parse('13', '.12', '26')).toEqual({ status: 'none' });
  });

  it('does not stitch fragments that are not day, month, year', () => {
    expect(parse('2027', '.03', '27')).toEqual({ status: 'none' });
    expect(parse('1206', '.03', '2027')).toEqual({ status: 'none' });
    expect(parse('31', '.02', '2027')).toEqual({ status: 'none' });
  });

  it('never returns ok for a stitched date', () => {
    expect(parse('15', '/09', '2027').status).toBe('ambiguous');
  });
});

describe('now and past dates (R11)', () => {
  it('does not drop a date in the past and does not depend on now', () => {
    const past = parse('27.03.2001');
    expect(past.status).toBe('ok');
    const early = parseDates(['27.03.2027'], new Date(2000, 0, 1));
    const late = parseDates(['27.03.2027'], new Date(2099, 0, 1));
    expect(early).toEqual(late);
    expect(early.status).toBe('ok');
  });
});

describe('round trip (Property 18 examples)', () => {
  function roundTrip(date: Date): void {
    const result = parse(formatCanonical(date));
    expect(result.status).toBe('ok');
    const d = onlyDate(result);
    expect(d.readings).toHaveLength(1);
    expect(ymd(d.readings[0].date)).toBe(ymd(date));
    expect(d.rawText).toBe(formatCanonical(date));
  }

  it('every leap day from 2000 to 2096', () => {
    for (let year = 2000; year <= 2096; year += 4) {
      roundTrip(new Date(year, 1, 29));
    }
  });

  it('first and last day of every month in 2000, 2024, 2026 and 2099', () => {
    for (const year of [2000, 2024, 2026, 2099]) {
      for (let month = 0; month < 12; month++) {
        roundTrip(new Date(year, month, 1));
        roundTrip(new Date(year, month + 1, 0));
      }
    }
  });

  it('every 11th day from 2000-01-01 to 2099-12-31', () => {
    const start = new Date(2000, 0, 1);
    for (let n = 0; n < 36524; n += 11) {
      roundTrip(new Date(start.getFullYear(), start.getMonth(), 1 + n));
    }
  });

  it('formatting at a different hour parses to the same calendar day', () => {
    roundTrip(new Date(2026, 3, 3, 0, 5, 0));
    roundTrip(new Date(2026, 3, 3, 23, 59, 0));
  });
});

// ---------------------------------------------------------------------------------------
// Real recorded OCR lines

interface FixturePhoto {
  id: string;
  product: string;
  printedDate: string | null;
  runs: Record<string, string[]>;
}
interface Fixture {
  photos: FixturePhoto[];
  simulatorQuoted: Array<{
    source: string;
    printedDate: string;
    lines: string[];
  }>;
}
const fixture = ocrFixture as unknown as Fixture;

interface Expected {
  status: 'ok' | 'ambiguous';
  rawText: string;
  day: string;
  reasons?: string[];
}

const STAMP_CHEESE: Expected = {
  status: 'ok',
  rawText: '27.03.2027',
  day: '2027-03-27',
};
const STAMP_JAR: Expected = {
  status: 'ok',
  rawText: '29 10 2028',
  day: '2028-10-29',
};
const STAMP_MILK: Expected = {
  status: 'ambiguous',
  rawText: '13.12.26',
  day: '2026-12-13',
  reasons: ['twoDigitYear'],
};

/** Every (photo/run) that must produce a date. All other runs must give none. */
const EXPECTED: Record<string, Expected> = {
  'IMG_3303/A_off': STAMP_MILK,
  'IMG_3303/A_on': STAMP_MILK,
  'IMG_3303/B_on': STAMP_MILK,
  'IMG_3303/C_on': STAMP_MILK,
  'IMG_3304/A_off': STAMP_CHEESE,
  'IMG_3304/A_on': STAMP_CHEESE,
  'IMG_3304/B_on': STAMP_CHEESE,
  'IMG_3304/C_on': STAMP_CHEESE,
  'IMG_3306/A_off': STAMP_JAR,
  'IMG_3306/A_on': STAMP_JAR,
  'IMG_3306/B_on': STAMP_JAR,
  '17.52.54/A_off': STAMP_JAR,
  '17.52.54/A_on': STAMP_JAR,
  '17.52.56/C_on': {
    status: 'ambiguous',
    rawText: '13-12.26',
    day: '2026-12-13',
    reasons: ['twoDigitYear'],
  },
};

/** Runs where a stamp IS printed but the recognised lines do not hold it as one readable date. */
const LOST_STAMP_RUNS = [
  'IMG_3306/C_on', // lines "10:34", "29", "10": the year is gone
  '17.52.40/A_off', // the stamp line was never recognised
  '17.52.40/A_on',
  '17.52.40/C_on', // "27", ".03", "8", "2027": four fragments, stray "8"
  '17.52.54/C_on', // "29", "34 FD5 NA32", "T0 2028 LR302": "10" became "T0"
  '17.52.56/A_on', // "12.26 203056": the day is lost
  '17.52.56/A_off', // "12.2620356": the day is lost
];

describe('real recorded OCR lines (Mac Apple Vision output on the author photos)', () => {
  const runs = fixture.photos.flatMap(p =>
    Object.entries(p.runs).map(([run, lines]) => ({
      key: `${p.id}/${run}`,
      photo: p,
      lines,
    })),
  );

  it('covers all 11 photos and every run', () => {
    expect(fixture.photos).toHaveLength(11);
    expect(runs.length).toBe(
      fixture.photos.reduce((n, p) => n + Object.keys(p.runs).length, 0),
    );
    for (const key of [...Object.keys(EXPECTED), ...LOST_STAMP_RUNS]) {
      expect(runs.map(r => r.key)).toContain(key);
    }
  });

  it.each(runs.map(r => [r.key, r] as const))('%s', (_key, run) => {
    const result = dateParser.parse(run.lines, NOW);
    const expected = EXPECTED[run.key];
    if (!expected) {
      expect(result).toEqual({ status: 'none' });
      return;
    }
    expect(result.status).toBe(expected.status);
    const d = onlyDate(result);
    expect(d.rawText).toBe(expected.rawText);
    expect(d.kind).toBe('unknown');
    expect(readings(d).map(s => s.split(' ')[0])).toEqual([expected.day]);
    if (result.status === 'ambiguous') {
      expect(result.reasons).toEqual(expected.reasons);
    }
  });

  it('photos with no printed date never produce a date, in any run', () => {
    for (const p of fixture.photos.filter(x => x.printedDate === null)) {
      for (const [run, lines] of Object.entries(p.runs)) {
        expect([p.id, run, dateParser.parse(lines, NOW)]).toEqual([
          p.id,
          run,
          { status: 'none' },
        ]);
      }
    }
  });

  it('the three printed stamps are found, with the right text, on every camera original', () => {
    const find = (id: string, run: string): string[] =>
      (fixture.photos.find(p => p.id === id) as FixturePhoto).runs[run];
    for (const run of ['A_off', 'A_on', 'B_on', 'C_on']) {
      expect(onlyDate(parse(...find('IMG_3304', run))).rawText).toBe('27.03.2027');
      expect(onlyDate(parse(...find('IMG_3303', run))).rawText).toBe('13.12.26');
    }
    for (const run of ['A_off', 'A_on', 'B_on']) {
      expect(onlyDate(parse(...find('IMG_3306', run))).rawText).toBe('29 10 2028');
    }
  });

  it.each(LOST_STAMP_RUNS)('%s: a printed stamp whose text was damaged gives none, not a guess', key => {
    const run = runs.find(r => r.key === key);
    expect(run).toBeDefined();
    expect(dateParser.parse((run as (typeof runs)[number]).lines, NOW)).toEqual({
      status: 'none',
    });
  });

  it.each(fixture.simulatorQuoted.map(q => [q.source, q] as const))(
    'simulator line quoted in the report: %s',
    (_source, q) => {
      const result = dateParser.parse(q.lines, NOW);
      expect(result).toMatchObject({
        status: 'ambiguous',
        reasons: ['twoDigitYear'],
      });
      expect(onlyDate(result).rawText).toBe('13-12.26');
      expect(readings(onlyDate(result))).toEqual(['2026-12-13 DMY']);
    },
  );

  it('the printed ground truth in the fixture matches the expectations table', () => {
    const printed: Record<string, string> = {
      IMG_3303: '13.12.26',
      IMG_3304: '27.03.2027',
      IMG_3306: '29 10 2028',
      '17.52.40': '27.03.2027',
      '17.52.54': '29 10 2028',
      '17.52.56': '13.12.26',
    };
    for (const p of fixture.photos) {
      expect(p.printedDate).toBe(printed[p.id] ?? null);
    }
  });
});
