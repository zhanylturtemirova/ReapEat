/**
 * Status bar follows the app theme, fixed card height is budgeted from the data shown, the
 * near-date border does not shift card text, and the kitchen header never stretches the art.
 * Jest only: no real status bar, no phone. See the screenshots README for simulator evidence.
 * @format
 */
import React from 'react';
import { PixelRatio, StatusBar, StyleSheet, Appearance } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import IngredientCard, {
  CARD_BORDER,
  CARD_BORDER_NEAR,
  WORST_CASE_EXTRAS,
  cardExtrasFor,
  cardHeight,
} from '../IngredientCard';
import KitchenHeader from '../KitchenHeader';
import ThemedStatusBar from '../ThemedStatusBar';
import FridgeView from '../../screens/FridgeView';
import { ThemeProvider, useTheme } from '../../theme/ThemeContext';
import {
  ART_DAY,
  ART_NIGHT,
  ART_TOP_CROP_PX,
  headerArtLayout,
  headerSceneHeight,
} from '../kitchenHeaderLayout';
import { Ingredient } from '../../types';
import { AppearanceSetting } from '../../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const NOW = new Date(2026, 10, 19, 12, 0, 0);
const item = (
  name: string,
  days: number | null,
  extra: Partial<Ingredient> = {},
): Ingredient => ({
  id: name,
  name,
  quantity: 250,
  unit: 'g',
  expiryDate: days === null ? null : new Date(2026, 10, 19 + days),
  dateType: days === null ? 'unknown' : 'useby',
  manufactureDate: null,
  isSample: false,
  ...extra,
});

// eslint-disable-next-line @react-native/no-deep-imports
const dimsModule = require('react-native/Libraries/Utilities/useWindowDimensions');
const setScale = (scale: number) => {
  jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(scale);
  jest
    .spyOn(dimsModule, 'default')
    .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: scale });
};
let systemScheme: 'light' | 'dark' = 'light';
beforeEach(() => {
  systemScheme = 'light';
  jest.spyOn(Appearance, 'getColorScheme').mockImplementation(() => systemScheme);
  setScale(1);
});
afterEach(() => jest.restoreAllMocks());

const wrap = (el: React.ReactElement) =>
  render(<ThemeProvider>{el}</ThemeProvider>);
const cardStyle = (id: string) =>
  StyleSheet.flatten(screen.getByTestId(`card-${id}`).props.style);

describe('status bar follows the app theme', () => {
  let setAppearance: (s: AppearanceSetting) => Promise<void>;
  function Grab() {
    setAppearance = useTheme().setAppearance;
    return null;
  }
  const bar = () => screen.UNSAFE_getByType(StatusBar).props.barStyle;
  // The provider reads the saved preference once on mount; let that finish before toggling.
  const mount = async () => {
    wrap(
      <>
        <Grab />
        <ThemedStatusBar />
      </>,
    );
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(resolve, 0));
    });
  };

  it('is dark-content when the app is light, even if the iPhone is dark', async () => {
    systemScheme = 'dark';
    await mount();
    await act(async () => setAppearance('light'));
    expect(bar()).toBe('dark-content');
  });

  it('is light-content when the app is dark, even if the iPhone is light', async () => {
    systemScheme = 'light';
    await mount();
    await act(async () => setAppearance('dark'));
    expect(bar()).toBe('light-content');
  });

  it('changes at once after a toggle, both directions', async () => {
    await mount();
    await act(async () => setAppearance('light'));
    expect(bar()).toBe('dark-content');
    await act(async () => setAppearance('dark'));
    expect(bar()).toBe('light-content');
    await act(async () => setAppearance('light'));
    expect(bar()).toBe('dark-content');
  });

  it('follows the iPhone only when the setting is System', async () => {
    systemScheme = 'dark';
    await mount();
    await act(async () => setAppearance('system'));
    expect(bar()).toBe('light-content');
  });
});

