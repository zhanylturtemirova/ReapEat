/**
 * Capture step of the ScanFlow (shared by Add by photo and, later, the Cook scan). Step 1:
 * "Photograph the package name". Step 2: "Photograph the date text (optional)" with Skip.
 * A taken photo waits for "Use this photo" or "Retake". The camera component is loaded lazily
 * (`require`), so this module never imports `react-native-vision-camera` itself.
 */
import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import DevSamplePicker from './DevSamplePicker';
import PillButton from './PillButton';
import { photoSource } from './photoSource';

export interface ScanCaptureViewProps {
  step: 'label' | 'date';
  /** A photo taken but not yet accepted. */
  pending: string | null;
  /** False when only development sample photos are used (no live camera). */
  showCamera: boolean;
  onCaptured: (uri: string) => void;
  onUse: () => void;
  onRetake: () => void;
  onSkip: () => void;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    stepText: { fontSize: 14, color: t.secondaryText, marginBottom: 4 },
    title: {
      fontFamily: serifFamily,
      fontSize: 22,
      fontWeight: '700',
      color: t.headingText,
      marginBottom: 6,
    },
    hint: { fontSize: 15, color: t.primaryText, marginBottom: 12 },
    preview: {
      width: '100%',
      height: 320,
      borderRadius: 16,
      backgroundColor: t.cardSurface,
      marginBottom: 12,
    },
    gap: { height: 12 },
    error: { fontSize: 15, color: t.errorText, marginBottom: 12 },
  });

function LiveCamera({ onCaptured }: { onCaptured: (uri: string) => void }) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const View_ = useMemo(() => {
    try {
      // Lazy on purpose: the camera module is loaded only when a scan reaches this step.
      return require('./ScanCameraView').default as React.ComponentType<{
        onCaptured: (uri: string) => void;
      }>;
    } catch {
      return null;
    }
  }, []);
  if (!View_) {
    return (
      <Text style={styles.error} testID="camera-module-missing">
        The camera is not available in this build. You can enter the product by
        hand instead.
      </Text>
    );
  }
  return <View_ onCaptured={onCaptured} />;
}

export default function ScanCaptureView({
  step,
  pending,
  showCamera,
  onCaptured,
  onUse,
  onRetake,
  onSkip,
}: ScanCaptureViewProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const isLabel = step === 'label';
  return (
    <View testID={`scan-step-${step}`}>
      <Text style={styles.stepText}>Step {isLabel ? 1 : 2} of 2</Text>
      <Text
        style={styles.title}
        accessibilityRole="header"
        maxFontSizeMultiplier={HEADING_MAX_SCALE}
      >
        {isLabel
          ? 'Photograph the package name'
          : 'Photograph the date text (optional)'}
      </Text>
      <Text style={styles.hint}>
        {isLabel
          ? 'One package per scan. Fill the frame with the front of the package.'
          : 'Hold the date close and sharp, so every digit is readable.'}
      </Text>

      {pending ? (
        <View>
          <Image
            source={photoSource(pending)}
            style={styles.preview}
            resizeMode="contain"
            accessibilityLabel={
              isLabel
                ? 'Your photo of the package name'
                : 'Your photo of the date'
            }
            testID="scan-preview"
          />
          <PillButton
            label="Use this photo"
            onPress={onUse}
            testID="use-photo"
          />
          <View style={styles.gap} />
          <PillButton
            label="Retake"
            variant="secondary"
            onPress={onRetake}
            testID="retake-photo"
          />
        </View>
      ) : showCamera ? (
        <LiveCamera onCaptured={onCaptured} />
      ) : null}

      {!isLabel && !pending ? (
        <View>
          <View style={styles.gap} />
          <PillButton
            label="Skip"
            variant="secondary"
            hint="Continue without a date photo. No date will be filled in."
            onPress={onSkip}
            testID="skip-date"
          />
        </View>
      ) : null}

      {!pending ? <DevSamplePicker onPick={onCaptured} /> : null}
    </View>
  );
}
