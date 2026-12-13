/**
 * Test support only (not imported by the app). The ten baskets used since DATA-06c/DATA-07 to compare recipe
 * sources, in ONE place. The values are copied unchanged from `__tests__/sourceComparison.test.ts` (breakfast,
 * chicken-dinner, spinach-potato, pasta-tomato, root-veg; the two shortage baskets; the three DATA-07 baskets).
 * Do not edit a basket to improve a result: DATA-08 and later tasks measure the SAME baskets before and after.
 * Only the first MAX_SEARCH_REQUESTS (3) selected names are searched by the app.
 */
import { Ingredient } from '../types';

export const COVERAGE_NOW = new Date(2026, 11, 7, 12);

const lot = (id: string, name: string, quantity: number, unit: string): Ingredient => ({
  id, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false,
});

export interface CoverageBasket {
  id: string;
  selected: string[];
  fridge: Ingredient[];
}

export const COVERAGE_BASKETS: CoverageBasket[] = [
  { id: 'breakfast', selected: ['Eggs', 'Milk', 'Flour'], fridge: [lot('b1', 'Eggs', 6, 'pcs'), lot('b2', 'Milk', 1, 'l'), lot('b3', 'Flour', 1, 'kg'), lot('b4', 'Butter', 250, 'g')] },
  { id: 'chicken-dinner', selected: ['Chicken breast', 'Onion', 'Rice'], fridge: [lot('c1', 'Chicken breast', 4, 'pcs'), lot('c2', 'Onion', 3, 'pcs'), lot('c3', 'Rice', 1, 'kg'), lot('c4', 'Garlic', 6, 'pcs'), lot('c5', 'Potatoes', 1, 'kg')] },
  { id: 'spinach-potato', selected: ['Spinach', 'Potatoes'], fridge: [lot('s1', 'Spinach', 300, 'g'), lot('s2', 'Potatoes', 1, 'kg'), lot('s3', 'Onion', 2, 'pcs'), lot('s4', 'Cheese', 200, 'g')] },
  { id: 'pasta-tomato', selected: ['Pasta', 'Tomatoes', 'Garlic'], fridge: [lot('p1', 'Pasta', 500, 'g'), lot('p2', 'Tomatoes', 6, 'pcs'), lot('p3', 'Garlic', 6, 'pcs'), lot('p4', 'Olive oil', 500, 'ml')] },
  { id: 'root-veg', selected: ['Potatoes', 'Carrots', 'Onion'], fridge: [lot('r1', 'Potatoes', 2, 'kg'), lot('r2', 'Carrots', 1, 'kg'), lot('r3', 'Onion', 3, 'pcs')] },
  { id: 'breakfast-short', selected: ['Eggs', 'Milk', 'Flour'], fridge: [lot('x1', 'Eggs', 1, 'pcs'), lot('x2', 'Milk', 200, 'ml'), lot('x3', 'Flour', 100, 'g'), lot('x4', 'Butter', 50, 'g')] },
  { id: 'eggs-one', selected: ['Eggs', 'Milk', 'Flour'], fridge: [lot('y1', 'Eggs', 1, 'pcs'), lot('y2', 'Milk', 1, 'l'), lot('y3', 'Flour', 1, 'kg')] },
  { id: 'cabbage', selected: ['White cabbage', 'Onion', 'Carrots', 'Potatoes'], fridge: [lot('k1', 'White cabbage', 1, 'pcs'), lot('k2', 'Onion', 2, 'pcs'), lot('k3', 'Carrots', 500, 'g'), lot('k4', 'Potatoes', 1, 'kg')] },
  { id: 'small-leftovers', selected: ['Eggs', 'Rice', 'Onion', 'Tomatoes', 'Cheese'], fridge: [lot('l1', 'Eggs', 2, 'pcs'), lot('l2', 'Rice', 150, 'g'), lot('l3', 'Onion', 1, 'pcs'), lot('l4', 'Tomatoes', 2, 'pcs'), lot('l5', 'Cheese', 50, 'g')] },
  { id: 'quantity-short', selected: ['Eggs', 'Pasta', 'Rice', 'Potatoes', 'Milk'], fridge: [lot('q1', 'Eggs', 1, 'pcs'), lot('q2', 'Pasta', 100, 'g'), lot('q3', 'Rice', 100, 'g'), lot('q4', 'Potatoes', 200, 'g'), lot('q5', 'Milk', 100, 'ml')] },
];

/** The five baskets DATA-07 found weak (no recipe at N <= 1). */
export const WEAK_BASKET_IDS = ['cabbage', 'chicken-dinner', 'pasta-tomato', 'root-veg', 'spinach-potato'];
