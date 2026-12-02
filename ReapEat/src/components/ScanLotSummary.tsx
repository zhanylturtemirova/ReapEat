/**
 * One saved lot as the Cook scan shows it: stored name, quantity and stored date label, with
 * "date matches" when the scanned date equals the stored one, and the Date_Rules_Module notes
 * for a passed date. Presentational and read-only. Every date decision comes from nearDate.ts.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ingredient } from '../types';
import {
  DATE_PASSED_NOTE,
  dateLabel,
  formatQuantity,
  isNearDate,
  isPastDate,
  passedNote,
} from '../domain/nearDate';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { serifFamily } from '../theme/typography';
import DatePill from './DatePill';

export const DATE_MATCHES_TEXT = 'date matches';

interface Props {
  lot: Ingredient;
  now: Date;
  dateMatches: boolean;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    name: {
      fontFamily: serifFamily,
      fontSize: 19,
      fontWeight: '700',
      color: t.primaryText,
    },
    quantity: { fontFamily: serifFamily, fontSize: 15, color: t.secondaryText },
    pill: { marginTop: 6, alignSelf: 'flex-start' },
    matches: {
      fontSize: 14,
      fontWeight: '700',
      color: t.primaryText,
      marginTop: 6,
    },
    note: { fontSize: 14, color: t.primaryText, marginTop: 6 },
  });

/** Text for the spoken label of a lot. */
export function lotSpokenText(
  lot: Ingredient,
  now: Date,
  dateMatches: boolean,
): string {
  return [
    lot.name,
    formatQuantity(lot.quantity, lot.unit),
    dateLabel(lot),
    dateMatches ? DATE_MATCHES_TEXT : null,
    isNearDate(lot, now) ? 'use soon' : null,
    passedNote(lot, now),
  ]
    .filter(Boolean)
    .join(', ');
}

export default function ScanLotSummary({ lot, now, dateMatches }: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const note = passedNote(lot, now);
  return (
    <View>
      <Text style={styles.name}>{lot.name}</Text>
      <Text style={styles.quantity}>
        {formatQuantity(lot.quantity, lot.unit)}
      </Text>
      <View style={styles.pill}>
        <DatePill
          label={dateLabel(lot)}
          near={isNearDate(lot, now)}
          note={isPastDate(lot, now) ? DATE_PASSED_NOTE : undefined}
        />
      </View>
      {dateMatches ? (
        <Text style={styles.matches}>{DATE_MATCHES_TEXT}</Text>
      ) : null}
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}
