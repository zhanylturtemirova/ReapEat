/**
 * LotPickerSheet (S14, R25.3, R25.4): every saved lot of the scanned product as its own option
 * with its own date and quantity. NOTHING is pre-selected, even when one lot has "date matches"
 * (that lot is only listed first). The user taps the exact lot, then "Use this lot". An
 * Expired_Use_By_Lot is listed with "Use by date has passed" and cannot be picked (R25.9).
 * It is an inline panel, not a native bottom sheet.
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProductMatchCandidate } from '../domain/productMatcher';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import PillButton from './PillButton';
import ScanLotSummary, { lotSpokenText } from './ScanLotSummary';

interface Props {
  candidates: ProductMatchCandidate[];
  pickedId: string | null;
  now: Date;
  onPick: (id: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    panel: {
      padding: 16,
      borderRadius: 12,
      backgroundColor: t.cardSurface,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    title: {
      fontFamily: serifFamily,
      fontSize: 20,
      fontWeight: '700',
      color: t.headingText,
      marginBottom: 4,
    },
    intro: { fontSize: 15, color: t.secondaryText, marginBottom: 12 },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 64,
      padding: 12,
      marginBottom: 10,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: t.cardBorder,
    },
    optionPicked: { borderColor: t.primaryAction, borderWidth: 3 },
    optionOff: { borderStyle: 'dashed' },
    radio: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 2,
      borderColor: t.primaryAction,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    radioDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: t.primaryAction,
    },
    body: { flex: 1 },
    gap: { height: 12 },
  });

export default function LotPickerSheet({
  candidates,
  pickedId,
  now,
  onPick,
  onConfirm,
  onCancel,
}: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  return (
    <View style={styles.panel} testID="lot-picker">
      <Text
        style={styles.title}
        accessibilityRole="header"
        maxFontSizeMultiplier={HEADING_MAX_SCALE}
      >
        Which one is this?
      </Text>
      <Text style={styles.intro}>
        You have more than one saved lot of this product. Tap the exact one.
      </Text>
      {candidates.map(c => {
        const picked = c.lot.id === pickedId;
        const matches = c.dateStatus === 'equal';
        const content = (
          <>
            <View style={styles.radio} importantForAccessibility="no">
              {picked ? <View style={styles.radioDot} /> : null}
            </View>
            <View style={styles.body}>
              <ScanLotSummary lot={c.lot} now={now} dateMatches={matches} />
            </View>
          </>
        );
        const spoken = lotSpokenText(c.lot, now, matches);
        return c.isExpiredUseBy ? (
          <View
            key={c.lot.id}
            style={[styles.option, styles.optionOff]}
            accessible
            accessibilityLabel={`${spoken}, cannot be selected`}
            testID={`lot-option-${c.lot.id}`}
          >
            {content}
          </View>
        ) : (
          <Pressable
            key={c.lot.id}
            accessibilityRole="radio"
            accessibilityLabel={spoken}
            accessibilityState={{ selected: picked }}
            onPress={() => onPick(c.lot.id)}
            style={[styles.option, picked ? styles.optionPicked : null]}
            testID={`lot-option-${c.lot.id}`}
          >
            {content}
          </Pressable>
        );
      })}
      <PillButton
        label="Use this lot"
        onPress={onConfirm}
        disabled={pickedId === null}
        hint={pickedId === null ? 'Tap one of the lots first' : undefined}
        testID="lot-confirm"
      />
      <View style={styles.gap} />
      <PillButton
        label="Choose from my list"
        variant="secondary"
        onPress={onCancel}
        testID="lot-cancel"
      />
    </View>
  );
}
