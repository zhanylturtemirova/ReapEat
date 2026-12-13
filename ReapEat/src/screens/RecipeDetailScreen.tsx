/**
 * S08 Recipe Detail (tasks 18.1, 18.2). Presentational: it shows the RecipeMatchResult that S07
 * already fetched and matched, makes no network call and imports no provider or storage.
 * Version note 2026-11-26: no servings, no time, no scaling, no nutrition. Measures are shown
 * as written by the source. "Start cooking" opens S09 through `onStartCooking` and changes
 * nothing; it is disabled when the recipe has no steps. The Save toggle (R8.3, R12) appears
 * only when the caller passes `save`; this file still imports no storage: the caller owns the
 * saved state (hook `useSavedRecipes`). For a saved recipe the caller may also pass `whyText`,
 * `allergenWarning` and `linksNeedNetwork` (offline note beside the source links, R12 note).
 * Never says a recipe is allergy-safe or that a food is safe.
 */
import React, { useCallback, useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RecipeMatchResult } from '../types';
import {
  ALLERGEN_PERSISTENT_NOTE,
  ALLERGEN_UNKNOWN_TEXT,
  LINK_FAILED_TEXT,
  NO_SOURCE_LINK_TEXT,
  NO_STEPS_TEXT,
  detailLineViews,
  INSECURE_SOURCE_LINK_TEXT,
  whySuggested,
  creditLines,
} from '../domain/recipeDetailText';
import { SAVED_LINK_NETWORK_NOTE } from '../domain/savedRecipe';
import { safeHttpsURL } from '../domain/externalLink';
import { MatchContext, matchGroups } from '../domain/recipeResultText';
import { shoppingGroups } from '../domain/shoppingList';
import { NO_COOKABLE_STEPS_NOTE } from '../domain/cookingText';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import PillButton from '../components/PillButton';

