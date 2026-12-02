/**
 * Cook tab through the real App: lot list, selection, N, empty state, Fridge handoff.
 * InventoryService is an in-memory mock and AsyncStorage is the library mock, so this
 * proves UI wiring only. It does not prove SQLite or anything on a device.
 * @format
 */
import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import App from '../App';
import { InventoryService } from '../src/storage/InventoryService';
import { UserPreferencesStore } from '../src/storage/UserPreferencesStore';
import { Ingredient } from '../src/types';
import {
  createFixtureHttp,
  FixtureHttp,
} from '../src/testSupport/fixtureRecipes';
import {
  BEST_BEFORE_PASSED_NOTE,
  USE_BY_PASSED_NOTE,
  formatShortDate,
} from '../src/domain/nearDate';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// The real TheMealDBAdapter runs on a fake axios that replays recorded TheMealDB responses.
let mockHttp: FixtureHttp;
jest.mock('axios', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) =>
      (mockHttp.http.get as (...a: unknown[]) => unknown)(...args),
  },
}));

const mockStore: Ingredient[] = [];
jest.mock('../src/storage/InventoryService', () => ({
  InventoryService: {
    allIngredients: jest.fn(async () => [...mockStore]),
    add: jest.fn(),
    createNew: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    deduct: jest.fn(),
    clearSampleIngredients: jest.fn(),
  },
}));

const svc = InventoryService as unknown as Record<string, jest.Mock>;
const WRITES = ['add', 'update', 'remove', 'deduct', 'clearSampleIngredients'];

const dayAt = (offset: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, 12);
};

function lot(id: string, over: Partial<Ingredient> = {}): Ingredient {
  return {
    id,
    name: 'Milk',
    quantity: 1,
    unit: 'l',
    expiryDate: dayAt(10),
    dateType: 'useby',
    manufactureDate: null,
    isSample: false,
    ...over,
  };
}

const NEAR = lot('milk-near', { expiryDate: dayAt(1) });
const FAR = lot('milk-far', { expiryDate: dayAt(9) });
const EXPIRED = lot('yogurt', {
  name: 'Yogurt',
  quantity: 2,
  unit: 'pcs',
  expiryDate: dayAt(-2),
});
const PASSED_BB = lot('rice', {
  name: 'Rice',
  quantity: 500,
  unit: 'g',
  expiryDate: dayAt(-5),
  dateType: 'bestbefore',
});
const UNKNOWN = lot('flour', {
  name: 'Flour',
  quantity: 1,
  unit: 'kg',
  expiryDate: null,
  dateType: 'unknown',
});

async function openCook() {
  render(<App />);
  await screen.findByTestId('fridge-screen');
  await act(async () => {
    fireEvent.press(screen.getByTestId('tab-Cook'));
  });
  await screen.findByTestId('cook-screen');
}

beforeEach(async () => {
  mockHttp = createFixtureHttp();
  mockStore.length = 0;
  jest.clearAllMocks();
  await UserPreferencesStore.clear();
});

