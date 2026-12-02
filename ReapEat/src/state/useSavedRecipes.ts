/**
 * Saved_Recipes state for S07, S08 and S11. The screens never import the storage layer: they
 * get this hook (or an injected `service`). It reads and writes only `saved_recipes`.
 *
 * - `toggle` saves or unsaves one recipe. A second call while one is running is ignored (double
 *   tap guard). When storage fails the saved state stays as it was and `actionError` says so.
 * - `remove` unsaves by key (the list's Remove button, after its confirmation).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Recipe } from '../types';
import {
  SAVED_NOT_REMOVED_TEXT,
  SAVED_NOT_SAVED_TEXT,
  savedRecipeKey,
} from '../domain/savedRecipe';
import {
  SavedRecipe,
  SavedRecipesApi,
  SavedRecipesService,
} from '../storage/SavedRecipesService';

export type { SavedRecipesApi };

export type SavedRecipesStatus = 'loading' | 'ready' | 'error';

export interface SavedRecipesState {
  status: SavedRecipesStatus;
  /** Newest first. */
  items: SavedRecipe[];
  /** Rows that could not be read (skipped, never deleted). */
  unreadable: number;
  isSaved: (recipe: Recipe) => boolean;
  /** True while a save or unsave runs. */
  busy: boolean;
  /** 'The recipe was not saved. Nothing was changed.' and the like; null when none. */
  actionError: string | null;
  clearActionError: () => void;
  toggle: (recipe: Recipe) => Promise<void>;
  remove: (key: string) => Promise<void>;
  /** Reloads the list. `silent` keeps the current list on screen while it loads. */
  reload: (silent?: boolean) => Promise<void>;
}

export function useSavedRecipes(
  service: SavedRecipesApi = SavedRecipesService,
): SavedRecipesState {
  const [status, setStatus] = useState<SavedRecipesStatus>('loading');
  const [items, setItems] = useState<SavedRecipe[]>([]);
  const [unreadable, setUnreadable] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const mounted = useRef(true);
  const running = useRef(false);

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) {
        setStatus('loading');
      }
      try {
        const list = await service.list();
        if (!mounted.current) {
          return;
        }
        setItems(list.recipes);
        setUnreadable(list.unreadable);
        setStatus('ready');
      } catch {
        if (mounted.current) {
          setStatus('error');
        }
      }
    },
    [service],
  );

  useEffect(() => {
    mounted.current = true;
    reload(false);
    return () => {
      mounted.current = false;
    };
  }, [reload]);

  const keys = useMemo(() => new Set(items.map(i => i.key)), [items]);
  const isSaved = useCallback(
    (recipe: Recipe) => keys.has(savedRecipeKey(recipe)),
    [keys],
  );

  const run = useCallback(
    async (action: () => Promise<void>, failText: string) => {
      if (running.current) {
        return;
      }
      running.current = true;
      setBusy(true);
      setActionError(null);
      try {
        await action();
        await reload(true);
      } catch {
        if (mounted.current) {
          setActionError(failText);
        }
      } finally {
        running.current = false;
        if (mounted.current) {
          setBusy(false);
        }
      }
    },
    [reload],
  );

  const toggle = useCallback(
    (recipe: Recipe) => {
      const key = savedRecipeKey(recipe);
      return keys.has(key)
        ? run(() => service.unsave(key), SAVED_NOT_REMOVED_TEXT)
        : run(() => service.save(recipe), SAVED_NOT_SAVED_TEXT);
    },
    [keys, run, service],
  );

  const remove = useCallback(
    (key: string) => run(() => service.unsave(key), SAVED_NOT_REMOVED_TEXT),
    [run, service],
  );

  return {
    status,
    items,
    unreadable,
    isSaved,
    busy,
    actionError,
    clearActionError: useCallback(() => setActionError(null), []),
    toggle,
    remove,
    reload,
  };
}
