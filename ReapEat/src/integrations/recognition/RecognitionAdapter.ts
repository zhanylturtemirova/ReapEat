/**
 * RecognitionAdapter (task 10.1): photo(s) in, `RecognizedProductDraft` out. It composes an injected
 * `TextRecognizer` with the pure draft builder (`src/domain/recognizedDraft.ts`), which uses the
 * DateParser and the label extractor.
 *
 * The default recognizer is the real one (`createTextRecognizer`). If the native module is
 * missing the call rejects with `TextRecognizerUnavailableError`. There is no fake fallback in
 * the app. Tests inject their own recognizer and must say what it replays.
 *
 * Options: `usesLanguageCorrection: false` for both photos. Evidence (Mac, 11 photos): with
 * correction on, every line has confidence 1.0, so the 0.6 "check this" threshold could never
 * fire; date digits were identical on or off; the accents lost on capitals ("SCHMELZKASE") were
 * lost in both settings; off was faster on 6 of 6 and 13 of 15 runs. Nothing in the recorded
 * results justifies turning it on for the label photo.
 *
 * A photo with no text gives a draft with empty `rawLines` and null fields, not an error: the
 * screen shows the no-text message of R21.7. Errors: `RecognitionTimeoutError` when the whole
 * call takes longer than 30 s, and whatever the recognizer throws (`TextRecognizerUnavailableError`,
 * `TextRecognitionError`).
 */
import { RecognizedProductDraft, RecognitionTimeoutError } from '../../types';
import { buildRecognizedDraft } from '../../domain/recognizedDraft';
import {
  RECOGNITION_TIMEOUT_MS,
  RecognizeOptions,
  TextRecognizer,
  createTextRecognizer,
} from './TextRecognizer';

export interface RecognitionInput {
  labelPhotoUri: string;
  datePhotoUri?: string;
}

export interface RecognitionAdapter {
  recognise(input: RecognitionInput): Promise<RecognizedProductDraft>;
}

export const RECOGNITION_OPTIONS: RecognizeOptions = {
  usesLanguageCorrection: false,
};

export class NativeTextRecognitionAdapter implements RecognitionAdapter {
  constructor(
    private readonly recognizer: TextRecognizer = createTextRecognizer(),
    private readonly now: () => Date = () => new Date(),
    private readonly timeoutMs: number = RECOGNITION_TIMEOUT_MS,
  ) {}

  async recognise(input: RecognitionInput): Promise<RecognizedProductDraft> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new RecognitionTimeoutError()),
        this.timeoutMs,
      );
    });
    try {
      return await Promise.race([this.run(input), timeout]);
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  private async run(input: RecognitionInput): Promise<RecognizedProductDraft> {
    const labelLines = await this.recognizer.recognizeText(
      input.labelPhotoUri,
      RECOGNITION_OPTIONS,
    );
    const dateLines = input.datePhotoUri
      ? await this.recognizer.recognizeText(
          input.datePhotoUri,
          RECOGNITION_OPTIONS,
        )
      : null;
    return buildRecognizedDraft({
      labelPhotoUri: input.labelPhotoUri,
      labelLines,
      dateLines,
      now: this.now(),
    });
  }
}

/** The real adapter: native text recognition, no fake. */
export function createRecognitionAdapter(): RecognitionAdapter {
  return new NativeTextRecognitionAdapter();
}