describe('Cook tab list', () => {
  beforeEach(() => {
    mockStore.push(NEAR, FAR, EXPIRED, PASSED_BB, UNKNOWN);
  });

  test('the same product in two lots gives two cards, each with its own date', async () => {
    await openCook();
    await screen.findByTestId('cook-lot-milk-near');
    expect(screen.getByTestId('cook-lot-milk-far')).toBeTruthy();
    expect(
      screen.getByText(`Use by ${formatShortDate(dayAt(1))}`),
    ).toBeTruthy();
    expect(
      screen.getByText(`Use by ${formatShortDate(dayAt(9))}`),
    ).toBeTruthy();
  });

  test('shows name, quantity and unit', async () => {
    await openCook();
    await screen.findByTestId('cook-lot-rice');
    expect(screen.getByText('Rice')).toBeTruthy();
    expect(screen.getByText('500 g')).toBeTruthy();
    expect(screen.getByText('1 kg')).toBeTruthy();
  });

  test('ghost only for near or passed dates, never for a far or unknown date', async () => {
    await openCook();
    await screen.findByTestId('cook-lot-flour');
    expect(screen.getByTestId('cook-ghost-milk-near')).toBeTruthy();
    expect(screen.getByTestId('cook-ghost-rice')).toBeTruthy(); // passed keeps the ghost
    expect(screen.queryByTestId('cook-ghost-milk-far')).toBeNull();
    expect(screen.queryByTestId('cook-ghost-flour')).toBeNull();
    expect(screen.getByText('Date not set')).toBeTruthy();
  });

  test('an expired Use by lot sits in its own group and cannot be selected', async () => {
    await openCook();
    await screen.findByTestId('expired-group');
    expect(screen.getAllByText(USE_BY_PASSED_NOTE).length).toBeGreaterThan(0);
    const card = screen.getByTestId('cook-lot-yogurt');
    expect(card.props.accessibilityRole).not.toBe('checkbox');
    fireEvent.press(card);
    expect(screen.getByTestId('selected-count').props.children).toBe(
      'No product selected',
    );
    expect(screen.getByTestId('find-recipes').props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
  });

  test('a passed Best before lot stays selectable and shows the warning', async () => {
    await openCook();
    await screen.findByTestId('cook-lot-rice');
    expect(screen.getByText(BEST_BEFORE_PASSED_NOTE)).toBeTruthy();
    fireEvent.press(screen.getByTestId('cook-lot-rice'));
    expect(
      screen.getByTestId('cook-lot-rice').props.accessibilityState,
    ).toEqual({
      checked: true,
    });
  });

  test('tapping toggles the selection and announces the state', async () => {
    await openCook();
    const card = await screen.findByTestId('cook-lot-milk-far');
    expect(card.props.accessibilityState).toEqual({ checked: false });
    fireEvent.press(card);
    expect(
      screen.getByTestId('cook-lot-milk-far').props.accessibilityState,
    ).toEqual({ checked: true });
    expect(screen.getByText('Selected')).toBeTruthy();
    expect(screen.getByTestId('selected-count').props.children).toBe(
      '1 selected',
    );
    fireEvent.press(screen.getByTestId('cook-lot-milk-far'));
    expect(
      screen.getByTestId('cook-lot-milk-far').props.accessibilityState,
    ).toEqual({ checked: false });
  });

  test('selecting and unselecting never calls a write method', async () => {
    await openCook();
    fireEvent.press(await screen.findByTestId('cook-lot-milk-far'));
    fireEvent.press(screen.getByTestId('cook-lot-flour'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('find-recipes'));
    });
    await screen.findByTestId('recipe-results-screen');
    fireEvent.press(screen.getByTestId('results-back'));
    fireEvent.press(screen.getByTestId('cook-lot-flour'));
    for (const write of WRITES) {
      expect(svc[write]).not.toHaveBeenCalled();
    }
  });

  test('Find recipes is disabled with a hint until a product is selected', async () => {
    await openCook();
    await screen.findByTestId('find-recipes');
    expect(screen.getByTestId('find-hint')).toBeTruthy();
    fireEvent.press(screen.getByTestId('find-recipes'));
    expect(screen.queryByTestId('recipe-results-screen')).toBeNull();
    expect(mockHttp.calls).toEqual([]);
    fireEvent.press(screen.getByTestId('cook-lot-milk-far'));
    expect(screen.queryByTestId('find-hint')).toBeNull();
    expect(screen.queryByText('Recipe search is not built yet')).toBeNull();
  });

  test('the selection is empty after a restart', async () => {
    await openCook();
    fireEvent.press(await screen.findByTestId('cook-lot-milk-far'));
    expect(screen.getByTestId('selected-count').props.children).toBe(
      '1 selected',
    );
    screen.unmount();
    await openCook();
    await screen.findByTestId('cook-lot-milk-far');
    expect(screen.getByTestId('selected-count').props.children).toBe(
      'No product selected',
    );
  });
});

describe('Threshold N', () => {
  beforeEach(() => {
    mockStore.push(FAR);
  });

  test('counts from 0 to 10, labels 0 as strict and stops at both ends', async () => {
    await UserPreferencesStore.update({ thresholdN: 0 });
    await openCook();
    await waitFor(() =>
      expect(screen.getByTestId('n-label').props.children).toBe(
        'Strict: I have everything',
      ),
    );
    expect(screen.getByTestId('n-minus').props.accessibilityState).toEqual({
      disabled: true,
    });
    fireEvent.press(screen.getByTestId('n-plus'));
    expect(screen.getByTestId('n-label').props.children).toBe(
      '1 missing ingredient allowed',
    );
    for (let i = 0; i < 12; i++) {
      fireEvent.press(screen.getByTestId('n-plus'));
    }
    expect(screen.getByTestId('n-value').props.children).toBe(10);
    expect(screen.getByTestId('n-plus').props.accessibilityState).toEqual({
      disabled: true,
    });
  });

  test('is stored in preferences and restored when the app is reopened', async () => {
    await openCook();
    await waitFor(() =>
      expect(screen.getByTestId('n-plus').props.accessibilityState).toEqual({
        disabled: false,
      }),
    );
    fireEvent.press(screen.getByTestId('n-plus'));
    fireEvent.press(screen.getByTestId('n-plus'));
    await waitFor(async () =>
      expect((await UserPreferencesStore.get()).thresholdN).toBe(3),
    );
    screen.unmount();
    await openCook();
    await waitFor(() =>
      expect(screen.getByTestId('n-value').props.children).toBe(3),
    );
  });
});

