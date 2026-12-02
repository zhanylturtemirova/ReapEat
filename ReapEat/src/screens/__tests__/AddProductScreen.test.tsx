/**
 * Add Product screen with the real InventoryService on a fake database that records
 * every statement. Proves the form rules, the exactly-one-lot save and the cancel path.
 * It does not prove real SQLite (see the simulator check) or anything on a device.
 */
import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import AddProductScreen from '../AddProductScreen';
import { ThemeProvider } from '../../theme/ThemeContext';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-vision-camera', () => {
  throw new Error('The manual add path must not load the camera module');
});

const mockStatements: Array<{ sql: string; params: unknown[] }> = [];
let mockFailWrites = false;
jest.mock('../../storage/db', () => ({
  getDatabase: jest.fn(async () => ({
    transaction: async (fn: (tx: unknown) => void) => {
      if (mockFailWrites) {
        throw new Error('disk full');
      }
      fn({
        executeSql: (sql: string, params: unknown[] = []) => {
          mockStatements.push({ sql, params });
        },
      });
    },
    executeSql: async (sql: string, params: unknown[] = []) => {
      mockStatements.push({ sql, params });
      return [{ rows: { length: 0, item: () => undefined } }];
    },
  })),
  closeDatabase: jest.fn(),
}));

const inserts = () =>
  mockStatements.filter(s => /INSERT OR REPLACE INTO ingredients/i.test(s.sql));

function setup() {
  const onSaved = jest.fn();
  const onCancel = jest.fn();
  render(
    <ThemeProvider>
      <AddProductScreen onSaved={onSaved} onCancel={onCancel} />
    </ThemeProvider>,
  );
  return { onSaved, onCancel };
}

const type = (id: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(id), text);
const saveDisabled = () =>
  screen.getByTestId('save-button').props.accessibilityState.disabled === true;

beforeEach(() => {
  mockStatements.length = 0;
  mockFailWrites = false;
});

describe('Add Product: form rules', () => {
  it('starts empty with Unknown date type and Save disabled', () => {
    setup();
    expect(screen.getByTestId('draft-name').props.value).toBe('');
    expect(screen.getByTestId('draft-quantity').props.value).toBe('');
    expect(screen.getByTestId('draft-unit').props.value).toBe('');
    expect(
      screen.getByTestId('draft-datetype-unknown').props.accessibilityState
        .selected,
    ).toBe(true);
    expect(screen.queryByTestId('draft-expiry-group')).toBeNull();
    expect(saveDisabled()).toBe(true);
    expect(screen.getByTestId('save-needs')).toBeTruthy();
  });

  it('enables Save for name and quantity with an Unknown date', () => {
    setup();
    type('draft-name', 'Rice');
    expect(saveDisabled()).toBe(true);
    type('draft-quantity', '500');
    expect(saveDisabled()).toBe(false);
    type('draft-quantity', '0');
    expect(saveDisabled()).toBe(true);
    type('draft-quantity', '500');
    type('draft-name', '   ');
    expect(saveDisabled()).toBe(true);
  });

  it('Use by and Best before keep Save disabled until the date is real', () => {
    setup();
    type('draft-name', 'Milk');
    type('draft-quantity', '1');
    fireEvent.press(screen.getByTestId('draft-datetype-useby'));
    expect(screen.getByTestId('draft-expiry-group')).toBeTruthy();
    expect(saveDisabled()).toBe(true);

    type('draft-expiry-day', '31');
    type('draft-expiry-month', '2');
    type('draft-expiry-year', '2027');
    expect(saveDisabled()).toBe(true);
    expect(screen.getByTestId('draft-expiry-error')).toBeTruthy();

    type('draft-expiry-day', '28');
    expect(saveDisabled()).toBe(false);
    expect(screen.queryByTestId('draft-expiry-error')).toBeNull();

    fireEvent.press(screen.getByTestId('draft-datetype-bestbefore'));
    expect(saveDisabled()).toBe(false);
  });

  it('labels the Manufacture date as not setting an expiry', () => {
    setup();
    expect(screen.getByText('Manufacture date (optional)')).toBeTruthy();
    expect(
      screen.getByText('The production date. It does not set an expiry.'),
    ).toBeTruthy();
  });

  it('blocks Save on a half-typed Manufacture date', () => {
    setup();
    type('draft-name', 'Milk');
    type('draft-quantity', '1');
    type('draft-manufacture-day', '5');
    expect(saveDisabled()).toBe(true);
    expect(screen.getByTestId('draft-manufacture-error')).toBeTruthy();
  });

  it('offers a scan button, and the manual form never loads the camera module', () => {
    // The vision-camera mock at the top of this file throws if anything loads it.
    setup();
    expect(screen.getByTestId('scan-button')).toBeTruthy();
    expect(screen.getByText(/No camera access is needed/)).toBeTruthy();
  });
});

