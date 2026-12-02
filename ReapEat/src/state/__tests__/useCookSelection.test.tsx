import { act, renderHook } from '@testing-library/react-native';
import { Ingredient } from '../../types';
import { InventoryService } from '../../storage/InventoryService';
import { pruneSelection, useCookSelection } from '../useCookSelection';

jest.mock('../../storage/InventoryService', () => ({
  InventoryService: {
    allIngredients: jest.fn(),
    add: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    deduct: jest.fn(),
    clearSampleIngredients: jest.fn(),
  },
}));

const NOW = new Date(2026, 10, 24, 9, 0, 0);
const day = (offset: number) => new Date(2026, 10, 24 + offset, 12, 0, 0);

function lot(id: string, over: Partial<Ingredient> = {}): Ingredient {
  return {
    id,
    name: id,
    quantity: 2,
    unit: 'pcs',
    expiryDate: day(3),
    dateType: 'useby',
    manufactureDate: null,
    isSample: false,
    ...over,
  };
}

const A = lot('a');
const B = lot('b');
const EXPIRED = lot('expired', { expiryDate: day(-1), dateType: 'useby' });
const TODAY = lot('today', { expiryDate: day(0), dateType: 'useby' });
const PASSED_BB = lot('bb', { expiryDate: day(-4), dateType: 'bestbefore' });
const UNKNOWN = lot('unknown', { expiryDate: null, dateType: 'unknown' });

function setup(initial: Ingredient[]) {
  return renderHook(
    ({ lots }: { lots: Ingredient[] }) => useCookSelection(lots, NOW),
    { initialProps: { lots: initial } },
  );
}

describe('useCookSelection', () => {
  it('toggles a lot in and out', () => {
    const { result } = setup([A, B]);
    act(() => result.current.toggle('a'));
    expect(result.current.selectedIds).toEqual(['a']);
    expect(result.current.isSelected('a')).toBe(true);
    act(() => result.current.toggle('a'));
    expect(result.current.selectedIds).toEqual([]);
  });

  it('add is idempotent, remove and clear work', () => {
    const { result } = setup([A, B]);
    act(() => {
      result.current.add('a');
      result.current.add('a');
      result.current.add('b');
    });
    expect(result.current.selectedIds).toEqual(['a', 'b']);
    act(() => result.current.remove('a'));
    expect(result.current.selectedIds).toEqual(['b']);
    act(() => result.current.clear());
    expect(result.current.selectedIds).toEqual([]);
  });

  it('an Expired_Use_By_Lot cannot be selected, by toggle or add', () => {
    const { result } = setup([A, EXPIRED]);
    act(() => {
      result.current.toggle('expired');
      result.current.add('expired');
    });
    expect(result.current.selectedIds).toEqual([]);
  });

  it('a Use by date equal to today, a passed Best before and an unknown date stay selectable', () => {
    const { result } = setup([TODAY, PASSED_BB, UNKNOWN]);
    act(() => {
      result.current.toggle('today');
      result.current.toggle('bb');
      result.current.toggle('unknown');
    });
    expect(result.current.selectedIds).toEqual(['today', 'bb', 'unknown']);
  });

  it('an unknown id is ignored', () => {
    const { result } = setup([A]);
    act(() => {
      result.current.toggle('nope');
      result.current.add('nope');
    });
    expect(result.current.selectedIds).toEqual([]);
  });

  it('drops a lot that was removed from the inventory', () => {
    const { result, rerender } = setup([A, B]);
    act(() => {
      result.current.add('a');
      result.current.add('b');
    });
    rerender({ lots: [B] });
    expect(result.current.selectedIds).toEqual(['b']);
    // It does not come back selected when the lot returns.
    rerender({ lots: [A, B] });
    expect(result.current.selectedIds).toEqual(['b']);
  });

  it('drops a lot that became an Expired_Use_By_Lot', () => {
    const { result, rerender } = setup([A]);
    act(() => result.current.add('a'));
    rerender({ lots: [{ ...A, expiryDate: day(-2) }] });
    expect(result.current.selectedIds).toEqual([]);
  });

  it('drops a lot that reached quantity 0', () => {
    const { result, rerender } = setup([A]);
    act(() => result.current.add('a'));
    rerender({ lots: [{ ...A, quantity: 0 }] });
    expect(result.current.selectedIds).toEqual([]);
  });

  it('a lot at quantity 0 cannot be selected', () => {
    const { result } = setup([{ ...A, quantity: 0 }]);
    act(() => result.current.toggle('a'));
    expect(result.current.selectedIds).toEqual([]);
  });

  it('a long sequence of toggles keeps each lot at most once and the lots unchanged', () => {
    const lots = [A, B, EXPIRED];
    const snapshot = JSON.stringify(lots);
    const { result } = setup(lots);
    const sequence = ['a', 'b', 'a', 'expired', 'b', 'b', 'a', 'a', 'b'];
    for (const id of sequence) {
      act(() => result.current.toggle(id));
      const ids = result.current.selectedIds;
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).not.toContain('expired');
    }
    expect(JSON.stringify(lots)).toBe(snapshot);
  });

  it('starts empty after a restart (a fresh mount)', () => {
    const first = setup([A, B]);
    act(() => first.result.current.add('a'));
    expect(first.result.current.selectedIds).toEqual(['a']);
    first.unmount();
    const second = setup([A, B]);
    expect(second.result.current.selectedIds).toEqual([]);
  });

  it('never calls a write method of InventoryService', () => {
    const { result } = setup([A, B, EXPIRED]);
    act(() => {
      result.current.toggle('a');
      result.current.add('b');
      result.current.remove('a');
      result.current.toggle('expired');
      result.current.clear();
    });
    const svc = InventoryService as unknown as Record<string, jest.Mock>;
    for (const write of [
      'add',
      'update',
      'remove',
      'deduct',
      'clearSampleIngredients',
    ]) {
      expect(svc[write]).not.toHaveBeenCalled();
    }
  });
});

describe('pruneSelection', () => {
  it('keeps order, removes duplicates and unselectable lots', () => {
    expect(
      pruneSelection(['b', 'a', 'a', 'expired', 'gone'], [A, B, EXPIRED], NOW),
    ).toEqual(['b', 'a']);
  });
});
