/**
 * DEVELOPER ONLY: pick a sample photo from the Mac instead of using the camera (the simulator has
 * none). It renders nothing unless `__DEV__` is true AND the native module reports
 * `isSimulator` (a development build on a physical iPhone shows nothing), and its data file is
 * required only behind those checks, so it is absent from a Release build. Labelled honestly as
 * "sample photos, not the camera". It feeds the same capture steps as the camera.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { isRunningOnSimulator } from '../integrations/recognition';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import PillButton from './PillButton';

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

export default function DevSamplePicker({
  onPick,
}: {
  onPick: (path: string) => void;
}) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const [open, setOpen] = useState(false);
  // The sample paths are Mac paths: the button makes sense only in a development build that runs
  // in the iOS Simulator. A development build on a physical iPhone must not show it.
  if (!__DEV__ || !isRunningOnSimulator()) {
    return null;
  }
  const { SAMPLE_FILES, samplePath } = require('../dev/devSamplePhotos');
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
        ? (SAMPLE_FILES as string[]).map(file => (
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
