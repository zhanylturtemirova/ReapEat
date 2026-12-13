/**
 * Test support only (not imported by the app). DATA-09: three CONTROL baskets, frozen on 2026-12-13 BEFORE any
 * candidate recipe was looked for. They are not the ten baskets of coverageBaskets.ts and no recipe is chosen to
 * fit them: they show whether the additions help a stock they were not picked for, and whether anything breaks.
 * Do not edit. `controlBasketsDigest()` is checked by __tests__/controlBaskets.test.ts against a constant that was
 * written down at freeze time (also in reapeat-catalog-research/data09-quality/FROZEN.sha256).
 * Plain product names as a person would type them. Only the first 3 selected names are searched by the app.
 */
import { Ingredient } from '../types';
import { CoverageBasket } from './coverageBaskets';

const lot = (id: string, name: string, quantity: number, unit: string): Ingredient => ({
  id, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false,
});

export const CONTROL_BASKETS: CoverageBasket[] = [
  { id: 'ctrl-pasta-cheese-milk', selected: ['Pasta', 'Cheese', 'Butter'], fridge: [lot('m1', 'Pasta', 400, 'g'), lot('m2', 'Cheese', 150, 'g'), lot('m3', 'Butter', 100, 'g'), lot('m4', 'Milk', 500, 'ml')] },
  { id: 'ctrl-chicken-potato-carrot', selected: ['Chicken breast', 'Potatoes', 'Carrots', 'Onion'], fridge: [lot('n1', 'Chicken breast', 2, 'pcs'), lot('n2', 'Potatoes', 800, 'g'), lot('n3', 'Carrots', 300, 'g'), lot('n4', 'Onion', 2, 'pcs')] },
  { id: 'ctrl-rice-eggs-peas', selected: ['Rice', 'Eggs', 'Peas'], fridge: [lot('o1', 'Rice', 300, 'g'), lot('o2', 'Eggs', 4, 'pcs'), lot('o3', 'Peas', 200, 'g'), lot('o4', 'Onion', 1, 'pcs')] },
];

/** Canonical text of the baskets, for the freeze check (names, amounts, units, selected names; no ids). */
export function controlBasketsDigest(): string {
  return JSON.stringify(
    CONTROL_BASKETS.map(b => ({
      id: b.id,
      selected: b.selected,
      fridge: b.fridge.map(l => [l.name, l.quantity, l.unit]),
    })),
  );
}
