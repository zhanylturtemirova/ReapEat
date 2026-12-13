/**
 * S11 Saved Recipes (R12). Lists the recipes stored on this phone: title, source, image (remote
 * URL; a blank box when it cannot load, for example offline). No cooking time (no time in this
 * version, author decision 2026-11-26). Making this screen never calls the network.
 *
 * Opening a recipe reads the CURRENT inventory and preferences, builds the match again with
 * `recomputeSavedMatch` (never cached, Property 12) and shows the same S08 screen. The recipe
 * itself comes from the stored JSON. If the recipe lists an allergen the user excluded, S08
 * shows a visible warning line; the recipe is never hidden.
 * Unsaving asks first and touches only `saved_recipes`, never the inventory.
 * Start cooking uses the existing S09/S10 flow with the recomputed result; stock changes only
 * in S10.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ingredient, Recipe, RecipeMatchResult } from '../types';
import {
  SAVED_EMPTY_TEXT,
  SAVED_MATCH_NOTE,
  recomputeSavedMatch,
  savedAllergenWarning,
  unreadableText,
} from '../domain/savedRecipe';
import { missingSummary } from '../domain/recipeResultText';
import { useSavedRecipes } from '../state/useSavedRecipes';
import type { SavedRecipesApi } from '../state/useSavedRecipes';
import { useCookingSessions } from '../state/cookingSession';
import { InventoryService } from '../storage/InventoryService';
import { UserPreferencesStore } from '../storage/UserPreferencesStore';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import Ghost from '../components/Ghost';
import PillButton from '../components/PillButton';
import RecipeDetailScreen from './RecipeDetailScreen';
import CookingFlowScreen from './CookingFlowScreen';

export const SAVED_LOAD_ERROR_TEXT =
  'Your saved recipes could not be read. Nothing was changed.';
export const SAVED_OPEN_ERROR_TEXT =
  'Your fridge could not be read, so the recipe was not opened. Nothing was changed.';

export interface SavedRecipesScreenProps {
  /** Injected in tests. Default: the real service over SQLite. */
  service?: SavedRecipesApi;
  readInventory?: () => Promise<Ingredient[]>;
  readPreferences?: () => Promise<{
    pantryEnabled: boolean;
    allergyFilter: string[];
  }>;
  clock?: () => Date;
  /** Changes whenever the tab is shown again; the list reloads. */
  refreshToken?: number;
  /** After a recorded cooking (S10): the caller refreshes what it shows. */
  onCookingFinished?: () => void;
}

interface Opened {
  key: string;
  recipe: Recipe;
  result: RecipeMatchResult;
  allergenWarning: string | null;
}

const defaultReadInventory = () => InventoryService.allIngredients();
const defaultReadPreferences = () => UserPreferencesStore.get();
const systemClock = () => new Date();

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
    title: {
      fontFamily: serifFamily,
      fontSize: 30,
      fontWeight: '700',
      color: t.headingText,
      marginBottom: 12,
    },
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
    notice: {
      padding: 12,
      borderRadius: 12,
      backgroundColor: t.warningBackground,
      borderColor: t.datePillNearBackground,
      borderWidth: 1,
      marginBottom: 12,
    },
    noticeText: { fontSize: 14, color: t.warningText },
    errorText: { fontSize: 14, color: t.errorText, marginBottom: 12 },
    card: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 16,
      padding: 10,
      marginBottom: 12,
    },
    cardRow: { flexDirection: 'row', alignItems: 'center', minHeight: 72 },
    thumb: {
      width: 72,
      height: 72,
      borderRadius: 12,
      backgroundColor: t.cardBorder,
    },
    cardText: { flex: 1, marginLeft: 12 },
    cardTitle: {
      fontFamily: serifFamily,
      fontSize: 18,
      fontWeight: '700',
      color: t.headingText,
    },
    cardSource: { fontSize: 14, color: t.secondaryText, marginTop: 2 },
    remove: {
      minHeight: 48,
      alignSelf: 'flex-end',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    removeText: {
      fontSize: 15,
      fontWeight: '700',
      color: t.primaryText,
      textDecorationLine: 'underline',
    },
    confirmBox: {
      marginTop: 8,
      padding: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.separator,
    },
    confirmText: { fontSize: 15, color: t.primaryText, marginBottom: 10 },
    confirmRow: { gap: 10 },
    confirmBtn: { alignSelf: 'stretch' },
    overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    opening: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    openingText: { fontSize: 15, color: t.secondaryText, marginLeft: 8 },
  });