export interface RecipeDetailScreenProps {
  result: RecipeMatchResult;
  /** How many distinct products the user selected (the "M" of "uses N of your M"). */
  selectedCount: number;
  onBack: () => void;
  /** Opens S09. Starting changes nothing in the fridge. Without it the button stays disabled. */
  onStartCooking?: () => void;
  /** 0-based step of a running session in this app session, so the button can say "Resume". */
  resumeStep?: number;
  /** The Save toggle. Omitted: no Save button. */
  save?: {
    saved: boolean;
    busy: boolean;
    /** 'The recipe was not saved. Nothing was changed.' or null. */
    error: string | null;
    onToggle: () => void;
  };
  /** Replaces the "Uses N of your M selected products" line (used by Saved recipes). */
  whyText?: string;
  /** A visible line when the recipe lists an allergen the user excluded. */
  allergenWarning?: string | null;
  /** Shows "(requires network)" beside the source and YouTube links. */
  linksNeedNetwork?: boolean;
  /**
   * 'search' (default): opened from S07, groups say what was selected. 'saved': opened from
   * S11, nothing was selected, so no "Uses selected" group is shown.
   */
  matchContext?: MatchContext;
  /**
   * "Cook with this": show the compact shopping list (To buy, Check quantity) built from the same
   * result, instead of the default groups.
   */
  shopping?: boolean;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingBottom: 8,
    },
    back: {
      minWidth: 48,
      minHeight: 48,
      paddingHorizontal: 12,
      justifyContent: 'center',
    },
    backText: { fontSize: 16, color: t.primaryText, fontWeight: '700' },
    content: { paddingHorizontal: 16, paddingBottom: 40 },
    hero: {
      width: '100%',
      aspectRatio: 16 / 10,
      borderRadius: 16,
      backgroundColor: t.cardBorder,
    },
    title: {
      fontFamily: serifFamily,
      fontSize: 28,
      fontWeight: '700',
      color: t.headingText,
      marginTop: 12,
    },
    demo: {
      alignSelf: 'flex-start',
      marginTop: 6,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
      backgroundColor: t.datePillNormalBackground,
    },
    demoText: { fontSize: 13, color: t.datePillNormalText },
    why: { fontSize: 16, color: t.primaryText, marginTop: 10 },
    section: {
      fontFamily: serifFamily,
      fontSize: 22,
      fontWeight: '700',
      color: t.headingText,
      marginTop: 20,
      marginBottom: 8,
    },
    banner: {
      marginTop: 14,
      padding: 10,
      borderRadius: 10,
      backgroundColor: t.warningBackground,
      borderColor: t.datePillNearBackground,
      borderWidth: 1,
    },
    bannerText: { fontSize: 15, fontWeight: '700', color: t.warningText },
    groups: { marginTop: 12 },
    groupLine: { fontSize: 16, lineHeight: 23, color: t.primaryText, marginTop: 4 },
    groupLabel: { fontWeight: '700' },
    lineCard: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 12,
      padding: 10,
      marginBottom: 8,
    },
    lineName: { fontSize: 16, fontWeight: '700', color: t.primaryText },
    lineMeasure: { fontSize: 15, color: t.primaryText, marginTop: 2 },
    lineState: {
      fontSize: 15,
      fontWeight: '700',
      color: t.primaryText,
      marginTop: 4,
    },
    lineExtra: { fontSize: 14, color: t.primaryText, marginTop: 2 },
    lineAllergen: { fontSize: 14, color: t.warningText, marginTop: 4 },
    step: { flexDirection: 'row', marginBottom: 12 },
    stepNo: {
      width: 32,
      fontFamily: serifFamily,
      fontSize: 16,
      fontWeight: '700',
      color: t.primaryText,
    },
    stepText: { flex: 1, fontSize: 16, lineHeight: 23, color: t.primaryText },
    plain: { fontSize: 15, color: t.secondaryText },
    sourceName: { fontSize: 16, color: t.primaryText },
    link: {
      minHeight: 48,
      justifyContent: 'center',
    },
    linkText: {
      fontSize: 16,
      fontWeight: '700',
      color: t.primaryText,
      textDecorationLine: 'underline',
    },
    linkError: { fontSize: 14, color: t.errorText, marginTop: 4 },
    saveButton: {
      minHeight: 48,
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 10,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 24,
      borderWidth: 2,
      borderColor: t.primaryAction,
    },
    saveButtonOn: { backgroundColor: t.primaryAction },
    saveButtonOff: { backgroundColor: 'transparent' },
    saveLabel: { fontSize: 16, fontWeight: '700' },
    saveLabelOn: { color: t.primaryActionText },
    saveLabelOff: { color: t.primaryText },
    saveError: { fontSize: 14, color: t.errorText, marginTop: 6 },
    networkNote: { fontSize: 14, color: t.secondaryText },
    cookBox: { marginTop: 24 },
    cookNote: {
      fontSize: 14,
      color: t.secondaryText,
      textAlign: 'center',
      marginTop: 8,
    },
  });

type LinkKind = 'source' | 'youtube';

