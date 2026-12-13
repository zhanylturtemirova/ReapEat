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
import PillButton from './PillButton';
import { COOK_WITH_LABEL } from '../domain/cookWith';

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
/** Optional lines that make a card taller. A grid budgets for them only when a card shows one. */
export interface CardExtras {
  /** At least one card shows the italic "Sample" line. */
  sample: boolean;
  /** At least one card shows a second pill line ("Date has passed"). */
  note: boolean;
}

/** The worst case: both optional lines are budgeted. Used when nothing else is known. */
export const WORST_CASE_EXTRAS: CardExtras = { sample: true, note: true };

/** Which optional lines does this list of cards need? One answer for the whole grid. */
export function cardExtrasFor(items: Ingredient[], now: Date): CardExtras {
  return {
    sample: items.some(i => i.isSample),
    note: items.some(i => isPastDate(i, now)),
  };
}

/** Card border and padding (points). The near-date border is wider; its padding gives it back. */
export const CARD_BORDER = 1;
export const CARD_BORDER_NEAR = 2;
export const CARD_PADDING = 10;

/**
 * Fixed card height, one value for every card in a grid. Fixed part: border 2 + padding 20 +
 * gap 8 = 30 that does not scale. Text that does scale (measured at scale 1): name and quantity
 * 40 pt, the "Sample" line 14 pt (only when a card shows it), the date pill 28 pt, its second
 * line 15 pt (only when a card shows a passed date), plus 3 pt of slack. The picture is 44 pt.
 * Beside the text the top block is at least the picture; in the stacked layout (very large
 * text) the picture and a 4 pt gap sit above the text. With both optional lines the result
 * is the earlier worst-case budget (130 pt, stacked 178 pt at scale 1).
 */
export function cardHeight(
  fontScale: number,
  stacked: boolean,
  extras: CardExtras = WORST_CASE_EXTRAS,
): number {
  const s = Math.min(Math.max(fontScale, 1), CARD_FONT_SCALE_CAP);
  const text = (40 + (extras.sample ? 14 : 0)) * s;
  const top = stacked ? 48 + text : Math.max(44, text);
  const pill = (28 + (extras.note ? 15 : 0)) * s;
  return Math.ceil(30 + top + pill + 3 * s);
}
interface Props {
  ingredient: Ingredient;
  now: Date;
  /** Reserve room above the card (set when another card in the row has a ghost). */
  reserveGhostSlot: boolean;
  /** Saved lots only: makes the card a button that opens S05. Sample cards never get it. */
  onPress?: (ingredient: Ingredient) => void;
  /**
   * Optional lines the whole grid needs, so every card gets the same height. A card rendered
   * alone budgets only for what it shows itself.
   */
  extras?: CardExtras;
  /**
   * "Cook with this" under the card. Given only for a highlighted, cookable saved lot; the card
   * itself still opens S05 on a tap.
   */
  onCookWith?: (ingredient: Ingredient) => void;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    cell: { flex: 1, minWidth: 0 },
    cookWith: { marginTop: 6 },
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
      borderWidth: CARD_BORDER,
      borderRadius: 18,
      padding: CARD_PADDING,
      justifyContent: 'space-between',
      shadowColor: t.cardShadow,
      shadowOpacity: 1,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    // The wider border takes its extra width out of the padding, so text sits at the same offset.
    cardNear: {
      borderColor: t.datePillNearBackground,
      borderWidth: CARD_BORDER_NEAR,
      padding: CARD_PADDING - (CARD_BORDER_NEAR - CARD_BORDER),
    },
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
  extras,
  onCookWith,
}: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const near = isNearDate(ingredient, now);
  const past = isPastDate(ingredient, now);
  const height = cardHeight(
    PixelRatio.getFontScale(),
    stacked,
    extras ?? { sample: !!ingredient.isSample, note: past },
  );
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
      {onCookWith ? (
        <View style={styles.cookWith}>
          <PillButton
            label={COOK_WITH_LABEL}
            variant="secondary"
            compact
            accessibilityLabel={`${COOK_WITH_LABEL}: ${ingredient.name}`}
            hint="Opens the Cook tab with this product selected"
            onPress={() => onCookWith(ingredient)}
            testID={`cook-with-${ingredient.id}`}
          />
        </View>
      ) : null}
    </View>
  );
}
