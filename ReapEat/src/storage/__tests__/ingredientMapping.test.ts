jest.mock('../db', () => ({
  getDatabase: jest.fn(),
  closeDatabase: jest.fn(),
}));

import { Ingredient, InvalidIngredientDateError } from '../../types';
import { normaliseIngredient, rowToIngredient } from '../InventoryService';
import { toStoredSeconds } from '../../domain/nearDate';

const base: Ingredient = {
  id: 'a',
  name: 'Milk',
  quantity: 1,
  unit: 'l',
  expiryDate: null,
  manufactureDate: null,
  dateType: 'unknown',
  isSample: false,
};

describe('normaliseIngredient', () => {
  it('unknown date type empties the expiry date and keeps the manufacture date', () => {
    const r = normaliseIngredient({
      ...base,
      expiryDate: new Date(2026, 10, 25),
      manufactureDate: new Date(2026, 10, 1, 8),
    });
    expect(r.expiryDate).toBeNull();
    expect(r.manufactureDate).toEqual(new Date(2026, 10, 1, 12));
  });

  it.each(['useby', 'bestbefore'] as const)(
    '%s without a valid date throws',
    t => {
      expect(() => normaliseIngredient({ ...base, dateType: t })).toThrow(
        InvalidIngredientDateError,
      );
      expect(() =>
        normaliseIngredient({
          ...base,
          dateType: t,
          expiryDate: new Date('x'),
        }),
      ).toThrow(/no valid expiry date/);
    },
  );

  it('stores the local calendar day at 12:00', () => {
    const r = normaliseIngredient({
      ...base,
      dateType: 'useby',
      expiryDate: new Date(2026, 10, 25, 23, 59),
    });
    expect(r.expiryDate).toEqual(new Date(2026, 10, 25, 12, 0, 0));
  });
});

describe('rowToIngredient', () => {
  const v1 = {
    id: 'old',
    name: 'Yogurt',
    quantity: 2,
    unit: 'pcs',
    packaging_date: Math.floor(new Date(2026, 10, 20, 12).getTime() / 1000),
    date_type: 'bestbefore',
    is_sample: 0,
  };

  it('reads a version 1 row as the same lot with the old date as expiryDate', () => {
    const i = rowToIngredient(v1);
    expect(i).toEqual({
      id: 'old',
      name: 'Yogurt',
      quantity: 2,
      unit: 'pcs',
      expiryDate: new Date(2026, 10, 20, 12),
      manufactureDate: null,
      dateType: 'bestbefore',
      isSample: false,
    });
  });

  it('prefers expiry_date and maps manufacture_date', () => {
    const rest: Record<string, unknown> = { ...v1 };
    delete rest.packaging_date;
    const i = rowToIngredient({
      ...(rest as typeof v1),
      expiry_date: toStoredSeconds(new Date(2026, 10, 22)),
      manufacture_date: toStoredSeconds(new Date(2026, 10, 2)),
    });
    expect(i.expiryDate).toEqual(new Date(2026, 10, 22, 12));
    expect(i.manufactureDate).toEqual(new Date(2026, 10, 2, 12));
  });

  it('round trip through the row seconds keeps both dates', () => {
    const lot = normaliseIngredient({
      ...base,
      dateType: 'useby',
      expiryDate: new Date(2026, 11, 31, 9),
      manufactureDate: new Date(2026, 0, 1, 20),
    });
    const back = rowToIngredient({
      id: lot.id,
      name: lot.name,
      quantity: lot.quantity,
      unit: lot.unit,
      expiry_date: toStoredSeconds(lot.expiryDate),
      manufacture_date: toStoredSeconds(lot.manufactureDate),
      date_type: lot.dateType,
      is_sample: 0,
    });
    expect(back).toEqual(lot);
  });
});