export default function RecipeDetailScreen({
  result,
  selectedCount,
  onBack,
  onStartCooking,
  resumeStep,
  save,
  whyText,
  allergenWarning,
  linksNeedNetwork,
  matchContext = 'search',
  shopping = false,
}: RecipeDetailScreenProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  const { recipe } = result;
  const [imageFailed, setImageFailed] = useState(false);
  const [linkError, setLinkError] = useState<LinkKind | null>(null);

  const lines = useMemo(() => detailLineViews(result), [result]);
  const groups: Array<{ key: string; label: string; items: string[] }> =
    useMemo(
      () =>
        shopping
          ? shoppingGroups(result)
          : matchGroups(result, matchContext),
      [result, matchContext, shopping],
    );
  const hasSteps = recipe.steps.length > 0;
  const canStart = hasSteps && onStartCooking !== undefined;
  const resuming = canStart && resumeStep !== undefined && resumeStep > 0;
  const cookNote = !hasSteps
    ? NO_COOKABLE_STEPS_NOTE
    : resuming
    ? `You left off at step ${(resumeStep as number) + 1} of ${
        recipe.steps.length
      }. Your fridge has not changed.`
    : null;

  const openLink = useCallback(async (kind: LinkKind, url: string) => {
    setLinkError(null);
    // SEC-02B: checked again right before the system is asked, whatever the caller passed.
    const safe = safeHttpsURL(url);
    if (safe === null) {
      setLinkError(kind);
      return;
    }
    try {
      // Honest failure: if the system says it cannot open the link, we say so too.
      const can = await Linking.canOpenURL(safe);
      if (!can) {
        setLinkError(kind);
        return;
      }
      await Linking.openURL(safe);
    } catch {
      setLinkError(kind);
    }
  }, []);

  // SEC-02B: only https links with a real host are offered; anything else is hidden (also in old saved copies).
  const sourceURL = safeHttpsURL(recipe.sourceURL);
  const youtubeURL = safeHttpsURL(recipe.youtubeURL);
  const sourceLinkHidden =
    sourceURL === null && (recipe.sourceURL ?? '').trim() !== '';

  return (
    <View style={styles.screen} testID="recipe-detail-screen">
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to recipes"
          onPress={onBack}
          style={styles.back}
          testID="detail-back"
        >
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} testID="detail-scroll">
        {recipe.imageURL && !imageFailed ? (
          <Image
            source={{ uri: recipe.imageURL }}
            style={styles.hero}
            resizeMode="cover"
            accessible={false}
            accessibilityIgnoresInvertColors
            onError={() => setImageFailed(true)}
            testID="detail-image"
          />
        ) : (
          <View style={styles.hero} testID="detail-image-blank" />
        )}

        <Text
          style={styles.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          testID="detail-title"
        >
          {recipe.title}
        </Text>
        {recipe.isDemo ? (
          <View style={styles.demo} testID="detail-demo">
            <Text style={styles.demoText}>Demo recipe</Text>
          </View>
        ) : null}

        <Text style={styles.why} testID="detail-why">
          {whyText ?? whySuggested(result, selectedCount)}
        </Text>

        {save ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              save.saved
                ? 'Saved. Double tap to remove this recipe from your saved recipes'
                : 'Save recipe. Double tap to keep it on this phone'
            }
            accessibilityState={{ selected: save.saved, busy: save.busy }}
            onPress={save.busy ? undefined : save.onToggle}
            style={[
              styles.saveButton,
              save.saved ? styles.saveButtonOn : styles.saveButtonOff,
            ]}
            testID="detail-save"
          >
            <Text
              style={[
                styles.saveLabel,
                save.saved ? styles.saveLabelOn : styles.saveLabelOff,
              ]}
            >
              {save.saved ? '✓ Saved' : 'Save recipe'}
            </Text>
          </Pressable>
        ) : null}
        {save?.error ? (
          <Text
            style={styles.saveError}
            accessibilityLiveRegion="polite"
            testID="detail-save-error"
          >
            {save.error}
          </Text>
        ) : null}

        {allergenWarning ? (
          <View style={styles.banner} testID="detail-allergen-warning">
            <Text style={styles.bannerText}>{allergenWarning}</Text>
          </View>
        ) : null}

        <View style={styles.banner} testID="detail-allergen-note">
          <Text style={styles.bannerText}>{ALLERGEN_PERSISTENT_NOTE}</Text>
        </View>

        {groups.length > 0 ? (
          <View style={styles.groups} testID="detail-groups">
            {groups.map(g => (
              <Text
                key={g.key}
                style={styles.groupLine}
                testID={`detail-group-${g.key}`}
              >
                <Text style={styles.groupLabel}>{g.label}: </Text>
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
          </View>
        ) : null}
        <Text
          style={styles.section}
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
        >
          Ingredients
        </Text>
        {lines.map((line, i) => (
          <View
            key={`${line.name}-${i}`}
            style={styles.lineCard}
            accessible
            accessibilityLabel={line.accessibilityLabel}
            testID={`detail-line-${i}`}
          >
            <Text style={styles.lineName}>{line.name}</Text>
            {line.measure !== '' ? (
              <Text style={styles.lineMeasure}>{line.measure}</Text>
            ) : null}
            <Text style={styles.lineState}>{line.stateWord}</Text>
            {line.extra ? (
              <Text style={styles.lineExtra}>{line.extra}</Text>
            ) : null}
            {line.allergenUnknown ? (
              <Text style={styles.lineAllergen}>{ALLERGEN_UNKNOWN_TEXT}</Text>
            ) : null}
          </View>
        ))}

        <Text
          style={styles.section}
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
        >
          Steps
        </Text>
        {recipe.steps.length === 0 ? (
          <Text style={styles.plain} testID="detail-no-steps">
            {NO_STEPS_TEXT}
          </Text>
        ) : (
          recipe.steps.map((step, i) => (
            <View
              key={i}
              style={styles.step}
              accessible
              accessibilityLabel={`Step ${i + 1}. ${step}`}
              testID={`detail-step-${i}`}
            >
              <Text style={styles.stepNo}>{i + 1}.</Text>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))
        )}

        <Text
          style={styles.section}
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
        >
          Source
        </Text>
        <Text style={styles.sourceName} testID="detail-source">
          Source: {recipe.sourceName}
        </Text>
        {recipe.attribution ? (
          <View testID="detail-credits">
            {creditLines(recipe.attribution).map((line, i) => (
              <Text key={i} style={styles.plain} testID={`detail-credit-${i}`}>
                {line}
              </Text>
            ))}
          </View>
        ) : null}
        {sourceURL ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Open the original recipe at ${recipe.sourceName} in your browser${
              linksNeedNetwork ? ', requires network' : ''
            }`}
            onPress={() => openLink('source', sourceURL)}
            style={styles.link}
            testID="detail-source-link"
          >
            <Text style={styles.linkText}>Open the original recipe</Text>
            {linksNeedNetwork ? (
              <Text style={styles.networkNote} testID="detail-source-network">
                {SAVED_LINK_NETWORK_NOTE}
              </Text>
            ) : null}
          </Pressable>
        ) : (
          <Text style={styles.plain} testID="detail-no-source-link">
            {sourceLinkHidden ? INSECURE_SOURCE_LINK_TEXT : NO_SOURCE_LINK_TEXT}
          </Text>
        )}
        {linkError === 'source' ? (
          <Text
            style={styles.linkError}
            accessibilityLiveRegion="polite"
            testID="detail-link-error"
          >
            {LINK_FAILED_TEXT}
          </Text>
        ) : null}
        {youtubeURL ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Open the video for this recipe on YouTube in your browser${
              linksNeedNetwork ? ', requires network' : ''
            }`}
            onPress={() => openLink('youtube', youtubeURL)}
            style={styles.link}
            testID="detail-youtube-link"
          >
            <Text style={styles.linkText}>Watch on YouTube</Text>
            {linksNeedNetwork ? (
              <Text style={styles.networkNote} testID="detail-youtube-network">
                {SAVED_LINK_NETWORK_NOTE}
              </Text>
            ) : null}
          </Pressable>
        ) : null}
        {linkError === 'youtube' ? (
          <Text
            style={styles.linkError}
            accessibilityLiveRegion="polite"
            testID="detail-youtube-error"
          >
            {LINK_FAILED_TEXT}
          </Text>
        ) : null}

        <View style={styles.cookBox}>
          <PillButton
            label={resuming ? 'Resume cooking' : 'Start cooking'}
            disabled={!canStart}
            hint={cookNote ?? undefined}
            onPress={onStartCooking}
            testID="detail-start-cooking"
          />
          {cookNote ? (
            <Text style={styles.cookNote} testID="detail-cook-note">
              {cookNote}
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
