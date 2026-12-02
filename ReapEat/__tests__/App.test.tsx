/**
 * App-level flow: tabs, the empty real fridge, the separate sample fridge, and
 * an honest Cook empty state and the Saved empty state. Storage is mocked, so this proves
 * the UI wiring only. It does not prove SQLite or anything on a device.
 * @format
 */
import React from 'react';
import { AppState } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../App';
import { InventoryService } from '../src/storage/InventoryService';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock(
  '../src/storage/db',
  () => require('../src/testSupport/fakeSavedRecipesDb').dbMockModule,
);
jest.mock('../src/storage/InventoryService', () => ({
  InventoryService: {
    allIngredients: jest.fn(),
    add: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    deduct: jest.fn(),
    clearSampleIngredients: jest.fn(),
  },
}));

const allIngredients = InventoryService.allIngredients as jest.Mock;
const WRITES = ['add', 'update', 'remove', 'deduct', 'clearSampleIngredients'];

beforeEach(() => {
  jest.clearAllMocks();
  allIngredients.mockReset();
  allIngredients.mockResolvedValue([]);
});

test('starts on the Fridge tab with the empty real fridge', async () => {
  render(<App />);
  expect(await screen.findByText('Your fridge is empty')).toBeTruthy();
  expect(
    screen.getByTestId('tab-Fridge').props.accessibilityState.selected,
  ).toBe(true);
  expect(allIngredients).toHaveBeenCalled();
});

test('has three tabs: Fridge, Cook, Saved', async () => {
  render(<App />);
  await screen.findByText('Your fridge is empty');
  for (const name of ['Fridge', 'Cook', 'Saved']) {
    expect(screen.getByTestId(`tab-${name}`)).toBeTruthy();
  }
});

test('the sample fridge is shown separately and writes nothing', async () => {
  render(<App />);
  fireEvent.press(await screen.findByText('Try a sample fridge'));
  expect(await screen.findByText('Sample fridge')).toBeTruthy();
  expect(screen.getAllByText('Sample').length).toBe(4);
  expect(screen.getAllByTestId('ghost-reaper').length).toBe(2);

  fireEvent.press(screen.getByText('Back to my fridge'));
  expect(await screen.findByText('Your fridge is empty')).toBeTruthy();
  expect(screen.queryByText('Sample')).toBeNull();
  // Only reads happened: every write method of the service was never called.
  for (const write of WRITES) {
    expect(
      (InventoryService as unknown as Record<string, jest.Mock>)[write],
    ).not.toHaveBeenCalled();
  }
});

test('Cook shows its empty state and Saved shows its empty state', async () => {
  render(<App />);
  await screen.findByText('Your fridge is empty');

  fireEvent.press(screen.getByTestId('tab-Cook'));
  expect(await screen.findByText('Nothing to cook with yet')).toBeTruthy();
  expect(screen.getByTestId('tab-Cook').props.accessibilityState.selected).toBe(
    true,
  );

  fireEvent.press(screen.getByTestId('tab-Saved'));
  expect(await screen.findByTestId('saved-empty')).toBeTruthy();
  expect(
    screen.getByText('Nothing saved yet. Open a recipe and tap Save recipe.'),
  ).toBeTruthy();
});

test('What can I cook? opens the Cook tab', async () => {
  render(<App />);
  fireEvent.press(await screen.findByText('Try a sample fridge'));
  fireEvent.press(await screen.findByTestId('cook-cta'));
  expect(await screen.findByText('Nothing to cook with yet')).toBeTruthy();
});

test('reloads when the app returns to the foreground, so dates are never stale', async () => {
  const handlers: Array<(state: string) => void> = [];
  const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    type: string,
    handler: (state: string) => void,
  ) => {
    if (type === 'change') {
      handlers.push(handler);
    }
    return { remove: jest.fn() };
  }) as never);
  render(<App />);
  await screen.findByText('Your fridge is empty');
  const before = allIngredients.mock.calls.length;
  await act(async () => {
    handlers.forEach(handler => handler('active'));
  });
  expect(allIngredients.mock.calls.length).toBeGreaterThan(before);
  spy.mockRestore();
});