describe('card height budget', () => {
  const plain = [item('Milk', 5), item('Eggs', 1), item('Bread', null)];
  const none = { sample: false, note: false };

  it('finds the extra lines from the data', () => {
    expect(cardExtrasFor(plain, NOW)).toEqual(none);
    expect(cardExtrasFor([...plain, item('Old', -2)], NOW)).toEqual({
      sample: false,
      note: true,
    });
    expect(
      cardExtrasFor([...plain, item('Fake', 5, { isSample: true })], NOW),
    ).toEqual({ sample: true, note: false });
  });

  it('is smaller without the extra lines and larger with each of them (two columns)', () => {
    const base = cardHeight(1, false, none);
    expect(base).toBe(105);
    expect(cardHeight(1, false, { sample: true, note: false })).toBeGreaterThan(base);
    expect(cardHeight(1, false, { sample: false, note: true })).toBeGreaterThan(base);
    expect(cardHeight(1, false, WORST_CASE_EXTRAS)).toBe(130);
    // no argument = the earlier worst-case budget
    expect(cardHeight(1, false)).toBe(130);
  });

  it('is smaller without the extra lines and larger with them (single-column fallback)', () => {
    expect(cardHeight(1.4, true, none)).toBeLessThan(
      cardHeight(1.4, true, WORST_CASE_EXTRAS),
    );
    expect(cardHeight(1, true)).toBe(178);
    expect(cardHeight(1.4, true, { sample: true, note: false })).toBeGreaterThan(
      cardHeight(1.4, true, none),
    );
  });

  it('keeps the font-scale scaling and the cap', () => {
    expect(cardHeight(1.3, false, none)).toBeGreaterThan(cardHeight(1, false, none));
    expect(cardHeight(9, true, none)).toBe(cardHeight(3.2, true, none));
    expect(cardHeight(0.7, false, none)).toBe(cardHeight(1, false, none));
  });

  const props = {
    mode: 'real' as const,
    status: 'ready' as const,
    error: null,
    now: NOW,
    onTrySample: jest.fn(),
    onBackToReal: jest.fn(),
    onRetry: jest.fn(),
    onCook: jest.fn(),
    onAdd: jest.fn(),
  };

  it('grid with no extra line: every card has the small height', () => {
    wrap(<FridgeView {...props} items={plain} />);
    const heights = plain.map(i => cardStyle(i.id).height);
    expect(new Set(heights).size).toBe(1);
    expect(heights[0]).toBe(cardHeight(1, false, none));
  });

  it('one passed date makes every card taller, and still equal', () => {
    const list = [...plain, item('Old', -2)];
    wrap(<FridgeView {...props} items={list} />);
    const heights = list.map(i => cardStyle(i.id).height);
    expect(new Set(heights).size).toBe(1);
    expect(heights[0]).toBe(cardHeight(1, false, { sample: false, note: true }));
    expect(heights[0]).toBeGreaterThan(cardHeight(1, false, none));
  });

  it('a sample badge makes every card taller, and still equal', () => {
    const list = [item('A', 5, { isSample: true }), item('B', 6)];
    wrap(<FridgeView {...props} items={list} />);
    const heights = list.map(i => cardStyle(i.id).height);
    expect(new Set(heights).size).toBe(1);
    expect(heights[0]).toBe(cardHeight(1, false, { sample: true, note: false }));
  });

  it('single column at large text: equal, and smaller without the extra lines', () => {
    setScale(2);
    wrap(<FridgeView {...props} items={plain} />);
    const heights = plain.map(i => cardStyle(i.id).height);
    expect(new Set(heights).size).toBe(1);
    expect(heights[0]).toBe(cardHeight(2, true, none));
    expect(heights[0]).toBeLessThan(cardHeight(2, true));
  });
});

describe('near-date border does not shift the text', () => {
  it('border plus padding is the same for near and normal cards', () => {
    wrap(
      <>
        <IngredientCard ingredient={item('Far', 20)} now={NOW} reserveGhostSlot={false} />
        <IngredientCard ingredient={item('Near', 1)} now={NOW} reserveGhostSlot />
      </>,
    );
    const far = cardStyle('Far');
    const near = cardStyle('Near');
    expect(far.borderWidth).toBe(CARD_BORDER);
    expect(near.borderWidth).toBe(CARD_BORDER_NEAR);
    expect(near.borderWidth + near.padding).toBe(far.borderWidth + far.padding);
    expect(near.height).toBe(far.height);
  });
});

describe('kitchen header never stretches the art', () => {
  it('uses cover, a box with the file aspect ratio, and a crop below the baked band', () => {
    wrap(<KitchenHeader />);
    const art = screen.getByTestId('kitchen-art');
    expect(art.props.resizeMode).toBe('cover');
    const st = StyleSheet.flatten(art.props.style);
    expect(st.width / st.height).toBeCloseTo(ART_DAY.width / ART_DAY.height, 5);
    // The top edge of the file (the band) lies above the visible box.
    expect(st.top + ART_TOP_CROP_PX * (st.height / ART_DAY.height)).toBeLessThanOrEqual(0.0001);
  });

  it.each([
    ['iPhone SE class', 375, 667, 20],
    ['iPhone 17', 393, 852, 59],
    ['Pro Max class', 440, 956, 62],
  ])('%s: keeps the aspect ratio, covers the box, drops the band', (_n, w, h, inset) => {
    for (const art of [ART_DAY, ART_NIGHT]) {
      const box = headerSceneHeight(h) + inset;
      const l = headerArtLayout(w, box, art);
      expect(l.imageWidth / l.imageHeight).toBeCloseTo(art.width / art.height, 5);
      expect(l.imageWidth).toBeGreaterThanOrEqual(w - 0.001);
      // the visible part of the picture ends at the bottom edge of the box
      expect(l.top + l.imageHeight).toBeCloseTo(box, 5);
      // everything above the crop line is outside the box
      const scale = l.imageWidth / art.width;
      expect(l.top + ART_TOP_CROP_PX * scale).toBeLessThanOrEqual(0.001);
      expect(l.left).toBeLessThanOrEqual(0);
      expect(l.left).toBeGreaterThanOrEqual(w - l.imageWidth - 0.001);
    }
  });
});
