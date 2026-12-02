import React, { useMemo } from 'react';
import {
  PixelRatio,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ingredient } from '../types';
import {
  DATE_PASSED_NOTE,
  dateLabel,
  formatQuantity,
  isNearDate,
  isPastDate,
} from '../domain/nearDate';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { serifFamily } from '../theme/typography';
import DatePill from './DatePill';
import Ghost from './Ghost';
import FoodThumb from './FoodThumb';

/** Ghost art width and how far its lower edge overlaps the card top. */
export const GHOST_WIDTH = 120;
export const GHOST_OVERLAP = 6;
export const GHOST_SLOT_HEIGHT =
  Math.round((GHOST_WIDTH * 96) / 196) - GHOST_OVERLAP;

/**
 * The user's font scale stops counting here when the card height is computed. iOS's largest
 * accessibility size is about 3.1, so the cap never makes a card shorter than its text needs.
 * It only guards against a nonsense value.
 */
export const CARD_FONT_SCALE_CAP = 3.2;
/**
 * Fixed card height (border 2 + padding 20 + gap 8 = 30 that does not scale, plus text that
 * does): name, quantity and "Sample" line about 54 pt and the date pill with its note line
 * about 43 pt at scale 1, rounded up to 100. The stacked layout (very large text) adds the
 * 44 pt picture and a 4 pt gap above the text. Every card has this height whatever its name
 * length, so a row stays level and a short name never shrinks its card.
 */
export function cardHeight(fontScale: number, stacked: boolean): number {
  const s = Math.min(Math.max(fontScale, 1), CARD_FONT_SCALE_CAP);
  return Math.ceil(30 + (stacked ? 48 : 0) + 100 * s);
}
interface Props {
  ingredient: Ingredient;
  now: Date;
  /** Reserve room above the card (set when another card in the row has a ghost). */
  reserveGhostSlot: boolean;
  /** Saved lots only: makes the card a button that opens S05. Sample cards never get it. */
  onPress?: (ingredient: Ingredient) => void;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    cell: { flex: 1, minWidth: 0 },
    ghostSlot: {
      height: GHOST_SLOT_HEIGHT,
      paddingLeft: 4,
      justifyContent: 'flex-end',
      zIndex: 1,
    },
    ghostLift: { marginBottom: -GHOST_OVERLAP },
    card: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 18,
      padding: 10,
      justifyContent: 'space-between',
      shadowColor: t.cardShadow,
      shadowOpacity: 1,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    cardNear: { borderColor: t.datePillNearBackground, borderWidth: 2 },
    top: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    topStacked: { flexDirection: 'column', alignItems: 'flex-start' },
    pic: { marginRight: 8 },
    picStacked: { marginRight: 0, marginBottom: 4 },
    texts: { flex: 1, minWidth: 0 },
    textsStacked: { flex: 0, alignSelf: 'stretch' },
    name: {
      fontFamily: serifFamily,
      fontSize: 18,
      fontWeight: '700',
      color: t.primaryText,
    },
    quantity: { fontFamily: serifFamily, fontSize: 15, color: t.secondaryText },
    // Requirement 1.3 keeps a visible "Sample" label on every sample card: small plain text, no box.
    sampleText: {
      fontFamily: serifFamily,
      fontSize: 11,
      fontStyle: 'italic',
      color: t.secondaryText,
    },
  });

export default function IngredientCard({
  ingredient,
  now,
  reserveGhostSlot,
  onPress,
}: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const height = cardHeight(PixelRatio.getFontScale(), stacked);
  const near = isNearDate(ingredient, now);
  const past = isPastDate(ingredient, now);
  const label = dateLabel(ingredient);
  const quantity = formatQuantity(ingredient.quantity, ingredient.unit);
  const spoken = [
    ingredient.name,
    quantity,
    label,
    past ? DATE_PASSED_NOTE.toLowerCase() : null,
    near ? 'use soon' : null,
    ingredient.isSample ? 'sample item' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View style={styles.cell}>
      {reserveGhostSlot ? (
        <View style={styles.ghostSlot} pointerEvents="none">
          {near ? (
            <View style={styles.ghostLift}>
              <Ghost
                variant="reaper"
                size={GHOST_WIDTH}
                testID="ghost-reaper"
              />
            </View>
          ) : null}
        </View>
      ) : null}
      <Pressable
        accessible
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={onPress ? `Edit ${spoken}` : spoken}
        accessibilityHint={onPress ? 'Opens the product to edit it' : undefined}
        disabled={!onPress}
        onPress={onPress ? () => onPress(ingredient) : undefined}
        style={[styles.card, { height }, near ? styles.cardNear : null]}
        testID={`card-${ingredient.id}`}
      >
        <View style={[styles.top, stacked ? styles.topStacked : null]}>
          <View style={[styles.pic, stacked ? styles.picStacked : null]}>
            <FoodThumb name={ingredient.name} size={44} />
          </View>
          <View style={[styles.texts, stacked ? styles.textsStacked : null]}>
            <Text style={styles.name} numberOfLines={1} ellipsizeMode="tail">
              {ingredient.name}
            </Text>
            <Text
              style={styles.quantity}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {quantity}
            </Text>
            {ingredient.isSample ? (
              <Text style={styles.sampleText}>Sample</Text>
            ) : null}
          </View>
        </View>
        <DatePill
          singleLine
          label={label}
          near={near}
          note={past ? DATE_PASSED_NOTE : undefined}
        />
      </Pressable>
    </View>
  );
}