export default function SavedRecipesScreen({
  service,
  readInventory = defaultReadInventory,
  readPreferences = defaultReadPreferences,
  clock = systemClock,
  refreshToken = 0,
  onCookingFinished,
}: SavedRecipesScreenProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  const saved = useSavedRecipes(service);
  const sessions = useCookingSessions();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState(false);
  const [cooking, setCooking] = useState(false);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const mounted = useRef(true);
  const openingRef = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Reload whenever the tab is shown again (the first token value is the initial load).
  const firstToken = useRef(refreshToken);
  const { reload } = saved;
  useEffect(() => {
    if (refreshToken !== firstToken.current) {
      reload(true);
    }
  }, [refreshToken, reload]);

  const openRecipe = useCallback(
    async (key: string, recipe: Recipe) => {
      if (openingRef.current) {
        return;
      }
      openingRef.current = true;
      setOpening(key);
      setOpenError(false);
      try {
        // Read now, every time: the match must follow the inventory as it is at this moment.
        const [inventory, prefs] = await Promise.all([
          readInventory(),
          readPreferences(),
        ]);
        if (!mounted.current) {
          return;
        }
        const now = clock();
        setOpened({
          key,
          recipe,
          result: recomputeSavedMatch(
            recipe,
            inventory,
            prefs.pantryEnabled,
            now,
          ),
          allergenWarning: savedAllergenWarning(recipe, prefs.allergyFilter),
        });
      } catch {
        if (mounted.current) {
          setOpenError(true);
        }
      } finally {
        openingRef.current = false;
        if (mounted.current) {
          setOpening(null);
        }
      }
    },
    [readInventory, readPreferences, clock],
  );

  const closeDetail = useCallback(() => {
    setCooking(false);
    setOpened(null);
  }, []);
  const finishCooking = useCallback(() => {
    closeDetail();
    onCookingFinished?.();
  }, [closeDetail, onCookingFinished]);

  const confirmRemove = useCallback(async () => {
    if (confirmKey === null) {
      return;
    }
    const key = confirmKey;
    setConfirmKey(null);
    await saved.remove(key);
  }, [confirmKey, saved]);

  const openedRecipe = opened?.recipe ?? null;

  return (
    <View style={styles.screen} testID="saved-screen">
      <View
        style={styles.screen}
        accessibilityElementsHidden={opened !== null}
        importantForAccessibility={opened ? 'no-hide-descendants' : 'auto'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + 12 },
          ]}
          testID="saved-scroll"
        >
          <Text
            style={styles.title}
            accessibilityRole="header"
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            Saved
          </Text>

          {saved.status === 'loading' ? (
            <View
              style={styles.center}
              accessibilityLabel="Loading your saved recipes"
              testID="saved-loading"
            >
              <ActivityIndicator color={tokens.primaryAction} />
              <Text style={styles.centerText}>Loading your saved recipes…</Text>
            </View>
          ) : null}

          {saved.status === 'error' ? (
            <View style={styles.center} testID="saved-error">
              <Text
                style={styles.centerTitle}
                accessibilityRole="header"
                maxFontSizeMultiplier={HEADING_MAX_SCALE}
              >
                Could not read saved recipes
              </Text>
              <Text style={styles.centerText}>{SAVED_LOAD_ERROR_TEXT}</Text>
              <View style={styles.actions}>
                <PillButton
                  label="Retry"
                  onPress={() => saved.reload(false)}
                  testID="saved-retry"
                />
              </View>
            </View>
          ) : null}

          {saved.status === 'ready' && saved.unreadable > 0 ? (
            <View
              style={styles.notice}
              accessibilityLiveRegion="polite"
              testID="saved-unreadable"
            >
              <Text style={styles.noticeText}>
                {unreadableText(saved.unreadable)}
              </Text>
            </View>
          ) : null}

          {saved.actionError ? (
            <Text
              style={styles.errorText}
              accessibilityLiveRegion="polite"
              testID="saved-action-error"
            >
              {saved.actionError}
            </Text>
          ) : null}

          {openError ? (
            <Text
              style={styles.errorText}
              accessibilityLiveRegion="polite"
              testID="saved-open-error"
            >
              {SAVED_OPEN_ERROR_TEXT}
            </Text>
          ) : null}

          {opening !== null ? (
            <View style={styles.opening} testID="saved-opening">
              <ActivityIndicator color={tokens.primaryAction} />
              <Text style={styles.openingText}>Opening recipe…</Text>
            </View>
          ) : null}

          {saved.status === 'ready' &&
          saved.items.length === 0 &&
          saved.unreadable === 0 ? (
            <View style={styles.center} testID="saved-empty">
              <Ghost variant="normal" size={80} testID="saved-empty-ghost" />
              <Text
                style={styles.centerTitle}
                accessibilityRole="header"
                maxFontSizeMultiplier={HEADING_MAX_SCALE}
              >
                Your saved recipes live here
              </Text>
              <Text style={styles.centerText}>{SAVED_EMPTY_TEXT}</Text>
            </View>
          ) : null}

          {saved.status === 'ready'
            ? saved.items.map(item => {
                const { recipe, key } = item;
                const showImage = recipe.imageURL && !failedImages[key];
                return (
                  <View key={key} style={styles.card} testID={`saved-card-${key}`}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${recipe.title}. Source: ${recipe.sourceName}. Double tap to open`}
                      onPress={() => openRecipe(key, recipe)}
                      style={styles.cardRow}
                      testID={`saved-open-${key}`}
                    >
                      {showImage ? (
                        <Image
                          source={{ uri: recipe.imageURL as string }}
                          style={styles.thumb}
                          accessible={false}
                          accessibilityIgnoresInvertColors
                          onError={() =>
                            setFailedImages(f => ({ ...f, [key]: true }))
                          }
                          testID={`saved-image-${key}`}
                        />
                      ) : (
                        <View
                          style={styles.thumb}
                          testID={`saved-image-blank-${key}`}
                        />
                      )}
                      <View style={styles.cardText}>
                        <Text style={styles.cardTitle}>{recipe.title}</Text>
                        <Text style={styles.cardSource}>
                          Source: {recipe.sourceName}
                        </Text>
                      </View>
                    </Pressable>
                    {confirmKey === key ? (
                      <View style={styles.confirmBox} testID="saved-confirm">
                        <Text style={styles.confirmText}>
                          Remove “{recipe.title}” from your saved recipes? Your
                          fridge is not changed.
                        </Text>
                        <View style={styles.confirmRow}>
                          <View style={styles.confirmBtn}>
                            <PillButton
                              label="Remove"
                              compact
                              onPress={confirmRemove}
                              testID="saved-confirm-remove"
                            />
                          </View>
                          <View style={styles.confirmBtn}>
                            <PillButton
                              label="Keep"
                              variant="secondary"
                              compact
                              onPress={() => setConfirmKey(null)}
                              testID="saved-confirm-keep"
                            />
                          </View>
                        </View>
                      </View>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${recipe.title} from saved recipes`}
                        onPress={() => setConfirmKey(key)}
                        style={styles.remove}
                        testID={`saved-remove-${key}`}
                      >
                        <Text style={styles.removeText}>Remove</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })
            : null}
        </ScrollView>
      </View>

      {opened && openedRecipe ? (
        <View
          style={styles.overlay}
          accessibilityElementsHidden={cooking}
          importantForAccessibility={cooking ? 'no-hide-descendants' : 'auto'}
          testID="saved-detail-overlay"
        >
          <RecipeDetailScreen
            result={opened.result}
            selectedCount={0}
            onBack={closeDetail}
            onStartCooking={() => setCooking(true)}
            resumeStep={sessions.get(openedRecipe.id)?.currentStepIndex}
            whyText={`${SAVED_MATCH_NOTE} ${missingSummary(
              opened.result.missingCount,
            )}.`}
            allergenWarning={opened.allergenWarning}
            linksNeedNetwork
            matchContext="saved"
            save={{
              saved: saved.isSaved(openedRecipe),
              busy: saved.busy,
              error: saved.actionError,
              onToggle: () => saved.toggle(openedRecipe),
            }}
          />
        </View>
      ) : null}
      {opened && cooking ? (
        <View style={styles.overlay} testID="saved-cooking-overlay">
          <CookingFlowScreen
            result={opened.result}
            onExit={() => setCooking(false)}
            onFinished={finishCooking}
          />
        </View>
      ) : null}
    </View>
  );
}
