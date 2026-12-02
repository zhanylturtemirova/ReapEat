/**
 * Sample fridge: labelled example food, kept in memory only.
 * It is never written to SQLite and never mixed with the real inventory.
 * Dates are relative to `now` so the near-date ghosts stay visible on any day.
 */
import { Ingredient } from '../types';

export function createSampleFridge(now: Date = new Date()): Ingredient[] {
  const inDays = (n: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
  return [
    {
      id: 'sample-spinach',
      name: 'Spinach',
      quantity: 100,
      unit: 'g',
      expiryDate: inDays(1),
      dateType: 'useby',
      manufactureDate: null,
      isSample: true,
    },
    {
      id: 'sample-tomatoes',
      name: 'Tomatoes',
      quantity: 3,
      unit: 'pieces',
      expiryDate: inDays(2),
      dateType: 'bestbefore',
      manufactureDate: null,
      isSample: true,
    },
    {
      id: 'sample-eggs',
      name: 'Eggs',
      quantity: 4,
      unit: 'pieces',
      expiryDate: inDays(9),
      dateType: 'bestbefore',
      manufactureDate: null,
      isSample: true,
    },
    {
      id: 'sample-bread',
      name: 'Bread',
      quantity: 4,
      unit: 'slices',
      expiryDate: null,
      dateType: 'unknown',
      manufactureDate: null,
      isSample: true,
    },
  ];
}
