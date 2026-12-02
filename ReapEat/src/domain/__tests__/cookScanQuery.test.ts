import { buildScanQuery, nameOptionsOf, scannedDateOf } from '../cookScanQuery';
import { NativeTextRecognitionAdapter } from '../../integrations/recognition';
import {
  PAIRS,
  RecordedRecognizer,
} from '../../testSupport/recordedRecognizer';
import { RecognizedProductDraft } from '../../types';
import { DateParseResult } from '../dateParser';

const NOW = new Date(2026, 10, 30, 12);

async function draftOf(pair: { label: string; date: string }) {
  const adapter = new NativeTextRecognitionAdapter(
    new RecordedRecognizer(),
    () => NOW,
  );
  return adapter.recognise({
    labelPhotoUri: pair.label,
    datePhotoUri: pair.date,
  });
}

function withParse(
  draft: RecognizedProductDraft,
  dateParse: DateParseResult,
): RecognizedProductDraft {
  return { ...draft, dateParse };
}

describe('scannedDateOf (recorded real recognition)', () => {
  it('uses the date only when the DateParser result is ok', async () => {
    const jar = await draftOf(PAIRS.jar);
    expect(jar.dateParse.status).toBe('ok');
    const date = scannedDateOf(jar) as Date;
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2028, 9, 29,
    ]);
  });

  it('an ambiguous date is passed as not read, never guessed', async () => {
    const milk = await draftOf(PAIRS.milk);
    expect(milk.dateParse.status).toBe('ambiguous');
    expect(scannedDateOf(milk)).toBeNull();
    expect(buildScanQuery('Vollmilch', milk).expiryDate).toBeNull();
  });
});

describe('scannedDateOf (constructed results)', () => {
  it('none gives null', async () => {
    const jar = await draftOf(PAIRS.jar);
    expect(scannedDateOf(withParse(jar, { status: 'none' }))).toBeNull();
  });

  it('a manufacture date is not an expiry reading', async () => {
    const jar = await draftOf(PAIRS.jar);
    if (jar.dateParse.status !== 'ok') {
      throw new Error('fixture changed');
    }
    const manufacture: DateParseResult = {
      status: 'ok',
      date: { ...jar.dateParse.date, kind: 'manufacture' },
    };
    expect(scannedDateOf(withParse(jar, manufacture))).toBeNull();
  });
});

describe('nameOptionsOf', () => {
  it('suggested name first, candidates after, no repeats, nothing empty', async () => {
    const jar = await draftOf(PAIRS.jar);
    expect(nameOptionsOf(jar)).toEqual([
      'TOMATENSAUCE',
      'Parmigiano Reggiano',
      'Deluxe',
    ]);
    const odd: RecognizedProductDraft = {
      ...jar,
      name: ' vollmilch ',
      nameCandidates: [
        { text: 'Vollmilch', confidence: 1 },
        { text: '  ', confidence: 1 },
      ],
    };
    expect(nameOptionsOf(odd)).toEqual(['vollmilch']);
    expect(nameOptionsOf({ ...jar, name: null, nameCandidates: [] })).toEqual(
      [],
    );
  });
});
