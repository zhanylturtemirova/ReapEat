import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Ingredient } from '../../types';
import { useFridge } from '../useFridge';

jest.mock('../../storage/InventoryService', () => ({
  InventoryService: { allIngredients: jest.fn() },
}));

const NOW = new Date(2026, 10, 19, 9, 0, 0);
const clock = () => NOW;

function real(name: string, days: number | null): Ingredient {
  return {
    id: `real-${name}`,
    name,
    quantity: 2,
    unit: 'pcs',
    expiryDate:
      days === null ? null : new Date(2026, 10, 19 + days, 0, 0, 0),
    dateType: days === null ? 'unknown' : 'bestbefore',
    manufactureDate: null,
    isSample: false,
  };
}

describe('useFridge', () => {
  it('loads the real inventory and sorts it by date', async () => {
    const reader = {
      allIngredients: jest
        .fn()
        .mockResolvedValue([real('Rice', null), real('Milk', 5)]),
    };
    const { result } = renderHook(() => useFridge(reader, clock));
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.items.map(i => i.name)).toEqual(['Milk', 'Rice']);
    expect(result.current.mode).toBe('real');
  });

  it('ignores stray sample rows that might sit in storage', async () => {
    const stray = { ...real('Ghost food', 1), isSample: true };
    const reader = {
      allIngredients: jest.fn().mockResolvedValue([stray, real('Milk', 5)]),
    };
    const { result } = renderHook(() => useFridge(reader, clock));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.items.map(i => i.name)).toEqual(['Milk']);
  });

  it('hides a lot that a cooking confirmation used up (quantity 0 stays stored)', async () => {
    const usedUp = { ...real('Spinach', 1), quantity: 0 };
    const reader = {
      allIngredients: jest.fn().mockResolvedValue([usedUp, real('Milk', 5)]),
    };
    const { result } = renderHook(() => useFridge(reader, clock));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.items.map(i => i.name)).toEqual(['Milk']);
  });

  it('reports a storage error instead of an empty fridge, and can retry', async () => {
    const reader = {
      allIngredients: jest
        .fn()
        .mockRejectedValueOnce(new Error('disk full'))
        .mockResolvedValueOnce([real('Milk', 5)]),
    };
    const { result } = renderHook(() => useFridge(reader, clock));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('disk full');
    expect(result.current.items).toEqual([]);
    await act(async () => {
      await result.current.retry();
    });
    expect(result.current.status).toBe('ready');
    expect(result.current.error).toBeNull();
  });

  it('keeps the sample fridge apart from the real inventory', async () => {
    const writes = {
      add: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
      deduct: jest.fn(),
    };
    const reader = {
      allIngredients: jest.fn().mockResolvedValue([real('Milk', 5)]),
      ...writes,
    };
    const { result } = renderHook(() => useFridge(reader, clock));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    act(() => result.current.showSample());
    expect(result.current.mode).toBe('sample');
    expect(result.current.items.length).toBe(4);
    expect(result.current.items.every(i => i.isSample)).toBe(true);

    act(() => result.current.showReal());
    expect(result.current.mode).toBe('real');
    expect(result.current.items.map(i => i.name)).toEqual(['Milk']);
    expect(result.current.items.some(i => i.isSample)).toBe(false);
    // Switching modes never wrote anything: every write method stayed unused.
    for (const write of Object.values(writes)) {
      expect(write).not.toHaveBeenCalled();
    }
  });

  it('shows the sample even when the real storage failed', async () => {
    const reader = {
      allIngredients: jest.fn().mockRejectedValue(new Error('x')),
    };
    const { result } = renderHook(() => useFridge(reader, clock));
    await waitFor(() => expect(result.current.status).toBe('error'));
    act(() => result.current.showSample());
    expect(result.current.status).toBe('ready');
    expect(result.current.error).toBeNull();
  });
});
