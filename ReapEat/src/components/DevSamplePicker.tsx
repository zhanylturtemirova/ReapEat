/**
 * DEVELOPER ONLY: pick a sample photo from the Mac instead of using the camera (the simulator has
 * none). This file is only a thin wrapper that is part of every build. The real box
 * (in `src/dev/`) and the sample list with the author's Mac path (also in `src/dev/`)
 * are loaded by a lazy `require` inside an `__DEV__` conditional.
 * Metro replaces `__DEV__` with `false` in a production bundle and constant-folds the branch, so
 * the dependency is dropped from the production module graph (a static `import`, or a `require`
 * behind an early `return`, would NOT be dropped). The box itself renders nothing unless the
 * native module reports `isSimulator`. Guarded by src/__tests__/releaseBundleGuard.test.ts and
 * proven with `react-native bundle --dev false`.
 */
import React from 'react';
export default function DevSamplePicker({
  onPick,
}: {
  onPick: (path: string) => void;
}) {
  // Evaluated at render time (Jest flips __DEV__ per test); in production it is the literal false.
  const Box: React.ComponentType<{ onPick: (path: string) => void }> | null =
    __DEV__ ? require('../dev/DevSamplePickerBox').default : null;
  return Box ? <Box onPick={onPick} /> : null;
}
