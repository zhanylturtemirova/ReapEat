/**
 * DEBUG ONLY. A switch on the Cook screen between the normal recipe source (TheMealDB) and the
 * local pilot catalog or the DATA-07 local test batch. Loaded by a lazy `require` inside an `__DEV__` conditional in
 * CookScreen.tsx, so a production bundle does not contain it.
 */
import React, { useEffect, useRef } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import {
  DevRecipeSource,
  readDevRecipeSource,
  writeDevRecipeSource,
} from './devRecipeSource';

export interface DevRecipeSourceBoxProps {
  source: DevRecipeSource;
  onChange: (source: DevRecipeSource) => void;
}

export default function DevRecipeSourceBox({ source, onChange }: DevRecipeSourceBoxProps) {
  const { tokens: t } = useTheme();
  // A choice made by the user before the stored value arrives must not be undone by that late answer.
  const touched = useRef(false);
  useEffect(() => {
    let alive = true;
    readDevRecipeSource().then(s => {
      if (alive && !touched.current) {
        onChange(s);
      }
    });
    return () => {
      alive = false;
    };
  }, [onChange]);
  const local = source === 'local';
  const batch = source === 'batch';
  return (
    <View style={[styles.box, { borderColor: t.secondaryText }]} testID="dev-recipe-source">
      <View style={styles.row}>
        <Text style={[styles.label, { color: t.primaryText }]}>
          Developer: local pilot recipes
        </Text>
        <Switch
          value={local}
          onValueChange={v => {
            const next: DevRecipeSource = v ? 'local' : 'themealdb';
            touched.current = true;
            onChange(next);
            writeDevRecipeSource(next).catch(() => undefined);
          }}
          accessibilityLabel="Developer: use local pilot recipes"
          testID="dev-recipe-source-switch"
        />
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, { color: t.primaryText }]}>
          Developer: local test batch (Wikibooks)
        </Text>
        <Switch
          value={batch}
          onValueChange={v => {
            const next: DevRecipeSource = v ? 'batch' : 'themealdb';
            touched.current = true;
            onChange(next);
            writeDevRecipeSource(next).catch(() => undefined);
          }}
          accessibilityLabel="Developer: use the local test batch of Wikibooks recipes"
          testID="dev-recipe-source-batch-switch"
        />
      </View>
      <Text style={[styles.note, { color: t.secondaryText }]} testID="dev-recipe-source-note">
        {batch
          ? 'Recipe source: local test batch (25 Wikibooks recipes, CC BY-SA 4.0, not publicly admitted, no network, no fallback to TheMealDB). Debug build only.'
          : local
          ? 'Recipe source: local pilot catalog (5 original recipes, no network). Debug build only.'
          : 'Recipe source: TheMealDB (normal).'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 15, flex: 1, marginRight: 8 },
  note: { fontSize: 13, marginTop: 6 },
});
