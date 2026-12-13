/**
 * "Cook with this" through the real App, in the NORMAL build (__DEV__ is false in this file):
 * Fridge card -> Cook tab -> results -> recipe -> shopping list -> cooking -> confirm usage.
 * The REAL InventoryService runs on the stateful fake database (src/testSupport/fakeInventoryDb.ts).
 * The recipe source is a fake TheMealDB (axios) with original test recipes. Proves wiring and rules
 * in Jest, not SQLite, the real service or a device.
 * @format
 */
import React from 'react';
import {
  act,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import App from '../App';
import { Ingredient } from '../src/types';
import { UserPreferencesStore } from '../src/storage/UserPreferencesStore';
import { fakeDb } from '../src/testSupport/fakeInventoryDb';
import { defaultCookingSessions } from '../src/state/cookingSession';

configure({ asyncUtilTimeout: 5000 });

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock(
  '../src/storage/db',
  () => require('../src/testSupport/fakeInventoryDb').dbMockModule,
);
let mockUuid = 0;
jest.mock('uuid', () => ({ v4: () => `id-${++mockUuid}` }));

// ─── a fake TheMealDB with original test recipes ────────────────────────────────────────
type MealSpec = [string, string][]; // [ingredient, measure]
const mockMeals: Record<string, { title: string; ings: MealSpec }> = {
  '900001': {
    title: 'Cheese omelette',
    ings: [['Eggs', '3'], ['Cheese', '50g'], ['Butter', '10g']],
  },
  '900002': { title: 'Simple omelette', ings: [['Eggs', '2']] },
  '900003': { title: 'Cheese toast', ings: [['Cheese', '50g'], ['Bread', '4 slices']] },
  '900004': { title: 'Slice omelette', ings: [['Eggs', '2'], ['Cheese', '2 slices']] },
};
const mockFilters: Record<string, string[]> = {
  eggs: ['900001', '900002'],
  cheese: ['900003'],
};
const mockCalls: string[] = [];
function mockMeal(id: string) {
  const m = mockMeals[id];
  const row: Record<string, unknown> = {
    idMeal: id,
    strMeal: m.title,
    strMealThumb: null,
    strInstructions: 'Beat the eggs. Cook them. Serve.',
    strSource: '',
    strYoutube: '',
  };
  for (let i = 1; i <= 20; i++) {
    row[`strIngredient${i}`] = m.ings[i - 1]?.[0] ?? '';
    row[`strMeasure${i}`] = m.ings[i - 1]?.[1] ?? '';
  }
  return row;
}
jest.mock('axios', () => ({
  __esModule: true,
  default: {
    get: async (url: string, config: { params?: { i?: string } }) => {
      const i = config?.params?.i ?? '';
      mockCalls.push(`${url.split('/').pop()}?i=${i}`);
      if (url.endsWith('filter.php')) {
        const ids = mockFilters[i] ?? [];
        return {
          status: 200,
          data: { meals: ids.length ? ids.map(id => ({ idMeal: id, strMeal: mockMeals[id].title, strMealThumb: null })) : null },
        };
      }
      return { status: 200, data: { meals: mockMeals[i] ? [mockMeal(i)] : null } };
    },
  },
}));

// ─── data ────────────────────────────────────────────────────────────────────────────────
const dayAt = (offset: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, 12);
};
function lot(id: string, name: string, quantity: number, unit: string, over: Partial<Ingredient> = {}): Ingredient {
  return { id, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false, ...over };
}
const eggs = (over: Partial<Ingredient> = {}) =>
  lot('lot-eggs', 'Eggs', 3, 'pcs', { expiryDate: dayAt(1), dateType: 'useby', ...over });
