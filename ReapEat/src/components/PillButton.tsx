import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { serifFamily } from '../theme/typography';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary';
  /** A disabled button stays readable and says why through `hint`. */
  disabled?: boolean;
  hint?: string;
  accessibilityLabel?: string;
  /** Optional leading icon (white alpha mask), tinted to the label colour. */
  iconSource?: number;
  /** Smaller button for dense places such as the sample banner. */
  compact?: boolean;
  testID?: string;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    base: {
      minHeight: 52,
      borderRadius: 26,
      paddingHorizontal: 22,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
    },
    primary: { backgroundColor: t.primaryAction, borderColor: t.primaryAction },
    secondary: { backgroundColor: 'transparent', borderColor: t.primaryAction },
    disabled: {
      backgroundColor: 'transparent',
      borderColor: t.separator,
      borderStyle: 'dashed',
    },
    compact: { minHeight: 40, paddingVertical: 6, paddingHorizontal: 16 },
    pressed: { opacity: 0.8 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    icon: { width: 26, height: 26, marginRight: 10 },
    label: {
      fontFamily: serifFamily,
      fontSize: 18,
      fontWeight: '700',
      textAlign: 'center',
    },
    labelPrimary: { color: t.primaryActionText },
    labelSecondary: { color: t.primaryText },
    labelDisabled: { color: t.secondaryText },
  });

export default function PillButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  hint,
  accessibilityLabel,
  iconSource,
  compact = false,
  testID,
}: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const containerStyle = disabled ? styles.disabled : styles[variant];
  const labelStyle = disabled
    ? styles.labelDisabled
    : variant === 'primary'
    ? styles.labelPrimary
    : styles.labelSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        containerStyle,
        compact ? styles.compact : null,
        pressed && !disabled ? styles.pressed : null,
      ]}
    >
      <View style={styles.row}>
        {iconSource ? (
          <Image
            source={iconSource}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
            style={[styles.icon, { tintColor: labelStyle.color }]}
          />
        ) : null}
        <Text style={[styles.label, labelStyle]}>{label}</Text>
      </View>
    </Pressable>
  );
}
