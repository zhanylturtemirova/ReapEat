/**
 * GhostCostumeOff and the celebration screen (ST05, R11.2) in Jest with fake timers and a mocked
 * AccessibilityInfo. This proves the logic, the layers and the cleanup. It does not show how the
 * motion looks or feels, and it says nothing about a phone.
 *
 * "Only the normal ghost after the animation" is asserted by structure, not by animated style
 * values: when the sequence has ended the costume layer is not mounted at all and the final layer
 * holds the normal asset. That does not depend on how Jest steps Animated values.
 */
import React from 'react';
import { AccessibilityInfo, Image } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import GhostCostumeOff, {
  COSTUME_HOLD_MS,
  CROSSFADE_MS,
  SEQUENCE_MAX_MS,
} from '../GhostCostumeOff';
import CookingDoneScreen from '../../screens/CookingDoneScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { ghostNormal, ghostReaper } from '../../assets/reference';
import {
  BACK_TO_FRIDGE_LABEL,
  CELEBRATION_SUB_TEXT,
  CELEBRATION_TEXT,
} from '../../domain/cookingText';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

let reduceMotion = false;
let changeListener: ((on: boolean) => void) | null = null;
const remove = jest.fn();
let addSpy: jest.SpyInstance;
let isSpy: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  reduceMotion = false;
  changeListener = null;
  remove.mockClear();
  isSpy = jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockImplementation(() => Promise.resolve(reduceMotion));
  addSpy = jest
    .spyOn(AccessibilityInfo, 'addEventListener')
    .mockImplementation(((name: string, cb: (on: boolean) => void) => {
      if (name === 'reduceMotionChanged') {
        changeListener = cb;
      }
      return { remove };
    }) as never);
  isSpy.mockClear();
  addSpy.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// The ghost is hidden from VoiceOver, so the queries include hidden elements.
const H = { includeHiddenElements: true };
const flush = () => act(async () => {});
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });
const sourceOf = (testID: string) =>
  screen.getByTestId(testID, H).props.source as unknown;