const cheese = (grams = 50) => lot('lot-cheese', 'Cheese', grams, 'g');

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const pressAsync = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
/** The text a test instance renders, including nested Text. */
const textOf = (id: string): string => {
  const walk = (n: unknown): string =>
    typeof n === 'string'
      ? n
      : n && typeof n === 'object'
      ? ((n as { children?: unknown[] }).children ?? []).map(walk).join('')
      : '';
  return walk(screen.getByTestId(id));
};

async function goToCookWith(lotId: string) {
  render(<App />);
  await screen.findByTestId('fridge-screen');
  await screen.findByTestId(`cook-with-${lotId}`);
  await pressAsync(`cook-with-${lotId}`);
  await screen.findByTestId('cook-screen');
  await screen.findByTestId('cook-with-note');
}
async function find() {
  await pressAsync('find-recipes');
  await waitFor(() => expect(screen.queryByTestId('results-loading')).toBeNull());
}

beforeEach(async () => {
  fakeDb.reset();
  mockCalls.length = 0;
  mockUuid = 0;
  mockFilters.eggs = ['900001', '900002'];
  defaultCookingSessions.reset();
  await UserPreferencesStore.clear();
});

describe('Fridge to Cook', () => {
  it('shows "Cook with this" only on a highlighted, cookable product', async () => {
    fakeDb.seed([eggs(), cheese(), lot('lot-old', 'Yogurt', 2, 'pcs', { expiryDate: dayAt(-2), dateType: 'useby' })]);
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await screen.findByTestId('cook-with-lot-eggs');
    expect(screen.queryByTestId('cook-with-lot-cheese')).toBeNull(); // no near date
    expect(screen.queryByTestId('cook-with-lot-old')).toBeNull(); // expired Use by
  });

  it('opens Cook with exactly that product selected, the limit shown, and writes nothing', async () => {
    fakeDb.seed([eggs(), cheese()]);
    await goToCookWith('lot-eggs');
    expect(textOf('selected-count')).toBe('1 selected');
    expect(screen.getByTestId('cook-lot-lot-eggs').props.accessibilityState?.checked).toBe(true);
    expect(textOf('n-value')).toBe('1');
    expect(textOf('cook-with-note')).toMatch(/Cooking with Eggs/);
    expect(fakeDb.writes()).toEqual([]);
  });

  it('the same name in two lots: the lot of the card that was tapped is the one selected', async () => {
    fakeDb.seed([eggs(), eggs({ id: 'lot-eggs-b', quantity: 6, expiryDate: dayAt(2) }), cheese()]);
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await screen.findByTestId('cook-with-lot-eggs-b');
    await pressAsync('cook-with-lot-eggs-b');
    await screen.findByTestId('cook-with-note');
    expect(screen.getByTestId('cook-lot-lot-eggs-b').props.accessibilityState?.checked).toBe(true);
    expect(screen.getByTestId('cook-lot-lot-eggs').props.accessibilityState?.checked).toBe(false);
    expect(textOf('selected-count')).toBe('1 selected');

    // Re-entry from the other card replaces the earlier selection.
    await pressAsync('tab-Fridge');
    await pressAsync('cook-with-lot-eggs');
    await waitFor(() =>
      expect(screen.getByTestId('cook-lot-lot-eggs').props.accessibilityState?.checked).toBe(true),
    );
    expect(screen.getByTestId('cook-lot-lot-eggs-b').props.accessibilityState?.checked).toBe(false);
    expect(textOf('selected-count')).toBe('1 selected');
  });
});

