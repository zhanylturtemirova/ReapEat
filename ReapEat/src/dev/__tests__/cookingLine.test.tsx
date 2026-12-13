/**
 * Cooking Line demo (Debug only). Proves, with a FAKE voice: one shared current step for buttons,
 * Repeat and commands; the garlic answer comes from the recipe and keeps the step; Stop and
 * leaving the screen stop speech; and a refused microphone or missing voice leaves the buttons
 * working. It does not prove the real iOS speech or microphone (see the iPhone checklist).
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import CookingLineScreen from '../CookingLineScreen';
import { CookingLineController } from '../cookingLine/CookingLineController';
import { tomatoGarlicToast } from '../cookingLine/tomatoGarlicToast';
import { createNativeVoice, ListenStart, unavailableVoice, Voice } from '../cookingLine/voice';
import { ThemeProvider } from '../../theme/ThemeContext';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const STEPS = tomatoGarlicToast.steps;

interface FakeVoice extends Voice {
  spoken: string[];
  stops: number;
  finishSpeech(): void;
  transcript: string;
  startResult: ListenStart;
  listenStops: number;
}

function fakeVoice(): FakeVoice {
  let resolveSpeech: (() => void) | null = null;
  const v: FakeVoice = {
    canSpeak: true,
    canListen: true,
    spoken: [],
    stops: 0,
    listenStops: 0,
    transcript: '',
    startResult: 'started',
    speak(text) {
      v.spoken.push(text);
      return new Promise<void>(res => {
        resolveSpeech = res;
      });
    },
    stop() {
      v.stops++;
      resolveSpeech?.();
    },
    startListening: () => Promise.resolve(v.startResult),
    stopListening: () => {
      v.listenStops++;
      return Promise.resolve(v.transcript);
    },
    finishSpeech() {
      resolveSpeech?.();
    },
  };
  return v;
}

const flush = () => act(async () => {});

describe('CookingLineController', () => {
  it('buttons and spoken commands share one current step', () => {
    const voice = fakeVoice();
    const c = new CookingLineController(tomatoGarlicToast, voice);
    expect(c.getState().stepIndex).toBe(0);
    c.next(); // S09 Next button
    expect(c.getState().stepIndex).toBe(1);
    c.command('next step', { speak: true }); // spoken command
    expect(c.getState().stepIndex).toBe(2);
    c.back(); // S09 Previous button
    expect(c.getState().stepIndex).toBe(1);
    c.repeat();
    expect(c.getState().stepIndex).toBe(1);
    expect(voice.spoken.at(-1)).toBe(`Step 2 of 5. ${STEPS[1]}`);
  });

  it('How much garlic? is answered from the recipe and keeps the step', () => {
    const voice = fakeVoice();
    const c = new CookingLineController(tomatoGarlicToast, voice);
    c.next();
    const garlic = tomatoGarlicToast.ingredients.find(i => i.name === 'garlic');
    expect(garlic?.measure).toBe('1 clove');
    c.command('How much garlic?', { speak: true });
    expect(c.getState().stepIndex).toBe(1);
    expect(c.getState().lastReply).toBe(`The recipe lists garlic: ${garlic?.measure}.`);
    expect(voice.spoken.at(-1)).toBe(c.getState().lastReply);
    c.repeat();
    expect(voice.spoken.at(-1)).toBe(`Step 2 of 5. ${STEPS[1]}`);
  });

  it('Stop and the silence command stop speech without moving the step or ending', () => {
    const voice = fakeVoice();
    const c = new CookingLineController(tomatoGarlicToast, voice);
    c.next();
    c.readAloud();
    expect(c.getState().speaking).toBe(true);
    c.stopSpeaking();
    expect(c.getState().speaking).toBe(false);
    expect(voice.stops).toBeGreaterThan(0);
    c.readAloud();
    const before = voice.spoken.length;
    c.command('stop', { speak: true }); // spoken "stop": silence, not goodbye
    expect(voice.spoken.length).toBe(before); // no new speech
    expect(c.getState().speaking).toBe(false);
    expect(c.getState().ended).toBe(false);
    expect(c.getState().stepIndex).toBe(1);
  });

  it('a silent step change cuts off the old speech', () => {
    const voice = fakeVoice();
    const c = new CookingLineController(tomatoGarlicToast, voice);
    c.readAloud();
    const stops = voice.stops;
    c.next();
    expect(voice.stops).toBeGreaterThan(stops);
    expect(c.getState().speaking).toBe(false);
  });

  it('an old speech ending does not clear a newer speech', async () => {
    const voice = fakeVoice();
    const c = new CookingLineController(tomatoGarlicToast, voice);
    c.readAloud();
    c.repeat();
    await flush();
    expect(c.getState().speaking).toBe(true);
  });

  it('press to talk runs the transcript as a command and reads the reply', async () => {
    const voice = fakeVoice();
    voice.transcript = 'Next step';
    const c = new CookingLineController(tomatoGarlicToast, voice);
    await c.pressTalk();
    expect(c.getState().listening).toBe(true);
    await c.releaseTalk();
    expect(c.getState().listening).toBe(false);
    expect(c.getState().stepIndex).toBe(1);
    expect(c.getState().lastHeard).toBe('Next step');
    expect(voice.spoken.at(-1)).toBe(`Step 2 of 5. ${STEPS[1]}`);
  });

  it('releasing before the microphone opened still closes it', async () => {
    const voice = fakeVoice();
    voice.transcript = 'repeat';
    const c = new CookingLineController(tomatoGarlicToast, voice);
    const pressing = c.pressTalk();
    await c.releaseTalk();
    await pressing;
    expect(c.getState().listening).toBe(false);
    expect(voice.listenStops).toBe(1);
  });

  it('silence from the microphone gives a hint and changes nothing', async () => {
    const voice = fakeVoice();
    voice.transcript = '   ';
    const c = new CookingLineController(tomatoGarlicToast, voice);
    await c.pressTalk();
    await c.releaseTalk();
    expect(c.getState().stepIndex).toBe(0);
    expect(c.getState().notice).toMatch(/didn't hear/);
  });

  it.each<ListenStart>(['denied', 'unavailable'])(
    'microphone %s: a notice is shown and the buttons still work',
    async result => {
      const voice = fakeVoice();
      voice.startResult = result;
      const c = new CookingLineController(tomatoGarlicToast, voice);
      await c.pressTalk();
      expect(c.getState().listening).toBe(false);
      expect(c.getState().notice).not.toBeNull();
      c.next();
      expect(c.getState().stepIndex).toBe(1);
      c.readAloud();
      expect(voice.spoken.at(-1)).toBe(`Step 2 of 5. ${STEPS[1]}`);
    },
  );

  it('with no voice at all the buttons work and nothing throws', async () => {
    const c = new CookingLineController(tomatoGarlicToast, unavailableVoice);
    expect(c.getState().notice).toMatch(/not available/);
    c.next();
    c.repeat();
    c.stopSpeaking();
    await c.pressTalk();
    await c.releaseTalk();
    expect(c.getState().stepIndex).toBe(1);
    expect(c.getState().speaking).toBe(false);
  });

  it('dispose stops speech and the microphone', async () => {
    const voice = fakeVoice();
    const c = new CookingLineController(tomatoGarlicToast, voice);
    c.readAloud();
    await c.pressTalk();
    const stops = voice.stops;
    c.dispose();
    expect(voice.stops).toBeGreaterThan(stops);
    expect(voice.listenStops).toBe(1);
  });

  it('goodbye ends the session and the step does not move afterwards', () => {
    const c = new CookingLineController(tomatoGarlicToast, fakeVoice());
    c.next();
    c.command('goodbye', { speak: true });
    expect(c.getState().ended).toBe(true);
    c.next();
    expect(c.getState().stepIndex).toBe(1);
  });
});

describe('createNativeVoice', () => {
  it('is unavailable when the native module is missing (Release, Jest)', () => {
    const v = createNativeVoice(undefined);
    expect(v.canSpeak).toBe(false);
    expect(v.canListen).toBe(false);
  });

  it('never rejects when the native side fails', async () => {
    const v = createNativeVoice({
      speak: () => Promise.reject(new Error('x')),
      stop: () => Promise.reject(new Error('x')),
      startListening: () => Promise.reject(new Error('x')),
      stopListening: () => Promise.reject(new Error('x')),
    });
    await expect(v.speak('hi')).resolves.toBeUndefined();
    expect(() => v.stop()).not.toThrow();
    await expect(v.startListening()).resolves.toBe('unavailable');
    await expect(v.stopListening()).resolves.toBe('');
  });
});

describe('CookingLineScreen', () => {
  const renderScreen = (voice: Voice, onClose = jest.fn()) =>
    render(
      <ThemeProvider>
        <CookingLineScreen voice={voice} onClose={onClose} />
      </ThemeProvider>,
    );

  it('shows S09 with the demo recipe and one step shared by every control', async () => {
    const voice = fakeVoice();
    renderScreen(voice);
    expect(screen.getByTestId('step-label').props.children).toBe('Step 1 of 5');
    expect(screen.getByTestId('step-text').props.children).toBe(STEPS[0]);
    fireEvent.press(screen.getByTestId('step-next'));
    expect(screen.getByTestId('step-label').props.children).toBe('Step 2 of 5');
    fireEvent.press(screen.getByTestId('cl-read-aloud'));
    expect(voice.spoken.at(-1)).toBe(`Step 2 of 5. ${STEPS[1]}`);
    fireEvent.press(screen.getByTestId('step-previous'));
    expect(screen.getByTestId('step-label').props.children).toBe('Step 1 of 5');
    fireEvent.press(screen.getByTestId('cl-repeat'));
    expect(voice.spoken.at(-1)).toBe(`Step 1 of 5. ${STEPS[0]}`);
    fireEvent.press(screen.getByTestId('cl-stop'));
    expect(voice.stops).toBeGreaterThan(0);
  });

  it('hold to talk: Next step, then How much garlic?, then repeat', async () => {
    const voice = fakeVoice();
    renderScreen(voice);
    const say = async (text: string) => {
      voice.transcript = text;
      fireEvent(screen.getByTestId('cl-talk'), 'pressIn');
      await flush();
      fireEvent(screen.getByTestId('cl-talk'), 'pressOut');
      await flush();
    };
    await say('Next step');
    expect(screen.getByTestId('step-label').props.children).toBe('Step 2 of 5');
    await say('How much garlic?');
    expect(screen.getByTestId('step-label').props.children).toBe('Step 2 of 5');
    expect(screen.getByTestId('cl-reply').props.children).toBe(
      'Assistant: The recipe lists garlic: 1 clove.',
    );
    await say('repeat');
    expect(voice.spoken.at(-1)).toBe(`Step 2 of 5. ${STEPS[1]}`);
  });

  it('a refused microphone shows a notice and the buttons still work', async () => {
    const voice = fakeVoice();
    voice.startResult = 'denied';
    renderScreen(voice);
    fireEvent(screen.getByTestId('cl-talk'), 'pressIn');
    await flush();
    expect(screen.getByTestId('cl-notice')).toBeTruthy();
    fireEvent.press(screen.getByTestId('step-next'));
    expect(screen.getByTestId('step-label').props.children).toBe('Step 2 of 5');
  });

  it('leaving the screen stops speech', () => {
    const voice = fakeVoice();
    const onClose = jest.fn();
    const view = renderScreen(voice, onClose);
    fireEvent.press(screen.getByTestId('cl-read-aloud'));
    const stops = voice.stops;
    fireEvent.press(screen.getByTestId('steps-back'));
    expect(onClose).toHaveBeenCalled();
    view.unmount();
    expect(voice.stops).toBeGreaterThan(stops);
  });
});
