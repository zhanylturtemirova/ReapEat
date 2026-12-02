/** State of the S04 review: wraps the pure functions of src/domain/reviewDraft.ts. */
import { useCallback, useMemo, useState } from 'react';
import { RecognizedProductDraft } from '../types';
import { ProductDraft } from '../domain/productDraft';
import {
  DateChoice,
  ReviewState,
  applyFormChange,
  buildReview,
  canSaveReview,
  chooseNameCandidate,
  chooseQuantityCandidate,
  chooseType,
  discardDates,
  isReviewDirty,
  selectCandidate,
  typeDateMyself,
} from '../domain/reviewDraft';

export function useReviewDraft(recognized: RecognizedProductDraft) {
  const initial = useMemo(() => buildReview(recognized), [recognized]);
  const [state, setState] = useState<ReviewState>(initial);

  const setForm = useCallback(
    (next: ProductDraft) => setState(s => applyFormChange(s, next)),
    [],
  );
  const pickName = useCallback(
    (name: string) => setState(s => chooseNameCandidate(s, name)),
    [],
  );
  const pickQuantity = useCallback(
    (quantity: number, unit: string) =>
      setState(s => chooseQuantityCandidate(s, quantity, unit)),
    [],
  );
  const pickDate = useCallback(
    (key: string) => setState(s => selectCandidate(s, key)),
    [],
  );
  const answerType = useCallback(
    (choice: DateChoice) => setState(s => chooseType(s, choice)),
    [],
  );
  const typeMyself = useCallback(() => setState(s => typeDateMyself(s)), []);
  const discardAmbiguous = useCallback(
    () => setState(s => discardDates(s)),
    [],
  );

  return {
    state,
    dirty: isReviewDirty(initial, state),
    canSave: canSaveReview(state),
    setForm,
    pickName,
    pickQuantity,
    pickDate,
    answerType,
    typeMyself,
    discardAmbiguous,
  };
}

export type ReviewDraftController = ReturnType<typeof useReviewDraft>;