describe('results and shopping list', () => {
  it('N=1: eggs, cheese from the fridge, and exactly 10 g of butter to buy; the recipe screen has the list', async () => {
    fakeDb.seed([eggs(), cheese(50)]);
    await goToCookWith('lot-eggs');
    await find();
    expect(screen.getByTestId('recipe-900001')).toBeTruthy();
    expect(screen.getByTestId('recipe-900002')).toBeTruthy();
    expect(textOf('recipe-900001-group-usesSelected')).toBe('Uses selected: Eggs');
    expect(textOf('recipe-900001-group-alsoUses')).toBe('Also uses from your fridge: Cheese');
    expect(textOf('recipe-900001-group-toBuy')).toBe('To buy: Butter: 10 g');
    expect(screen.queryByTestId('recipe-900001-group-check')).toBeNull();
    expect(textOf('results-n')).toMatch(/1/);

    await pressAsync('recipe-900001');
    await screen.findByTestId('recipe-detail-screen');
    expect(textOf('detail-group-toBuy')).toBe('To buy: Butter: 10 g');
    expect(textOf('detail-group-usesSelected')).toBe('Uses selected: Eggs');
    // searching and opening a recipe changed nothing
    expect(fakeDb.writes()).toEqual([]);
    expect(fakeDb.quantity('lot-eggs')).toBe(3);
    expect(fakeDb.quantity('lot-cheese')).toBe(50);
  });

  it('N=0: the recipe that needs butter is absent', async () => {
    fakeDb.seed([eggs(), cheese(50)]);
    await goToCookWith('lot-eggs');
    await pressAsync('n-minus');
    expect(textOf('n-value')).toBe('0');
    await find();
    expect(screen.queryByTestId('recipe-900001')).toBeNull();
    expect(screen.getByTestId('recipe-900002')).toBeTruthy();
    expect(screen.queryByTestId('recipe-900002-group-toBuy')).toBeNull();
  });

  it('cheese 20 g: absent at N=1, present at N=2 with 30 g cheese and 10 g butter', async () => {
    fakeDb.seed([eggs(), cheese(20)]);
    await goToCookWith('lot-eggs');
    await find();
    expect(screen.queryByTestId('recipe-900001')).toBeNull();
    press('results-back');
    await pressAsync('n-plus');
    expect(textOf('n-value')).toBe('2');
    await find();
    expect(textOf('recipe-900001-group-toBuy')).toBe(
      'To buy: Cheese: 30 g (have 20 g, need 50 g); Butter: 10 g',
    );
    expect(screen.queryByTestId('recipe-900001-group-alsoUses')).toBeNull();
  });

  it('an amount that cannot be compared shows "Check quantity" and is not a purchase', async () => {
    mockFilters.eggs = ['900004'];
    fakeDb.seed([eggs(), cheese(50)]);
    await goToCookWith('lot-eggs');
    await find();
    expect(screen.getByTestId('recipe-900004')).toBeTruthy();
    expect(textOf('recipe-900004-group-check')).toMatch(/^Check quantity: Cheese \(2 slices\): quantity needs checking/);
    expect(screen.queryByTestId('recipe-900004-group-toBuy')).toBeNull();
    expect(screen.queryByTestId('recipe-900004-group-alsoUses')).toBeNull(); // not called enough
  });

  it('every recipe uses the starting product, even after another product is added', async () => {
    fakeDb.seed([eggs(), cheese(50)]);
    await goToCookWith('lot-eggs');
    await pressAsync('cook-lot-lot-cheese'); // add Cheese as a second product
    expect(textOf('selected-count')).toBe('2 selected');
    await pressAsync('n-plus'); // N=2 so cheese toast (missing bread) would fit the limit
    await find();
    expect(screen.getByTestId('recipe-900001')).toBeTruthy();
    expect(mockCalls).toContain('filter.php?i=cheese');
    expect(screen.queryByTestId('recipe-900003')).toBeNull(); // cheese toast has no eggs
  });

  it('control: the same two products chosen on the Cook tab alone also give the recipe without eggs', async () => {
    fakeDb.seed([eggs(), cheese(50)]);
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await pressAsync('tab-Cook');
    await screen.findByTestId('cook-lot-lot-eggs');
    await pressAsync('cook-lot-lot-eggs');
    await pressAsync('cook-lot-lot-cheese');
    await pressAsync('n-plus');
    expect(screen.queryByTestId('cook-with-note')).toBeNull();
    await find();
    expect(screen.getByTestId('recipe-900003')).toBeTruthy(); // not filtered outside "Cook with this"
    expect(screen.queryByTestId('recipe-900003-group-missing')).not.toBeNull(); // the normal wording
  });

  it('with no recipe that fits: offers to change the limit or go back to the selection', async () => {
    mockFilters.eggs = ['900003']; // only a recipe without eggs
    mockMeals['900003'].title = 'Cheese toast';
    fakeDb.seed([eggs(), cheese(50)]);
    await goToCookWith('lot-eggs');
    await find();
    await screen.findByTestId('results-empty');
    expect(textOf('results-must-use')).toMatch(/Only recipes that use Eggs/);
    expect(screen.getByTestId('results-change-n')).toBeTruthy();
    expect(screen.getByTestId('results-back-to-selection')).toBeTruthy();
    await pressAsync('results-back-to-selection');
    expect(screen.getByTestId('cook-screen')).toBeTruthy();
  });
});

