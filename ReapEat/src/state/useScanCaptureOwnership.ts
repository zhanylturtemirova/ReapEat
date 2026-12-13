/**
 * SEC-02A: the screen that keeps a scanned label photo on show after recognition (the review screen of Add by photo,
 * the result of the Cook scan) owns that photo. When the photo changes, or the screen goes away (save, cancel,
 * back, leaving), the previous photo is released. Only a photo the scanner itself claimed is ever removed
 * (see integrations/recognition/scanCaptures.ts); anything else is ignored.
 */
import { useEffect } from 'react';
import { releaseScanCapture } from '../integrations/recognition/scanCaptures';

export function useScanCaptureOwnership(uri: string | null | undefined): void {
  useEffect(() => {
    if (!uri) {
      return;
    }
    return () => {
      releaseScanCapture(uri);
    };
  }, [uri]);
}
