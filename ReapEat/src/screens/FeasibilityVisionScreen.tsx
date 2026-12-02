/**
 * ⚠️  FEASIBILITY TEST — Remove before release
 *
 * Task 0.4 — Vision framework OCR feasibility check
 * Requirements: R2.10, R17.1
 *
 * Purpose: Open the camera, capture a photo, and display the photo URI on
 * screen so the author can verify that react-native-vision-camera is wired
 * up correctly on a real device. The actual OCR call (VNRecognizeTextRequest)
 * will be connected in task 10.1 when TheMealDB adapter and the Vision
 * adapter are built. For now, this screen just proves the camera works.
 *
 * Instructions:
 *  1. Build and run on a physical iPhone (camera is not available in Simulator).
 *  2. Tap "Capture Photo".
 *  3. The captured photo URI and a placeholder OCR section appear on screen.
 *  4. Use "Copy URI to Clipboard" to copy the path, then record results in
 *     docs/feasibility/vision-ocr-result.md.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Clipboard,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface CaptureResult {
  photoUri: string;
  capturedAt: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const FeasibilityVisionScreen: React.FC = () => {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const cameraRef = useRef<Camera>(null);

  const [captureResult, setCaptureResult] = useState<CaptureResult | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // -------------------------------------------------------------------------
  // Permission
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (!hasPermission) {
      requestPermission().then(granted => {
        if (!granted) {
          setPermissionDenied(true);
        }
      });
    }
  }, [hasPermission, requestPermission]);

  // -------------------------------------------------------------------------
  // Capture
  // -------------------------------------------------------------------------

  const handleCapture = useCallback(async () => {
    if (!cameraRef.current) {
      Alert.alert('Camera not ready', 'Please wait for the camera to initialise.');
      return;
    }

    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePhoto({
        flash: 'off',
      });

      const uri = `file://${photo.path}`;
      const result: CaptureResult = {
        photoUri: uri,
        capturedAt: new Date().toISOString(),
      };

      setCaptureResult(result);

      // Log to Metro / Xcode console so the author can find the file
      console.log('[FeasibilityVisionScreen] Photo captured:', JSON.stringify(result, null, 2));
    } catch (error) {
      console.error('[FeasibilityVisionScreen] Capture failed:', error);
      Alert.alert('Capture failed', String(error));
    } finally {
      setIsCapturing(false);
    }
  }, []);

  // -------------------------------------------------------------------------
  // Clipboard
  // -------------------------------------------------------------------------

  const handleCopyUri = useCallback(() => {
    if (!captureResult) {
      return;
    }
    Clipboard.setString(captureResult.photoUri);
    Alert.alert('Copied', 'Photo URI copied to clipboard.');
  }, [captureResult]);

  const handleCopyAll = useCallback(() => {
    if (!captureResult) {
      return;
    }
    const payload = JSON.stringify(captureResult, null, 2);
    Clipboard.setString(payload);
    Alert.alert('Copied', 'Full result JSON copied to clipboard.');
  }, [captureResult]);

  // -------------------------------------------------------------------------
  // Render — permission denied
  // -------------------------------------------------------------------------

  if (permissionDenied) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.banner}>⚠️ FEASIBILITY TEST — Remove before release</Text>
        <View style={styles.centred}>
          <Text style={styles.errorText}>
            Camera permission was denied.{'\n'}
            Go to Settings → ReapEat → Camera and enable access, then restart the app.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // -------------------------------------------------------------------------
  // Render — no back camera device
  // -------------------------------------------------------------------------

  if (!device) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.banner}>⚠️ FEASIBILITY TEST — Remove before release</Text>
        <View style={styles.centred}>
          <Text style={styles.errorText}>
            No back camera found.{'\n'}
            This screen requires a physical iPhone — it does not work in the iOS Simulator.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // -------------------------------------------------------------------------
  // Render — main
  // -------------------------------------------------------------------------

  return (
    <SafeAreaView style={styles.container}>
      {/* Banner */}
      <Text style={styles.banner}>⚠️ FEASIBILITY TEST — Remove before release</Text>
      <Text style={styles.subtitle}>Task 0.4 · Vision OCR · Requirements R2.10, R17.1</Text>

      {/* Camera viewfinder */}
      <View style={styles.cameraWrapper}>
        {hasPermission && (
          <Camera
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={captureResult === null} // freeze after capture
            photo
          />
        )}
        {!hasPermission && (
          <View style={styles.centred}>
            <Text style={styles.errorText}>Requesting camera permission…</Text>
          </View>
        )}
      </View>

      {/* Capture button */}
      <TouchableOpacity
        style={[styles.captureButton, isCapturing && styles.captureButtonDisabled]}
        onPress={handleCapture}
        disabled={isCapturing || !hasPermission}>
        <Text style={styles.captureButtonText}>
          {isCapturing ? 'Capturing…' : 'Capture Photo'}
        </Text>
      </TouchableOpacity>

      {/* Results area */}
      <ScrollView style={styles.resultsScroll} contentContainerStyle={styles.resultsContent}>
        {captureResult ? (
          <>
            <Text style={styles.sectionTitle}>📸 Captured photo</Text>
            <Text style={styles.resultLabel}>URI:</Text>
            <Text style={styles.resultValue} selectable>
              {captureResult.photoUri}
            </Text>
            <Text style={styles.resultLabel}>Timestamp:</Text>
            <Text style={styles.resultValue}>{captureResult.capturedAt}</Text>

            <View style={styles.buttonRow}>
              <TouchableOpacity style={styles.secondaryButton} onPress={handleCopyUri}>
                <Text style={styles.secondaryButtonText}>Copy URI</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryButton} onPress={handleCopyAll}>
                <Text style={styles.secondaryButtonText}>Copy full JSON</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>🔍 OCR result</Text>
            <View style={styles.ocrPlaceholder}>
              <Text style={styles.ocrPlaceholderText}>
                OCR result will appear here.{'\n\n'}
                The VNRecognizeTextRequest frame processor will be wired up in task 10.1
                (VisionCameraAdapter implementation). For now, retrieve the photo from
                the URI above and inspect it manually.{'\n\n'}
                Record your findings in:{'\n'}
                docs/feasibility/vision-ocr-result.md
              </Text>
            </View>
          </>
        ) : (
          <View style={styles.centred}>
            <Text style={styles.hintText}>
              Point the camera at a product label, then tap "Capture Photo".
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default FeasibilityVisionScreen;

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const ORANGE = '#E87722';
const DARK = '#1A1A1A';
const GREY = '#666666';
const LIGHT_GREY = '#F2F2F2';
const WHITE = '#FFFFFF';
const RED_BANNER = '#C0392B';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK,
  },
  banner: {
    backgroundColor: RED_BANNER,
    color: WHITE,
    textAlign: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  subtitle: {
    backgroundColor: RED_BANNER,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
    paddingBottom: 6,
    fontSize: 11,
  },
  cameraWrapper: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  captureButton: {
    margin: 12,
    backgroundColor: ORANGE,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  captureButtonDisabled: {
    opacity: 0.5,
  },
  captureButtonText: {
    color: WHITE,
    fontSize: 16,
    fontWeight: '700',
  },
  resultsScroll: {
    flex: 1,
    backgroundColor: DARK,
  },
  resultsContent: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionTitle: {
    color: WHITE,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
  },
  resultLabel: {
    color: GREY,
    fontSize: 12,
    marginTop: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  resultValue: {
    color: LIGHT_GREY,
    fontSize: 12,
    fontFamily: 'Menlo',
    backgroundColor: '#2A2A2A',
    padding: 8,
    borderRadius: 6,
    marginTop: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#444',
  },
  secondaryButtonText: {
    color: ORANGE,
    fontSize: 13,
    fontWeight: '600',
  },
  ocrPlaceholder: {
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    padding: 14,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#444',
    borderStyle: 'dashed',
  },
  ocrPlaceholderText: {
    color: GREY,
    fontSize: 12,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  centred: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorText: {
    color: '#FF6B6B',
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 22,
  },
  hintText: {
    color: GREY,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 20,
  },
});
