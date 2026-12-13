/**
 * State of the Cook scan after recognition (S13, S14 and the date review). It is a hook so the
 * screen and a development tool can drive the same logic; `CookScanScreen` renders it.
 *
 * It never writes to the inventory. It receives `readInventory` (a read) and `onSelect` (the
 * caller's idempotent "join the Selected_Ingredients"), and has no import of the storage layer.
 * A lot joins only after an explicit confirm call, and at most once per lot id.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Ingredient, RecognizedProductDraft } from '../types';
import { ProductMatchResult, productMatcher } from '../domain/productMatcher';
import { isExpiredUseBy } from '../domain/nearDate';
import { buildScanQuery, scannedDateOf } from '../domain/cookScanQuery';
import { useScanCaptureOwnership } from './useScanCaptureOwnership';

export type CookScanView =
  | { kind: 'scan' }
  | { kind: 'noName' }
  | { kind: 'matching' }
  | { kind: 'readError' }
  | { kind: 'result'; result: ProductMatchResult }
  | { kind: 'declined' }
  | { kind: 'differs'; lot: Ingredient }
  | { kind: 'confirmed'; lot: Ingredient };

export interface UseCookScanMatchOptions {
  now: Date;
  onSelect: (lotId: string) => void;
  /** READ ONLY. */
  readInventory: () => Promise<Ingredient[]>;
}

export function useCookScanMatch({
  now,
  onSelect,
  readInventory,
}: UseCookScanMatchOptions) {
  const [view, setView] = useState<CookScanView>({ kind: 'scan' });
  const [draft, setDraft] = useState<RecognizedProductDraft | null>(null);
  // SEC-02A: the label photo of the current draft is shown on the result; released when replaced or left.
  useScanCaptureOwnership(draft?.photoUri);
  const [name, setName] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const mounted = useRef(true);
  const matchRun = useRef(0);
  // Lot ids already handed to onSelect: a second confirm does nothing.
  const joined = useRef<string[]>([]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      matchRun.current += 1;
    };
  }, []);

  /** Searches the saved lots for `chosen`. Called for the suggested name and for a chip tap. */
  const search = useCallback(
    async (d: RecognizedProductDraft, chosen: string) => {
      const id = ++matchRun.current;
      setName(chosen);
      setPickedId(null);
      setView({ kind: 'matching' });
      let saved: Ingredient[];
      try {
        saved = await readInventory();
      } catch {
        if (id === matchRun.current && mounted.current) {
          setView({ kind: 'readError' });
        }
        return;
      }
      if (id !== matchRun.current || !mounted.current) {
        return;
      }
      setView({
        kind: 'result',
        result: productMatcher.match(buildScanQuery(chosen, d), saved, now),
      });
    },
    [readInventory, now],
  );

  /** The scan produced a draft. A missing name stops here and is shown as such. */
  const recognised = useCallback(
    (d: RecognizedProductDraft) => {
      setDraft(d);
      const suggested = d.name?.trim() ?? '';
      if (suggested.length === 0) {
        setName(null);
        setView({ kind: 'noName' });
        return;
      }
      search(d, suggested);
    },
    [search],
  );

  const confirmLot = useCallback(
    (lot: Ingredient) => {
      // Defence in depth: the buttons are not offered for an Expired_Use_By_Lot (R25.9).
      if (isExpiredUseBy(lot, now)) {
        return;
      }
      if (!joined.current.includes(lot.id)) {
        joined.current.push(lot.id);
        onSelect(lot.id);
      }
      setView({ kind: 'confirmed', lot });
    },
    [now, onSelect],
  );

  /** The user chose this lot. A different scanned date asks first (R25.8). */
  const chooseLot = useCallback(
    (lot: Ingredient, dateDiffers: boolean) => {
      if (dateDiffers && draft && scannedDateOf(draft) !== null) {
        setView({ kind: 'differs', lot });
      } else {
        confirmLot(lot);
      }
    },
    [draft, confirmLot],
  );

  const decline = useCallback(() => setView({ kind: 'declined' }), []);

  return {
    view,
    draft,
    name,
    pickedId,
    pick: setPickedId,
    recognised,
    search,
    chooseLot,
    confirmLot,
    decline,
  };
}

export type CookScanMatch = ReturnType<typeof useCookScanMatch>;