describe('dates and availability are checked again before the search', () => {
  it('a lot whose Use by date passed after the tap is not searched, and the user is told', async () => {
    fakeDb.seed([eggs(), cheese(50)]);
    await goToCookWith('lot-eggs');
    // while the user was on the Cook tab the lot expired
    fakeDb.seed([eggs({ expiryDate: dayAt(-1) })]);
    mockCalls.length = 0;
    await pressAsync('find-recipes');
    await screen.findByTestId('cook-with-gone');
    expect(mockCalls).toEqual([]); // no search ran
    expect(screen.queryByTestId('recipe-results-screen')).toBeNull();
    expect(textOf('selected-count')).toBe('No product selected');
  });

  it('a lot used up after the tap is not searched either', async () => {
    fakeDb.seed([eggs(), cheese(50)]);
    await goToCookWith('lot-eggs');
    fakeDb.seed([eggs({ quantity: 0 })]);
    await pressAsync('find-recipes');
    await screen.findByTestId('cook-with-gone');
    expect(mockCalls).toEqual([]);
  });

  it('a lot that is already expired when "Cook with this" arrives is not selected', async () => {
    fakeDb.seed([eggs(), cheese(50)]);
    render(<App />);
    await screen.findByTestId('cook-with-lot-eggs');
    // expire it between the Fridge render and the tap
    fakeDb.seed([eggs({ expiryDate: dayAt(-3) })]);
    await pressAsync('cook-with-lot-eggs');
    await screen.findByTestId('cook-screen');
    await screen.findByTestId('cook-with-gone');
    expect(screen.queryByTestId('cook-with-note')).toBeNull();
    expect(textOf('selected-count')).toBe('No product selected');
  });
});

describe('cooking and the confirmation', () => {
  it('the used amount is confirmed, then the fridge is updated; nothing changed before', async () => {
    fakeDb.seed([eggs(), cheese(50)]);
    await goToCookWith('lot-eggs');
    await find();
    await pressAsync('recipe-900001');
    await screen.findByTestId('recipe-detail-screen');
    await pressAsync('detail-start-cooking');
    await screen.findByTestId('cooking-steps-screen');
    expect(fakeDb.writes()).toEqual([]);
    // go to the last step (the test recipe may have a single step)
    while (screen.queryByTestId('step-finish') === null) {
      press('step-next');
    }
    await pressAsync('step-finish');
    await screen.findByTestId('usage-intro');
    expect(fakeDb.writes()).toEqual([]);
    expect(fakeDb.quantity('lot-eggs')).toBe(3);

    fireEvent.changeText(screen.getByTestId('usage-amount-lot-eggs'), '2');
    await pressAsync('usage-confirm');
    await screen.findByTestId('cooking-done-screen');
    expect(fakeDb.quantity('lot-eggs')).toBe(1);
    expect(fakeDb.deductions().some(([id, n]) => id === 'lot-eggs' && n === 2)).toBe(true);
  });
});
