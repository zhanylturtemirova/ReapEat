/**
 * Match proposal (S13, R25.2): one saved lot found for the scanned product. The user must tap
 * "Yes, this one"; nothing is ever confirmed automatically. An Expired_Use_By_Lot shows
 * "Use by date has passed" and has no "Yes" button (R25.9). A Passed_Best_Before_Lot keeps the
 * button and shows the warning text of decision B10 (R25.10).
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ingredient } from '../types';
import { DateStatus } from '../domain/productMatcher';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import PillButton from './PillButton';
import ScanLotSummary, { lotSpokenText } from './ScanLotSummary';

interface Props {
  lot: Ingredient;
  dateStatus: DateStatus;
  isExpiredUseBy: boolean;
  now: Date;
  onYes: () => void;
  onNo: () => void;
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
      marginBottom: 8,
    },
    lot: { marginBottom: 16 },
    gap: { height: 12 },
  });

export default function ScanMatchProposalView({
  lot,
  dateStatus,
  isExpiredUseBy,
  now,
  onYes,
  onNo,
}: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  return (
    <View style={styles.panel} testID="scan-proposal">
      <Text
        style={styles.title}
        accessibilityRole="header"
        maxFontSizeMultiplier={HEADING_MAX_SCALE}
      >
        We found a saved product
      </Text>
      <View
        style={styles.lot}
        accessible
        accessibilityLabel={lotSpokenText(lot, now, dateStatus === 'equal')}
        testID="proposal-lot"
      >
        <ScanLotSummary
          lot={lot}
          now={now}
          dateMatches={dateStatus === 'equal'}
        />
      </View>
      {isExpiredUseBy ? null : (
        <>
          <PillButton
            label="Yes, this one"
            onPress={onYes}
            testID="proposal-yes"
          />
          <View style={styles.gap} />
        </>
      )}
      <PillButton
        label={isExpiredUseBy ? 'Choose from my list' : 'Not this'}
        variant="secondary"
        onPress={onNo}
        testID="proposal-no"
      />
    </View>
  );
}
