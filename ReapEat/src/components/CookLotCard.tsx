/**
 * Compact lot card for the Cook tab. One card per saved lot, each with its own date.
 * Every date decision comes from the Date_Rules_Module. A selected card is shown with
 * a check box and the word "Selected", never by colour alone.
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ingredient } from '../types';
import {
  dateLabel,
  formatQuantity,
  isNearDate,
  passedNote,
} from '../domain/nearDate';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { serifFamily } from '../theme/typography';
import DatePill from './DatePill';
import FoodThumb from './FoodThumb';
import Ghost from './Ghost';

const GHOST_WIDTH = 84;
const GHOST_OVERLAP = 4;
const GHOST_SLOT_HEIGHT = Math.round((GHOST_WIDTH * 96) / 196) - GHOST_OVERLAP;

interface Props {
  lot: Ingredient;
  now: Date;
  selected: boolean;
  /** False for an Expired_Use_By_Lot: the card is shown but cannot be selected. */
  selectable: boolean;
  onToggle?: (id: string) => void;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    ghostSlot: {
      height: GHOST_SLOT_HEIGHT,
      paddingLeft: 8,
      justifyContent: 'flex-end',
      zIndex: 1,
    },
    ghostLift: { marginBottom: -GHOST_OVERLAP },
    card: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 16,
      padding: 10,
      flexDirection: 'row',
      alignItems: 'center',
      // consistent minimum, never a fixed height: large text must not clip
      minHeight: 104,
    },
    cardSelected: { borderColor: t.primaryAction, borderWidth: 3 },
    pic: { marginRight: 10 },
    texts: { flex: 1, minWidth: 0, marginRight: 10 },
    name: {
      fontFamily: serifFamily,
      fontSize: 18,
      fontWeight: '700',
      color: t.primaryText,
    },
    quantity: { fontFamily: serifFamily, fontSize: 15, color: t.secondaryText },
    pill: { marginTop: 6 },
    mark: { alignItems: 'center', minWidth: 64 },
    box: {
      width: 28,
      height: 28,
      borderRadius: 8,
      borderWidth: 2,
      borderColor: t.primaryAction,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxOn: { backgroundColor: t.primaryAction },
    tick: { color: t.primaryActionText, fontSize: 18, fontWeight: '700' },
    markText: {
      fontFamily: serifFamily,
      fontSize: 12,
      color: t.secondaryText,
      marginTop: 2,
      textAlign: 'center',
    },
  });

export default function CookLotCard({
  lot,
  now,
  selected,
  selectable,
  onToggle,
}: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const near = isNearDate(lot, now);
  const note = passedNote(lot, now);
  const label = dateLabel(lot);
  const quantity = formatQuantity(lot.quantity, lot.unit);
  const spoken = [
    lot.name,
    quantity,
    label,
    note,
    near ? 'use soon' : null,
    selectable ? null : 'cannot be selected',
  ]
    .filter(Boolean)
    .join(', ');

  const body = (
    <View
      style={[styles.card, selected ? styles.cardSelected : null]}
      testID={`cook-card-${lot.id}`}
    >
      <View style={styles.pic}>
        <FoodThumb name={lot.name} size={40} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={1} ellipsizeMode="tail">
          {lot.name}
        </Text>
        <Text style={styles.quantity} numberOfLines={1} ellipsizeMode="tail">
          {quantity}
        </Text>
        <View style={styles.pill}>
          <DatePill label={label} near={near} note={note ?? undefined} />
        </View>
      </View>
      {selectable ? (
        <View style={styles.mark} importantForAccessibility="no">
          <View style={[styles.box, selected ? styles.boxOn : null]}>
            {selected ? (
              <Text style={styles.tick} allowFontScaling={false}>
                ✓
              </Text>
            ) : null}
          </View>
          <Text style={styles.markText}>{selected ? 'Selected' : 'Tap'}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View>
      {near ? (
        <View style={styles.ghostSlot} pointerEvents="none">
          <View style={styles.ghostLift}>
            <Ghost
              variant="reaper"
              size={GHOST_WIDTH}
              testID={`cook-ghost-${lot.id}`}
            />
          </View>
        </View>
      ) : null}
      {selectable ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={spoken}
          accessibilityState={{ checked: selected }}
          accessibilityHint={
            selected ? 'Double tap to unselect' : 'Double tap to select'
          }
          onPress={() => onToggle?.(lot.id)}
          testID={`cook-lot-${lot.id}`}
        >
          {body}
        </Pressable>
      ) : (
        <View
          accessible
          accessibilityLabel={spoken}
          testID={`cook-lot-${lot.id}`}
        >
          {body}
        </View>
      )}
    </View>
  );
}
