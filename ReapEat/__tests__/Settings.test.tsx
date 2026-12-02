/**
 * Settings (S12) through the real App. AsyncStorage is the library mock and the REAL
 * UserPreferencesStore runs on it. InventoryService is a stub whose write methods THROW, so a
 * test fails if Settings or the developer preview touches the inventory. This proves wiring and
 * persistence in Jest. It does not prove taps, the phone's own appearance switching, VoiceOver
 * or the largest text size on a device.
 * @format
 */
import React from 'react';
import { Appearance, StyleSheet } from 'react-native';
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
import { InventoryService } from '../src/storage/InventoryService';
import { UserPreferencesStore } from '../src/storage/UserPreferencesStore';
import { dayTokens, nightTokens } from '../src/theme/tokens';
import { ALLERGY_HONESTY_TEXT, ALLERGY_LIMIT_TEXT } from '../src/domain/allergens';
import {
  APPEARANCE_EXPLANATION,
  FOLLOW_SYSTEM_LABEL,
  PANTRY_LABEL,
  SETTINGS_SAVE_PROBLEM_TEXT,
} from '../src/screens/SettingsScreen';
import { CELEBRATION_TEXT } from '../src/domain/cookingText';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const mockThrow = (name: string) =>
  jest.fn(() => {
    throw new Error(`InventoryService.${name} must not be called`);
  });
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

const g = globalThis as unknown as { __DEV__: boolean };
const devBefore = g.__DEV__;

let systemScheme: 'light' | 'dark' = 'dark';

beforeEach(async () => {
  jest.restoreAllMocks();
  svc.allIngredients.mockImplementation(async () => []);
  for (const m of ['add', 'update', 'remove', 'deduct', 'clearSampleIngredients']) {
    svc[m].mockImplementation(mockThrow(m));
  }
  g.__DEV__ = devBefore;
  systemScheme = 'dark';
  jest.spyOn(Appearance, 'getColorScheme').mockImplementation(() => systemScheme);
  await UserPreferencesStore.clear();
});

afterEach(() => {
  g.__DEV__ = devBefore;
});

const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};

async function openSettings() {
  render(<App />);
  await screen.findByTestId('fridge-screen');
  await press('allergens-button');
  await screen.findByTestId('settings-screen');
  await screen.findByTestId('allergen-gluten');
}

const bg = () =>
  StyleSheet.flatten(screen.getByTestId('settings-screen').props.style)
    .backgroundColor;

const checked = (id: string) =>
  screen.getByTestId(id).props.accessibilityState?.checked === true;

describe('entry', () => {
  it('has no Settings text button; Allergens opens and Back closes the screen', async () => {
    render(<App />);
    await screen.findByTestId('fridge-screen');
    expect(screen.queryByTestId('settings-button')).toBeNull();
    expect(screen.queryByText('Settings')).toBeNull();
    const button = screen.getByTestId('allergens-button');
    expect(button.props.accessibilityRole).toBe('button');
    expect(button.props.accessibilityLabel).toBe('Allergens and settings');
    await press('allergens-button');
    await screen.findByTestId('settings-screen');
    expect(screen.getByText('Allergens and settings')).toBeTruthy();
    await press('settings-back');
    await waitFor(() => expect(screen.queryByTestId('settings-screen')).toBeNull());
  });

  it('is also reachable in sample mode', async () => {
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => {
      fireEvent.press(screen.getByText('Try a sample fridge'));
    });
    await screen.findByTestId('sample-banner');
    await press('allergens-button');
    await screen.findByTestId('settings-screen');
  });
});

describe('appearance (follow the iPhone switch)', () => {
  const followSwitch = () => screen.getByTestId('follow-system-switch');
  const change = async (value: boolean) => {
    await act(async () => {
      fireEvent(followSwitch(), 'valueChange', value);
    });
  };

  it('has no Light / Dark / System segmented control any more', async () => {
    await openSettings();
    expect(screen.queryByTestId('appearance-light')).toBeNull();
    expect(screen.queryByTestId('appearance-dark')).toBeNull();
    expect(screen.queryByTestId('appearance-system')).toBeNull();
    expect(screen.getByText(FOLLOW_SYSTEM_LABEL)).toBeTruthy();
    expect(screen.getByText(APPEARANCE_EXPLANATION)).toBeTruthy();
  });

  it('is on by default (appearance system, iPhone dark shows dark)', async () => {
    await openSettings();
    expect(followSwitch().props.value).toBe(true);
    expect(bg()).toBe(nightTokens.background);
  });

  it('turning it off keeps the mode showing now, explicitly, and persists it', async () => {
    await openSettings();
    await change(false);
    expect(followSwitch().props.value).toBe(false);
    expect(bg()).toBe(nightTokens.background);
    expect((await UserPreferencesStore.get()).appearance).toBe('dark');
  });

  it('turning it off on a light iPhone stores light; turning it on stores system', async () => {
    systemScheme = 'light';
    await openSettings();
    expect(bg()).toBe(dayTokens.background);
    await change(false);
    expect((await UserPreferencesStore.get()).appearance).toBe('light');
    await change(true);
    expect((await UserPreferencesStore.get()).appearance).toBe('system');
    expect(followSwitch().props.value).toBe(true);
  });
});

