/**
 * Scan flow screen (S03 camera part): permission, capture steps, recognition progress and
 * explicit error states. It never writes to the Inventory. On a result it calls `onRecognised`
 * (S04 opens). Every blocked or error state offers "Enter it by hand" (the manual form).
 * `ScanFlowView` is presentational so a development tool can drive the same hook.
 */
import React, { useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RecognizedProductDraft } from '../types';
import { CameraAccess } from '../integrations/camera/cameraAccess';
import { RecognitionAdapter } from '../integrations/recognition';
import { ScanErrorKind, useScanFlow } from '../state/useScanFlow';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import DevSamplePicker from '../components/DevSamplePicker';
import PillButton from '../components/PillButton';
import ScanCaptureView from '../components/ScanCaptureView';

type Scan = ReturnType<typeof useScanFlow>;

export interface ScanFlowProps {
  onRecognised: (draft: RecognizedProductDraft) => void;
  /** Back, or "Enter it by hand": return to the manual form. Inventory unchanged. */
  onExit: () => void;
  camera?: CameraAccess;
  recognition?: RecognitionAdapter;
  /** 'cook' is the Cook scan (S13): other exit wording, and the ghost-on-photo note (R26.8). */
  variant?: ScanVariant;
}

export type ScanVariant = 'add' | 'cook';

export const COOK_SCAN_GHOST_NOTE =
  'The ghost appears on the photo you took, after you confirm the product. Live video tracking is not part of this version.';

const MANUAL_ADD = 'enter the product by hand';
const MANUAL_COOK = 'choose a product from your list';

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingBottom: 8,
    },
    back: {
      minHeight: 48,
      minWidth: 48,
      justifyContent: 'center',
      paddingRight: 12,
    },
    backText: { fontSize: 17, color: t.primaryText },
    title: {
      flex: 1,
      fontFamily: serifFamily,
      fontSize: 26,
      fontWeight: '700',
      color: t.headingText,
    },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
    panel: {
      padding: 16,
      borderRadius: 12,
      backgroundColor: t.cardSurface,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    panelTitle: {
      fontFamily: serifFamily,
      fontSize: 20,
      fontWeight: '700',
      color: t.headingText,
      marginBottom: 8,
    },
    panelText: { fontSize: 16, color: t.primaryText, marginBottom: 12 },
    detail: { fontSize: 14, color: t.secondaryText, marginBottom: 12 },
    centre: { alignItems: 'center', paddingVertical: 24 },
    gap: { height: 12 },
  });

const BLOCKED_TEXT = {
  denied:
    'Camera access is turned off for Reap & Eat. You can turn it on in Settings. Until then, you can enter the product by hand.',
  restricted:
    'Camera access is restricted on this device (for example by Screen Time), so the app cannot ask for it. You can enter the product by hand.',
  unavailable:
    'The camera is not available in this build. You can enter the product by hand.',
} as const;

const ERROR_TEXT: Record<ScanErrorKind, { title: string; text: string }> = {
  noText: {
    title: 'No text found',
    text: 'We could not read any text on the photos. Try again with more light and the package closer, or enter the product by hand.',
  },
  unavailable: {
    title: 'Text reading is not available',
    text: 'Reading text from photos is not available in this build, so nothing was guessed. You can enter the product by hand.',
  },
  timeout: {
    title: 'Reading took too long',
    text: 'The photos were not read within 30 seconds. You can try again or enter the product by hand.',
  },
  failed: {
    title: 'The photos could not be read',
    text: 'Something went wrong while reading the photos. You can try again or enter the product by hand.',
  },
};

