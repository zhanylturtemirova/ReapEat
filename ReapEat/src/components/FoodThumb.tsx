import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { serifFamily } from '../theme/typography';
import FoodImage, { hasFoodImage } from './FoodImage';

interface Props {
  name: string;
  size: number;
}

/** First letter of a product name, upper case. Empty when the name has no letter. */
export function placeholderLetter(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toLocaleUpperCase() : '';
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    box: {
      borderRadius: 12,
      backgroundColor: t.datePillNormalBackground,
      alignItems: 'center',
      justifyContent: 'center',
    },
    letter: {
      fontFamily: serifFamily,
      fontWeight: '700',
      color: t.datePillNormalText,
    },
  });

/**
 * Picture slot of a product card. Products with reference art (spinach, tomatoes, eggs,
 * bread) show it. Every other product shows a rounded square with its first letter.
 * INTERIM placeholder for the missing food art (design steering: the art is not produced
 * yet). Colours reuse the date-pill pair, which the contrast test already guards. The
 * slot has the same size in both cases, so text columns line up across cards. It is
 * decorative: hidden from VoiceOver, and the letter does not scale with Dynamic Type
 * because the slot is fixed.
 */
export default function FoodThumb({ name, size }: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  if (hasFoodImage(name)) {
    return <FoodImage name={name} size={size} />;
  }
  return (
    <View
      style={[styles.box, { width: size, height: size }]}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="food-placeholder"
    >
      <Text
        style={[styles.letter, { fontSize: Math.round(size * 0.5) }]}
        allowFontScaling={false}
      >
        {placeholderLetter(name)}
      </Text>
    </View>
  );
}
