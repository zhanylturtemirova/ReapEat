/**
 * S07 Recipe Results (tasks 17.1, 17.2). Presentational: all searching happens in
 * useRecipeSearch, so this file never calls a provider or an HTTP client (R28.1).
 * Version note 2026-11-26: no servings, no time, no scaling. A tap on a card opens S08 on top
 * of this screen. The list stays mounted underneath, so going back keeps the results and the
 * scroll position and never searches again.
 */
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ingredient, RecipeMatchResult } from '../types';
import {
  MAX_SEARCH_REQUESTS,
  RecipeProviderAdapter,
} from '../integrations/recipes/RecipeProviderAdapter';
import { thresholdLabel } from '../domain/thresholdLabel';
import {
  MORE_LOADING_LABEL,
  NO_MATCH_TITLE,
  loadMoreFailedText,
  moreButtonLabel,
  noMatchText,
  progressText,
  skippedNamesNotice,
} from '../domain/recipeResultText';
import { selectedLotNames, useRecipeSearch } from '../state/useRecipeSearch';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import Ghost from '../components/Ghost';
import PillButton from '../components/PillButton';
import RecipeResultCard from '../components/RecipeResultCard';
import { useCookingSessions } from '../state/cookingSession';
import { useSavedRecipes } from '../state/useSavedRecipes';
import type { SavedRecipesApi } from '../state/useSavedRecipes';
import RecipeDetailScreen from './RecipeDetailScreen';
import CookingFlowScreen from './CookingFlowScreen';

export const NO_MATCH_TEXT = NO_MATCH_TITLE;

export interface RecipeResultsScreenProps {
  selectedLots: readonly Ingredient[];
  inventory: readonly Ingredient[];
  thresholdN: number;
  pantryEnabled: boolean;
  allergyFilter: readonly string[];
  now: Date;
  /** Closes the screen and returns to the N stepper on the Cook tab. */
  onClose: () => void;
  /** After a recorded cooking: the caller refreshes the Fridge, clears the selection and leaves. */
  onCookingFinished?: () => void;
  adapter?: RecipeProviderAdapter;
  /**
   * "Cook with this": the product(s) every recipe must use. Shows only such recipes, with the
   * shopping wording (To buy, Check quantity), and offers a way back when none fits.
   */
  mustUseNames?: readonly string[];
  /** Saved-recipe storage for the Save toggle on S08. Tests inject one. */
  savedRecipes?: SavedRecipesApi;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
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
    title: {
      flex: 1,
      fontFamily: serifFamily,
      fontSize: 26,
      fontWeight: '700',
      color: t.headingText,
    },
    summary: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 16,
      padding: 12,
      marginBottom: 12,
    },
    summaryLine: { fontSize: 15, color: t.primaryText, marginTop: 2 },
    summaryLabel: { fontWeight: '700' },
    notice: {
      padding: 12,
      borderRadius: 12,
      backgroundColor: t.warningBackground,
      borderColor: t.datePillNearBackground,
      borderWidth: 1,
      marginBottom: 12,
    },
    noticeText: { fontSize: 14, color: t.warningText },
    progress: {
      fontSize: 15,
      color: t.primaryText,
      marginBottom: 12,
    },
    more: { alignSelf: 'stretch', marginTop: 4, marginBottom: 12 },
    moreBusy: { flexDirection: 'row', alignItems: 'center' },
    moreBusyText: { fontSize: 15, color: t.secondaryText, marginLeft: 8 },
    overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    center: { alignItems: 'center', paddingVertical: 24 },
    centerTitle: {
      fontFamily: serifFamily,
      fontSize: 22,
      fontWeight: '700',
      color: t.headingText,
      textAlign: 'center',
      marginTop: 12,
      marginBottom: 8,
    },
    centerText: {
      fontSize: 16,
      color: t.secondaryText,
      textAlign: 'center',
      marginBottom: 16,
    },
    actions: { alignSelf: 'stretch' },
    backGap: { marginTop: 10 },
    skeleton: {
      height: 120,
      borderRadius: 16,
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      marginBottom: 12,
    },
    skeletonBar: {
      height: 14,
      borderRadius: 7,
      backgroundColor: t.cardBorder,
      margin: 12,
    },
    barLong: { width: '60%' },
    barWide: { width: '85%' },
    barShort: { width: '40%' },
  });

