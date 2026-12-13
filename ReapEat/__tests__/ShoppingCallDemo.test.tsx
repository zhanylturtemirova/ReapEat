/**
 * VOICE-QA-01. The Shopping Call Debug demo, one fixed scenario:
 * choose the recipe, hear the shopping list, ask "What do I need to buy?", repeat, end.
 * Also the entry path from the Cook tab, the text fallback and a refused microphone.
 * The voice here is a FAKE (or the missing native module). These tests do not prove the real
 * iOS speech, the microphone or the speech recognizer; that needs the iPhone check.
 */
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import App from '../App';
import ShoppingCallScreen from '../src/dev/ShoppingCallScreen';
import { ListenStart, createNativeVoice, Voice } from '../src/dev/cookingLine/voice';
import { InventoryService } from '../src/storage/InventoryService';
import { ThemeProvider } from '../src/theme/ThemeContext';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/storage/InventoryService', () => ({
  InventoryService: {
    allIngredients: jest.fn(async () => []),
    add: jest.fn(),
    createNew: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    deduct: jest.fn(),
    clearSampleIngredients: jest.fn(),
  },
}));
const svc = InventoryService as unknown as Record<string, jest.Mock>;
const WRITES = ['add', 'createNew', 'update', 'remove', 'deduct', 'clearSampleIngredients'];

const g = globalThis as unknown as { __DEV__: boolean };
const devBefore = g.__DEV__;
afterEach(() => {
  g.__DEV__ = devBefore;
});

const OPENING =
  'You can make a cheese omelette. You already have eggs and cheese. You only need to buy 10 grams of butter.';
const BUY = 'For the cheese omelette, buy 10 grams of butter.';
const QUESTION = 'What do I need to buy?';
const DENIED =
  'Microphone or speech recognition is not allowed. Use the question buttons or type. You can allow it in iPhone Settings > ReapEat.';

interface FakeVoice extends Voice {
  spoken: string[];
  stops: number;
  transcript: string;
  startResult: ListenStart;
}

function fakeVoice(): FakeVoice {
  const v: FakeVoice = {
    canSpeak: true,
    canListen: true,
    spoken: [],
    stops: 0,
    transcript: '',
    startResult: 'started',
    speak(text) {
      v.spoken.push(text);
      return new Promise<void>(() => undefined);
    },
    stop() {
      v.stops++;
    },
    startListening: () => Promise.resolve(v.startResult),
    stopListening: () => Promise.resolve(v.transcript),
  };
  return v;
}

const reply = () => screen.getByTestId('call-reply').props.children;
const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
const holdToTalk = async () => {
  await act(async () => {
    fireEvent(screen.getByTestId('call-talk'), 'pressIn');
  });
  await act(async () => {
    fireEvent(screen.getByTestId('call-talk'), 'pressOut');
  });
};

function renderDemo(voice: Voice) {
  render(
    <ThemeProvider>
      <ShoppingCallScreen voice={voice} onClose={jest.fn()} />
    </ThemeProvider>,
  );
}

async function startCall(voice: Voice) {
  renderDemo(voice);
  await press('result-demo-cheese-omelette');
  await press('simulate-call');
}

const disabled = (id: string) =>
  screen.getByTestId(id).props.accessibilityState?.disabled === true;

describe('entry path (Debug): Cook tab > Developer: Shopping Call (simulation)', () => {
  it('opens from the Cook tab with an empty fridge and closes again', async () => {
    g.__DEV__ = true;
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await press('tab-Cook');
    await screen.findByTestId('cook-screen');
    expect(screen.getByText('Developer: Shopping Call (simulation)')).toBeTruthy();
    await press('dev-shopping-call');
    await screen.findByTestId('shopping-call-plan');
    expect(screen.getByText('Shopping Call (simulation)')).toBeTruthy();

    // In Jest the native module is missing, as in a build without it: text-only call.
    await press('result-demo-cheese-omelette');
    await press('simulate-call');
    expect(reply()).toBe(OPENING);
    expect(screen.getByTestId('call-notice').props.children).toMatch(/System voice is not available/);
    fireEvent.changeText(screen.getByTestId('call-input'), QUESTION);
    await press('call-ask');
    expect(reply()).toBe(BUY);
    await press('call-end');
    expect(screen.getByTestId('call-ended')).toBeTruthy();
    await press('call-back');
    await press('shopping-close');
    await waitFor(() => expect(screen.queryByTestId('shopping-call-plan')).toBeNull());
    for (const m of WRITES) {
      expect(svc[m]).not.toHaveBeenCalled();
    }
  });

  it('the button is absent when __DEV__ is false', async () => {
    g.__DEV__ = false;
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await press('tab-Cook');
    await screen.findByTestId('cook-screen');
    expect(screen.queryByTestId('dev-shopping-call')).toBeNull();
  });
});

