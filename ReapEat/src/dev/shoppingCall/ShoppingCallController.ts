/**
 * DEBUG ONLY (Shopping Call simulation). Connects a ShoppingCallSession to the iOS voice (the same
 * Voice bridge as the Cooking Line demo). Text answers are always shown; speech and the
 * microphone are optional: a refused microphone or a missing voice leaves the buttons and the
 * text input working.
 */
import { Voice } from '../cookingLine/voice';
import { ShoppingCallSession } from './ShoppingCallSession';
import { ShoppingList } from './shoppingList';

export interface ShoppingCallState {
  recommendation: ShoppingList;
  /** Title of the recipe offered for a switch, waiting for yes/no. */
  pendingTitle: string | null;
  ended: boolean;
  speaking: boolean;
  listening: boolean;
  lastHeard: string;
  /** What the assistant said last (also what is spoken). */
  lastReply: string;
  notice: string | null;
}

type Listener = (s: ShoppingCallState) => void;

export class ShoppingCallController {
  private readonly session: ShoppingCallSession;
  private readonly voice: Voice;
  private readonly resolveTitle: (id: string) => string | null;
  private readonly listeners = new Set<Listener>();
  private state: ShoppingCallState;
  private speechToken = 0;
  private starting = false;
  private releasedEarly = false;
  private disposed = false;

  constructor(
    session: ShoppingCallSession,
    voice: Voice,
    resolveTitle: (id: string) => string | null,
  ) {
    this.session = session;
    this.voice = voice;
    this.resolveTitle = resolveTitle;
    this.state = {
      recommendation: session.recommendation,
      pendingTitle: null,
      ended: false,
      speaking: false,
      listening: false,
      lastHeard: '',
      lastReply: session.opening(),
      notice: voice.canSpeak ? null : 'System voice is not available in this build. Answers are shown as text.',
    };
  }

  getState(): ShoppingCallState {
    return this.state;
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  }

  /** Reads the opening line aloud. */
  start(): void {
    this.say(this.state.lastReply);
  }

  /** Any question, from a button, the text input or the microphone. Answer is spoken. */
  ask(question: string): void {
    const turn = this.session.ask(question);
    const pendingId = this.session.pendingOffer;
    this.set({
      recommendation: this.session.recommendation,
      pendingTitle: pendingId ? this.resolveTitle(pendingId) : null,
      ended: turn.ended,
      lastHeard: question,
      lastReply: turn.text,
    });
    if (turn.ended) {
      this.stopSpeaking(); // End stops the voice and says nothing more
    } else {
      this.say(turn.text);
    }
  }

  repeat(): void {
    this.ask('repeat');
  }

  /** End button. Stops speech and ends the simulated call. */
  end(): void {
    this.ask('end');
  }

  stopSpeaking(): void {
    this.speechToken++;
    this.voice.stop();
    if (this.state.speaking) {
      this.set({ speaking: false });
    }
  }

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
          'Microphone or speech recognition is not allowed. Use the question buttons or type. You can allow it in iPhone Settings > ReapEat.',
      });
      return;
    }
    if (result === 'unavailable') {
      this.set({ notice: 'Speech recognition is not available here. Use the question buttons or type.' });
      return;
    }
    this.set({ listening: true, notice: null });
    if (this.releasedEarly) {
      await this.releaseTalk();
    }
  }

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
      this.set({ lastHeard: '', notice: "I didn't hear anything. Hold the button and speak." });
      return;
    }
    this.set({ notice: null });
    this.ask(heard);
  }

  /** Leaving the screen stops speech and the microphone. */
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
      return;
    }
    const token = ++this.speechToken;
    this.set({ speaking: true });
    this.voice.speak(text).then(() => {
      if (token === this.speechToken && !this.disposed) {
        this.set({ speaking: false });
      }
    });
  }

  private set(patch: Partial<ShoppingCallState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(l => l(this.state));
  }
}
