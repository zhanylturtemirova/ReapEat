/**
 * Selected_Ingredients for the Cook tab (R24.3, R24.8): lot ids, in memory only.
 * The hook receives the saved lots as an argument and has no import of the storage
 * layer, so selecting can never write to the Inventory. A lot leaves the selection
 * when it is removed, becomes an Expired_Use_By_Lot, or reaches quantity 0.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ingredient } from '../types';
import { isSelectableForCooking } from '../domain/nearDate';

/** A lot can be cooked with: stock left and not an Expired_Use_By_Lot (B10). */
export function isCookSelectable(lot: Ingredient, now: Date): boolean {
  return lot.quantity > 0 && isSelectableForCooking(lot, now);
}

/** Keeps only ids that still name a selectable lot, once each, in order. */
export function pruneSelection(
  ids: readonly string[],
  lots: readonly Ingredient[],
  now: Date,
): string[] {
  const ok = new Set(
    lots.filter(lot => isCookSelectable(lot, now)).map(lot => lot.id),
  );
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const id of ids) {
    if (ok.has(id) && !seen.has(id)) {
      seen.add(id);
      kept.push(id);
    }
  }
  return kept;
}

export interface CookSelection {
  selectedIds: string[];
  isSelected: (id: string) => boolean;
  toggle: (id: string) => void;
  /** Idempotent. Ignored for a lot that cannot be selected. */
  add: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export function useCookSelection(
  lots: readonly Ingredient[],
  now: Date,
): CookSelection {
  const [ids, setIds] = useState<string[]>([]);
  const latest = useRef({ lots, now });
  latest.current = { lots, now };

  const selectedIds = useMemo(
    () => pruneSelection(ids, lots, now),
    [ids, lots, now],
  );

  // Drop stale ids for good, so a lot that comes back does not reappear selected.
  useEffect(() => {
    if (selectedIds.length !== ids.length) {
      setIds(selectedIds);
    }
  }, [selectedIds, ids.length]);

  const canSelect = useCallback((id: string) => {
    const { lots: current, now: clock } = latest.current;
    const lot = current.find(l => l.id === id);
    return lot !== undefined && isCookSelectable(lot, clock);
  }, []);

  const add = useCallback(
    (id: string) => {
      if (!canSelect(id)) {
        return;
      }
      setIds(prev => (prev.includes(id) ? prev : [...prev, id]));
    },
    [canSelect],
  );

  const remove = useCallback((id: string) => {
    setIds(prev => prev.filter(x => x !== id));
  }, []);

  const toggle = useCallback(
    (id: string) => {
      setIds(prev => {
        if (prev.includes(id)) {
          return prev.filter(x => x !== id);
        }
        return canSelect(id) ? [...prev, id] : prev;
      });
    },
    [canSelect],
  );

  const clear = useCallback(() => setIds([]), []);
  const isSelected = useCallback(
    (id: string) => selectedIds.includes(id),
    [selectedIds],
  );

  return { selectedIds, isSelected, toggle, add, remove, clear };
}
