/**
 * RecognitionAdapter tests (task 10.1, example-based).
 *
 * Evidence: Jest. The recognizer used here is `RecordedRecognizer`: it replays RECORDED REAL
 * Apple Vision lines (Mac, VNRecognizeTextRequest, language correction off) that were saved from
 * the author's photos in `src/domain/__tests__/fixtures/ocr-recognition-lines.json`. It is a
 * test double for the native module. It is not Vision, it never runs in the app, and nothing here
 * says anything about the simulator or a physical iPhone.
 */
import fixture from '../../../domain/__tests__/fixtures/ocr-recognition-lines.json';
import {
  RecognitionTimeoutError,
  TextRecognizerUnavailableError,
} from '../../../types';
import {
  NativeTextRecognitionAdapter,
  RECOGNITION_OPTIONS,
} from '../RecognitionAdapter';
import {
  NATIVE_MODULE_NAME,
  NativeTextRecognizer,
  RecognizeOptions,
  RecognizedLine,
  TextRecognizer,
} from '../TextRecognizer';

const NOW = new Date(2026, 10, 30, 12, 0, 0);

type Photo = { id: string; lines: RecognizedLine[] };
const photos = fixture.photos as Photo[];

/** Replays recorded real lines by photo id (the "uri" is the photo id). Not a fake in the app. */
class RecordedRecognizer implements TextRecognizer {
  readonly calls: Array<{ uri: string; options?: RecognizeOptions }> = [];
  async recognizeText(uri: string, options?: RecognizeOptions) {
    this.calls.push({ uri, options });
    const photo = photos.find(p => p.id === uri);
    if (!photo) {
      throw new Error(`no recorded photo ${uri}`);
    }
    return photo.lines.map(l => ({ ...l }));
  }
}

function adapter(recognizer: TextRecognizer = new RecordedRecognizer()) {
  return new NativeTextRecognitionAdapter(recognizer, () => NOW);
}

