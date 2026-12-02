/**
 * Fridge header cluster (Add, Allergens, light/dark toggle) and the centered title, through the
 * real App, the real ThemeProvider and the real UserPreferencesStore on the AsyncStorage mock.
 * InventoryService is a stub. This proves wiring and persistence in Jest. It does not prove real
 * taps, how legible the icons are over the painting, VoiceOver or the largest text on a phone.
 * @format
 */
import React from 'react';
import { Appearance, ScrollView, StyleSheet } from 'react-native';
import {
  act,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';

// Parallel Jest workers can stall a test for more than the 1000 ms default.
configure({ asyncUtilTimeout: 5000 });
import App from '../App';
import { UserPreferencesStore } from '../src/storage/UserPreferencesStore';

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

let systemScheme: 'light' | 'dark' = 'light';

beforeEach(async () => {
  jest.restoreAllMocks();
  systemScheme = 'light';
  jest.spyOn(Appearance, 'getColorScheme').mockImplementation(() => systemScheme);
  await UserPreferencesStore.clear();
});

const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};

async function openFridge() {
  render(<App />);
  await screen.findByTestId('fridge-screen');
}

const flat = (id: string) =>
  StyleSheet.flatten(screen.getByTestId(id).props.style);

describe('header cluster', () => {
  it('has Add, Allergens and the toggle, labelled, at least 44 pt', async () => {
    await openFridge();
    const specs: Array<[string, string]> = [
      ['add-button', 'Add product'],
      ['allergens-button', 'Allergens and settings'],
      ['theme-toggle', 'Switch to dark mode'],
    ];
    for (const [id, label] of specs) {
      const el = screen.getByTestId(id);
      expect(el.props.accessibilityRole).toBe('button');
      expect(el.props.accessibilityLabel).toBe(label);
      const style = flat(id);
      expect(style.height).toBeGreaterThanOrEqual(44);
      expect(style.minWidth).toBeGreaterThanOrEqual(44);
    }
    expect(screen.getByTestId('theme-toggle').props.accessibilityHint).toMatch(
      /dark/,
    );
  });

  it('keeps the order Add, Allergens, toggle (toggle rightmost)', async () => {
    await openFridge();
    const ids = screen
      .getByTestId('header-controls')
      .children.map(c => (typeof c === 'string' ? c : c.props.testID));
    expect(ids).toEqual(['add-button', 'allergens-button', 'theme-toggle']);
  });

  it('shows no old Settings text button', async () => {
    await openFridge();
    expect(screen.queryByTestId('settings-button')).toBeNull();
    expect(screen.queryByText('Settings')).toBeNull();
  });

  it('keeps the pill label on one line with a capped text scale', async () => {
    await openFridge();
    const label = screen.getByText('Allergens');
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.ellipsizeMode).toBe('tail');
    expect(label.props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.3);
  });
});

describe('theme toggle', () => {
  it('shows the moon in light and the sun in dark, and switches both ways', async () => {
    await openFridge();
    expect(screen.getByTestId('kitchen-day')).toBeTruthy();
    expect(screen.getByTestId('theme-icon-moon')).toBeTruthy();
    expect(screen.queryByTestId('theme-icon-sun')).toBeNull();

    await press('theme-toggle');
    expect(screen.getByTestId('kitchen-night')).toBeTruthy();
    expect(screen.getByTestId('theme-icon-sun')).toBeTruthy();
    expect(screen.queryByTestId('theme-icon-moon')).toBeNull();
    expect(screen.getByTestId('theme-toggle').props.accessibilityLabel).toBe(
      'Switch to light mode',
    );
    expect((await UserPreferencesStore.get()).appearance).toBe('dark');

    await press('theme-toggle');
    expect(screen.getByTestId('kitchen-day')).toBeTruthy();
    expect(screen.getByTestId('theme-icon-moon')).toBeTruthy();
    expect((await UserPreferencesStore.get()).appearance).toBe('light');
  });

  it('shows the sun first when the iPhone is dark', async () => {
    systemScheme = 'dark';
    await openFridge();
    expect(screen.getByTestId('kitchen-night')).toBeTruthy();
    expect(screen.getByTestId('theme-icon-sun')).toBeTruthy();
  });

  it('stays on system until the first tap', async () => {
    await openFridge();
    expect((await UserPreferencesStore.get()).appearance).toBe('system');
  });

  it('is remembered after a remount', async () => {
    await openFridge();
    await press('theme-toggle');
    screen.unmount();
    await openFridge();
    await waitFor(() => expect(screen.getByTestId('kitchen-night')).toBeTruthy());
    expect(screen.getByTestId('theme-icon-sun')).toBeTruthy();
  });

  it('is turned off as "follow my iPhone" in Allergens and settings after a tap', async () => {
    await openFridge();
    await press('theme-toggle');
    await press('allergens-button');
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('follow-system-switch').props.value).toBe(false);
  });
});

describe('Add', () => {
  it('opens Add Product in the real fridge', async () => {
    await openFridge();
    await press('add-button');
    expect(await screen.findByTestId('add-product-screen')).toBeTruthy();
  });

  it('only explains in the sample fridge, which stays available with the cluster', async () => {
    await openFridge();
    await act(async () => {
      fireEvent.press(screen.getByText('Try a sample fridge'));
    });
    await screen.findByTestId('sample-banner');
    expect(screen.getByTestId('allergens-button')).toBeTruthy();
    expect(screen.getByTestId('theme-toggle')).toBeTruthy();
    await press('add-button');
    expect(screen.queryByTestId('add-product-screen')).toBeNull();
    expect(screen.getByTestId('sample-add-note')).toBeTruthy();
  });
});

describe('Allergens', () => {
  it('opens the settings screen with the allergen section', async () => {
    await openFridge();
    await press('allergens-button');
    await screen.findByTestId('settings-screen');
    expect(screen.getByTestId('settings-allergens')).toBeTruthy();
    expect(screen.getByText('Allergens and settings')).toBeTruthy();
  });

  it('scrolls to the section once it is laid out', async () => {
    const spy = jest.fn();
    await openFridge();
    await press('allergens-button');
    await screen.findByTestId('settings-screen');
    const scroll = screen
      .UNSAFE_getAllByType(ScrollView)
      .find(n => n.props.testID === 'settings-scroll');
    if (!scroll) {
      throw new Error('settings scroll view not found');
    }
    // The jest ScrollView mock is a class component: replace its scrollTo on the instance.
    (scroll.instance as unknown as { scrollTo: jest.Mock }).scrollTo = spy;
    await act(async () => {
      fireEvent(screen.getByTestId('settings-allergens'), 'layout', {
        nativeEvent: { layout: { x: 0, y: 300, width: 300, height: 900 } },
      });
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith({ y: 292, animated: false });
  });
});

describe('title', () => {
  it('is centered, fits one line and shrinks instead of wrapping', async () => {
    await openFridge();
    const title = screen.getByText('My little fridge');
    expect(title.props.accessibilityRole).toBe('header');
    expect(StyleSheet.flatten(title.props.style).textAlign).toBe('center');
    expect(title.props.adjustsFontSizeToFit).toBe(true);
    expect(title.props.minimumFontScale).toBe(0.7);
    expect([1, 2]).toContain(title.props.numberOfLines);
  });

  it('says Sample fridge in sample mode, centered too', async () => {
    await openFridge();
    await act(async () => {
      fireEvent.press(screen.getByText('Try a sample fridge'));
    });
    const title = await screen.findByText('Sample fridge');
    expect(StyleSheet.flatten(title.props.style).textAlign).toBe('center');
  });
});
