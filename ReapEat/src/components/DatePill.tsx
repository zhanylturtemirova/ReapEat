import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { serifFamily } from '../theme/typography';

interface Props {
  label: string;
  /** Close to its date: warmer colours (never a safety statement). */
  near: boolean;
  /** Optional second line, for example "Date has passed". */
  note?: string;
  /**
   * Fixed-height cards: keep each line on one line and shrink the text a little instead of
   * wrapping, so the date is never cut off. The tail ellipsis is only the last resort.
   */
  singleLine?: boolean;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    pill: {
      borderRadius: 14,
      paddingVertical: 6,
      paddingHorizontal: 6,
      alignItems: 'center',
    },
    normal: { backgroundColor: t.datePillNormalBackground },
    near: { backgroundColor: t.datePillNearBackground },
    text: {
      fontFamily: serifFamily,
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
    },
    note: {
      fontFamily: serifFamily,
      fontSize: 12,
      fontWeight: '500',
      textAlign: 'center',
    },
    textNormal: { color: t.datePillNormalText },
    textNear: { color: t.datePillNearText },
  });

export default function DatePill({ label, near, note, singleLine }: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const fit = singleLine
    ? ({
        numberOfLines: 1,
        ellipsizeMode: 'tail',
        adjustsFontSizeToFit: true,
        minimumFontScale: 0.6,
      } as const)
    : {};
  return (
    <View style={[styles.pill, near ? styles.near : styles.normal]}>
      <Text
        style={[styles.text, near ? styles.textNear : styles.textNormal]}
        {...fit}
      >
        {label}
      </Text>
      {note ? (
        <Text
          style={[styles.note, near ? styles.textNear : styles.textNormal]}
          {...fit}
        >
          {note}
        </Text>
      ) : null}
    </View>
  );
}
