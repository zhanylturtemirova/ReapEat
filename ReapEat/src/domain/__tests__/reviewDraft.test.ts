/**
 * Review rules of S04 on drafts built from RECORDED REAL lines (Mac output, see
 * testSupport/recordedRecognizer.ts) and on injected lines. Example-based Jest.
 */
import { RecognizedProductDraft } from '../../types';
import {
  NativeTextRecognitionAdapter,
  RecognizedLine,
} from '../../integrations/recognition';
import {
  PAIRS,
  RecordedRecognizer,
} from '../../testSupport/recordedRecognizer';
import { buildIngredient } from '../productDraft';
import {
  buildReview,
  canSaveReview,
  chooseType,
  discardDates,
  selectCandidate,
  typeDateMyself,
  typeQuestion,
  chooseNameCandidate,
  chooseQuantityCandidate,
  applyFormChange,
} from '../reviewDraft';

const NOW = new Date(2026, 10, 30, 12, 0, 0);

async function recorded(pair: {
  label: string;
  date: string;
}): Promise<RecognizedProductDraft> {
  return new NativeTextRecognitionAdapter(
    new RecordedRecognizer(),
    () => NOW,
  ).recognise({ labelPhotoUri: pair.label, datePhotoUri: pair.date });
}

// Injected lines carry boxes (stacked, equal size) because a name is prefilled only when its box
// shows it dominates; the native module always returns boxes.
const lines = (...texts: string[]): RecognizedLine[] =>
  texts.map((text, i) => ({
    text,
    confidence: 1,
    box: { x: 0.2, y: 0.1 + 0.1 * i, width: 0.5, height: 0.05 },
  }));
function injected(label: string[], date: string[]) {
  const byUri: Record<string, RecognizedLine[]> = {
    l: lines(...label),
    d: lines(...date),
  };
  return new NativeTextRecognitionAdapter(
    { recognizeText: async uri => byUri[uri] },
    () => NOW,
  ).recognise({ labelPhotoUri: 'l', datePhotoUri: 'd' });
}

describe('buildReview: prefill only what recognition returned', () => {
  it('cheese: name, 250 g, and NO date in the form (found date, type unknown)', async () => {
    const s = buildReview(await recorded(PAIRS.cheese));
    expect(s.form.name).toBe('SCHMELZKASE ECKERLMiX'); // joined title block, changed by design 2026-12-01
    expect([s.form.quantity, s.form.unit]).toEqual(['250', 'g']);
    expect(s.form.dateType).toBe('unknown');
    expect(s.form.expiry).toEqual({ day: '', month: '', year: '' });
    expect(s.form.manufacture).toEqual({ day: '', month: '', year: '' });
    expect(s.date.mode).toBe('found');
    expect(s.date.resolved).toBe(false);
    expect(typeQuestion(s)).toBe(
      'We found 27.03.2027. Is this Use by or Best before?',
    );
    expect(canSaveReview(s)).toBe(false);
  });

  it('milk: name only, quantity empty, ambiguous date leaves Expiry empty', async () => {
    const rec = await recorded(PAIRS.milk);
    const s = buildReview(rec);
    expect(s.form.name).toBe('Vollmilch');
    expect(s.form.quantity).toBe('');
    expect(s.form.unit).toBe('');
    expect(s.form.dateType).toBe('unknown');
    expect(s.form.expiry).toEqual({ day: '', month: '', year: '' });
    expect(s.date.mode).toBe('ambiguous');
    expect(s.date.reasons).toEqual(['twoDigitYear']);
    expect(s.date.groups[0].rawText).toBe('13.12.26');
    expect(s.date.groups[0].candidates.map(c => c.label)).toEqual([
      '13 Dec 2026',
    ]);
    expect(canSaveReview(s)).toBe(false);
  });

  it('a draft with no date at all needs no decision', () => {
    const s = buildReview({
      photoUri: 'x',
      name: 'Rice',
      nameConfidence: 1,
      nameCandidates: [],
      quantity: 500,
      unit: 'g',
      quantityConfidence: 1,
      quantityCandidates: [],
      dateType: 'unknown',
      expiryDate: null,
      manufactureDate: null,
      foundDate: null,
      dateParse: { status: 'none' },
      rawLines: ['Rice'],
    });
    expect(s.date.mode).toBe('none');
    expect(canSaveReview(s)).toBe(true);
  });

  it('a Use by keyword date is prefilled with its type', async () => {
    const s = buildReview(
      await injected(['Milk', '1 l'], ['USE BY 12 MAY 2027']),
    );
    expect(s.form.dateType).toBe('useby');
    expect(s.form.expiry).toEqual({ day: '12', month: '05', year: '2027' });
    expect(s.date.resolved).toBe(true);
    expect(canSaveReview(s)).toBe(true);
  });

  it('a manufacture keyword date goes only to Manufacture_Date', async () => {
    const s = buildReview(await injected(['Milk', '1 l'], ['MFG 13/03/2026']));
    expect(s.form.manufacture).toEqual({
      day: '13',
      month: '03',
      year: '2026',
    });
    expect(s.form.dateType).toBe('unknown');
    expect(s.form.expiry).toEqual({ day: '', month: '', year: '' });
    expect(s.date.resolved).toBe(true);
    const fields = buildIngredient(s.form);
    expect(fields?.expiryDate).toBeNull();
    expect(fields?.dateType).toBe('unknown');
    expect(fields?.manufactureDate?.getFullYear()).toBe(2026);
  });
});

