/**
 * S05 Ingredient Detail through the real App: tap a saved card, edit or remove, back on the
 * Fridge. The REAL InventoryService runs over a stateful fake database that records every
 * statement (src/testSupport/fakeInventoryDb.ts). It proves the wiring and the statements the
 * service issues. It does not prove real SQLite (see the simulator check), taps, the keyboard,
 * VoiceOver or the largest text sizes on a phone.
 * @format
 */
import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import App from '../App';
import { UserPreferencesStore } from '../src/storage/UserPreferencesStore';
import { Ingredient } from '../src/types';
import { fakeDb } from '../src/testSupport/fakeInventoryDb';
import { formatShortDate, toStoredSeconds } from '../src/domain/nearDate';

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
let mockUuidCounter = 0;
jest.mock('uuid', () => ({ v4: () => `new-${++mockUuidCounter}` }));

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
    manufactureDate: dayAt(-3),
    isSample: false,
    ...over,
  };
}

const MILK = lot('milk');
const RICE = lot('rice', {
  name: 'Rice',
  quantity: 500,
  unit: 'g',
  expiryDate: dayAt(40),
  dateType: 'bestbefore',
  manufactureDate: null,
});

const type = (id: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(id), text);
const typeDate = (prefix: string, d: Date) => {
  type(`${prefix}-day`, String(d.getDate()));
  type(`${prefix}-month`, String(d.getMonth() + 1));
  type(`${prefix}-year`, String(d.getFullYear()));
};
const press = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};

async function openFridge(lots: Ingredient[]) {
  fakeDb.seed(lots);
  render(<App />);
  await screen.findByTestId(`card-${lots[0].id}`);
}

async function openDetail(id: string) {
  await press(`card-${id}`);
  await screen.findByTestId('ingredient-detail-screen');
}

const updates = () =>
  fakeDb.statements.filter(s =>
    /^\s*UPDATE ingredients SET\s+name/i.test(s.sql),
  );
const inserts = () => fakeDb.statements.filter(s => /INSERT/i.test(s.sql));
const deletes = () => fakeDb.statements.filter(s => /DELETE/i.test(s.sql));

beforeEach(async () => {
  fakeDb.reset();
  mockUuidCounter = 0;
  await UserPreferencesStore.clear();
});

describe('opening S05', () => {
  test('a saved card is an accessible button and opens S05 with the exact saved values', async () => {
    await openFridge([MILK, RICE]);
    const card = screen.getByTestId('card-milk');
    expect(card.props.accessibilityRole).toBe('button');
    expect(card.props.accessibilityLabel).toBe(
      `Edit Milk, 1 l, Use by ${formatShortDate(MILK.expiryDate as Date)}`,
    );
    await openDetail('milk');
    expect(screen.getByTestId('draft-name').props.value).toBe('Milk');
    expect(screen.getByTestId('draft-quantity').props.value).toBe('1');
    expect(screen.getByTestId('draft-unit').props.value).toBe('l');
    const e = MILK.expiryDate as Date;
    expect(screen.getByTestId('draft-expiry-day').props.value).toBe(
      String(e.getDate()),
    );
    expect(screen.getByTestId('draft-expiry-month').props.value).toBe(
      String(e.getMonth() + 1),
    );
    expect(screen.getByTestId('draft-expiry-year').props.value).toBe(
      String(e.getFullYear()),
    );
    const m = MILK.manufactureDate as Date;
    expect(screen.getByTestId('draft-manufacture-day').props.value).toBe(
      String(m.getDate()),
    );
    expect(
      screen.getByTestId('draft-datetype-useby').props.accessibilityState,
    ).toMatchObject({ selected: true });
    // Opening writes nothing and shows no recognition parts.
    expect(fakeDb.writes()).toHaveLength(0);
    expect(screen.queryByTestId('check-name')).toBeNull();
  });

  test('a sample card is not a button, does not open S05 and the banner says why', async () => {
    render(<App />);
    fireEvent.press(await screen.findByText('Try a sample fridge'));
    await screen.findByText('Sample fridge');
    const card = screen.getAllByTestId(/^card-/)[0];
    expect(card.props.accessibilityRole).toBeUndefined();
    expect(card.props.accessibilityLabel).not.toMatch(/^Edit /);
    fireEvent.press(card);
    expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull();
    expect(screen.getByTestId('sample-edit-note')).toBeTruthy();
    expect(fakeDb.writes()).toHaveLength(0);
  });
});

