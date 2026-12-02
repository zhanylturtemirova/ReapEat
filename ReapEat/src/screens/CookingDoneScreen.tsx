/**
 * Celebration after a recorded usage (ST05, R11.2). The ghost takes its costume off once
 * (GhostCostumeOff), then rests. The text and the button are there from the start and the button
 * never waits for the animation. No guilt, no streaks, no statement about food safety.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BACK_TO_FRIDGE_LABEL,
  CELEBRATION_SUB_TEXT,
  CELEBRATION_TEXT,
} from '../domain/cookingText';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import GhostCostumeOff from '../components/GhostCostumeOff';
import PillButton from '../components/PillButton';

const GHOST_SIZE = 130;

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: t.background,
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    card: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 20,
      padding: 24,
      alignItems: 'center',
    },
    title: {
      fontFamily: serifFamily,
      fontSize: 32,
      fontWeight: '700',
      color: t.headingText,
      textAlign: 'center',
    },
    sub: {
      fontSize: 17,
      color: t.primaryText,
      textAlign: 'center',
      marginTop: 10,
      marginBottom: 24,
    },
    ghost: { marginBottom: 12 },
    button: { alignSelf: 'stretch' },
  });

export default function CookingDoneScreen({ onDone }: { onDone: () => void }) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
      testID="cooking-done-screen"
    >
      <View style={styles.card}>
        <View style={styles.ghost}>
          <GhostCostumeOff size={GHOST_SIZE} />
        </View>
        <Text
          style={styles.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          testID="celebration-text"
        >
          {CELEBRATION_TEXT}
        </Text>
        <Text style={styles.sub}>{CELEBRATION_SUB_TEXT}</Text>
        <View style={styles.button}>
          <PillButton
            label={BACK_TO_FRIDGE_LABEL}
            onPress={onDone}
            testID="done-back-to-fridge"
          />
        </View>
      </View>
    </View>
  );
}
