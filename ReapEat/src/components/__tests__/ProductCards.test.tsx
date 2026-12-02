import React from 'react';
import { PixelRatio, StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import IngredientCard, { cardHeight } from '../IngredientCard';
import CookLotCard from '../CookLotCard';
import FridgeView from '../../screens/FridgeView';
import { ThemeProvider } from '../../theme/ThemeContext';
import { Ingredient } from '../../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const NOW = new Date(2026, 10, 19, 12, 0, 0);
const LONG = 'Schmelzkäse Eckerl Mix Kräuter Paprika'; // 38 characters
const LONGER = 'Hand-made Schmelzkäse Eckerl Mix Kräuter Paprika'; // 48 characters

const item = (name: string, days: number | null, id = name): Ingredient => ({
  id,
  name,
  quantity: 250,
  unit: 'g',
  expiryDate: days === null ? null : new Date(2026, 10, 19 + days),
  dateType: days === null ? 'unknown' : 'useby',
  manufactureDate: null,
  isSample: false,
});

// eslint-disable-next-line @react-native/no-deep-imports
const dimsModule = require('react-native/Libraries/Utilities/useWindowDimensions');
const setScale = (scale: number) => {
  jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(scale);
  jest
    .spyOn(dimsModule, 'default')
    .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: scale });
};
beforeEach(() => setScale(1));
afterEach(() => jest.restoreAllMocks());

const wrap = (el: React.ReactElement) =>
  render(<ThemeProvider>{el}</ThemeProvider>);

const cardStyle = (id: string) =>
  StyleSheet.flatten(screen.getByTestId(`card-${id}`).props.style);

describe('Fridge card', () => {
  it('shows the name on one line with a tail ellipsis, and keeps the full name for VoiceOver', () => {
    wrap(
      <IngredientCard
        ingredient={item(LONGER, 5)}
        now={NOW}
        reserveGhostSlot={false}
        onPress={() => {}}
      />,
    );
    expect(LONGER.length).toBeGreaterThan(45);
    const name = screen.getByText(LONGER);
    expect(name.props.numberOfLines).toBe(1);
    expect(name.props.ellipsizeMode).toBe('tail');
    expect(
      screen.getByTestId(`card-${LONGER}`).props.accessibilityLabel,
    ).toContain(LONGER);
  });

  it('keeps Orangensaft whole in the accessibility label', () => {
    wrap(
      <IngredientCard
        ingredient={item('Orangensaft', 5)}
        now={NOW}
        reserveGhostSlot={false}
        onPress={() => {}}
      />,
    );
    expect(
      screen.getByTestId('card-Orangensaft').props.accessibilityLabel,
    ).toContain('Orangensaft');
    expect(screen.getByText('Orangensaft').props.numberOfLines).toBe(1);
  });

  it('keeps the date on one line and never hides it', () => {
    wrap(
      <IngredientCard
        ingredient={{
          ...item('Milk', 5),
          dateType: 'bestbefore',
          expiryDate: new Date(2026, 10, 24),
        }}
        now={NOW}
        reserveGhostSlot={false}
      />,
    );
    const date = screen.getByText('Best before 24 Nov');
    expect(date.props.numberOfLines).toBe(1);
    expect(date.props.adjustsFontSizeToFit).toBe(true);
  });

  it('has the same height for a short and a long name, with and without a ghost', () => {
    wrap(
      <>
        <IngredientCard
          ingredient={item('Milk', 5)}
          now={NOW}
          reserveGhostSlot={false}
        />
        <IngredientCard
          ingredient={item(LONG, 5)}
          now={NOW}
          reserveGhostSlot={false}
        />
        <IngredientCard
          ingredient={item('Eggs', 1)}
          now={NOW}
          reserveGhostSlot
        />
        <IngredientCard
          ingredient={item('Bread', null)}
          now={NOW}
          reserveGhostSlot
        />
      </>,
    );
    expect(screen.getByTestId('ghost-reaper')).toBeTruthy();
    const heights = ['Milk', LONG, 'Eggs', 'Bread'].map(
      id => cardStyle(id).height,
    );
    expect(typeof heights[0]).toBe('number');
    expect(new Set(heights).size).toBe(1);
  });

  it('grows the fixed height with the font scale up to the cap', () => {
    expect(cardHeight(1, false)).toBeLessThan(cardHeight(1.3, false));
    expect(cardHeight(0.8, false)).toBe(cardHeight(1, false));
    expect(cardHeight(3.1, true)).toBeGreaterThan(cardHeight(1.35, true));
    expect(cardHeight(9, true)).toBe(cardHeight(3.2, true));
    expect(cardHeight(1.4, true)).toBeGreaterThan(cardHeight(1.3, false));
  });

  it('reads the user font scale', () => {
    setScale(1.3);
    wrap(
      <IngredientCard
        ingredient={item('Milk', 5)}
        now={NOW}
        reserveGhostSlot={false}
      />,
    );
    // Milk shows no "Sample" line and no passed-date note, so only the base budget applies.
    expect(cardStyle('Milk').height).toBe(
      cardHeight(1.3, false, { sample: false, note: false }),
    );
  });
});

