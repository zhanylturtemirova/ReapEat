/**
 * Text recognition on a still image (task 37). The real implementation calls the native Swift
 * module `ReapEatTextRecognizer` (Apple Vision). `FakeTextRecognizer` exists for Jest and for
 * tests only. Nothing here falls back to the fake: if the native module is missing,
 * `NativeTextRecognizer` throws `TextRecognizerUnavailableError`.
 */
import { NativeModules } from 'react-native';
import {
  RecognitionTimeoutError,
  TextRecognitionError,
  TextRecognizerUnavailableError,
} from '../../types';

export interface RecognizedLine {
  text: string;
  /** 0..1 from VNRecognizedText. With language correction on it is 1.0 on nearly every line. */
  confidence: number;
  /** Normalised 0..1, origin top-left. */
  box?: { x: number; y: number; width: number; height: number };
}

export interface RecognizeOptions {
  /** Vision language codes. Default ['de-DE', 'en-US']. */
  languages?: string[];
  /** Default false: correction is off because it can alter date digits and hides weak lines. */
  usesLanguageCorrection?: boolean;
}

export interface TextRecognizer {
  /** Rejects with RecognitionTimeoutError after 30 s. */
  recognizeText(
    imageUri: string,
    options?: RecognizeOptions,
  ): Promise<RecognizedLine[]>;
}

export const RECOGNITION_TIMEOUT_MS = 30000;
export const DEFAULT_LANGUAGES: readonly string[] = ['de-DE', 'en-US'];
export const NATIVE_MODULE_NAME = 'ReapEatTextRecognizer';

interface NativeLine {
  text?: unknown;
  confidence?: unknown;
  box?: { x?: unknown; y?: unknown; width?: unknown; height?: unknown };
}

interface NativeTextRecognizerModule {
  recognizeText(
    imageUri: string,
    options: { languages: string[]; usesLanguageCorrection: boolean },
  ): Promise<NativeLine[]>;
  /** Constant from `constantsToExport` (`#if targetEnvironment(simulator)`). */
  isSimulator?: unknown;
}

function defaultNativeModule(): NativeTextRecognizerModule | undefined {
  return (NativeModules as Record<string, unknown>)[NATIVE_MODULE_NAME] as
    | NativeTextRecognizerModule
    | undefined;
}

/**
 * True only when the native module reports that the app runs in the iOS Simulator. A missing
 * module, a missing constant or any other value is false, so developer-only tools that are
 * gated on this stay hidden on a physical iPhone. The constant is compiled in
 * (`#if targetEnvironment(simulator)`), it is not detected at run time.
 */
export function isRunningOnSimulator(
  getModule: () => NativeTextRecognizerModule | undefined = defaultNativeModule,
): boolean {
  return getModule()?.isSimulator === true;
}

function mapLine(raw: NativeLine): RecognizedLine {
  const line: RecognizedLine = {
    text: String(raw.text ?? ''),
    confidence: Number(raw.confidence ?? 0),
  };
  const b = raw.box;
  if (b) {
    line.box = {
      x: Number(b.x),
      y: Number(b.y),
      width: Number(b.width),
      height: Number(b.height),
    };
  }
  return line;
}

export class NativeTextRecognizer implements TextRecognizer {
  constructor(
    private readonly timeoutMs: number = RECOGNITION_TIMEOUT_MS,
    private readonly getModule: () =>
      | NativeTextRecognizerModule
      | undefined = defaultNativeModule,
  ) {}

  async recognizeText(
    imageUri: string,
    options: RecognizeOptions = {},
  ): Promise<RecognizedLine[]> {
    const native = this.getModule();
    if (!native || typeof native.recognizeText !== 'function') {
      throw new TextRecognizerUnavailableError();
    }
    const call = native.recognizeText(imageUri, {
      languages: options.languages?.length
        ? [...options.languages]
        : [...DEFAULT_LANGUAGES],
      usesLanguageCorrection: options.usesLanguageCorrection ?? false,
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new RecognitionTimeoutError()),
        this.timeoutMs,
      );
    });
    try {
      const raw = await Promise.race([call, timeout]);
      return (Array.isArray(raw) ? raw : []).map(mapLine);
    } catch (e) {
      if (e instanceof RecognitionTimeoutError) {
        throw e;
      }
      const err = e as { code?: unknown; message?: unknown };
      throw new TextRecognitionError(
        typeof err?.code === 'string' ? err.code : 'E_UNKNOWN',
        String(err?.message ?? e),
      );
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }
}

/** Canned lines for tests. Not a recognizer: the lines never come from an image. */
export class FakeTextRecognizer implements TextRecognizer {
  readonly isFake = true;
  readonly calls: Array<{ imageUri: string; options?: RecognizeOptions }> = [];

  constructor(
    private readonly lines: RecognizedLine[] = [
      { text: 'FAKE LINE (canned test data)', confidence: 1 },
    ],
  ) {}

  async recognizeText(
    imageUri: string,
    options?: RecognizeOptions,
  ): Promise<RecognizedLine[]> {
    this.calls.push({ imageUri, options });
    return this.lines.map(l => ({ ...l }));
  }
}

/** The real recognizer. Screens and hooks get it from here, never the fake. */
export function createTextRecognizer(): TextRecognizer {
  return new NativeTextRecognizer();
}