function ymd(d: Date | null | undefined): string | null {
  if (!d) {
    return null;
  }
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

describe('RecognitionAdapter on recorded real lines: photo pairs', () => {
  it('cheese: label 17.53.02 + date photo IMG_3304', async () => {
    const d = await adapter().recognise({
      labelPhotoUri: '17.53.02',
      datePhotoUri: 'IMG_3304',
    });
    expect(d.photoUri).toBe('17.53.02');
    // Changed by design 2026-12-01: the two title lines (same height, adjacent) are one joined
    // block, which dominates, so it is the suggestion. Before: 'SCHMELZKASE' alone.
    // The accent is lost in the recording; only a suggestion.
    expect(d.name).toBe('SCHMELZKASE ECKERLMiX');
    expect(d.nameCandidates.map(c => c.text)).toEqual([
      'SCHMELZKASE ECKERLMiX',
      'SCHMELZKASE',
      'ECKERLMiX',
      'clever',
    ]);
    // "250 g" on the lid and "e 250 g" on the tub bottom are the same quantity.
    expect([d.quantity, d.unit]).toEqual([250, 'g']);
    expect(d.quantityCandidates).toHaveLength(1);
    // 27.03.2027 is one reading with no keyword: a FOUND date, not an expiry date.
    expect(d.dateParse.status).toBe('ok');
    expect(d.dateType).toBe('unknown');
    expect(d.expiryDate).toBeNull();
    expect(d.manufactureDate).toBeNull();
    expect(d.foundDate && ymd(d.foundDate.date)).toBe('2027-03-27');
    expect(d.foundDate?.rawText).toBe('27.03.2027');
    expect(d.foundDate?.kind).toBe('unknown');
    expect(d.rawLines).toHaveLength(9 + 40);
  });

  it('jar: label 17.53.00 + date photo IMG_3306', async () => {
    const d = await adapter().recognise({
      labelPhotoUri: '17.53.00',
      datePhotoUri: 'IMG_3306',
    });
    expect(d.name).toBe('TOMATENSAUCE');
    expect(d.nameCandidates.map(c => c.text)).toEqual([
      'TOMATENSAUCE',
      'Parmigiano Reggiano',
      'Deluxe',
    ]);
    expect([d.quantity, d.unit]).toEqual([330, 'ml']);
    expect(d.dateParse.status).toBe('ok'); // "10:34 FD5 NA32" is not a date
    expect(d.expiryDate).toBeNull();
    expect(d.dateType).toBe('unknown');
    expect(d.foundDate && ymd(d.foundDate.date)).toBe('2028-10-29');
    expect(d.foundDate?.rawText).toBe('29 10 2028');
    expect(d.rawLines).toHaveLength(7 + 2);
  });

  it('milk: label 17.52.58 + date photo IMG_3303 (two-digit year stays ambiguous)', async () => {
    const d = await adapter().recognise({
      labelPhotoUri: '17.52.58',
      datePhotoUri: 'IMG_3303',
    });
    expect(d.name).toBe('Vollmilch');
    expect(d.nameCandidates.map(c => c.text)).toEqual([
      'Vollmilch',
      'Käminermilch',
      'Latte intero',
      'clever',
    ]);
    // No quantity is printed on this face or on the cap photo.
    expect(d.quantity).toBeNull();
    expect(d.unit).toBeNull();
    expect(d.quantityConfidence).toBeNull();
    expect(d.quantityCandidates).toEqual([]);
    expect(d.dateParse.status).toBe('ambiguous');
    if (d.dateParse.status === 'ambiguous') {
      expect(d.dateParse.reasons).toEqual(['twoDigitYear']);
      expect(d.dateParse.dates[0].rawText).toBe('13.12.26');
      expect(ymd(d.dateParse.dates[0].readings[0].date)).toBe('2026-12-13');
    }
    expect(d.expiryDate).toBeNull();
    expect(d.foundDate).toBeNull();
    expect(d.manufactureDate).toBeNull();
    expect(d.dateType).toBe('unknown');
    expect(d.rawLines).toHaveLength(11 + 3);
  });

  it('runs the recognizer once per photo with language correction off', async () => {
    const rec = new RecordedRecognizer();
    await adapter(rec).recognise({
      labelPhotoUri: '17.53.02',
      datePhotoUri: 'IMG_3304',
    });
    expect(rec.calls.map(c => c.uri)).toEqual(['17.53.02', 'IMG_3304']);
    rec.calls.forEach(c =>
      expect(c.options).toEqual({ usesLanguageCorrection: false }),
    );
    expect(RECOGNITION_OPTIONS.usesLanguageCorrection).toBe(false);
  });
});

describe('RecognitionAdapter on recorded real lines: single photos', () => {
  it('jar back with the lid stamp: two quantities stay candidates, quantity is null', async () => {
    const d = await adapter().recognise({ labelPhotoUri: '17.52.54' });
    expect(d.name).toBe('Tomatensauce mit Ru'); // cut by the thumb in the photo
    expect(d.quantity).toBeNull();
    expect(d.unit).toBeNull();
    expect(
      d.quantityCandidates.map(c => `${c.quantity} ${c.unit}`).sort(),
    ).toEqual(['330 ml', '350 g']);
    expect(d.foundDate?.rawText).toBe('29 10 2028');
    expect(d.expiryDate).toBeNull();
  });

  it('milk top: name, 500 ml, date with the day lost gives no date', async () => {
    const d = await adapter().recognise({ labelPhotoUri: '17.52.56' });
    expect(d.name).toBe('Vollmilch');
    expect([d.quantity, d.unit]).toEqual([500, 'ml']);
    // "12.2620356" is not read as a date: nothing is invented from a lost day.
    expect(d.dateParse.status).toBe('none');
    expect(d.expiryDate).toBeNull();
    expect(d.foundDate).toBeNull();
  });

  it('cheese tub bottom (nutrition table): quantity only from the e-marked line, no name', async () => {
    const d = await adapter().recognise({ labelPhotoUri: '17.52.40' });
    expect([d.quantity, d.unit]).toEqual([250, 'g']);
    // 25 g, 16 g, 2,0 g ... are nutrition values per 100 g, not quantities.
    expect(d.quantityCandidates).toHaveLength(1);
    expect(d.name).toBeNull();
    expect(d.nameConfidence).toBe(0);
    expect(d.nameCandidates.map(c => c.text)).toEqual(['clever']); // brand chip only
    expect(d.dateParse.status).toBe('none'); // the stamp was not recognised in this photo
    expect(d.expiryDate).toBeNull();
    expect(d.foundDate).toBeNull();
  });

  it.each(['17.53.00', '17.53.02', '17.52.58', 'IMG_3307'])(
    'photo %s has no date: no date is invented',
    async id => {
      const d = await adapter().recognise({ labelPhotoUri: id });
      expect(d.dateParse).toEqual({ status: 'none' });
      expect(d.expiryDate).toBeNull();
      expect(d.manufactureDate).toBeNull();
      expect(d.foundDate).toBeNull();
      expect(d.dateType).toBe('unknown');
    },
  );

  it('jar back label with no usable front text (IMG_3305): no name, no quantity, no date', async () => {
    const d = await adapter().recognise({ labelPhotoUri: 'IMG_3305' });
    expect(d.name).toBeNull();
    expect(d.quantity).toBeNull();
    expect(d.dateParse.status).toBe('none');
    expect(d.rawLines).toHaveLength(32);
  });

  it('a stamp-only photo used alone gives a found date but no name and no invented fields', async () => {
    const d = await adapter().recognise({ labelPhotoUri: 'IMG_3306' });
    expect(d.name).toBeNull();
    expect(d.nameCandidates).toEqual([]);
    expect(d.quantity).toBeNull();
    expect(d.foundDate?.rawText).toBe('29 10 2028');
  });

  it('advisory name confidence: the line confidence, 0.5 is below the 0.6 marker threshold', async () => {
    const d = await adapter().recognise({ labelPhotoUri: '17.53.02' });
    // Changed by design 2026-12-01: a joined block carries the WEAKEST confidence of its lines
    // (SCHMELZKASE 1, ECKERLMiX 0.5), so the prefilled name is marked "Check this". Before: 1.
    expect(d.nameConfidence).toBe(0.5);
    const c = d.nameCandidates.find(x => x.text === 'ECKERLMiX');
    expect(c?.confidence).toBe(0.5);
  });
});

describe('RecognitionAdapter: date contract with injected lines', () => {
  function lines(...texts: string[]): RecognizedLine[] {
    return texts.map(text => ({ text, confidence: 1 }));
  }
  function fixed(label: RecognizedLine[], date: RecognizedLine[]) {
    const byUri: Record<string, RecognizedLine[]> = { l: label, d: date };
    return adapter({ recognizeText: async uri => byUri[uri] });
  }

  it('Use by keyword on one unambiguous date sets expiryDate, dateType and foundDate', async () => {
    const d = await fixed(lines('Milk'), lines('USE BY 12 MAY 2027')).recognise(
      {
        labelPhotoUri: 'l',
        datePhotoUri: 'd',
      },
    );
    expect(d.dateType).toBe('useby');
    expect(ymd(d.expiryDate)).toBe('2027-05-12');
    expect(d.foundDate?.kind).toBe('useby');
    expect(d.manufactureDate).toBeNull();
  });

  it('Best before keyword gives the type bestbefore', async () => {
    const d = await fixed(
      lines('Milk'),
      lines('BEST BEFORE 12 MAY 2027'),
    ).recognise({
      labelPhotoUri: 'l',
      datePhotoUri: 'd',
    });
    expect(d.dateType).toBe('bestbefore');
    expect(ymd(d.expiryDate)).toBe('2027-05-12');
  });

  it('a manufacture keyword goes to manufactureDate only', async () => {
    const d = await fixed(lines('Milk'), lines('MFG 01/03/2026')).recognise({
      labelPhotoUri: 'l',
      datePhotoUri: 'd',
    });
    // 01/03/2026 has two readings: ambiguous, so even the manufacture date stays empty.
    expect(d.dateParse.status).toBe('ambiguous');
    expect(d.manufactureDate).toBeNull();
    expect(d.expiryDate).toBeNull();

    const e = await fixed(lines('Milk'), lines('MFG 13/03/2026')).recognise({
      labelPhotoUri: 'l',
      datePhotoUri: 'd',
    });
    expect(ymd(e.manufactureDate)).toBe('2026-03-13');
    expect(e.expiryDate).toBeNull();
    expect(e.dateType).toBe('unknown');
    expect(e.foundDate).toBeNull();
  });

  it('two dates (MFG and EXP) stay ambiguous: nothing is chosen', async () => {
    const d = await fixed(
      lines('Milk'),
      lines('MFG 13/03/2026', 'EXP 13/09/2026'),
    ).recognise({ labelPhotoUri: 'l', datePhotoUri: 'd' });
    expect(d.dateParse.status).toBe('ambiguous');
    expect(d.expiryDate).toBeNull();
    expect(d.manufactureDate).toBeNull();
    expect(d.foundDate).toBeNull();
  });

  it('the date photo wins; the label photo is parsed only when the date photo has no date', async () => {
    const both = await fixed(
      lines('BEST BEFORE 01 JAN 2028'),
      lines('USE BY 12 MAY 2027'),
    ).recognise({ labelPhotoUri: 'l', datePhotoUri: 'd' });
    expect(both.dateType).toBe('useby');
    const fallback = await fixed(
      lines('BEST BEFORE 01 JAN 2028'),
      lines('nothing here'),
    ).recognise({ labelPhotoUri: 'l', datePhotoUri: 'd' });
    expect(fallback.dateType).toBe('bestbefore');
  });

  it('two quantities of the same value are one candidate and set the quantity', async () => {
    const d = await fixed(lines('Milk', '500 ml'), lines('e 500 ml')).recognise(
      {
        labelPhotoUri: 'l',
        datePhotoUri: 'd',
      },
    );
    expect([d.quantity, d.unit]).toEqual([500, 'ml']);
  });

  it('1 l and 1000 ml are two candidates: not converted, not picked', async () => {
    const d = await fixed(lines('Milk', '1 l', '1000 ml'), lines()).recognise({
      labelPhotoUri: 'l',
      datePhotoUri: 'd',
    });
    expect(d.quantity).toBeNull();
    expect(d.quantityCandidates).toHaveLength(2);
  });

  it('a photo with no text gives an empty draft, not an error', async () => {
    const d = await adapter({ recognizeText: async () => [] }).recognise({
      labelPhotoUri: 'l',
    });
    expect(d).toMatchObject({
      name: null,
      nameConfidence: 0,
      nameCandidates: [],
      quantity: null,
      unit: null,
      dateType: 'unknown',
      expiryDate: null,
      manufactureDate: null,
      foundDate: null,
      rawLines: [],
    });
    expect(d.dateParse).toEqual({ status: 'none' });
  });

  it('barcodes, times and nutrition numbers are never quantities', async () => {
    const d = await adapter({
      recognizeText: async () =>
        lines('9 010437 004275', '14:30', '1206 kJ/291 kcal', '800W', '3,5%'),
    }).recognise({ labelPhotoUri: 'l' });
    expect(d.quantityCandidates).toEqual([]);
    expect(d.quantity).toBeNull();
  });
});

describe('RecognitionAdapter: errors', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('rejects with RecognitionTimeoutError after 30 s when the recognizer never answers', async () => {
    jest.useFakeTimers();
    const a = new NativeTextRecognitionAdapter(
      { recognizeText: () => new Promise(() => {}) },
      () => NOW,
    );
    const settled = a.recognise({ labelPhotoUri: 'x' }).then(
      () => null,
      (e: unknown) => e,
    );
    jest.advanceTimersByTime(30000);
    expect(await settled).toBeInstanceOf(RecognitionTimeoutError);
  });

  it('a missing native module is an explicit error, never a fake result', async () => {
    const missing = new NativeTextRecognizer(30000, () => undefined);
    const err = await new NativeTextRecognitionAdapter(missing, () => NOW)
      .recognise({ labelPhotoUri: 'file:///a.jpg' })
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(err).toBeInstanceOf(TextRecognizerUnavailableError);
    expect(NATIVE_MODULE_NAME).toBe('ReapEatTextRecognizer');
  });

  it('passes recognizer errors through', async () => {
    const boom = new Error('native failure');
    const err = await adapter({
      recognizeText: async () => {
        throw boom;
      },
    })
      .recognise({ labelPhotoUri: 'x' })
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(err).toBe(boom);
  });
});