describe('allergens', () => {
  it('shows both honesty texts, always, and has no relax control', async () => {
    await openSettings();
    expect(screen.getByText(ALLERGY_HONESTY_TEXT)).toBeTruthy();
    expect(screen.getByText(ALLERGY_LIMIT_TEXT)).toBeTruthy();
    expect(screen.queryByText(/relax|loosen.*automatic/i)).toBeNull();
    expect(screen.getByText('Cereals containing gluten')).toBeTruthy();
  });

  it('persists toggles as lower-case keys and restores them after a remount', async () => {
    await openSettings();
    await press('allergen-gluten');
    await press('allergen-tree-nuts');
    expect(checked('allergen-gluten')).toBe(true);
    expect((await UserPreferencesStore.get()).allergyFilter).toEqual([
      'gluten',
      'tree nuts',
    ]);
    await press('allergen-gluten');
    expect((await UserPreferencesStore.get()).allergyFilter).toEqual(['tree nuts']);

    screen.unmount();
    await openSettings();
    expect(checked('allergen-tree-nuts')).toBe(true);
    expect(checked('allergen-gluten')).toBe(false);
  });

  it('adds, removes and rejects custom allergens', async () => {
    await openSettings();
    const input = () => screen.getByTestId('custom-allergen-input');
    const add = async (text: string) => {
      fireEvent.changeText(input(), text);
      await press('custom-allergen-add');
    };

    await add('   ');
    expect(screen.getByTestId('custom-allergen-error')).toBeTruthy();
    await add('x'.repeat(41));
    expect(screen.getByText(/at most 40 characters/)).toBeTruthy();

    await add('  Kiwi ');
    expect(screen.queryByTestId('custom-allergen-error')).toBeNull();
    expect(screen.getByText('kiwi')).toBeTruthy();
    await add('kiwi');
    expect(screen.getByText('This allergen is already in your list.')).toBeTruthy();
    expect((await UserPreferencesStore.get()).allergyFilter).toEqual(['kiwi']);

    await press('custom-remove-kiwi');
    await waitFor(() => expect(screen.queryByText('kiwi')).toBeNull());
    await waitFor(async () =>
      expect((await UserPreferencesStore.get()).allergyFilter).toEqual([]),
    );
  });
});

describe('pantry rule', () => {
  it('is on by default, lists the staples and persists a change', async () => {
    await openSettings();
    const sw = screen.getByTestId('pantry-switch');
    expect(sw.props.value).toBe(true);
    expect(screen.getByText(PANTRY_LABEL)).toBeTruthy();
    expect(screen.getByTestId('pantry-list').props.children).toMatch(
      /oil, salt, sugar, water, pepper/,
    );
    await act(async () => {
      fireEvent(sw, 'valueChange', false);
    });
    expect((await UserPreferencesStore.get()).pantryEnabled).toBe(false);
    expect(screen.getByTestId('pantry-switch').props.value).toBe(false);
  });
});

describe('save failure', () => {
  it('shows the note and keeps the value on screen', async () => {
    await openSettings();
    jest
      .spyOn(UserPreferencesStore, 'update')
      .mockRejectedValue(new Error('disk full'));
    expect(screen.queryByTestId('settings-problem')).toBeNull();
    await press('allergen-fish');
    await waitFor(() =>
      expect(screen.getByText(SETTINGS_SAVE_PROBLEM_TEXT)).toBeTruthy(),
    );
    expect(checked('allergen-fish')).toBe(true);
  });
});

describe('text guard', () => {
  it('has no safety claim except the one negated sentence', async () => {
    await openSettings();
    const texts: string[] = [];
    const walk = (n: unknown) => {
      if (typeof n === 'string') {
        texts.push(n);
      } else if (Array.isArray(n)) {
        n.forEach(walk);
      }
    };
    screen
      .UNSAFE_getAllByType(require('react-native').Text)
      .forEach(t => walk(t.props.children));
    const all = texts.join('\n').split(ALLERGY_HONESTY_TEXT).join('');
    expect(all).not.toMatch(/\bsafe\b|allergy-free|allergen-free|guarantee/i);
    expect(texts.join('\n')).toContain(ALLERGY_HONESTY_TEXT);
  });
});

describe('developer preview of the cooking-done screen', () => {
  async function openCook() {
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => {
      fireEvent.press(screen.getByTestId('tab-Cook'));
    });
    await screen.findByTestId('cook-screen');
  }

  it('is absent when __DEV__ is false', async () => {
    g.__DEV__ = false;
    await openCook();
    expect(screen.queryByTestId('dev-done-preview')).toBeNull();
    expect(screen.queryByText(/preview the cooking-done/i)).toBeNull();
  });

  it('opens the done screen and closes it without any inventory call', async () => {
    g.__DEV__ = true;
    await openCook();
    await press('dev-done-preview');
    expect(await screen.findByText(CELEBRATION_TEXT)).toBeTruthy();
    await press('done-back-to-fridge');
    await waitFor(() => expect(screen.queryByText(CELEBRATION_TEXT)).toBeNull());
    for (const m of ['add', 'update', 'remove', 'deduct', 'clearSampleIngredients']) {
      expect(svc[m]).not.toHaveBeenCalled();
    }
  });
});
