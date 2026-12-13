/**
 * One recipe result on S07. A tap opens the detail screen (S08) through `onPress`.
 * No time, no servings, no scaling. Never says a recipe is allergy-safe or food-safe.
 */
import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { RecipeMatchResult } from '../types';
import {
  ALLERGEN_INCOMPLETE_BANNER,
  matchGroups,
  missingSummary,
  pantryTexts,
  quantityNotVerifiedTexts,
} from '../domain/recipeResultText';
import { shoppingGroups } from '../domain/shoppingList';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { serifFamily } from '../theme/typography';

const IMAGE_SIZE = 72;

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 16,
      padding: 12,
      marginBottom: 12,
    },
    top: { flexDirection: 'row' },
    pic: {
      width: IMAGE_SIZE,
      height: IMAGE_SIZE,
      borderRadius: 12,
      backgroundColor: t.cardBorder,
      marginRight: 12,
    },
    titleBox: { flex: 1 },
    title: {
      fontFamily: serifFamily,
      fontSize: 18,
      fontWeight: '700',
      color: t.primaryText,
    },
    demo: {
      alignSelf: 'flex-start',
      marginTop: 4,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
      backgroundColor: t.datePillNormalBackground,
    },
    demoText: { fontSize: 12, color: t.datePillNormalText },
    line: { fontSize: 14, color: t.primaryText, marginTop: 8 },
    label: { fontWeight: '700' },
    note: { fontSize: 13, color: t.secondaryText, marginTop: 6 },
    banner: {
      marginTop: 10,
      padding: 8,
      borderRadius: 10,
      backgroundColor: t.warningBackground,
      borderColor: t.datePillNearBackground,
      borderWidth: 1,
    },
    bannerText: { fontSize: 14, fontWeight: '700', color: t.warningText },
    source: { fontSize: 13, color: t.secondaryText, marginTop: 10 },
  });

interface Props {
  result: RecipeMatchResult;
  /** Opens the recipe details. When absent the card is plain, not a button. */
  onPress?: (result: RecipeMatchResult) => void;
  testID?: string;
  /**
   * "Cook with this" wording: Uses selected, Also uses from your fridge, To buy (with amounts) and
   * Check quantity, from the same engine result. Default: the groups of the normal search.
   */
  shopping?: boolean;
}

export default function RecipeResultCard({
  result,
  onPress,
  testID,
  shopping = false,
}: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const [imageFailed, setImageFailed] = useState(false);
  const { recipe } = result;

  const groups: Array<{ key: string; label: string; items: string[] }> =
    shopping ? shoppingGroups(result) : matchGroups(result, 'search');
  const unverified = shopping ? [] : quantityNotVerifiedTexts(result);
  const pantry = pantryTexts(result);

  const a11y = onPress
    ? {
        accessible: true,
        accessibilityRole: 'button' as const,
        accessibilityLabel: `${recipe.title}. ${missingSummary(
          result.missingCount,
        )}.${result.allergenIncomplete ? ' Allergen info incomplete.' : ''}`,
        accessibilityHint: 'Opens the recipe details',
      }
    : {};

  const body = (
    <>
      <View style={styles.top}>
        {recipe.imageURL && !imageFailed ? (
          <Image
            source={{ uri: recipe.imageURL }}
            style={styles.pic}
            resizeMode="cover"
            accessible={false}
            accessibilityIgnoresInvertColors
            onError={() => setImageFailed(true)}
            testID={`${testID ?? 'recipe'}-image`}
          />
        ) : (
          <View
            style={styles.pic}
            testID={`${testID ?? 'recipe'}-image-blank`}
          />
        )}
        <View style={styles.titleBox}>
          <Text style={styles.title} accessibilityRole="header">
            {recipe.title}
          </Text>
          {recipe.isDemo ? (
            <View style={styles.demo} testID={`${testID ?? 'recipe'}-demo`}>
              <Text style={styles.demoText}>Demo recipe</Text>
            </View>
          ) : null}
        </View>
      </View>

      {groups.map(g => (
        <Text
          key={g.key}
          style={styles.line}
          testID={`${testID ?? 'recipe'}-group-${g.key}`}
        >
          <Text style={styles.label}>{g.label}: </Text>
          {g.items.join(
            g.key === 'missing' ||
              g.key === 'optional' ||
              g.key === 'toBuy' ||
              g.key === 'check'
              ? '; '
              : ', ',
          )}
        </Text>
      ))}

      {unverified.length > 0 ? (
        <Text style={styles.note} testID={`${testID ?? 'recipe'}-unverified`}>
          Quantity not verified: {unverified.join(' · ')}
        </Text>
      ) : null}

      {pantry.length > 0 ? (
        <Text style={styles.note}>
          Not counted (pantry staples): {pantry.join(', ')}
        </Text>
      ) : null}

      {result.allergenIncomplete ? (
        <View style={styles.banner} testID={`${testID ?? 'recipe'}-allergen`}>
          <Text style={styles.bannerText}>{ALLERGEN_INCOMPLETE_BANNER}</Text>
        </View>
      ) : null}

      <Text style={styles.source} testID={`${testID ?? 'recipe'}-source`}>
        Source: {recipe.sourceName}
      </Text>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        style={styles.card}
        onPress={() => onPress(result)}
        testID={testID}
        {...a11y}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View style={styles.card} testID={testID}>
      {body}
    </View>
  );
}