describe('Picture slot', () => {
  it('shows the first letter for a product without art, hidden from VoiceOver', () => {
    wrap(
      <IngredientCard
        ingredient={item('orangensaft', 5)}
        now={NOW}
        reserveGhostSlot={false}
      />,
    );
    expect(screen.getByText('O', { hidden: true })).toBeTruthy();
    const slot = screen.getByTestId('food-placeholder', { hidden: true });
    expect(slot.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(slot.props.accessibilityElementsHidden).toBe(true);
  });

  it.each(['Spinach', 'Tomatoes', 'Eggs', 'Bread'])(
    'keeps the art for %s and shows no letter',
    name => {
      wrap(
        <IngredientCard
          ingredient={item(name, 5)}
          now={NOW}
          reserveGhostSlot={false}
        />,
      );
      expect(
        screen.queryByTestId('food-placeholder', { hidden: true }),
      ).toBeNull();
    },
  );

  it('uses the same slot size with and without art', () => {
    wrap(
      <>
        <IngredientCard
          ingredient={item('Milk', 5)}
          now={NOW}
          reserveGhostSlot={false}
        />
        <IngredientCard
          ingredient={item('Eggs', 5)}
          now={NOW}
          reserveGhostSlot={false}
        />
      </>,
    );
    const box = StyleSheet.flatten(
      screen.getByTestId('food-placeholder', { hidden: true }).props.style,
    );
    expect(box.width).toBe(44);
    expect(box.height).toBe(44);
  });
});

describe('Cook lot card', () => {
  it('shows one name line with an ellipsis, the full name in the label and the placeholder', () => {
    wrap(
      <CookLotCard
        lot={item(LONGER, 5)}
        now={NOW}
        selected={false}
        selectable
      />,
    );
    const name = screen.getByText(LONGER);
    expect(name.props.numberOfLines).toBe(1);
    expect(name.props.ellipsizeMode).toBe('tail');
    expect(
      screen.getByTestId(`cook-lot-${LONGER}`).props.accessibilityLabel,
    ).toContain(LONGER);
    expect(screen.getByText('H', { hidden: true })).toBeTruthy();
  });

  it('has a minimum height and no fixed height', () => {
    wrap(
      <>
        <CookLotCard
          lot={item('Milk', 5)}
          now={NOW}
          selected={false}
          selectable
        />
        <CookLotCard lot={item('Eggs', 5)} now={NOW} selected selectable />
      </>,
    );
    for (const id of ['Milk', 'Eggs']) {
      const style = StyleSheet.flatten(
        screen.getByTestId(`cook-card-${id}`).props.style,
      );
      expect(style.minHeight).toBeGreaterThanOrEqual(100);
      expect(style.height).toBeUndefined();
    }
    expect(
      screen.queryAllByTestId('food-placeholder', { hidden: true }),
    ).toHaveLength(1);
  });
});

describe('Fridge grid', () => {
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
  const items = [
    item('Milk', 5),
    item('Orangensaft', 1),
    item(LONG, null),
    item('Tomatoes', 20),
  ];

  it('gives every card in the grid the same height', () => {
    wrap(<FridgeView {...props} items={items} />);
    expect(new Set(items.map(i => cardStyle(i.id).height)).size).toBe(1);
  });

  it('still renders one column with equal cards at very large text', () => {
    const scale = 2.5;
    setScale(scale);
    wrap(<FridgeView {...props} items={items} />);
    const heights = items.map(i => cardStyle(i.id).height);
    expect(new Set(heights).size).toBe(1);
    expect(heights[0]).toBe(
      cardHeight(scale, true, { sample: false, note: false }),
    );
  });
});