describe('GhostCostumeOff', () => {
  it('starts with the costume ghost, then ends with only the normal ghost', async () => {
    render(<GhostCostumeOff />);
    await flush();
    expect(screen.getByTestId('ghost-costume-layer', H)).toBeTruthy();
    expect(sourceOf('ghost-costume-image')).toBe(ghostReaper);
    expect(screen.queryByTestId('ghost-final', H)).toBeNull();

    await advance(COSTUME_HOLD_MS - 50); // still holding the costume
    expect(screen.getByTestId('ghost-costume-layer', H)).toBeTruthy();
    expect(screen.queryByTestId('ghost-final', H)).toBeNull();

    await advance(SEQUENCE_MAX_MS + 200);
    expect(screen.queryByTestId('ghost-costume-layer', H)).toBeNull();
    expect(screen.queryByTestId('ghost-costume-image', H)).toBeNull();
    expect(screen.queryByTestId('ghost-moving', H)).toBeNull();
    expect(screen.getByTestId('ghost-final', H)).toBeTruthy();
    expect(sourceOf('ghost-normal-image')).toBe(ghostNormal);
    // rests still: more time changes nothing
    await advance(5000);
    expect(screen.getAllByTestId('ghost-normal-image', H)).toHaveLength(1);
    expect(screen.queryByTestId('ghost-costume-layer', H)).toBeNull();
  });

  it('keeps the whole sequence under 1.8 seconds', () => {
    expect(SEQUENCE_MAX_MS).toBeLessThan(1800);
    expect(COSTUME_HOLD_MS + CROSSFADE_MS).toBeLessThan(SEQUENCE_MAX_MS);
  });

  it('with Reduce Motion on shows only the final normal ghost at once', async () => {
    reduceMotion = true;
    render(<GhostCostumeOff />);
    await flush();
    expect(screen.getByTestId('ghost-final', H)).toBeTruthy();
    expect(sourceOf('ghost-normal-image')).toBe(ghostNormal);
    expect(screen.queryByTestId('ghost-costume-layer', H)).toBeNull();
    expect(screen.queryByTestId('ghost-moving', H)).toBeNull();
    await advance(10);
    expect(screen.queryByTestId('ghost-costume-layer', H)).toBeNull();
  });

  it('shows nothing (no costume flash) until the Reduce Motion setting is known', () => {
    render(<GhostCostumeOff />);
    expect(screen.queryByTestId('ghost-costume-layer', H)).toBeNull();
    expect(screen.queryByTestId('ghost-final', H)).toBeNull();
  });

  it('jumps to the still normal ghost when Reduce Motion is switched on mid-way', async () => {
    render(<GhostCostumeOff />);
    await flush();
    expect(screen.getByTestId('ghost-costume-layer', H)).toBeTruthy();
    await act(async () => {
      changeListener?.(true);
    });
    expect(screen.queryByTestId('ghost-costume-layer', H)).toBeNull();
    expect(screen.getByTestId('ghost-final', H)).toBeTruthy();
  });

  it('subscribes to reduceMotionChanged and unsubscribes on unmount', async () => {
    const view = render(<GhostCostumeOff />);
    await flush();
    expect(addSpy).toHaveBeenCalledWith(
      'reduceMotionChanged',
      expect.any(Function),
    );
    expect(isSpy).toHaveBeenCalledTimes(1);
    expect(remove).not.toHaveBeenCalled();
    view.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('is hidden from VoiceOver and its images are not accessibility elements', async () => {
    render(<GhostCostumeOff />);
    await flush();
    const box = screen.getByTestId('ghost-costume-off', H);
    expect(box.props.accessibilityElementsHidden).toBe(true);
    expect(box.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(box.props.accessible).toBe(false);
    expect(screen.getByTestId('ghost-costume-image', H).props.accessible).toBe(
      false,
    );
  });

  it('clears timers and logs no warning when unmounted mid-sequence', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    // Animated's own frame timers in the Jest environment are not ours to count, so the test
    // follows the component's safety timer by its delay and checks that unmount clears it.
    const setSpy = jest.spyOn(globalThis, 'setTimeout');
    const clearSpy = jest.spyOn(globalThis, 'clearTimeout');
    const view = render(<GhostCostumeOff />);
    await flush();
    await advance(200); // the sequence is running
    const safetyCall = setSpy.mock.results.find(
      (_r: unknown, i: number) => setSpy.mock.calls[i][1] === SEQUENCE_MAX_MS,
    );
    expect(safetyCall).toBeDefined();
    view.unmount();
    expect(clearSpy).toHaveBeenCalledWith(safetyCall!.value);
    await advance(SEQUENCE_MAX_MS * 3); // frames still queued by Animated run with no effect
    expect(errors).not.toHaveBeenCalled();
  });

  it('logs no warning when unmounted before the Reduce Motion answer arrives', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    const setSpy = jest.spyOn(globalThis, 'setTimeout');
    const view = render(<GhostCostumeOff />);
    view.unmount();
    await flush(); // the answer arrives after unmount and must be ignored
    // no sequence was started after unmount
    expect(
      setSpy.mock.calls.some((c: unknown[]) => c[1] === SEQUENCE_MAX_MS),
    ).toBe(false);
    await advance(SEQUENCE_MAX_MS * 2);
    expect(errors).not.toHaveBeenCalled();
  });
});

describe('CookingDoneScreen with the sequence', () => {
  const renderDone = (onDone = jest.fn()) => {
    render(
      <ThemeProvider>
        <CookingDoneScreen onDone={onDone} />
      </ThemeProvider>,
    );
    return onDone;
  };

  it('shows the text and the button from the first moment, with the costume ghost', async () => {
    renderDone();
    expect(screen.getByText(CELEBRATION_TEXT)).toBeTruthy();
    expect(screen.getByText(CELEBRATION_SUB_TEXT)).toBeTruthy();
    expect(screen.getByText(BACK_TO_FRIDGE_LABEL)).toBeTruthy();
    await flush();
    expect(screen.getByTestId('ghost-costume-layer', H)).toBeTruthy();
  });

  it('the button works while the animation runs and still after it ends', async () => {
    const onDone = renderDone();
    await flush();
    await advance(200); // the sequence is running (costume hold)
    expect(screen.getByTestId('ghost-moving', H)).toBeTruthy();
    fireEvent.press(screen.getByTestId('done-back-to-fridge'));
    expect(onDone).toHaveBeenCalledTimes(1);
    await advance(SEQUENCE_MAX_MS + 200);
    expect(screen.getByTestId('ghost-final', H)).toBeTruthy();
    fireEvent.press(screen.getByTestId('done-back-to-fridge'));
    expect(onDone).toHaveBeenCalledTimes(2);
  });

  it('leaving the screen mid-animation (unmount) causes no warning', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    const view = render(
      <ThemeProvider>
        <CookingDoneScreen onDone={() => {}} />
      </ThemeProvider>,
    );
    await flush();
    await advance(COSTUME_HOLD_MS + 100);
    view.unmount();
    await advance(SEQUENCE_MAX_MS * 2);
    expect(errors).not.toHaveBeenCalled();
  });

  it('uses no food-safety, shame or streak wording', async () => {
    renderDone();
    await flush();
    const banned =
      /\b(safe|unsafe|spoiled|spoilt|rotten|fresh|expired|waste|wasted|guilt|shame|streak|lazy)\b/i;
    const texts = screen
      .UNSAFE_getAllByType(require('react-native').Text)
      .map((n: { props: { children?: unknown } }) =>
        String(n.props.children ?? ''),
      );
    for (const t of texts) {
      expect(t).not.toMatch(banned);
    }
    expect(texts).toContain(CELEBRATION_TEXT);
  });
});

describe('Ghost variants', () => {
  it("'normal' and 'reaper' use different assets", () => {
    const Ghost = require('../Ghost').default;
    render(
      <>
        <Ghost variant="normal" testID="g-normal" />
        <Ghost variant="reaper" testID="g-reaper" />
        <Ghost testID="g-default" />
      </>,
    );
    expect(ghostNormal).not.toBe(ghostReaper);
    expect(screen.getByTestId('g-normal').props.source).toBe(ghostNormal);
    expect(screen.getByTestId('g-reaper').props.source).toBe(ghostReaper);
    expect(screen.getByTestId('g-default').props.source).toBe(ghostNormal);
    expect(Image).toBeDefined();
  });
});