describe('saving an edit', () => {
  test('name, quantity and date: exactly one UPDATE for that id, no INSERT, other lots untouched, Fridge refreshed', async () => {
    await openFridge([MILK, RICE]);
    const riceBefore = fakeDb.row('rice');
    await openDetail('milk');
    type('draft-name', 'Oat milk');
    type('draft-quantity', '0,5');
    const target = dayAt(20);
    typeDate('draft-expiry', target);
    await press('save-button');

    await waitFor(() =>
      expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull(),
    );
    expect(updates()).toHaveLength(1);
    expect(updates()[0].params).toEqual([
      'Oat milk',
      0.5,
      'l',
      toStoredSeconds(target),
      toStoredSeconds(MILK.manufactureDate),
      'useby',
      0,
      'milk',
    ]);
    expect(inserts()).toHaveLength(0);
    expect(deletes()).toHaveLength(0);
    expect(fakeDb.row('rice')).toEqual(riceBefore);
    expect(fakeDb.row('milk')?.id).toBe('milk');
    // Fridge shows the new values.
    expect(await screen.findByText('Oat milk')).toBeTruthy();
    expect(screen.getByText('0.5 l')).toBeTruthy();
    expect(screen.getByText(`Use by ${formatShortDate(target)}`)).toBeTruthy();
    expect(screen.queryByText('Milk')).toBeNull();
    expect(screen.getByText('Rice')).toBeTruthy();
  });

  test('switching the date type to Unknown stores no expiry date', async () => {
    await openFridge([MILK]);
    await openDetail('milk');
    await press('draft-datetype-unknown');
    await press('save-button');
    await waitFor(() =>
      expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull(),
    );
    expect(updates()).toHaveLength(1);
    expect(fakeDb.row('milk')).toMatchObject({
      date_type: 'unknown',
      expiry_date: null,
      manufacture_date: toStoredSeconds(MILK.manufactureDate),
    });
    expect(await screen.findByText('Date not set')).toBeTruthy();
    expect(screen.queryAllByTestId('ghost-reaper')).toHaveLength(0);
  });

  test('an invalid expiry date keeps Save from writing and shows the Add message', async () => {
    await openFridge([MILK]);
    await openDetail('milk');
    type('draft-expiry-day', '31');
    type('draft-expiry-month', '2');
    expect(screen.getByTestId('draft-expiry-error').props.children).toBe(
      'Enter a real date: day, month and a four-digit year.',
    );
    await press('save-button');
    expect(fakeDb.writes()).toHaveLength(0);
    expect(screen.getByTestId('ingredient-detail-screen')).toBeTruthy();
  });

  test('a cleared date for Use by needs a date; quantity 0 is refused', async () => {
    await openFridge([MILK]);
    await openDetail('milk');
    type('draft-expiry-day', '');
    type('draft-expiry-month', '');
    type('draft-expiry-year', '');
    expect(screen.getByTestId('draft-expiry-error').props.children).toBe(
      'Enter the date printed on the package.',
    );
    type('draft-quantity', '0');
    expect(screen.getByTestId('draft-quantity-error').props.children).toBe(
      'Enter a quantity above 0.',
    );
    await press('save-button');
    expect(fakeDb.writes()).toHaveLength(0);
  });

  test('a manufacture date alone keeps the type Unknown and sets no expiry', async () => {
    const flour = lot('flour', {
      name: 'Flour',
      quantity: 1,
      unit: 'kg',
      dateType: 'unknown',
      expiryDate: null,
      manufactureDate: null,
    });
    await openFridge([flour]);
    await openDetail('flour');
    const made = dayAt(-30);
    typeDate('draft-manufacture', made);
    await press('save-button');
    await waitFor(() =>
      expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull(),
    );
    expect(fakeDb.row('flour')).toMatchObject({
      date_type: 'unknown',
      expiry_date: null,
      manufacture_date: toStoredSeconds(made),
    });
    expect(await screen.findByText('Date not set')).toBeTruthy();
    expect(screen.queryAllByTestId('ghost-reaper')).toHaveLength(0);
    expect(screen.queryByText('Date has passed')).toBeNull();
  });

  test('a double tap on Save writes once', async () => {
    await openFridge([MILK]);
    await openDetail('milk');
    type('draft-name', 'Milk 2');
    await act(async () => {
      fireEvent.press(screen.getByTestId('save-button'));
      fireEvent.press(screen.getByTestId('save-button'));
    });
    expect(updates()).toHaveLength(1);
  });

  test('a storage error keeps the form and changes nothing', async () => {
    await openFridge([MILK]);
    const before = fakeDb.row('milk');
    await openDetail('milk');
    type('draft-name', 'Oat milk');
    fakeDb.setFailWrites(true);
    await press('save-button');
    await waitFor(() =>
      expect(screen.getByTestId('detail-error').props.children).toBe(
        'The changes were not saved. Nothing was changed.',
      ),
    );
    expect(screen.getByTestId('draft-name').props.value).toBe('Oat milk');
    expect(fakeDb.writes()).toHaveLength(0);
    expect(fakeDb.row('milk')).toEqual(before);
    // The user can try again once storage works.
    fakeDb.setFailWrites(false);
    await press('save-button');
    expect(updates()).toHaveLength(1);
  });

  test('Save is off while nothing was edited', async () => {
    await openFridge([MILK]);
    await openDetail('milk');
    await press('save-button');
    expect(fakeDb.writes()).toHaveLength(0);
  });
});

