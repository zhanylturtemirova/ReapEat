/**
 * CookingSession state (task 20.1, R9.5): in memory only, never persisted, never touches the
 * Inventory. One session per recipe. Leaving S09 and coming back in the same app session resumes
 * at the step the user left. A process restart forgets it.
 *
 * `id` is created when the session starts. The id passed to InventoryService.deduct is a
 * separate fresh uuid created each time S10 opens (see ConfirmUsageScreen), so that id never
 * outlives one confirmation screen.
 */
import React, { createContext, useContext, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { CookingSession } from '../types';

export interface CookingSessionStore {
  get(recipeId: string): CookingSession | undefined;
  /** Returns the running session for the recipe, or starts one at step 0. */
  start(recipeId: string): CookingSession;
  /** Clamps to 0 or more. Ignored when no session is running for the recipe. */
  setStep(recipeId: string, stepIndex: number): void;
  /** After a confirmed usage: the session ends and the next "Start cooking" begins at step 1. */
  complete(recipeId: string): void;
  reset(): void;
}

export function createCookingSessionStore(
  newId: () => string = uuidv4,
): CookingSessionStore {
  const sessions = new Map<string, CookingSession>();
  return {
    get: recipeId => sessions.get(recipeId),
    start: recipeId => {
      const existing = sessions.get(recipeId);
      if (existing) {
        return existing;
      }
      const created: CookingSession = {
        id: newId(),
        recipeId,
        currentStepIndex: 0,
        confirmedUsage: false,
      };
      sessions.set(recipeId, created);
      return created;
    },
    setStep: (recipeId, stepIndex) => {
      const s = sessions.get(recipeId);
      if (s) {
        sessions.set(recipeId, {
          ...s,
          currentStepIndex: Math.max(0, Math.floor(stepIndex)),
        });
      }
    },
    complete: recipeId => {
      sessions.delete(recipeId);
    },
    reset: () => sessions.clear(),
  };
}

/** Default store for the app. A provider is optional; tests use their own store or reset this one. */
export const defaultCookingSessions = createCookingSessionStore();

const CookingSessionContext = createContext<CookingSessionStore>(
  defaultCookingSessions,
);

export function CookingSessionProvider({
  store,
  children,
}: {
  store?: CookingSessionStore;
  children: React.ReactNode;
}) {
  const own = useRef<CookingSessionStore | null>(null);
  if (store === undefined && own.current === null) {
    own.current = createCookingSessionStore();
  }
  return (
    <CookingSessionContext.Provider value={store ?? (own.current as CookingSessionStore)}>
      {children}
    </CookingSessionContext.Provider>
  );
}

export function useCookingSessions(): CookingSessionStore {
  return useContext(CookingSessionContext);
}