describe('Empty inventory and Fridge handoff', () => {
  test('shows the empty message and "Add a product" opens the add form', async () => {
    await openCook();
    expect(await screen.findByText('Nothing to cook with yet')).toBeTruthy();
    expect(screen.getByText(/No recipes can be matched/)).toBeTruthy();
    expect(screen.queryByTestId('find-recipes')).toBeNull();
    // calm state: the normal ghost, never the near-date costume
    expect(screen.getByTestId('cook-empty-ghost').props.source).toBe(
      require('../src/assets/reference').ghostNormal,
    );
    fireEvent.press(screen.getByTestId('cook-add'));
    expect(await screen.findByTestId('add-product-screen')).toBeTruthy();
    expect(svc.add).not.toHaveBeenCalled();
  });

  test('a saved lot is not listed from the sample fridge', async () => {
    mockStore.push(lot('sample-1', { isSample: true }));
    await openCook();
    expect(await screen.findByText('Nothing to cook with yet')).toBeTruthy();
  });

  test('a lot with quantity 0 is not offered', async () => {
    mockStore.push(lot('gone', { quantity: 0 }));
    await openCook();
    expect(await screen.findByText('Nothing to cook with yet')).toBeTruthy();
  });

  test('"What can I cook?" on the Fridge opens the Cook tab with the saved lots', async () => {
    mockStore.push(FAR);
    render(<App />);
    fireEvent.press(await screen.findByTestId('cook-cta'));
    expect(await screen.findByTestId('cook-lot-milk-far')).toBeTruthy();
    expect(
      screen.getByTestId('tab-Cook').props.accessibilityState.selected,
    ).toBe(true);
  });
});

describe('Find recipes opens S07', () => {
  const CHICKEN = lot('chicken', {
    name: 'Chicken breast',
    quantity: 4,
    unit: 'pcs',
    expiryDate: dayAt(3),
  });
  const SPINACH = lot('spinach', {
    name: 'Spinach',
    quantity: 300,
    unit: 'g',
    expiryDate: dayAt(4),
  });

  async function selectAndSearch(...ids: string[]) {
    await openCook();
    for (const id of ids) {
      fireEvent.press(await screen.findByTestId(`cook-lot-${id}`));
    }
    await act(async () => {
      fireEvent.press(screen.getByTestId('find-recipes'));
    });
  }

  test('searches by the selected names with the stored N and shows real results; writes nothing', async () => {
    mockStore.push(CHICKEN, SPINACH, FAR);
    await UserPreferencesStore.update({ thresholdN: 10 });
    await selectAndSearch('chicken', 'spinach');
    await screen.findByTestId('results-list');
    expect(screen.getByTestId('recipe-results-screen')).toBeTruthy();
    expect(screen.getByText('Potato Gratin with Chicken')).toBeTruthy();
    expect(mockHttp.calls.filter(c => c.startsWith('filter'))).toEqual([
      'filter.php?i=chicken_breast',
      'filter.php?i=spinach',
    ]);
    expect(screen.getByTestId('selected-count')).toBeTruthy();
    for (const write of WRITES) {
      expect(svc[write]).not.toHaveBeenCalled();
    }
  });

  test('a network failure shows the error state and retry works; still no writes', async () => {
    mockStore.push(CHICKEN);
    mockHttp.failWith = 'network';
    await selectAndSearch('chicken');
    await screen.findByTestId('results-network-error');
    mockHttp.failWith = null;
    await act(async () => {
      fireEvent.press(screen.getByTestId('results-retry'));
    });
    await waitFor(() =>
      expect(screen.queryByTestId('results-network-error')).toBeNull(),
    );
    for (const write of WRITES) {
      expect(svc[write]).not.toHaveBeenCalled();
    }
  });

  test('the no-match button closes the results and shows the N stepper again', async () => {
    mockStore.push(SPINACH);
    await UserPreferencesStore.update({ thresholdN: 0 });
    await selectAndSearch('spinach');
    await screen.findByTestId('results-empty');
    fireEvent.press(screen.getByTestId('results-change-n'));
    await waitFor(() =>
      expect(screen.queryByTestId('recipe-results-screen')).toBeNull(),
    );
    expect(screen.getByTestId('threshold-stepper')).toBeTruthy();
    expect(screen.getByTestId('selected-count').props.children).toBe(
      '1 selected',
    );
  });
});