describe('leaving without saving', () => {
  test('Cancel and Back with no edits leave at once and write nothing', async () => {
    await openFridge([MILK]);
    await openDetail('milk');
    await press('cancel-button');
    expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull();
    await openDetail('milk');
    await press('detail-back');
    expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull();
    expect(fakeDb.writes()).toHaveLength(0);
  });

  test('with edits, Cancel asks first; Keep editing stays; Discard writes nothing', async () => {
    await openFridge([MILK]);
    await openDetail('milk');
    type('draft-name', 'Changed');
    await press('cancel-button');
    expect(screen.getByTestId('discard-panel')).toBeTruthy();
    expect(screen.getByTestId('ingredient-detail-screen')).toBeTruthy();
    await press('keep-editing');
    expect(screen.queryByTestId('discard-panel')).toBeNull();
    expect(screen.getByTestId('draft-name').props.value).toBe('Changed');
    await press('detail-back');
    await press('discard');
    expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull();
    expect(fakeDb.writes()).toHaveLength(0);
    expect(screen.getByText('Milk')).toBeTruthy();
  });
});

describe('removing', () => {
  test('asks first; Cancel writes nothing; Remove issues exactly one DELETE for that id', async () => {
    await openFridge([MILK, RICE]);
    const riceBefore = fakeDb.row('rice');
    await openDetail('milk');
    await press('remove-button');
    expect(deletes()).toHaveLength(0);
    expect(screen.getByTestId('remove-panel')).toBeTruthy();
    expect(
      screen.getByText('Remove Milk from your fridge? This cannot be undone.'),
    ).toBeTruthy();
    await press('remove-cancel');
    expect(screen.queryByTestId('remove-panel')).toBeNull();
    expect(fakeDb.writes()).toHaveLength(0);

    await press('remove-button');
    await act(async () => {
      fireEvent.press(screen.getByTestId('remove-confirm'));
      fireEvent.press(screen.getByTestId('remove-confirm'));
    });
    await waitFor(() =>
      expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull(),
    );
    expect(deletes()).toHaveLength(1);
    expect(deletes()[0].params).toEqual(['milk']);
    expect(fakeDb.writes()).toHaveLength(1);
    expect(fakeDb.has('milk')).toBe(false);
    expect(fakeDb.row('rice')).toEqual(riceBefore);
    await waitFor(() => expect(screen.queryByText('Milk')).toBeNull());
    expect(screen.getByText('Rice')).toBeTruthy();
  });

  test('a storage error on Remove keeps the lot and says nothing changed', async () => {
    await openFridge([MILK]);
    await openDetail('milk');
    await press('remove-button');
    fakeDb.setFailWrites(true);
    await press('remove-confirm');
    await waitFor(() =>
      expect(screen.getByTestId('detail-error').props.children).toBe(
        'The product was not removed. Nothing was changed.',
      ),
    );
    expect(fakeDb.has('milk')).toBe(true);
    expect(screen.getByTestId('ingredient-detail-screen')).toBeTruthy();
  });
});

