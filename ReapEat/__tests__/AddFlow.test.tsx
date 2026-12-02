/**
 * Add flow through the real App: Fridge [+], form, Save, back on the Fridge with the new
 * lot. InventoryService is replaced by an in-memory store, so this proves UI wiring and
 * the refresh only. It does not prove SQLite or anything on a device.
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
import { Ingredient } from '../src/types';
import { formatShortDate } from '../src/domain/nearDate';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const mockStore: Ingredient[] = [];
let mockCounter = 0;
jest.mock('../src/storage/InventoryService', () => ({
  InventoryService: {
    allIngredients: jest.fn(async () => [...mockStore]),
    add: jest.fn(async (items: Ingredient[]) => {
      mockStore.push(...items);
    }),
    createNew: jest.fn((partial: object) => ({
      id: `lot-${++mockCounter}`,
      ...partial,
    })),
    update: jest.fn(),
    remove: jest.fn(),
    deduct: jest.fn(),
    clearSampleIngredients: jest.fn(),
  },
}));

const svc = InventoryService as unknown as Record<string, jest.Mock>;
const type = (id: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(id), text);

beforeEach(() => {
  mockStore.length = 0;
  mockCounter = 0;
  jest.clearAllMocks();
});

test('Fridge [+] opens the form, Save returns and shows the lot with date label and ghost', async () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  render(<App />);
  await screen.findByText('Your fridge is empty');

  fireEvent.press(screen.getByTestId('add-button'));
  expect(await screen.findByTestId('add-product-screen')).toBeTruthy();

  type('draft-name', 'Milk');
  type('draft-quantity', '1');
  type('draft-unit', 'l');
  fireEvent.press(screen.getByTestId('draft-datetype-useby'));
  type('draft-expiry-day', String(tomorrow.getDate()));
  type('draft-expiry-month', String(tomorrow.getMonth() + 1));
  type('draft-expiry-year', String(tomorrow.getFullYear()));
  await act(async () => {
    fireEvent.press(screen.getByTestId('save-button'));
  });

  await waitFor(() =>
    expect(screen.queryByTestId('add-product-screen')).toBeNull(),
  );
  expect(await screen.findByText('Milk')).toBeTruthy();
  expect(screen.getByText(`Use by ${formatShortDate(tomorrow)}`)).toBeTruthy();
  expect(screen.getByText('1 l')).toBeTruthy();
  expect(screen.getAllByTestId('ghost-reaper')).toHaveLength(1);
  expect(screen.queryByText('Your fridge is empty')).toBeNull();
  expect(svc.add).toHaveBeenCalledTimes(1);
  expect((svc.add.mock.calls[0][0] as Ingredient[]).length).toBe(1);
});

test('the empty-state action opens the same form', async () => {
  render(<App />);
  fireEvent.press(await screen.findByTestId('empty-add'));
  expect(await screen.findByTestId('add-product-screen')).toBeTruthy();
});

test('a product with only a Manufacture date shows "Date not set" and no ghost', async () => {
  render(<App />);
  fireEvent.press(await screen.findByTestId('empty-add'));
  await screen.findByTestId('add-product-screen');
  type('draft-name', 'Flour');
  type('draft-quantity', '1');
  type('draft-manufacture-day', '1');
  type('draft-manufacture-month', '1');
  type('draft-manufacture-year', '2026');
  await act(async () => {
    fireEvent.press(screen.getByTestId('save-button'));
  });
  expect(await screen.findByText('Flour')).toBeTruthy();
  expect(screen.getByText('Date not set')).toBeTruthy();
  expect(screen.queryAllByTestId('ghost-reaper')).toHaveLength(0);
});

test('cancel returns to the unchanged Fridge and writes nothing', async () => {
  render(<App />);
  fireEvent.press(await screen.findByTestId('empty-add'));
  await screen.findByTestId('add-product-screen');
  type('draft-name', 'Milk');
  fireEvent.press(screen.getByTestId('cancel-button'));
  fireEvent.press(screen.getByTestId('discard'));
  await waitFor(() =>
    expect(screen.queryByTestId('add-product-screen')).toBeNull(),
  );
  expect(await screen.findByText('Your fridge is empty')).toBeTruthy();
  expect(svc.add).not.toHaveBeenCalled();
  expect(mockStore).toHaveLength(0);
});

test('in the sample fridge [+] writes nothing and offers the way back', async () => {
  render(<App />);
  fireEvent.press(await screen.findByText('Try a sample fridge'));
  await screen.findByText('Sample fridge');
  fireEvent.press(screen.getByTestId('add-button'));
  expect(screen.queryByTestId('add-product-screen')).toBeNull();
  expect(screen.getByTestId('sample-add-note')).toBeTruthy();
  expect(svc.add).not.toHaveBeenCalled();

  fireEvent.press(screen.getByText('Back to my fridge'));
  fireEvent.press(await screen.findByTestId('add-button'));
  expect(await screen.findByTestId('add-product-screen')).toBeTruthy();
});
