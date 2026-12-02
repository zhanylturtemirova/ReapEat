/**
 * Cooking flow: S09 steps, then S10 confirm usage, then the celebration. It owns the step state
 * through the in-memory CookingSession (R9.5). Starting, stepping and finishing the steps write
 * nothing; only ConfirmUsageScreen can change stock.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { RecipeMatchResult } from '../types';
import { useCookingSessions } from '../state/cookingSession';
import CookingStepsScreen from './CookingStepsScreen';
import ConfirmUsageScreen from './ConfirmUsageScreen';
import CookingDoneScreen from './CookingDoneScreen';

type Stage = 'steps' | 'confirm' | 'done';

export interface CookingFlowScreenProps {
  result: RecipeMatchResult;
  /** Leave the flow and show the recipe again (steps session is kept). */
  onExit: () => void;
  /** "Back to my fridge" after a recorded usage. */
  onFinished: () => void;
}

export default function CookingFlowScreen({
  result,
  onExit,
  onFinished,
}: CookingFlowScreenProps) {
  const sessions = useCookingSessions();
  const recipeId = result.recipe.id;
  const session = useMemo(() => sessions.start(recipeId), [sessions, recipeId]);
  const [stepIndex, setStepIndex] = useState(session.currentStepIndex);
  const [stage, setStage] = useState<Stage>('steps');

  const changeStep = useCallback(
    (index: number) => {
      sessions.setStep(recipeId, index);
      setStepIndex(index);
    },
    [sessions, recipeId],
  );
  const recorded = useCallback(() => {
    sessions.complete(recipeId);
    setStage('done');
  }, [sessions, recipeId]);

  if (stage === 'confirm') {
    return (
      <ConfirmUsageScreen
        result={result}
        onBack={() => setStage('steps')}
        onKeepUnchanged={onExit}
        onRecorded={recorded}
        onDone={() => {
          sessions.complete(recipeId);
          onFinished();
        }}
      />
    );
  }
  if (stage === 'done') {
    return <CookingDoneScreen onDone={onFinished} />;
  }
  return (
    <CookingStepsScreen
      recipe={result.recipe}
      stepIndex={stepIndex}
      onStepChange={changeStep}
      onBack={onExit}
      onFinish={() => setStage('confirm')}
    />
  );
}
