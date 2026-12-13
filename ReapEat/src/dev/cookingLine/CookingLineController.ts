/**
 * DEBUG ONLY. State and behaviour of the Cooking Line demo, without React. One DialogueEngine
 * session holds the only current step: the S09 buttons, the Repeat button and spoken commands all
 * go through `command()`, so they cannot disagree.
 */
import { DialogueEngine, Intent } from './engine';
import { Recipe } from './recipe';
import { Voice } from './voice';

export interface CookingLineState {
  /** 0-based, from the engine. */
  stepIndex: number;
  ended: boolean;
  speaking: boolean;
  listening: boolean;
  /** Last thing the assistant said (shown on screen even when speech is off). */
  lastReply: string;
  /** Last recognized or typed command. */
  lastHeard: string;
  /** Plain-language note when voice is not available. Buttons keep working. */
  notice: string | null;
}

export type Listener = (state: CookingLineState) => void;

const SESSION = 'cooking-line-s09';

export class CookingLineController {
  private readonly engine: DialogueEngine;
  private readonly voice: Voice;
  private readonly listeners = new Set<Listener>();
  private state: CookingLineState;
  /** Increments on every speech start or stop, so an old speech cannot clear a newer one. */
  private speechToken = 0;
  private releasedEarly = false;
  private starting = false;
  private disposed = false;

  constructor(recipe: Recipe, voice: Voice) {
    this.engine = new DialogueEngine(recipe);
    this.voice = voice;
    const first = this.engine.start(SESSION);
    this.state = {
      stepIndex: first.state.stepIndex,
      ended: false,
      speaking: false,
      listening: false,
      lastReply: first.reply,
      lastHeard: '',
      notice: voice.canSpeak ? null : 'System voice is not available in this build.',
    };
  }

  getState(): CookingLineState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Runs one command through the dialogue engine. `speak` controls whether the reply is read out.
   * Returns the engine intent so callers and tests can see what happened.
   */
  command(text: string, options: { speak: boolean }): Intent {
    const turn = this.engine.handle(SESSION, text);
    this.set({
      stepIndex: turn.state.stepIndex,
      ended: turn.state.ended,
      lastReply: turn.reply,
      lastHeard: text,
    });
    if (turn.stopSpeech) {
      this.stopSpeaking();
    } else if (options.speak) {
      this.say(turn.reply);
    } else {
      this.stopSpeaking();
    }
    return turn.intent;
  }

  /** S09 Next/Previous buttons. Silent: the step text is on screen. */
  next(): void {
    this.command('next', { speak: false });
  }
  back(): void {
    this.command('back', { speak: false });
  }
  /** Repeat button: reads the current step aloud. */
  repeat(): void {
    this.command('repeat', { speak: true });
  }

  /** Read aloud button: reads the current step. Same as repeat. */
  readAloud(): void {
    this.repeat();
  }

  /** Stop button: stops speech only. Does not move the step and does not end the session. */
  stopSpeaking(): void {
    this.speechToken++;
    this.voice.stop();
    if (this.state.speaking) {
      this.set({ speaking: false });
    }
  }

  /** Press-to-talk, button pressed. */
  async pressTalk(): Promise<void> {
    if (this.state.listening || this.starting || this.state.ended) {
      return;
    }
    this.starting = true;
    this.releasedEarly = false;
    this.stopSpeaking();
    const result = await this.voice.startListening();
    this.starting = false;
    if (this.disposed) {
      await this.voice.stopListening();
      return;
    }
    if (result === 'denied') {
      this.set({
        notice:
          'Microphone or speech recognition is not allowed. Use the buttons, or allow it in iPhone Settings > ReapEat.',
      });
      return;
    }
    if (result === 'unavailable') {
      this.set({
        notice: 'Speech recognition is not available here. Use the buttons.',
      });
      return;
    }
    this.set({ listening: true, notice: null });
    if (this.releasedEarly) {
      await this.releaseTalk();
    }
  }

  /** Press-to-talk, button released. The transcript is run as a command and read out. */
  async releaseTalk(): Promise<void> {
    if (this.starting) {
      this.releasedEarly = true;
      return;
    }
    if (!this.state.listening) {
      return;
    }
    this.set({ listening: false });
    const heard = (await this.voice.stopListening()).trim();
    if (this.disposed) {
      return;
    }
    if (heard === '') {
      this.set({
        lastHeard: '',
        notice: "I didn't hear anything. Hold the button and speak.",
      });
      return;
    }
    this.set({ notice: null });
    this.command(heard, { speak: true });
  }

  /** Leaving the screen: stop speech and the microphone. */
  dispose(): void {
    this.disposed = true;
    this.speechToken++;
    this.voice.stop();
    if (this.state.listening) {
      this.voice.stopListening().catch(() => undefined);
    }
    this.listeners.clear();
  }

  private say(text: string): void {
    if (!this.voice.canSpeak) {
      return; // the reply is still on screen
    }
    const token = ++this.speechToken;
    this.set({ speaking: true });
    this.voice.speak(text).then(() => {
      if (token === this.speechToken && !this.disposed) {
        this.set({ speaking: false });
      }
    });
  }

  private set(patch: Partial<CookingLineState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(l => l(this.state));
  }
}
