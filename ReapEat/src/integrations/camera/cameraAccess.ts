/**
 * Camera permission, asked only when the user starts a scan (R1.5, R21.1). The camera module
 * is loaded lazily with `require` inside the function: importing this file, and every screen
 * that imports it, never touches `react-native-vision-camera` (a guard test checks this).
 *
 * iOS shows the system prompt once. After a denial the app can only send the user to Settings,
 * so 'denied' and 'restricted' are returned without asking again.
 */
export type PermissionOutcome =
  | 'granted'
  | 'denied'
  | 'restricted'
  /** The camera module is not linked in this build. Never answered with a fake grant. */
  | 'unavailable';

export interface CameraAccess {
  ensurePermission(): Promise<PermissionOutcome>;
}

interface VisionCameraStatics {
  getCameraPermissionStatus(): string;
  requestCameraPermission(): Promise<string>;
}

function loadStatics(): VisionCameraStatics | null {
  try {
    // Lazy on purpose: see the file comment.
    const mod = require('react-native-vision-camera') as {
      Camera?: VisionCameraStatics;
    };
    return mod.Camera ?? null;
  } catch {
    return null;
  }
}

export const visionCameraAccess: CameraAccess = {
  async ensurePermission() {
    const camera = loadStatics();
    if (!camera) {
      return 'unavailable';
    }
    const status = camera.getCameraPermissionStatus();
    if (status === 'granted') {
      return 'granted';
    }
    if (status === 'denied' || status === 'restricted') {
      return status;
    }
    const result = await camera.requestCameraPermission();
    return result === 'granted' ? 'granted' : 'denied';
  },
};

export function createCameraAccess(): CameraAccess {
  return visionCameraAccess;
}
