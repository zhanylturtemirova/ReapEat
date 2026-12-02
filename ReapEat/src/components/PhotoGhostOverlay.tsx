/**
 * PhotoGhostOverlay (task 41, requirement 26): the Scan_Result. It shows the captured photo with
 * the STORED name, quantity and date label of the confirmed lot (never the scanned ones).
 *
 * The costumed ghost appears exactly when `isNearDate(lot, now)` from the Date_Rules_Module is
 * true: the same function the Fridge card and the Cook list call. No second implementation, no
 * date comparison here. A lot with no usable date, or a far date, gets no ghost (no invented
 * urgency). A passed date keeps the ghost and shows "Date has passed" (plus the Date_Rules_Module
 * warning text for a passed Best before date). Plain facts only: nothing here says the food is
 * spoiled or safe.
 *
 * Layout decision (`PHOTO_GHOST_LAYOUT`): the ghost sits in a strip above the photo, aligned to
 * the right, and overlaps only the photo's top-right corner by GHOST_OVERLAP_ON_PHOTO points.
 * Name, quantity and date are in a text block BELOW the photo, so the ghost can never cover
 * them, and no control is inside this component. The ghost is a still image: there is no
 * animation, so Reduce Motion needs no separate path.
 */
import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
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
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import DatePill from './DatePill';
import Ghost from './Ghost';
import { photoSource } from './photoSource';

const GHOST_WIDTH = 96;
const GHOST_HEIGHT = Math.round((GHOST_WIDTH * 96) / 196);
const GHOST_OVERLAP_ON_PHOTO = 16;

export const PHOTO_GHOST_LAYOUT = {
  ghostWidth: GHOST_WIDTH,
  ghostHeight: GHOST_HEIGHT,
  /** How far the ghost reaches into the photo's top-right corner. */
  overlapOnPhoto: GHOST_OVERLAP_ON_PHOTO,
  /** Height of the strip above the photo that holds the rest of the ghost. */
  stripHeight: GHOST_HEIGHT - GHOST_OVERLAP_ON_PHOTO,
} as const;

interface Props {
  photoUri: string;
  lot: Ingredient;
  now: Date;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    strip: {
      height: PHOTO_GHOST_LAYOUT.stripHeight,
      alignItems: 'flex-end',
      justifyContent: 'flex-end',
      paddingRight: 12,
      zIndex: 1,
    },
    ghostLift: { marginBottom: -PHOTO_GHOST_LAYOUT.overlapOnPhoto },
    photo: {
      width: '100%',
      height: 240,
      borderRadius: 16,
      backgroundColor: t.cardSurface,
    },
    texts: {
      marginTop: 12,
      padding: 12,
      borderRadius: 12,
      backgroundColor: t.cardSurface,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    name: {
      fontFamily: serifFamily,
      fontSize: 22,
      fontWeight: '700',
      color: t.headingText,
    },
    quantity: {
      fontFamily: serifFamily,
      fontSize: 16,
      color: t.secondaryText,
      marginBottom: 8,
    },
    pill: { alignSelf: 'flex-start' },
    note: { fontSize: 14, color: t.primaryText, marginTop: 8 },
  });

export default function PhotoGhostOverlay({ photoUri, lot, now }: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const near = isNearDate(lot, now);
  const past = isPastDate(lot, now);
  const note = passedNote(lot, now);
  const label = dateLabel(lot);
  const quantity = formatQuantity(lot.quantity, lot.unit);
  const spoken = [
    lot.name,
    quantity,
    label,
    near ? 'use soon' : null,
    past ? DATE_PASSED_NOTE.toLowerCase() : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View testID="photo-ghost-overlay">
      {near ? (
        <View
          style={styles.strip}
          pointerEvents="none"
          testID="overlay-ghost-strip"
        >
          <View style={styles.ghostLift}>
            <Ghost
              variant="reaper"
              size={PHOTO_GHOST_LAYOUT.ghostWidth}
              testID="overlay-ghost"
            />
          </View>
        </View>
      ) : null}
      <Image
        source={photoSource(photoUri)}
        style={styles.photo}
        resizeMode="cover"
        accessibilityLabel="Your photo of the package"
        testID="overlay-photo"
      />
      <View
        style={styles.texts}
        accessible
        accessibilityLabel={spoken}
        testID="overlay-texts"
      >
        <Text
          style={styles.name}
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          testID="overlay-name"
        >
          {lot.name}
        </Text>
        <Text style={styles.quantity}>{quantity}</Text>
        <View style={styles.pill}>
          <DatePill
            label={label}
            near={near}
            note={past ? DATE_PASSED_NOTE : undefined}
          />
        </View>
        {note ? (
          <Text style={styles.note} testID="overlay-passed-note">
            {note}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
