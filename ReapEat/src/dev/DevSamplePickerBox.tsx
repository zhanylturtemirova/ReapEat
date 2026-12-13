/**
 * DEVELOPER ONLY: the real sample-photo box (see components/DevSamplePicker.tsx, the thin wrapper).
 * This module and ./devSamplePhotos (the author's Mac path) are loaded only through a lazy
 * `require` inside an `if (__DEV__)` expression in the wrapper. Metro replaces `__DEV__` with
 * `false` for a production bundle and drops the dead branch, so the dependency is not collected
 * and neither this file nor the path reaches a Release bundle (checked with
 * `react-native bundle --dev false`, see .kiro/reports/release-cleanup-2026-12-02.md).
 * It renders nothing unless the native module reports `isSimulator` (a development build on a
 * physical iPhone shows nothing). Labelled honestly as "sample photos, not the camera".
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { isRunningOnSimulator } from '../integrations/recognition';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { SAMPLE_FILES, samplePath } from './devSamplePhotos';
import PillButton from '../components/PillButton';

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    box: {
      marginTop: 16,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: t.secondaryText,
    },
    note: { fontSize: 14, color: t.secondaryText, marginVertical: 6 },
    file: { minHeight: 44, justifyContent: 'center' },
    fileText: { fontSize: 15, color: t.primaryText },
  });

export default function DevSamplePickerBox({
  onPick,
}: {
  onPick: (path: string) => void;
}) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const [open, setOpen] = useState(false);
  // The sample paths are Mac paths: the button makes sense only in a development build that runs
  // in the iOS Simulator. A development build on a physical iPhone must not show it.
  if (!isRunningOnSimulator()) {
    return null;
  }
  return (
    <View style={styles.box} testID="dev-sample-box">
      <PillButton
        label="Developer: use a sample photo from this Mac"
        variant="secondary"
        compact
        onPress={() => setOpen(o => !o)}
        testID="dev-sample-toggle"
      />
      <Text style={styles.note}>
        Sample photos, not the camera. Development builds only.
      </Text>
      {open
        ? SAMPLE_FILES.map(file => (
            <Pressable
              key={file}
              accessibilityRole="button"
              accessibilityLabel={`Use sample photo ${file}`}
              onPress={() => onPick(samplePath(file))}
              style={styles.file}
              testID={`dev-sample-${file}`}
            >
              <Text style={styles.fileText}>{file}</Text>
            </Pressable>
          ))
        : null}
    </View>
  );
}
