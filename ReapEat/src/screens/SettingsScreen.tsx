/**
 * "Allergens and settings" (S12), first version: allergens, pantry rule, follow-the-iPhone switch.
 * The light/dark choice itself lives in the Fridge header toggle (FridgeHeaderControls).
 *
 * Every control saves at once through UserPreferencesStore (no Save button). The UI changes
 * first; when a save fails the value stays on screen and a note says it will go back to the
 * old value when the app is reopened (same wording as the Cook N stepper).
 *
 * Not built here: cooking defaults (time, servings are deferred), the unknown-composition row,
 * the ghost beside the version. There is no real settings icon art, so the entry on the Fridge
 * is a text button.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_USER_PREFERENCES } from '../types';
import {
  addCustomAllergen,
  ALLERGY_HONESTY_TEXT,
  ALLERGY_LIMIT_TEXT,
  CUSTOM_ALLERGEN_ERROR_TEXT,
  CustomAllergenError,
  customAllergens,
  EU_ALLERGENS,
  isAllergenSelected,
  removeAllergen,
  toggleAllergen,
} from '../domain/allergens';
import { PANTRY_STAPLE_NAMES } from '../domain/ingredientName';
import { UserPreferencesStore } from '../storage/UserPreferencesStore';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';

export const SETTINGS_SAVE_PROBLEM_TEXT =
  'This setting could not be saved. It will go back to the old value when you reopen the app.';
export const FOLLOW_SYSTEM_LABEL =
  "Follow my iPhone's light or dark setting";
export const APPEARANCE_EXPLANATION =
  'To choose light or dark by hand, use the sun or moon button at the top of the Fridge. That turns this switch off.';
export const PANTRY_LABEL =
  'Assume salt, pepper, oil, sugar and water are always at home';

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingBottom: 8,
    },
    back: {
      minHeight: 48,
      minWidth: 48,
      justifyContent: 'center',
      paddingRight: 12,
    },
    backText: { fontSize: 17, color: t.primaryText },
    title: {
      flex: 1,
      fontFamily: serifFamily,
      fontSize: 26,
      fontWeight: '700',
      color: t.headingText,
    },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
    section: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 16,
      padding: 14,
      marginTop: 14,
    },
    sectionTitle: {
      fontFamily: serifFamily,
      fontSize: 20,
      fontWeight: '700',
      color: t.headingText,
      marginBottom: 6,
    },
    body: { fontSize: 15, color: t.primaryText, marginBottom: 8 },
    note: { fontSize: 14, color: t.secondaryText, marginTop: 6 },
    honesty: {
      padding: 10,
      borderRadius: 12,
      backgroundColor: t.warningBackground,
      borderWidth: 1,
      borderColor: t.datePillNearBackground,
      marginBottom: 10,
    },
    honestyText: { fontSize: 14, color: t.warningText, marginBottom: 4 },
    chipRow: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 2,
      borderColor: t.separator,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginBottom: 8,
    },
    chipRowOn: { backgroundColor: t.primaryAction, borderColor: t.primaryAction },
    chipMark: { width: 24, fontSize: 17, color: t.primaryActionText },
    chipBody: { flex: 1 },
    chipText: { flexShrink: 1, fontSize: 16, color: t.primaryText },
    chipTextOn: { color: t.primaryActionText, fontWeight: '700' },
    chipState: { fontSize: 14, color: t.secondaryText },
    chipStateOn: { color: t.primaryActionText },
    customTitle: {
      fontFamily: serifFamily,
      fontSize: 16,
      fontWeight: '700',
      color: t.primaryText,
      marginTop: 8,
      marginBottom: 6,
    },
    inputRow: { flexDirection: 'row', alignItems: 'center' },
    input: {
      flex: 1,
      minHeight: 48,
      borderWidth: 1,
      borderColor: t.inputBorder,
      borderRadius: 12,
      paddingHorizontal: 12,
      backgroundColor: t.inputBackground,
      color: t.inputText,
      fontSize: 16,
    },
    addButton: {
      minHeight: 48,
      minWidth: 64,
      marginLeft: 8,
      borderRadius: 24,
      borderWidth: 2,
      borderColor: t.primaryAction,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 14,
    },
    addButtonText: { fontSize: 16, fontWeight: '700', color: t.primaryText },
    inputError: { fontSize: 14, color: t.errorText, marginTop: 6 },
    problem: { fontSize: 14, color: t.errorText, marginTop: 10 },
    pantryRow: { flexDirection: 'row', alignItems: 'center' },
    pantryLabel: { flex: 1, fontSize: 16, color: t.primaryText, marginRight: 12 },
    pantryState: { fontSize: 14, color: t.secondaryText, marginTop: 6 },
    center: { alignItems: 'center', paddingVertical: 32 },
  });

export default function SettingsScreen({
  onClose,
  initialSection,
}: {
  onClose: () => void;
  /**
   * 'allergens': after the allergens section is laid out, scroll to it once (onLayout y of the
   * section, which is a direct child of the scroll content). If no layout arrives the screen
   * simply stays at the top.
   */
  initialSection?: 'allergens';
}) {
  const { tokens, appearance, isDark, setAppearance } = useTheme();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrolledToSection = useRef(false);
  const onAllergensLayout = useCallback(
    (e: LayoutChangeEvent) => {
      if (initialSection === 'allergens' && !scrolledToSection.current) {
        scrolledToSection.current = true;
        scrollRef.current?.scrollTo({
          y: Math.max(0, e.nativeEvent.layout.y - 8),
          animated: false,
        });
      }
    },
    [initialSection],
  );
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();

  const [loaded, setLoaded] = useState(false);
  const [allergyFilter, setAllergyFilter] = useState<string[]>(
    DEFAULT_USER_PREFERENCES.allergyFilter,
  );
  const [pantryEnabled, setPantryEnabled] = useState(
    DEFAULT_USER_PREFERENCES.pantryEnabled,
  );
  const [problem, setProblem] = useState(false);
  const [customText, setCustomText] = useState('');
  const [customError, setCustomError] = useState<CustomAllergenError | null>(
    null,
  );
  const mounted = useRef(true);
  // Saves run one after the other: update() reads and then writes the whole blob.
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    mounted.current = true;
    UserPreferencesStore.get().then(prefs => {
      if (mounted.current) {
        setAllergyFilter(prefs.allergyFilter);
        setPantryEnabled(prefs.pantryEnabled);
        setLoaded(true);
      }
    });
    return () => {
      mounted.current = false;
    };
  }, []);

  const save = useCallback(
    (patch: { allergyFilter?: string[]; pantryEnabled?: boolean }) => {
      setProblem(false);
      queue.current = queue.current
        .then(() => UserPreferencesStore.update(patch))
        .then(
          () => undefined,
          () => {
            if (mounted.current) {
              setProblem(true);
            }
          },
        );
    },
    [],
  );

  // On: follow the iPhone ('system'). Off: keep the mode that is showing now, explicitly.
  const changeFollowSystem = useCallback(
    (follow: boolean) => {
      setProblem(false);
      setAppearance(follow ? 'system' : isDark ? 'dark' : 'light').catch(() => {
        if (mounted.current) {
          setProblem(true);
        }
      });
    },
    [setAppearance, isDark],
  );

  const changeFilter = useCallback(
    (next: string[]) => {
      setAllergyFilter(next);
      save({ allergyFilter: next });
    },
    [save],
  );

  const addCustom = useCallback(() => {
    const result = addCustomAllergen(allergyFilter, customText);
    if (!result.ok) {
      setCustomError(result.error);
      return;
    }
    setCustomError(null);
    setCustomText('');
    changeFilter(result.filter);
  }, [allergyFilter, customText, changeFilter]);

  const changePantry = useCallback(
    (value: boolean) => {
      setPantryEnabled(value);
      save({ pantryEnabled: value });
    },
    [save],
  );

  const custom = customAllergens(allergyFilter);

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID="settings-screen"
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onClose}
          style={styles.back}
          testID="settings-back"
        >
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          style={styles.title}
        >
          Allergens and settings
        </Text>
      </View>
      <ScrollView
        ref={scrollRef}
        testID="settings-scroll"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {problem ? (
          <Text
            style={styles.problem}
            accessibilityLiveRegion="polite"
            testID="settings-problem"
          >
            {SETTINGS_SAVE_PROBLEM_TEXT}
          </Text>
        ) : null}

        <View
          style={styles.section}
          testID="settings-allergens"
          onLayout={onAllergensLayout}
        >
          <Text
            style={styles.sectionTitle}
            accessibilityRole="header"
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            Allergens
          </Text>
          <View style={styles.honesty}>
            <Text style={styles.honestyText} testID="allergy-honesty">
              {ALLERGY_HONESTY_TEXT}
            </Text>
            <Text style={styles.honestyText} testID="allergy-limit">
              {ALLERGY_LIMIT_TEXT}
            </Text>
          </View>
          <Text style={styles.body}>
            Choose the allergens to exclude. The filter is never loosened by the
            app. Only you can change it.
          </Text>
          {!loaded ? (
            <View style={styles.center} testID="settings-loading">
              <ActivityIndicator color={tokens.primaryAction} />
              <Text style={styles.note}>Loading your settings…</Text>
            </View>
          ) : (
            <>
              {EU_ALLERGENS.map(a => {
                const on = isAllergenSelected(allergyFilter, a.key);
                return (
                  <Pressable
                    key={a.key}
                    accessibilityRole="checkbox"
                    accessibilityLabel={a.label}
                    accessibilityState={{ checked: on }}
                    onPress={() => changeFilter(toggleAllergen(allergyFilter, a.key))}
                    style={[styles.chipRow, on ? styles.chipRowOn : null]}
                    testID={`allergen-${a.key.replace(/ /g, '-')}`}
                  >
                    <Text
                      style={styles.chipMark}
                      importantForAccessibility="no"
                    >
                      {on ? '✓' : ''}
                    </Text>
                    <View style={styles.chipBody}>
                      <Text
                        style={[styles.chipText, on ? styles.chipTextOn : null]}
                        importantForAccessibility="no"
                      >
                        {a.label}
                      </Text>
                      <Text
                        style={[
                          styles.chipState,
                          on ? styles.chipStateOn : null,
                        ]}
                        importantForAccessibility="no"
                      >
                        {on ? 'Excluded' : 'Not excluded'}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}

              <Text
                style={styles.customTitle}
                accessibilityRole="header"
                maxFontSizeMultiplier={HEADING_MAX_SCALE}
              >
                Another allergen
              </Text>
              {custom.map(c => (
                <View key={c} style={styles.chipRow}>
                  <View style={styles.chipBody}>
                    <Text style={styles.chipText}>{c}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${c}`}
                    onPress={() => changeFilter(removeAllergen(allergyFilter, c))}
                    style={styles.addButton}
                    testID={`custom-remove-${c.replace(/ /g, '-')}`}
                  >
                    <Text style={styles.addButtonText}>Remove</Text>
                  </Pressable>
                </View>
              ))}
              <View style={styles.inputRow}>
                <TextInput
                  value={customText}
                  onChangeText={t => {
                    setCustomText(t);
                    setCustomError(null);
                  }}
                  onSubmitEditing={addCustom}
                  placeholder="Type an allergen name"
                  placeholderTextColor={tokens.inputPlaceholder}
                  accessibilityLabel="Another allergen name"
                  returnKeyType="done"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                  testID="custom-allergen-input"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add allergen"
                  onPress={addCustom}
                  style={styles.addButton}
                  testID="custom-allergen-add"
                >
                  <Text style={styles.addButtonText}>Add</Text>
                </Pressable>
              </View>
              {customError ? (
                <Text style={styles.inputError} testID="custom-allergen-error">
                  {CUSTOM_ALLERGEN_ERROR_TEXT[customError]}
                </Text>
              ) : null}
            </>
          )}
        </View>

        <View style={styles.section} testID="settings-pantry">
          <Text
            style={styles.sectionTitle}
            accessibilityRole="header"
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            Pantry staples
          </Text>
          <View style={styles.pantryRow}>
            <Text style={styles.pantryLabel}>{PANTRY_LABEL}</Text>
            <Switch
              value={pantryEnabled}
              disabled={!loaded}
              onValueChange={changePantry}
              accessibilityLabel={PANTRY_LABEL}
              trackColor={{ true: tokens.primaryAction, false: tokens.separator }}
              testID="pantry-switch"
            />
          </View>
          <Text style={styles.pantryState} testID="pantry-state">
            {pantryEnabled
              ? 'On: staples are not counted as missing.'
              : 'Off: staples are counted like any other ingredient.'}
          </Text>
          <Text style={styles.note} testID="pantry-list">
            {`Counted as staples: ${PANTRY_STAPLE_NAMES.join(', ')}. This list is a proposal and may change.`}
          </Text>
        </View>

        <View style={styles.section} testID="settings-appearance">
          <Text
            style={styles.sectionTitle}
            accessibilityRole="header"
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            Light or dark
          </Text>
          <View style={styles.pantryRow}>
            <Text style={styles.pantryLabel}>{FOLLOW_SYSTEM_LABEL}</Text>
            <Switch
              value={appearance === 'system'}
              onValueChange={changeFollowSystem}
              accessibilityLabel={FOLLOW_SYSTEM_LABEL}
              trackColor={{ true: tokens.primaryAction, false: tokens.separator }}
              testID="follow-system-switch"
            />
          </View>
          <Text style={styles.note}>{APPEARANCE_EXPLANATION}</Text>
        </View>

        <View style={styles.section} testID="settings-data">
          <Text
            style={styles.sectionTitle}
            accessibilityRole="header"
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            About your data
          </Text>
          <Text style={styles.body}>
            Your fridge and these settings stay on this phone. A recipe search
            sends the names of the products you selected to the recipe source.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
