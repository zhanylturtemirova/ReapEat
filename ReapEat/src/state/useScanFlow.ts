/**
 * ScanFlow state machine (design.md: "capture label, optional date photo, recognising, result"),
 * shared by Add by photo (S03 to S04) and later by the Cook scan (S13). It never touches the
 * Inventory: its result is a `RecognizedProductDraft` handed to the caller.
 *
 * Phases:
 *  - checking: asking for camera permission (started by the screen after the user tapped Scan)
 *  - blocked: permission denied or restricted, or the camera module is missing
 *  - capture: step 'label' then step 'date'; a captured photo waits in `pending` for
 *    "Use this photo" or "Retake"
 *  - recognising: the adapter runs (30 s timeout inside the adapter); Back cancels
 *  - error: noText, unavailable (native module missing), timeout, failed. Every error offers
 *    "Enter it by hand" in the screen; Inventory is never changed here.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RecognitionTimeoutError,
  RecognizedProductDraft,
  TextRecognitionError,
  TextRecognizerUnavailableError,
} from '../types';
import {
  CameraAccess,
  createCameraAccess,
} from '../integrations/camera/cameraAccess';
import {
  RecognitionAdapter,
  createRecognitionAdapter,
} from '../integrations/recognition';

export type ScanStep = 'label' | 'date';
export type ScanErrorKind = 'noText' | 'unavailable' | 'timeout' | 'failed';
export type BlockedReason = 'denied' | 'restricted' | 'unavailable';

export type ScanState =
  | { phase: 'checking' }
  | { phase: 'blocked'; reason: BlockedReason }
  | {
      phase: 'capture';
      step: ScanStep;
      labelUri: string | null;
      pending: string | null;
      /** True when the live camera is shown; false when only development sample photos are used. */
      camera: boolean;
    }
  | { phase: 'recognising'; labelUri: string; dateUri: string | null }
  | {
      phase: 'error';
      kind: ScanErrorKind;
      detail: string | null;
      labelUri: string;
      dateUri: string | null;
    };

export interface UseScanFlowOptions {
  camera?: CameraAccess;
  /** Created lazily when recognition starts. Tests inject an adapter over recorded lines. */
  recognition?: RecognitionAdapter;
  onRecognised: (draft: RecognizedProductDraft) => void;
}

const captureLabel = (camera: boolean): ScanState => ({
  phase: 'capture',
  step: 'label',
  labelUri: null,
  pending: null,
  camera,
});

export function classifyError(e: unknown): {
  kind: ScanErrorKind;
  detail: string | null;
} {
  if (e instanceof RecognitionTimeoutError) {
    return { kind: 'timeout', detail: null };
  }
  if (e instanceof TextRecognizerUnavailableError) {
    return { kind: 'unavailable', detail: null };
  }
  if (e instanceof TextRecognitionError) {
    return { kind: 'failed', detail: e.message };
  }
  return { kind: 'failed', detail: e instanceof Error ? e.message : null };
}

export function useScanFlow({
  camera,
  recognition,
  onRecognised,
}: UseScanFlowOptions) {
  const [state, setState] = useState<ScanState>({ phase: 'checking' });
  // Bumped by cancel and by every new run: an older run's answer is then ignored.
  const run = useRef(0);
  const mounted = useRef(true);
  const cameraOn = useRef(true);
  const onRecognisedRef = useRef(onRecognised);
  onRecognisedRef.current = onRecognised;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      run.current += 1;
    };
  }, []);

  /** Asks for camera permission. Call only after the user tapped "Scan with camera". */
  const start = useCallback(async () => {
    setState({ phase: 'checking' });
    const access = camera ?? createCameraAccess();
    let outcome;
    try {
      outcome = await access.ensurePermission();
    } catch {
      outcome = 'unavailable' as const;
    }
    if (!mounted.current) {
      return;
    }
    cameraOn.current = outcome === 'granted';
    setState(
      outcome === 'granted'
        ? captureLabel(true)
        : { phase: 'blocked', reason: outcome },
    );
  }, [camera]);

  /** Dev sample photos work without camera permission; they enter the same capture steps. */
  const startWithoutCamera = useCallback(() => {
    cameraOn.current = false;
    setState(captureLabel(false));
  }, []);

  const photoTaken = useCallback((uri: string) => {
    setState(s => (s.phase === 'capture' ? { ...s, pending: uri } : s));
  }, []);

  const retake = useCallback(() => {
    setState(s => (s.phase === 'capture' ? { ...s, pending: null } : s));
  }, []);

  const recognise = useCallback(
    async (labelUri: string, dateUri: string | null) => {
      const id = ++run.current;
      setState({ phase: 'recognising', labelUri, dateUri });
      try {
        const adapter = recognition ?? createRecognitionAdapter();
        const draft = await adapter.recognise(
          dateUri
            ? { labelPhotoUri: labelUri, datePhotoUri: dateUri }
            : { labelPhotoUri: labelUri },
        );
        if (id !== run.current || !mounted.current) {
          return;
        }
        if (draft.rawLines.length === 0) {
          setState({
            phase: 'error',
            kind: 'noText',
            detail: null,
            labelUri,
            dateUri,
          });
          return;
        }
        onRecognisedRef.current(draft);
      } catch (e) {
        if (id !== run.current || !mounted.current) {
          return;
        }
        setState({ phase: 'error', ...classifyError(e), labelUri, dateUri });
      }
    },
    [recognition],
  );

  const acceptPhoto = useCallback(() => {
    if (state.phase !== 'capture' || state.pending === null) {
      return;
    }
    if (state.step === 'label') {
      setState({
        phase: 'capture',
        step: 'date',
        labelUri: state.pending,
        pending: null,
        camera: state.camera,
      });
    } else if (state.labelUri !== null) {
      recognise(state.labelUri, state.pending);
    }
  }, [state, recognise]);

  const skipDate = useCallback(() => {
    if (state.phase === 'capture' && state.step === 'date' && state.labelUri) {
      recognise(state.labelUri, null);
    }
  }, [state, recognise]);

  /** Same photos again (timeout, failure). */
  const retry = useCallback(() => {
    if (state.phase === 'error') {
      recognise(state.labelUri, state.dateUri);
    }
  }, [state, recognise]);

  /** Start over with new photos. */
  const restart = useCallback(
    () => setState(captureLabel(cameraOn.current)),
    [],
  );

  /** Back during recognition: the running call is ignored and nothing is kept. */
  const cancel = useCallback(() => {
    run.current += 1;
  }, []);

  return {
    state,
    start,
    startWithoutCamera,
    photoTaken,
    retake,
    acceptPhoto,
    skipDate,
    retry,
    restart,
    cancel,
  };
}
