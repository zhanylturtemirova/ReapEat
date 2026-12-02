/**
 * DateReviewSheet (R25.8): the scanned date differs from the stored date of the chosen lot.
 * It shows both dates and states that the saved date is kept and nothing is changed. There is
 * no "Replace date" action: a scan never edits a lot (R25.6); a stored date is changed only by
 * the user in the product editor. The two buttons only decide whether the lot joins the
 * selection.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatLongDate } from '../domain/nearDate';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import PillButton from './PillButton';

interface Props {
  scannedDate: Date;
  storedDate: Date;
  onConfirm: () => void;
  onCancel: () => void;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    panel: {
      padding: 16,
      borderRadius: 12,
      backgroundColor: t.warningBackground,
      borderWidth: 1,
      borderColor: t.datePillNearBackground,
    },
    title: {
      fontFamily: serifFamily,
      fontSize: 20,
      fontWeight: '700',
      color: t.warningText,
      marginBottom: 8,
    },
    text: { fontSize: 16, color: t.warningText, marginBottom: 16 },
    gap: { height: 12 },
  });

export function dateDiffersText(scanned: Date, stored: Date): string {
  return `The photo shows ${formatLongDate(
    scanned,
  )}, your saved lot says ${formatLongDate(
    stored,
  )}. Your saved date is kept and nothing is changed.`;
}

export default function DateReviewSheet({
  scannedDate,
  storedDate,
  onConfirm,
  onCancel,
}: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  return (
    <View style={styles.panel} testID="date-review">
      <Text
        style={styles.title}
        accessibilityRole="header"
        maxFontSizeMultiplier={HEADING_MAX_SCALE}
      >
        The dates are different
      </Text>
      <Text style={styles.text} testID="date-review-text">
        {dateDiffersText(scannedDate, storedDate)}
      </Text>
      <PillButton
        label="Use this lot anyway"
        onPress={onConfirm}
        testID="date-review-confirm"
      />
      <View style={styles.gap} />
      <PillButton
        label="Cancel"
        variant="secondary"
        onPress={onCancel}
        testID="date-review-cancel"
      />
    </View>
  );
}