describe('ghost and Cook tab after an edit', () => {
  test('editing a far date to tomorrow shows the ghost; to a far date removes it', async () => {
    await openFridge([MILK]);
    expect(screen.queryAllByTestId('ghost-reaper')).toHaveLength(0);
    await openDetail('milk');
    typeDate('draft-expiry', dayAt(1));
    await press('save-button');
    await waitFor(() =>
      expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull(),
    );
    await waitFor(() =>
      expect(screen.getAllByTestId('ghost-reaper')).toHaveLength(1),
    );

    await openDetail('milk');
    typeDate('draft-expiry', dayAt(30));
    await press('save-button');
    await waitFor(() =>
      expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull(),
    );
    await waitFor(() =>
      expect(screen.queryAllByTestId('ghost-reaper')).toHaveLength(0),
    );
  });

  test('an edit into a passed Use by date moves the lot to the expired group in Cook and drops it from the selection', async () => {
    await openFridge([MILK, RICE]);
    await press('tab-Cook');
    await screen.findByTestId('cook-screen');
    await press('cook-lot-milk');
    await press('cook-lot-rice');
    expect(screen.getByTestId('selected-count').props.children).toBe(
      '2 selected',
    );

    await press('tab-Fridge');
    await openDetail('milk');
    typeDate('draft-expiry', dayAt(-1));
    await press('save-button');
    await waitFor(() =>
      expect(screen.queryByTestId('ingredient-detail-screen')).toBeNull(),
    );

    await press('tab-Cook');
    await waitFor(() =>
      expect(screen.getByTestId('expired-group')).toBeTruthy(),
    );
    expect(
      within(screen.getByTestId('expired-group')).getByTestId('cook-card-milk'),
    ).toBeTruthy();
    expect(screen.getAllByTestId('cook-card-milk')).toHaveLength(1);
    expect(screen.getByTestId('selected-count').props.children).toBe(
      '1 selected',
    );
  });
});

describe('texts', () => {
  test('a passed saved date shows a neutral note; no safety or spoilage wording anywhere on S05', async () => {
    await openFridge([lot('milk', { expiryDate: dayAt(-1) })]);
    await openDetail('milk');
    const note = screen.getByTestId('saved-date-note');
    const text = String(
      Array.isArray(note.props.children)
        ? note.props.children.join('')
        : note.props.children,
    );
    expect(text).toContain('The saved date has passed.');
    expect(text).toContain('Use by date has passed');
    await press('remove-button');
    const all = JSON.stringify(screen.toJSON());
    expect(all).not.toMatch(/\b(safe|unsafe|spoiled|spoilt|fresh|expired)\b/i);
  });

  test('no note for a lot whose date has not passed', async () => {
    await openFridge([MILK]);
    await openDetail('milk');
    expect(screen.queryByTestId('saved-date-note')).toBeNull();
  });
});
