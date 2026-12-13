/**
 * S09 Cooking Steps (task 20.2, R9). Presentational and offline: it only shows recipe.steps, so
 * stepping needs no network and writes nothing. No storage import, no animation, no ghost (the
 * only ghost asset is the near-date costume, which would be the wrong pose here).
 * The current step is owned by the caller so it survives leaving and returning (R9.5).
 */
import React, { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Recipe } from '../types';
import { FINISHED_COOKING_LABEL } from '../domain/cookingText';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import PillButton from '../components/PillButton';

export interface CookingStepsScreenProps {
  recipe: Recipe;
  /** 0-based. Clamped to the real step range. */
  stepIndex: number;
  onStepChange: (index: number) => void;
  /** Leaves S09 without ending the session. */
  onBack: () => void;
  /** "I finished cooking" on the last step: opens S10. */
  onFinish: () => void;
  /** Optional extra controls between the step text and the footer. Debug Cooking Line only. */
  extra?: React.ReactNode;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingBottom: 4,
    },
    back: {
      minWidth: 48,
      minHeight: 48,
      paddingHorizontal: 12,
      justifyContent: 'center',
    },
    backText: { fontSize: 16, color: t.primaryText, fontWeight: '700' },
    recipeTitle: {
      flex: 1,
      fontSize: 15,
      color: t.secondaryText,
      paddingRight: 12,
    },
    progressWrap: { paddingHorizontal: 20, paddingBottom: 8 },
    track: {
      height: 8,
      borderRadius: 4,
      backgroundColor: t.cardBorder,
      overflow: 'hidden',
    },
    fill: { height: 8, backgroundColor: t.primaryAction },
    stepLabel: {
      fontFamily: serifFamily,
      fontSize: 20,
      fontWeight: '700',
      color: t.headingText,
      marginTop: 10,
    },
    scroll: { flex: 1 },
    body: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16 },
    stepText: { fontSize: 24, lineHeight: 34, color: t.primaryText },
    footer: {
      flexShrink: 0,
      flexDirection: 'row',
      paddingHorizontal: 16,
      paddingTop: 8,
    },
    footerColumn: { flexDirection: 'column-reverse' },
    footerSlot: { flex: 1 },
    footerSlotStacked: { flexShrink: 0 },
    gap: { width: 12, height: 10 },
  });

export default function CookingStepsScreen({
  recipe,
  stepIndex,
  onStepChange,
  onBack,
  onFinish,
  extra,
}: CookingStepsScreenProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  // With large text two half-width buttons would break words, so they stack.
  const stacked = useWindowDimensions().fontScale > 1.2;
  const total = recipe.steps.length;
  const index = Math.min(Math.max(0, stepIndex), Math.max(0, total - 1));
  const isLast = index >= total - 1;
  const isFirst = index === 0;

  return (
    <View style={styles.screen} testID="cooking-steps-screen">
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to the recipe"
          onPress={onBack}
          style={styles.back}
          testID="steps-back"
        >
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
        <Text style={styles.recipeTitle} numberOfLines={2}>
          {recipe.title}
        </Text>
      </View>

      <View style={styles.progressWrap}>
        <View
          style={styles.track}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Step ${index + 1} of ${total}`}
          accessibilityValue={{ min: 1, max: total, now: index + 1 }}
        >
          <View
            style={[
              styles.fill,
              { width: `${Math.round(((index + 1) / total) * 100)}%` },
            ]}
          />
        </View>
        <Text
          style={styles.stepLabel}
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          testID="step-label"
        >
          {`Step ${index + 1} of ${total}`}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        testID="step-scroll"
      >
        <Text style={styles.stepText} testID="step-text">
          {recipe.steps[index]}
        </Text>
      </ScrollView>

      {extra ?? null}

      <View
        style={[
          styles.footer,
          stacked ? styles.footerColumn : null,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <View style={stacked ? styles.footerSlotStacked : styles.footerSlot}>
          <PillButton
            label="Previous"
            variant="secondary"
            disabled={isFirst}
            hint={isFirst ? 'This is the first step' : undefined}
            onPress={() => onStepChange(index - 1)}
            testID="step-previous"
          />
        </View>
        <View style={styles.gap} />
        <View style={stacked ? styles.footerSlotStacked : styles.footerSlot}>
          {isLast ? (
            <PillButton
              label={FINISHED_COOKING_LABEL}
              onPress={onFinish}
              testID="step-finish"
            />
          ) : (
            <PillButton
              label="Next"
              onPress={() => onStepChange(index + 1)}
              testID="step-next"
            />
          )}
        </View>
      </View>
    </View>
  );
}
