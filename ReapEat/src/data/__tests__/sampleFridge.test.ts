import { createSampleFridge } from '../sampleFridge';
import { isNearDate } from '../../domain/nearDate';

const NOW = new Date(2026, 10, 19, 9, 0, 0);

describe('sample fridge', () => {
  const items = createSampleFridge(NOW);

  it('is entirely marked as sample data with unique ids', () => {
    expect(items.length).toBe(4);
    expect(items.every(i => i.isSample)).toBe(true);
    expect(new Set(items.map(i => i.id)).size).toBe(items.length);
  });

  it('shows ghosts on exactly the two items that are close to their date', () => {
    const near = items.filter(i => isNearDate(i, NOW)).map(i => i.name);
    expect(near).toEqual(['Spinach', 'Tomatoes']);
  });

  it('keeps one item without a date', () => {
    const bread = items.find(i => i.name === 'Bread');
    expect(bread?.dateType).toBe('unknown');
    expect(bread?.expiryDate).toBeNull();
  });

  it('stays relative to the day it is created', () => {
    const later = createSampleFridge(new Date(2027, 2, 3));
    expect(later.filter(i => isNearDate(i, new Date(2027, 2, 3))).length).toBe(
      2,
    );
  });
});
