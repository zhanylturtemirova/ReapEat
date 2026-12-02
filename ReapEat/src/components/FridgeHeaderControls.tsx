/**
 * Top-right control cluster of the Fridge, laid over the kitchen illustration below the status
 * bar. Left to right: Add (+), Allergens (text pill, no allergen icon art exists), and the
 * light/dark toggle. Surfaces are semi-opaque theme tokens with a thin border so they stay
 * readable over the painting in both themes.
 *
 * The toggle shows the icon of the mode a tap switches TO: the moon while the app is light, the
 * sun while it is dark. A tap sets the appearance explicitly ('dark' or 'light') through the
 * ThemeContext, which persists it; until the first tap the appearance stays 'system'.
 */
import React, { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { MoonIcon, SunIcon } from './ThemeIcons';

export const CONTROL_SIZE = 44;
/** The label never grows past this text scale, so the pill cannot overflow at large sizes. */
export const ALLERGENS_LABEL_MAX_SCALE = 1.2;

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    cluster: {
      position: 'absolute',
      left: 12,
      right: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
    },
    control: {
      height: CONTROL_SIZE,
      minWidth: CONTROL_SIZE,
      borderRadius: CONTROL_SIZE / 2,
      borderWidth: 1,
      borderColor: t.controlBorder,
      backgroundColor: t.controlSurface,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 8,
    },
    pill: { paddingHorizontal: 14, flexShrink: 1 },
    plus: { fontSize: 26, lineHeight: 30, color: t.controlIcon },
    pillText: { fontSize: 15, fontWeight: '600', color: t.controlIcon },
    disc: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: t.controlSolid,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

export interface FridgeHeaderControlsProps {
  onAdd: () => void;
  /** When missing the Allergens control is not shown. */
  onOpenAllergens?: () => void;
}

export default function FridgeHeaderControls({
  onAdd,
  onOpenAllergens,
}: FridgeHeaderControlsProps) {
  const { tokens, isDark, setAppearance } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();

  const toggle = useCallback(() => {
    // The screen changes first; a failed save only means the choice is not remembered.
    setAppearance(isDark ? 'light' : 'dark').catch(() => undefined);
  }, [isDark, setAppearance]);

  return (
    <View
      style={[styles.cluster, { top: insets.top + 8 }]}
      pointerEvents="box-none"
      testID="header-controls"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add product"
        onPress={onAdd}
        style={styles.control}
        testID="add-button"
      >
        <Text
          style={styles.plus}
          importantForAccessibility="no"
          allowFontScaling={false}
        >
          +
        </Text>
      </Pressable>
      {onOpenAllergens ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Allergens and settings"
          onPress={onOpenAllergens}
          style={[styles.control, styles.pill]}
          testID="allergens-button"
        >
          <Text
            style={styles.pillText}
            numberOfLines={1}
            ellipsizeMode="tail"
            maxFontSizeMultiplier={ALLERGENS_LABEL_MAX_SCALE}
            importantForAccessibility="no"
          >
            Allergens
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        accessibilityHint={
          isDark
            ? 'Changes the app to the light look and remembers it'
            : 'Changes the app to the dark look and remembers it'
        }
        onPress={toggle}
        style={styles.control}
        testID="theme-toggle"
      >
        <View style={styles.disc}>
          {isDark ? (
            <SunIcon color={tokens.controlIcon} size={24} />
          ) : (
            <MoonIcon
              color={tokens.controlIcon}
              biteColor={tokens.controlSolid}
              size={24}
            />
          )}
        </View>
      </Pressable>
    </View>
  );
}