export function ScanFlowView({
  scan,
  onExit,
  variant = 'add',
}: {
  scan: Scan;
  onExit: () => void;
  variant?: ScanVariant;
}) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  const { state } = scan;
  const cook = variant === 'cook';
  const exitLabel = cook ? 'Choose from my list' : 'Enter it by hand';
  const words = (text: string) =>
    cook ? text.replace(MANUAL_ADD, MANUAL_COOK) : text;

  const goBack = () => {
    if (state.phase === 'recognising') {
      scan.cancel();
    }
    onExit();
  };

  let body: React.ReactNode = null;
  if (state.phase === 'checking') {
    body = (
      <View style={styles.centre} testID="scan-checking">
        <ActivityIndicator size="large" color={tokens.primaryAction} />
        <Text style={styles.panelText}>Checking camera access…</Text>
      </View>
    );
  } else if (state.phase === 'blocked') {
    body = (
      <View testID="scan-blocked">
        <View style={styles.panel}>
          <Text
            style={styles.panelTitle}
            accessibilityRole="header"
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            The camera is not available
          </Text>
          <Text style={styles.panelText}>
            {words(BLOCKED_TEXT[state.reason])}
          </Text>
          {state.reason !== 'unavailable' ? (
            <>
              <PillButton
                label="Open Settings"
                onPress={() => Linking.openSettings()}
                testID="open-settings"
              />
              <View style={styles.gap} />
            </>
          ) : null}
          <PillButton
            label={exitLabel}
            variant="secondary"
            onPress={onExit}
            testID="enter-by-hand"
          />
        </View>
        <DevSamplePicker
          onPick={path => {
            scan.startWithoutCamera();
            scan.photoTaken(path);
          }}
        />
      </View>
    );
  } else if (state.phase === 'capture') {
    body = (
      <View>
        <ScanCaptureView
          step={state.step}
          pending={state.pending}
          showCamera={state.camera}
          onCaptured={scan.photoTaken}
          onUse={scan.acceptPhoto}
          onRetake={scan.retake}
          onSkip={scan.skipDate}
        />
        {cook ? (
          <Text style={styles.detail} testID="scan-ghost-note">
            {COOK_SCAN_GHOST_NOTE}
          </Text>
        ) : null}
      </View>
    );
  } else if (state.phase === 'recognising') {
    body = (
      <View style={styles.centre} testID="scan-recognising">
        <ActivityIndicator size="large" color={tokens.primaryAction} />
        <Text style={styles.panelTitle} accessibilityLiveRegion="polite">
          Reading the label…
        </Text>
        <Text style={styles.panelText}>
          This can take up to 30 seconds. Back cancels. Nothing is saved.
        </Text>
      </View>
    );
  } else {
    const msg = ERROR_TEXT[state.kind];
    body = (
      <View style={styles.panel} testID={`scan-error-${state.kind}`}>
        <Text
          style={styles.panelTitle}
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
        >
          {msg.title}
        </Text>
        <Text style={styles.panelText}>{words(msg.text)}</Text>
        {state.detail ? (
          <Text style={styles.detail}>{state.detail}</Text>
        ) : null}
        {state.kind === 'timeout' || state.kind === 'failed' ? (
          <>
            <PillButton
              label="Try again"
              onPress={scan.retry}
              testID="scan-retry"
            />
            <View style={styles.gap} />
          </>
        ) : null}
        {state.kind === 'noText' ? (
          <>
            <PillButton
              label="Take new photos"
              onPress={scan.restart}
              testID="scan-restart"
            />
            <View style={styles.gap} />
          </>
        ) : null}
        <PillButton
          label={exitLabel}
          variant="secondary"
          onPress={onExit}
          testID="enter-by-hand"
        />
      </View>
    );
  }

  return (
    <View style={styles.screen} testID="scan-flow">
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={goBack}
          style={styles.back}
          testID="scan-back"
        >
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          style={styles.title}
        >
          {cook ? 'Scan a product' : 'Scan with camera'}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>{body}</ScrollView>
    </View>
  );
}

export default function ScanFlow({
  onRecognised,
  onExit,
  camera,
  recognition,
  variant = 'add',
}: ScanFlowProps) {
  const scan = useScanFlow({ camera, recognition, onRecognised });
  const { start } = scan;
  // The screen is mounted only after the user tapped "Scan with camera": this is the tap.
  useEffect(() => {
    start();
  }, [start]);
  return <ScanFlowView scan={scan} onExit={onExit} variant={variant} />;
}
