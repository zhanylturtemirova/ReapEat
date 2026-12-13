/**
 * DEBUG ONLY. Voice bridge for the Cooking Line demo: iOS system speech (AVSpeechSynthesizer) and
 * system speech recognition (SFSpeechRecognizer), through the Debug-only native module
 * CookingLineVoice (ios/ReapEat/CookingLineVoice.swift). The module is compiled only into Debug
 * builds, so in a Release build or in Jest NativeModules.CookingLineVoice is undefined and every
 * call here degrades to "unavailable". Buttons never depend on this file.
 */
import { NativeModules } from 'react-native';

export type ListenStart = 'started' | 'denied' | 'unavailable';

export interface Voice {
  /** True when the native module exists (a Debug build on iOS). */
  readonly canSpeak: boolean;
  readonly canListen: boolean;
  /** Resolves when the speech ended or was stopped. Never rejects. */
  speak(text: string): Promise<void>;
  /** Cuts off the current speech. Safe to call at any time. */
  stop(): void;
  /** Asks for the permissions on first use, then opens the microphone. */
  startListening(): Promise<ListenStart>;
  /** Stops the microphone and resolves with the final transcript ('' if none). Never rejects. */
  stopListening(): Promise<string>;
}

interface NativeVoice {
  speak(text: string): Promise<string>;
  stop(): Promise<void>;
  startListening(): Promise<ListenStart>;
  stopListening(): Promise<string>;
}

/** A voice with nothing behind it. Used when the native module is missing. */
export const unavailableVoice: Voice = {
  canSpeak: false,
  canListen: false,
  speak: () => Promise.resolve(),
  stop: () => {},
  startListening: () => Promise.resolve('unavailable'),
  stopListening: () => Promise.resolve(''),
};

export function createNativeVoice(
  native: NativeVoice | undefined = NativeModules.CookingLineVoice,
): Voice {
  if (!native) {
    return unavailableVoice;
  }
  return {
    canSpeak: true,
    canListen: true,
    speak: text =>
      native.speak(text).then(
        () => undefined,
        () => undefined,
      ),
    stop: () => {
      native.stop().catch(() => undefined);
    },
    startListening: () => native.startListening().catch(() => 'unavailable'),
    stopListening: () => native.stopListening().catch(() => ''),
  };
}