describe('found date with unknown kind (cheese, jar)', () => {
  it('Save stays blocked until the user chooses; Use by types the date and enables Save', async () => {
    let s = buildReview(await recorded(PAIRS.cheese));
    expect(canSaveReview(s)).toBe(false);
    s = chooseType(s, 'useby');
    expect(s.form.dateType).toBe('useby');
    expect(s.form.expiry).toEqual({ day: '27', month: '03', year: '2027' });
    expect(canSaveReview(s)).toBe(true);
    s = chooseType(s, 'bestbefore');
    expect(s.form.dateType).toBe('bestbefore');
    expect(s.form.expiry.year).toBe('2027');
  });

  it('discard saves a lot without a date and types nothing', async () => {
    let s = buildReview(await recorded(PAIRS.cheese));
    s = chooseType(s, 'discard');
    expect(s.date.resolved).toBe(true);
    expect(s.form.dateType).toBe('unknown');
    expect(s.form.expiry).toEqual({ day: '', month: '', year: '' });
    expect(canSaveReview(s)).toBe(true);
    const fields = buildIngredient(s.form);
    expect(fields?.dateType).toBe('unknown');
    expect(fields?.expiryDate).toBeNull();
    expect(fields?.manufactureDate).toBeNull();
  });

  it('jar: 29 10 2028 is found, type unknown, 330 ml quantity prefilled', async () => {
    const s = buildReview(await recorded(PAIRS.jar));
    expect(s.form.name).toBe('TOMATENSAUCE');
    expect([s.form.quantity, s.form.unit]).toEqual(['330', 'ml']);
    expect(typeQuestion(s)).toBe(
      'We found 29 10 2028. Is this Use by or Best before?',
    );
    expect(canSaveReview(s)).toBe(false);
  });
});

describe('ambiguous date (milk 13.12.26)', () => {
  it('stays unresolved until a chip, "type a date" or no-date is chosen', async () => {
    const s = buildReview(await recorded(PAIRS.milk));
    // The user supplies a quantity so only the date blocks Save.
    const withQty = applyFormChange(s, {
      ...s.form,
      quantity: '1',
      unit: 'l',
    });
    expect(canSaveReview(withQty)).toBe(false);
    expect(canSaveReview(typeDateMyself(withQty))).toBe(true);
    expect(canSaveReview(discardDates(withQty))).toBe(true);
  });

  it('tapping the chip does not type a date until the type is chosen', async () => {
    const base = buildReview(await recorded(PAIRS.milk));
    let s = applyFormChange(base, { ...base.form, quantity: '1', unit: 'l' });
    s = selectCandidate(s, '0-0');
    expect(s.form.expiry).toEqual({ day: '', month: '', year: '' });
    expect(s.form.dateType).toBe('unknown');
    expect(canSaveReview(s)).toBe(false);
    expect(typeQuestion(s)).toContain('13 Dec 2026');
    s = chooseType(s, 'bestbefore');
    expect(s.form.expiry).toEqual({ day: '13', month: '12', year: '2026' });
    expect(canSaveReview(s)).toBe(true);
    // Picking another action afterwards removes what the chip had applied.
    s = discardDates(s);
    expect(s.form.dateType).toBe('unknown');
    expect(s.form.expiry).toEqual({ day: '', month: '', year: '' });
  });

  it('several dates are listed with their kinds; a manufacture chip fills only Manufacture_Date', async () => {
    const rec = await injected(
      ['Milk', '1 l'],
      ['MFG 13/03/2026', 'EXP 13/09/2026'],
    );
    let s = buildReview(rec);
    expect(s.date.mode).toBe('ambiguous');
    expect(s.date.reasons).toContain('multipleDates');
    const kinds = s.date.groups.map(g => g.kind);
    expect(kinds).toContain('manufacture');
    expect(s.form.expiry).toEqual({ day: '', month: '', year: '' });
    const mfg = s.date.groups.find(g => g.kind === 'manufacture');
    s = selectCandidate(s, mfg?.candidates[0].key as string);
    expect(s.form.manufacture).toEqual({
      day: '13',
      month: '03',
      year: '2026',
    });
    expect(s.form.dateType).toBe('unknown');
    expect(s.form.expiry).toEqual({ day: '', month: '', year: '' });
  });
});

describe('suggestions and markers', () => {
  it('name and quantity chips change only their own fields', async () => {
    const rec = await injected(['Jar', '350 g e/330 ml'], []);
    let s = buildReview(rec);
    expect(s.form.quantity).toBe('');
    expect(rec.quantityCandidates).toHaveLength(2);
    s = chooseQuantityCandidate(s, 330, 'ml');
    expect([s.form.quantity, s.form.unit]).toEqual(['330', 'ml']);
    s = chooseNameCandidate(s, 'Sauce');
    expect(s.form.name).toBe('Sauce');
  });

  it('confidence below 0.6 marks the field; editing clears the marker', async () => {
    const rec = await new NativeTextRecognitionAdapter(
      {
        recognizeText: async () => [
          {
            text: 'Vollmilch',
            confidence: 0.5,
            box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 },
          },
          { text: 'e 500 ml', confidence: 0.3 },
        ],
      },
      () => NOW,
    ).recognise({ labelPhotoUri: 'l' });
    expect(rec.nameConfidence).toBe(0.5);
    expect(rec.quantityConfidence).toBe(0.3);
    let s = buildReview(rec);
    expect(s.uncertain).toEqual({ name: true, quantity: true });
    s = applyFormChange(s, { ...s.form, quantity: '300' });
    expect(s.uncertain).toEqual({ name: true, quantity: false });
    s = applyFormChange(s, { ...s.form, name: 'Milk' });
    expect(s.uncertain).toEqual({ name: false, quantity: false });
  });

  it('a name with confidence 1.0 has no marker', async () => {
    const s = buildReview(await injected(['Milk', '1 l'], []));
    expect(s.uncertain).toEqual({ name: false, quantity: false });
  });
});