function SkeletonCard({ styles }: { styles: ReturnType<typeof makeStyles> }) {
  return (
    <View
      style={styles.skeleton}
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.skeletonBar, styles.barLong]} />
      <View style={[styles.skeletonBar, styles.barWide]} />
      <View style={[styles.skeletonBar, styles.barShort]} />
    </View>
  );
}

export default function RecipeResultsScreen(props: RecipeResultsScreenProps) {
  const { selectedLots, thresholdN, onClose } = props;
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  const search = useRecipeSearch(props);
  const mustUse = (props.mustUseNames ?? []).length > 0;
  const [openId, setOpenId] = useState<string | null>(null);
  const [cooking, setCooking] = useState(false);
  const sessions = useCookingSessions();
  const saved = useSavedRecipes(props.savedRecipes);
  const opened = useMemo(
    () => search.results.find(r => r.recipe.id === openId) ?? null,
    [search.results, openId],
  );
  const openDetail = useCallback(
    (r: RecipeMatchResult) => setOpenId(r.recipe.id),
    [],
  );
  const closeDetail = useCallback(() => setOpenId(null), []);
  const finishCooking = useCallback(() => {
    setCooking(false);
    setOpenId(null);
    props.onCookingFinished?.();
  }, [props]);

  const chosenNames = useMemo(
    () => selectedLotNames(selectedLots),
    [selectedLots],
  );
  const notice = skippedNamesNotice(search);
  const showList = search.status === 'ready';
  const showProgress = showList || search.status === 'empty';
  const showNotice = notice !== null && showProgress;
  const progress = progressText({
    opened: search.fetchedCount,
    totalFound: search.totalFound,
    searchedNames: search.searchedNames,
    skippedNames: search.skippedNames,
    stopReason: search.stopReason,
  });
  const batchLabel = moreButtonLabel(search.nextBatchSize);
  // Loading more happens only on this tap, never by itself. New results from a batch can
  // interleave with the ones already shown (same ranking rule); the scroll offset is kept
  // and nothing scrolls by itself.
  const moreControls = !showProgress ? null : search.loadingMore ? (
    <View
      style={styles.more}
      accessibilityRole="button"
      accessibilityLabel={MORE_LOADING_LABEL}
      accessibilityState={{ busy: true, disabled: true }}
      testID="results-more-busy"
    >
      <View style={styles.moreBusy}>
        <ActivityIndicator color={tokens.primaryAction} />
        <Text style={styles.moreBusyText}>{MORE_LOADING_LABEL}</Text>
      </View>
    </View>
  ) : search.loadMoreFailed ? (
    <View style={styles.more} testID="results-more-failed">
      <View style={styles.notice}>
        <Text style={styles.noticeText}>
          {loadMoreFailedText(search.fetchedCount, search.totalFound)}
        </Text>
      </View>
      <PillButton
        label="Retry"
        accessibilityLabel="Retry loading the last batch of recipes"
        onPress={search.loadMore}
        testID="results-more-retry"
      />
    </View>
  ) : search.nextBatchSize > 0 ? (
    <View style={styles.more}>
      <PillButton
        label={batchLabel}
        accessibilityLabel={`${batchLabel}. ${progress}`}
        onPress={search.loadMore}
        testID="results-more"
      />
    </View>
  ) : null;

  return (
    <View style={styles.screen} testID="recipe-results-screen">
      <View
        style={styles.screen}
        accessibilityElementsHidden={opened !== null}
        importantForAccessibility={
          opened !== null ? 'no-hide-descendants' : 'auto'
        }
      >
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Cook"
            onPress={onClose}
            style={styles.back}
            testID="results-back"
          >
            <Text style={styles.backText}>← Back</Text>
          </Pressable>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
            style={styles.title}
          >
            Recipes for you
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          testID="results-scroll"
        >
          <View style={styles.summary} testID="results-summary">
            <Text style={styles.summaryLine}>
              <Text style={styles.summaryLabel}>Chosen: </Text>
              {chosenNames.join(', ')}
            </Text>
            <Text style={styles.summaryLine} testID="results-n">
              <Text style={styles.summaryLabel}>Missing allowed: </Text>
              {thresholdN} ({thresholdLabel(thresholdN)})
            </Text>
            {chosenNames.length > MAX_SEARCH_REQUESTS ? (
              <Text style={styles.summaryLine} testID="results-name-limit">
                Recipes are searched by product name, at most{' '}
                {MAX_SEARCH_REQUESTS} names per search. You chose{' '}
                {chosenNames.length}.
              </Text>
            ) : null}
          </View>

          {search.status === 'loading' ? (
            <View testID="results-loading">
              <View style={styles.center}>
                <ActivityIndicator color={tokens.primaryAction} />
                <Text
                  style={styles.centerText}
                  accessibilityLiveRegion="polite"
                >
                  Searching for recipes…
                </Text>
              </View>
              <SkeletonCard styles={styles} />
              <SkeletonCard styles={styles} />
              <SkeletonCard styles={styles} />
            </View>
          ) : null}

          {showProgress && search.totalFound > 0 ? (
            <Text
              style={styles.progress}
              accessibilityLiveRegion="polite"
              testID="results-progress"
            >
              {progress}
            </Text>
          ) : null}

          {showNotice ? (
            <View style={styles.notice} testID="results-capped">
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          ) : null}

          {showList ? (
            <View testID="results-list">
              {search.results.map(result => (
                <RecipeResultCard
                  key={result.recipe.id}
                  result={result}
                  onPress={openDetail}
                  shopping={mustUse}
                  testID={`recipe-${result.recipe.id}`}
                />
              ))}
              {moreControls}
            </View>
          ) : null}

          {search.status === 'empty' ? (
            <View style={styles.center} testID="results-empty">
              <Ghost variant="normal" size={80} testID="results-empty-ghost" />
              <Text
                style={styles.centerTitle}
                maxFontSizeMultiplier={HEADING_MAX_SCALE}
              >
                {NO_MATCH_TITLE}
              </Text>
              <Text style={styles.centerText} testID="results-empty-text">
                {noMatchText(
                  search.fetchedCount,
                  search.totalFound,
                  thresholdN,
                )}
              </Text>
              {mustUse ? (
                <Text style={styles.centerText} testID="results-must-use">
                  Only recipes that use {(props.mustUseNames ?? []).join(', ')}{' '}
                  are shown.
                </Text>
              ) : null}
              {moreControls}
              <View style={styles.actions}>
                <PillButton
                  label="Change missing allowed"
                  onPress={onClose}
                  testID="results-change-n"
                />
                {mustUse ? (
                  <View style={styles.backGap}>
                    <PillButton
                      label="Back to my selection"
                      variant="secondary"
                      onPress={onClose}
                      testID="results-back-to-selection"
                    />
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}

          {search.status === 'networkError' ? (
            <View style={styles.center} testID="results-network-error">
              <Text
                style={styles.centerTitle}
                maxFontSizeMultiplier={HEADING_MAX_SCALE}
              >
                ⚠ No network connection
              </Text>
              <Text style={styles.centerText}>
                The search did not run, so no recipes are shown. Your fridge and
                saved data are unchanged.
              </Text>
              <View style={styles.actions}>
                <PillButton
                  label="Retry"
                  onPress={search.retry}
                  testID="results-retry"
                />
              </View>
            </View>
          ) : null}

          {search.status === 'providerError' ? (
            <View style={styles.center} testID="results-provider-error">
              <Text
                style={styles.centerTitle}
                maxFontSizeMultiplier={HEADING_MAX_SCALE}
              >
                The recipe source did not answer properly
              </Text>
              <Text style={styles.centerText} testID="results-provider-message">
                {search.errorMessage}
              </Text>
              <Text style={styles.centerText}>
                The search is not complete, so no recipes are shown. Your fridge
                and saved data are unchanged.
              </Text>
              <View style={styles.actions}>
                <PillButton
                  label="Retry"
                  onPress={search.retry}
                  testID="results-retry"
                />
              </View>
            </View>
          ) : null}
        </ScrollView>
      </View>
      {opened ? (
        <View
          style={styles.overlay}
          accessibilityElementsHidden={cooking}
          importantForAccessibility={cooking ? 'no-hide-descendants' : 'auto'}
          testID="detail-overlay"
        >
          <RecipeDetailScreen
            result={opened}
            selectedCount={chosenNames.length}
            onBack={closeDetail}
            shopping={mustUse}
            onStartCooking={() => setCooking(true)}
            resumeStep={sessions.get(opened.recipe.id)?.currentStepIndex}
            save={{
              saved: saved.isSaved(opened.recipe),
              busy: saved.busy,
              error: saved.actionError,
              onToggle: () => saved.toggle(opened.recipe),
            }}
          />
        </View>
      ) : null}
      {opened && cooking ? (
        <View style={styles.overlay} testID="cooking-overlay">
          <CookingFlowScreen
            result={opened}
            onExit={() => setCooking(false)}
            onFinished={finishCooking}
          />
        </View>
      ) : null}
    </View>
  );
}