describe('Add Product: save', () => {
  it('writes exactly one lot with a new uuid and then reports saved', async () => {
    const { onSaved, onCancel } = setup();
    type('draft-name', ' Milk ');
    type('draft-quantity', '1,5');
    type('draft-unit', 'l');
    fireEvent.press(screen.getByTestId('draft-datetype-useby'));
    type('draft-expiry-day', '25');
    type('draft-expiry-month', '11');
    type('draft-expiry-year', '2026');
    type('draft-manufacture-day', '1');
    type('draft-manufacture-month', '11');
    type('draft-manufacture-year', '2026');
    await act(async () => {
      fireEvent.press(screen.getByTestId('save-button'));
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(onCancel).not.toHaveBeenCalled();
    expect(inserts()).toHaveLength(1);
    const [id, name, quantity, unit, expiry, manufacture, dateType, isSample] =
      inserts()[0].params as [
        string,
        string,
        number,
        string,
        number,
        number,
        string,
        number,
      ];
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect([name, quantity, unit, dateType, isSample]).toEqual([
      'Milk',
      1.5,
      'l',
      'useby',
      0,
    ]);
    expect(expiry).toBe(
      Math.floor(new Date(2026, 10, 25, 12).getTime() / 1000),
    );
    expect(manufacture).toBe(
      Math.floor(new Date(2026, 10, 1, 12).getTime() / 1000),
    );
  });

  it('two saves in a row use two different ids', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 2; i++) {
      const { onSaved } = setup();
      type('draft-name', 'Rice');
      type('draft-quantity', '500');
      await act(async () => {
        fireEvent.press(screen.getByTestId('save-button'));
      });
      await waitFor(() => expect(onSaved).toHaveBeenCalled());
      ids.push(inserts()[i].params[0] as string);
      screen.unmount();
    }
    expect(ids[0]).not.toBe(ids[1]);
  });

  it('a Manufacture date alone saves as Unknown with no expiry', async () => {
    const { onSaved } = setup();
    type('draft-name', 'Flour');
    type('draft-quantity', '1');
    type('draft-manufacture-day', '3');
    type('draft-manufacture-month', '10');
    type('draft-manufacture-year', '2026');
    await act(async () => {
      fireEvent.press(screen.getByTestId('save-button'));
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const p = inserts()[0].params;
    expect(p[4]).toBeNull(); // expiry_date
    expect(p[5]).toBe(Math.floor(new Date(2026, 9, 3, 12).getTime() / 1000));
    expect(p[6]).toBe('unknown');
  });

  it('a double tap on Save still writes one lot', async () => {
    const { onSaved } = setup();
    type('draft-name', 'Rice');
    type('draft-quantity', '500');
    await act(async () => {
      fireEvent.press(screen.getByTestId('save-button'));
      fireEvent.press(screen.getByTestId('save-button'));
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(inserts()).toHaveLength(1);
  });

  it('keeps the form and says so when storage fails', async () => {
    mockFailWrites = true;
    const { onSaved } = setup();
    type('draft-name', 'Rice');
    type('draft-quantity', '500');
    await act(async () => {
      fireEvent.press(screen.getByTestId('save-button'));
    });
    expect(await screen.findByTestId('save-error')).toBeTruthy();
    expect(screen.getByText(/disk full/)).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByTestId('draft-name').props.value).toBe('Rice');
    expect(saveDisabled()).toBe(false);
  });
});

describe('Add Product: cancel leaves the Inventory unchanged', () => {
  it('leaves at once when nothing was typed', () => {
    const { onCancel, onSaved } = setup();
    fireEvent.press(screen.getByTestId('cancel-button'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSaved).not.toHaveBeenCalled();
    expect(mockStatements).toHaveLength(0);
  });

  it('asks before discarding typed values, and Keep editing keeps them', () => {
    const { onCancel } = setup();
    type('draft-name', 'Milk');
    fireEvent.press(screen.getByTestId('add-back'));
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByTestId('discard-panel')).toBeTruthy();
    fireEvent.press(screen.getByTestId('keep-editing'));
    expect(screen.queryByTestId('discard-panel')).toBeNull();
    expect(screen.getByTestId('draft-name').props.value).toBe('Milk');
  });

  it('Discard leaves without any database statement', () => {
    const { onCancel, onSaved } = setup();
    type('draft-name', 'Milk');
    type('draft-quantity', '2');
    fireEvent.press(screen.getByTestId('cancel-button'));
    fireEvent.press(screen.getByTestId('discard'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSaved).not.toHaveBeenCalled();
    expect(mockStatements).toHaveLength(0);
  });
});
