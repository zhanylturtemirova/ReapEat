/**
 * The live camera with one "Take photo" button. THE ONLY app file that imports
 * `react-native-vision-camera` (besides the development-only Vision test screen). It is loaded
 * with `require` from ScanCaptureView, only after camera permission was granted, so screens that
 * never scan never load the camera module (guard test: cameraGuard).
 * Pattern from the development-only Vision test screen: useCameraDevice('back'), takePhoto, `file://` + path.
 * Device-only: the simulator has no camera, so this file is Jest-tested with a mocked module.
 * SEC-02A: each photo is written into the scanner's own folder and claimed (integrations/recognition/scanCaptures.ts),
 * so it can be removed after its last use. The path is never shown or logged.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import PillButton from './PillButton';
import {
  claimScanCapture,
  releaseScanCapture,
  scanCaptureFolder,
} from '../integrations/recognition/scanCaptures';

export interface ScanCameraViewProps {
  onCaptured: (uri: string) => void;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    frame: {
      height: 320,
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: t.cardSurface,
      borderWidth: 1,
      borderColor: t.cardBorder,
      marginBottom: 12,
    },
    centred: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 16,
    },
    text: { fontSize: 16, color: t.primaryText, textAlign: 'center' },
    error: { fontSize: 15, color: t.errorText, marginBottom: 8 },
  });

export default function ScanCameraView({ onCaptured }: ScanCameraViewProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const device = useCameraDevice('back');
  const cameraRef = useRef<Camera>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const take = async () => {
    if (!cameraRef.current || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const folder = await scanCaptureFolder();
      const camera = cameraRef.current;
      if (!camera || !mounted.current) {
        return;
      }
      const photo = await camera.takePhoto(
        folder ? { flash: 'off', path: folder } : { flash: 'off' },
      );
      const uri = `file://${photo.path}`;
      if (folder) {
        claimScanCapture(uri);
      }
      if (!mounted.current) {
        // The screen went away while the photo was being taken: nobody will use it.
        releaseScanCapture(uri);
        return;
      }
      onCaptured(uri);
    } catch {
      // No error text from the camera: it can contain a file path.
      if (mounted.current) {
        setError('The photo could not be taken. Please try again.');
      }
    } finally {
      if (mounted.current) {
        setBusy(false);
      }
    }
  };

  if (!device) {
    return (
      <View style={styles.frame} testID="camera-no-device">
        <View style={styles.centred}>
          <Text style={styles.text}>
            No camera was found on this device. You can enter the product by
            hand instead.
          </Text>
        </View>
      </View>
    );
  }
  return (
    <View>
      <View style={styles.frame} testID="camera-frame">
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive
          photo
          accessible={false}
        />
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <PillButton
        label={busy ? 'Taking photo…' : 'Take photo'}
        onPress={take}
        disabled={busy}
        testID="take-photo"
      />
    </View>
  );
}
