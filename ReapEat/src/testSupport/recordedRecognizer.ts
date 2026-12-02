/**
 * Test double for the native text recognizer: replays RECORDED REAL Apple Vision lines from the
 * author's photos (`src/domain/__tests__/fixtures/ocr-recognition-lines.json`, Mac output, language
 * correction off). It is not Vision, it never runs in the app, and it says nothing about the
 * simulator or a phone. The "uri" is the photo id, optionally prefixed with `file://`.
 * Never imported by app code.
 */
import fixture from '../domain/__tests__/fixtures/ocr-recognition-lines.json';
import {
  RecognizeOptions,
  RecognizedLine,
  TextRecognizer,
} from '../integrations/recognition';

type Photo = { id: string; lines: RecognizedLine[] };
const photos = fixture.photos as Photo[];

export class RecordedRecognizer implements TextRecognizer {
  readonly calls: string[] = [];
  async recognizeText(
    uri: string,
    _options?: RecognizeOptions,
  ): Promise<RecognizedLine[]> {
    const id = uri.replace(/^file:\/\//, '');
    this.calls.push(id);
    const photo = photos.find(p => p.id === id);
    if (!photo) {
      throw new Error(`no recorded photo ${id}`);
    }
    return photo.lines.map(l => ({ ...l }));
  }
}

/** Same pairs the simulator run uses. */
export const PAIRS = {
  cheese: { label: '17.53.02', date: 'IMG_3304' },
  jar: { label: '17.53.00', date: 'IMG_3306' },
  milk: { label: '17.52.58', date: 'IMG_3303' },
} as const;