describe('the VOICE-QA-01 scenario', () => {
  it('by voice: hear the list, ask, repeat, end', async () => {
    const voice = fakeVoice();
    await startCall(voice);
    expect(screen.getByText('Simulated call')).toBeTruthy();
    expect(reply()).toBe(OPENING);
    expect(voice.spoken).toEqual([OPENING]);

    voice.transcript = QUESTION;
    await holdToTalk();
    expect(screen.getByTestId('call-heard').props.children).toBe(`You: ${QUESTION}`);
    expect(reply()).toBe(BUY);
    expect(voice.spoken.at(-1)).toBe(BUY);

    await press('call-repeat');
    expect(reply()).toBe(BUY);
    expect(voice.spoken.slice(-2)).toEqual([BUY, BUY]);

    const spokenBefore = voice.spoken.length;
    const stopsBefore = voice.stops;
    await press('call-end');
    expect(screen.getByTestId('call-ended')).toBeTruthy();
    expect(reply()).toBe('Call ended.');
    expect(voice.stops).toBeGreaterThan(stopsBefore);
    expect(voice.spoken.length).toBe(spokenBefore); // nothing is said after End
    for (const id of ['call-repeat', 'call-end', 'call-talk', 'ask-0']) {
      expect(disabled(id)).toBe(true);
    }
  });

  it('a spoken "repeat" repeats the list too', async () => {
    const voice = fakeVoice();
    await startCall(voice);
    voice.transcript = QUESTION;
    await holdToTalk();
    voice.transcript = 'Repeat';
    await holdToTalk();
    expect(reply()).toBe(BUY);
  });

  it('text fallback: the same scenario typed, with the Ask button and the keyboard Send', async () => {
    const voice = fakeVoice();
    await startCall(voice);
    fireEvent.changeText(screen.getByTestId('call-input'), QUESTION);
    await press('call-ask');
    expect(reply()).toBe(BUY);
    expect(screen.getByTestId('call-input').props.value).toBe('');

    fireEvent.changeText(screen.getByTestId('call-input'), 'repeat');
    await act(async () => {
      fireEvent(screen.getByTestId('call-input'), 'submitEditing');
    });
    expect(reply()).toBe(BUY);

    fireEvent.changeText(screen.getByTestId('call-input'), 'end');
    await press('call-ask');
    expect(screen.getByTestId('call-ended')).toBeTruthy();
    expect(screen.getByTestId('call-input').props.editable).toBe(false);
  });

  it('microphone refused: the notice appears and the typed scenario still works', async () => {
    const voice = fakeVoice();
    voice.startResult = 'denied';
    voice.transcript = QUESTION; // must not be used: nothing was recorded
    await startCall(voice);
    await holdToTalk();
    expect(screen.getByTestId('call-notice').props.children).toBe(DENIED);
    expect(reply()).toBe(OPENING);
    expect(screen.queryByTestId('call-heard')).toBeNull();
    expect(screen.getByText('Hold to talk')).toBeTruthy(); // not stuck in "Listening"

    fireEvent.changeText(screen.getByTestId('call-input'), QUESTION);
    await press('call-ask');
    expect(reply()).toBe(BUY);
    await press('call-repeat');
    expect(reply()).toBe(BUY);
    await press('call-end');
    expect(screen.getByTestId('call-ended')).toBeTruthy();
  });

  it('nothing heard: a hint, and the call goes on', async () => {
    const voice = fakeVoice();
    await startCall(voice);
    voice.transcript = '   ';
    await holdToTalk();
    expect(screen.getByTestId('call-notice').props.children).toMatch(/didn't hear anything/);
    expect(reply()).toBe(OPENING);
  });
});

describe('the JS side of the native voice bridge', () => {
  it('passes "denied" through and never rejects', async () => {
    const voice = createNativeVoice({
      speak: () => Promise.reject(new Error('x')),
      stop: () => Promise.reject(new Error('x')),
      startListening: () => Promise.resolve('denied'),
      stopListening: () => Promise.reject(new Error('x')),
    });
    expect(voice.canSpeak).toBe(true);
    await expect(voice.speak('hi')).resolves.toBeUndefined();
    expect(() => voice.stop()).not.toThrow();
    await expect(voice.startListening()).resolves.toBe('denied');
    await expect(voice.stopListening()).resolves.toBe('');
  });

  it('a failing start becomes "unavailable"', async () => {
    const voice = createNativeVoice({
      speak: () => Promise.resolve('finished'),
      stop: () => Promise.resolve(),
      startListening: () => Promise.reject(new Error('x')),
      stopListening: () => Promise.resolve('heard'),
    });
    await expect(voice.startListening()).resolves.toBe('unavailable');
    await expect(voice.stopListening()).resolves.toBe('heard');
  });
});
