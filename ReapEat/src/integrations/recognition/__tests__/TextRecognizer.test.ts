import { NativeModules } from 'react-native';
import {
  FakeTextRecognizer,
  NativeTextRecognizer,
  NATIVE_MODULE_NAME,
  createTextRecognizer,
  isRunningOnSimulator,
} from '../TextRecognizer';
import {
  RecognitionTimeoutError,
  TextRecognitionError,
  TextRecognizerUnavailableError,
} from '../../../types';

const mods = NativeModules as Record<string, unknown>;

afterEach(() => {
  delete mods[NATIVE_MODULE_NAME];
  jest.useRealTimers();
});

describe('NativeTextRecognizer (mocked NativeModules)', () => {
  it('maps native lines to RecognizedLine, with and without a box', async () => {
    const recognizeText = jest.fn().mockResolvedValue([
      {
        text: '13.12.26',
        confidence: 1,
        box: { x: 0.1, y: 0.2, width: 0.3, height: 0.05 },
      },
      { text: 'L260316', confidence: 0.5 },
    ]);
    mods[NATIVE_MODULE_NAME] = { recognizeText };
    const lines = await new NativeTextRecognizer().recognizeText(
      'file:///tmp/a.jpg',
    );
    expect(lines).toEqual([
      {
        text: '13.12.26',
        confidence: 1,
        box: { x: 0.1, y: 0.2, width: 0.3, height: 0.05 },
      },
      { text: 'L260316', confidence: 0.5 },
    ]);
  });

  it('defaults: languages de-DE and en-US, language correction FALSE', async () => {
    const recognizeText = jest.fn().mockResolvedValue([]);
    mods[NATIVE_MODULE_NAME] = { recognizeText };
    await new NativeTextRecognizer().recognizeText('/tmp/a.heic');
    expect(recognizeText).toHaveBeenCalledWith('/tmp/a.heic', {
      languages: ['de-DE', 'en-US'],
      usesLanguageCorrection: false,
    });
  });

  it('passes explicit options through', async () => {
    const recognizeText = jest.fn().mockResolvedValue([]);
    mods[NATIVE_MODULE_NAME] = { recognizeText };
    await new NativeTextRecognizer().recognizeText('/tmp/a.heic', {
      languages: ['en-US'],
      usesLanguageCorrection: true,
    });
    expect(recognizeText).toHaveBeenCalledWith('/tmp/a.heic', {
      languages: ['en-US'],
      usesLanguageCorrection: true,
    });
  });

  it('rejects with RecognitionTimeoutError when the native call never answers', async () => {
    jest.useFakeTimers();
    mods[NATIVE_MODULE_NAME] = {
      recognizeText: jest.fn(() => new Promise(() => {})),
    };
    const settled = new NativeTextRecognizer().recognizeText('/tmp/a.jpg').then(
      () => null,
      (e: unknown) => e,
    );
    jest.advanceTimersByTime(30000);
    expect(await settled).toBeInstanceOf(RecognitionTimeoutError);
  });

  it('does not time out before 30 s', async () => {
    jest.useFakeTimers();
    let resolveNative: (v: unknown[]) => void = () => {};
    mods[NATIVE_MODULE_NAME] = {
      recognizeText: jest.fn(
        () => new Promise(res => (resolveNative = res as never)),
      ),
    };
    const pending = new NativeTextRecognizer().recognizeText('/tmp/a.jpg');
    jest.advanceTimersByTime(29999);
    resolveNative([{ text: 'ok', confidence: 1 }]);
    await expect(pending).resolves.toEqual([{ text: 'ok', confidence: 1 }]);
  });

  it('turns a native rejection into TextRecognitionError with the native code', async () => {
    mods[NATIVE_MODULE_NAME] = {
      recognizeText: jest
        .fn()
        .mockRejectedValue({ code: 'E_FILE_NOT_FOUND', message: 'nope' }),
    };
    const err = await new NativeTextRecognizer()
      .recognizeText('/tmp/missing.jpg')
      .catch(e => e);
    expect(err).toBeInstanceOf(TextRecognitionError);
    expect(err.code).toBe('E_FILE_NOT_FOUND');
  });

  it('fails loudly when the native module is missing', async () => {
    await expect(
      new NativeTextRecognizer().recognizeText('/tmp/a.jpg'),
    ).rejects.toBeInstanceOf(TextRecognizerUnavailableError);
  });

  it('createTextRecognizer never returns the fake, even without the native module', async () => {
    const r = createTextRecognizer();
    expect(r).toBeInstanceOf(NativeTextRecognizer);
    expect(r).not.toBeInstanceOf(FakeTextRecognizer);
    await expect(r.recognizeText('/tmp/a.jpg')).rejects.toBeInstanceOf(
      TextRecognizerUnavailableError,
    );
  });
});

describe('FakeTextRecognizer', () => {
  it('is labelled as fake and returns canned lines', async () => {
    const fake = new FakeTextRecognizer();
    expect(fake.isFake).toBe(true);
    const lines = await fake.recognizeText('/tmp/a.jpg');
    expect(lines[0].text).toMatch(/FAKE/);
    expect(fake.calls).toHaveLength(1);
  });
});

describe('isRunningOnSimulator (mocked NativeModules)', () => {
  it('is true only when the native constant isSimulator is exactly true', () => {
    mods[NATIVE_MODULE_NAME] = { recognizeText: jest.fn(), isSimulator: true };
    expect(isRunningOnSimulator()).toBe(true);
  });

  it('is false on a device build (isSimulator false)', () => {
    mods[NATIVE_MODULE_NAME] = { recognizeText: jest.fn(), isSimulator: false };
    expect(isRunningOnSimulator()).toBe(false);
  });

  it('is false when the module or the constant is missing, or has another type', () => {
    expect(isRunningOnSimulator()).toBe(false); // no module
    mods[NATIVE_MODULE_NAME] = { recognizeText: jest.fn() };
    expect(isRunningOnSimulator()).toBe(false); // no constant (an older build)
    mods[NATIVE_MODULE_NAME] = {
      recognizeText: jest.fn(),
      isSimulator: 'true',
    };
    expect(isRunningOnSimulator()).toBe(false);
    mods[NATIVE_MODULE_NAME] = { recognizeText: jest.fn(), isSimulator: 1 };
    expect(isRunningOnSimulator()).toBe(false);
  });
});
