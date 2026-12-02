/**
 * Fridge data: the real inventory (SQLite) and the in-memory sample fridge.
 * The sample is a separate list. Switching modes never copies items.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ingredient } from '../types';
import { InventoryService } from '../storage/InventoryService';
import { createSampleFridge } from '../data/sampleFridge';
import { sortByDate } from '../domain/nearDate';

export type FridgeMode = 'real' | 'sample';
export type FridgeStatus = 'loading' | 'ready' | 'error';

export interface InventoryReader {
  allIngredients(): Promise<Ingredient[]>;
}

export interface FridgeState {
  mode: FridgeMode;
  status: FridgeStatus;
  error: string | null;
  items: Ingredient[];
  now: Date;
  refresh: () => Promise<void>;
  retry: () => Promise<void>;
  showSample: () => void;
  showReal: () => void;
}

// Module-level default: a new function per render would retrigger the load effect.
const systemClock = () => new Date();

export function useFridge(
  reader: InventoryReader = InventoryService,
  clock: () => Date = systemClock,
): FridgeState {
  const [mode, setMode] = useState<FridgeMode>('real');
  const [realItems, setRealItems] = useState<Ingredient[]>([]);
  const [status, setStatus] = useState<FridgeStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => clock());
  const mounted = useRef(true);

  const load = useCallback(
    async (silent: boolean) => {
      if (!silent) {
        setStatus('loading');
      }
      try {
        const all = await reader.allIngredients();
        if (!mounted.current) {
          return;
        }
        // A lot used up by a cooking confirmation stays in the database with quantity 0
        // (rows are never deleted by S10). It is hidden here, so it never shows as "0 g".
        setRealItems(all.filter(item => !item.isSample && item.quantity > 0));
        setError(null);
        setNow(clock());
        setStatus('ready');
      } catch (e) {
        if (!mounted.current) {
          return;
        }
        setError(e instanceof Error ? e.message : 'Unknown storage error');
        setStatus('error');
      }
    },
    [reader, clock],
  );

  useEffect(() => {
    mounted.current = true;
    load(false);
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const sampleItems = useMemo(() => createSampleFridge(now), [now]);
  const items = useMemo(
    () => sortByDate(mode === 'sample' ? sampleItems : realItems),
    [mode, sampleItems, realItems],
  );

  return {
    mode,
    status: mode === 'sample' ? 'ready' : status,
    error: mode === 'sample' ? null : error,
    items,
    now,
    refresh: useCallback(() => load(true), [load]),
    retry: useCallback(() => load(false), [load]),
    showSample: useCallback(() => setMode('sample'), []),
    showReal: useCallback(() => setMode('real'), []),
  };
}
