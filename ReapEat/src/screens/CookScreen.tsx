/**
 * Cook tab (S06 root, requirements 24 and 27): pick saved lots, set the limit N for
 * missing ingredients, then open the recipe results (S07). Selecting and searching never
 * write to the Inventory.
 */
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DEFAULT_USER_PREFERENCES,
  Ingredient,
  RecognizedProductDraft,
} from '../types';
import { useFridge } from '../state/useFridge';
import { isCookSelectable, useCookSelection } from '../state/useCookSelection';
import { isExpiredUseBy, USE_BY_PASSED_NOTE } from '../domain/nearDate';
import { UserPreferencesStore } from '../storage/UserPreferencesStore';
import { InventoryService } from '../storage/InventoryService';
import {
  COOK_WITH_GONE_TEXT,
  isCookableLot,
} from '../domain/cookWith';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import CookLotCard from '../components/CookLotCard';
import Ghost from '../components/Ghost';
import PillButton from '../components/PillButton';
import { STRICT_LABEL, thresholdLabel } from '../domain/thresholdLabel';
import AddProductScreen from './AddProductScreen';
import CookingDoneScreen from './CookingDoneScreen';
import CookScanScreen from './CookScanScreen';
import ProductDraftScreen from './ProductDraftScreen';
import RecipeResultsScreen from './RecipeResultsScreen';
import { RecipeProviderAdapter } from '../integrations/recipes/RecipeProviderAdapter';
import type { RootTabParamList } from '../navigation/types';

export const MIN_THRESHOLD_N = 0;
export const MAX_THRESHOLD_N = 10;
export { STRICT_LABEL, thresholdLabel };

/** Debug recipe source names (type only; the module itself is loaded under `__DEV__`). */
type DevSourceName = 'themealdb' | 'local' | 'batch';
interface DevSourceModule {
  readDevRecipeSource: () => Promise<DevSourceName>;
  adapterFor: (source: DevSourceName) => RecipeProviderAdapter | undefined;
}

/** Everything S07 needs, frozen when the user taps "Find recipes". */
interface SearchRequest {
  lots: Ingredient[];
  inventory: Ingredient[];
  thresholdN: number;
  pantryEnabled: boolean;
  allergyFilter: string[];
  now: Date;
  /** "Cook with this": every shown recipe must use these products. */
  mustUseNames?: string[];
  /** Debug only: the recipe source chosen when the user tapped. Undefined = the normal TheMealDB source. */
  adapter?: RecipeProviderAdapter;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
    title: {
      fontFamily: serifFamily,
      fontSize: 30,
      fontWeight: '700',
      color: t.headingText,
      marginBottom: 4,
    },
    intro: { fontSize: 15, color: t.secondaryText, marginBottom: 12 },
    groupTitle: {
      fontFamily: serifFamily,
      fontSize: 20,
      fontWeight: '700',
      color: t.headingText,
      marginTop: 16,
      marginBottom: 6,
    },
    groupNote: { fontSize: 14, color: t.secondaryText, marginBottom: 8 },
    cardGap: { height: 10 },
    scanBox: { marginBottom: 12 },
    cookWithBox: {
      padding: 12,
      borderRadius: 12,
      backgroundColor: t.warningBackground,
      borderColor: t.datePillNearBackground,
      borderWidth: 1,
      marginBottom: 12,
    },
    cookWithText: { fontSize: 14, color: t.warningText },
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
    stepper: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 16,
      padding: 12,
      marginTop: 8,
    },
    stepperLabel: {
      fontFamily: serifFamily,
      fontSize: 16,
      fontWeight: '700',
      color: t.primaryText,
      marginBottom: 8,
    },
    stepperRow: { flexDirection: 'row', alignItems: 'center' },
    stepButton: {
      width: 48,
      height: 48,
      borderRadius: 24,
      borderWidth: 2,
      borderColor: t.primaryAction,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepButtonOff: { borderColor: t.separator, borderStyle: 'dashed' },
    stepSign: { fontSize: 26, color: t.primaryText },
    stepSignOff: { color: t.secondaryText },
    stepValue: { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
    stepNumber: {
      fontFamily: serifFamily,
      fontSize: 26,
      fontWeight: '700',
      color: t.primaryText,
    },
    stepText: { fontSize: 14, color: t.primaryText, textAlign: 'center' },
    problem: { fontSize: 13, color: t.errorText, marginTop: 6 },
    findBox: { marginTop: 20 },
    findHint: {
      fontSize: 14,
      color: t.secondaryText,
      textAlign: 'center',
      marginTop: 8,
    },
    devButton: { marginTop: 20 },
    close: { padding: 16 },
  });

interface StepButtonProps {
  sign: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
  styles: ReturnType<typeof makeStyles>;
}

function StepButton({
  sign,
  label,
  disabled,
  onPress,
  testID,
  styles,
}: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.stepButton, disabled ? styles.stepButtonOff : null]}
      testID={testID}
    >
      <Text
        style={[styles.stepSign, disabled ? styles.stepSignOff : null]}
        importantForAccessibility="no"
        allowFontScaling={false}
      >
        {sign}
      </Text>
    </Pressable>
  );
}

export default function CookScreen({
  navigation,
  route,
}: BottomTabScreenProps<RootTabParamList, 'Cook'>) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  const fridge = useFridge();
  const { refresh, now } = fridge;

  // Only real saved lots with stock left. The sample fridge never reaches this tab.
  const lots = useMemo(
    () => fridge.items.filter(i => !i.isSample && i.quantity > 0),
    [fridge.items],
  );
  const selectableLots = useMemo(
    () => lots.filter(l => isCookSelectable(l, now)),
    [lots, now],
  );
  const expiredLots = useMemo(
    () => lots.filter(l => isExpiredUseBy(l, now)),
    [lots, now],
  );
  const selection = useCookSelection(lots, now);
  const { clear: clearSel, add: addSel } = selection;

  const [n, setN] = useState(DEFAULT_USER_PREFERENCES.thresholdN);
  const [nLoaded, setNLoaded] = useState(false);
  const [nProblem, setNProblem] = useState(false);
  const [request, setRequest] = useState<SearchRequest | null>(null);
  // "Cook with this": the lot the scenario started from. While it stays selected, the search
  // shows only recipes that use it. A note explains a lot that is gone.
  const cookWithParam = route.params?.cookWithLotId;
  const [cookWithId, setCookWithId] = useState<string | null>(null);
  const [cookWithChecked, setCookWithChecked] = useState<string | null>(null);
  const [cookWithNote, setCookWithNote] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // Cook scan (S13): 'scan' shows the scan screens, 'add' shows the existing Add review (S04)
  // for a product the scan did not find. One modal, so two modals are never stacked.
  const [scanMode, setScanMode] = useState<
    'off' | 'scan' | { add: RecognizedProductDraft }
  >('off');
  const [devOpen, setDevOpen] = useState(false);
  // Developer-only recipe source (DATA-05 pilot). Both requires sit inside `__DEV__` conditionals,
  // so a production bundle contains neither the switch nor the pilot recipes, and the Release app
  // keeps the default TheMealDB source.
  const [devSource, setDevSource] = useState<DevSourceName>('themealdb');
  // The stored choice is read ASYNCHRONOUSLY after launch (DevRecipeSourceBox). Until it is known (read, or
  // chosen by the user) a tap on "Find recipes" waits for the stored value, so it can never fall back to
  // TheMealDB when a local source was chosen earlier (DATA-08).
  const devSourceModule: DevSourceModule | null = __DEV__
    ? (require('../dev/devRecipeSource') as DevSourceModule)
    : null;
  const devSourceKnown = useRef(false);
  const devSourceNow = useRef<DevSourceName>('themealdb');
  const changeDevSource = useCallback((next: DevSourceName) => {
    devSourceKnown.current = true;
    devSourceNow.current = next;
    setDevSource(next);
  }, []);
  const [donePreview, setDonePreview] = useState(false);
  const [cookingLineOpen, setCookingLineOpen] = useState(false);
  const [shoppingCallOpen, setShoppingCallOpen] = useState(false);
  const mounted = useRef(true);

  // "Cook with this" arrives as a lot id. Read the fridge again first (the Fridge may be newer than
  // this tab), then select exactly that lot. A new arrival replaces the earlier selection.
  useEffect(() => {
    if (!cookWithParam) {
      return;
    }
    refresh().then(() => {
      if (mounted.current) {
        setCookWithChecked(cookWithParam);
      }
    });
  }, [cookWithParam, refresh]);
  useEffect(() => {
    if (!cookWithParam || cookWithChecked !== cookWithParam) {
      return;
    }
    if (fridge.status !== 'ready') {
      return;
    }
    const lot = lots.find(l => l.id === cookWithParam);
    if (isCookableLot(lot, now)) {
      clearSel();
      addSel(lot.id);
      setCookWithId(lot.id);
      setCookWithNote(null);
    } else {
      setCookWithId(null);
      setCookWithNote(COOK_WITH_GONE_TEXT);
    }
    setCookWithChecked(null);
    navigation.setParams({ cookWithLotId: undefined });
  }, [
    cookWithParam,
    cookWithChecked,
    fridge.status,
    lots,
    now,
    clearSel,
    addSel,
    navigation,
  ]);
  // The scenario ends when the user takes the starting lot out of the selection.
  const cookWithLot = cookWithId
    ? lots.find(l => l.id === cookWithId) ?? null
    : null;
  const cookWithActive =
    cookWithLot !== null && selection.isSelected(cookWithLot.id);

  useEffect(() => {
    mounted.current = true;
    UserPreferencesStore.get().then(prefs => {
      if (mounted.current) {
        setN(prefs.thresholdN);
        setNLoaded(true);
      }
    });
    return () => {
      mounted.current = false;
    };
  }, []);

  const changeN = useCallback((next: number) => {
    const clamped = Math.min(MAX_THRESHOLD_N, Math.max(MIN_THRESHOLD_N, next));
    setN(clamped);
    setNProblem(false);
    UserPreferencesStore.update({ thresholdN: clamped }).catch(() => {
      if (mounted.current) {
        setNProblem(true);
      }
    });
  }, []);

  // Reload when the tab is shown again (not on first focus: the hook loads on mount).
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refresh();
      }
    });
    return () => sub.remove();
  }, [refresh]);

  const selectedCount = selection.selectedIds.length;
  const openResults = useCallback(async () => {
    // Read the preferences again so a change made elsewhere is used (R5.6).
    const prefs = await UserPreferencesStore.get();
    if (!mounted.current) {
      return;
    }
    const chosen = lots.filter(l => selection.isSelected(l.id));
    if (chosen.length === 0) {
      return;
    }
    // Debug: freeze the recipe source with the rest of the request (see the note at `devSourceKnown`).
    let adapter: RecipeProviderAdapter | undefined;
    if (devSourceModule !== null) {
      let source = devSourceNow.current;
      if (!devSourceKnown.current) {
        const stored = await devSourceModule.readDevRecipeSource();
        // A choice made while waiting wins over the stored value.
        source = devSourceKnown.current ? devSourceNow.current : stored;
      }
      adapter = devSourceModule.adapterFor(source);
      if (!mounted.current) {
        return;
      }
    }
    if (cookWithActive && cookWithLot) {
      // "Cook with this": check the product and its date again, against the stored fridge and
      // today's date, before searching. A used-up lot or an expired Use by lot ends the scenario.
      let fresh: Ingredient[];
      try {
        fresh = await InventoryService.allIngredients();
      } catch {
        fresh = [];
      }
      if (!mounted.current) {
        return;
      }
      const clock = new Date();
      const saved = fresh.filter(i => !i.isSample && i.quantity > 0);
      const startLot = saved.find(i => i.id === cookWithLot.id);
      if (!isCookableLot(startLot, clock)) {
        selection.remove(cookWithLot.id);
        setCookWithId(null);
        setCookWithNote(COOK_WITH_GONE_TEXT);
        refresh();
        return;
      }
      const stillChosen = chosen
        .map(l => saved.find(i => i.id === l.id))
        .filter((l): l is Ingredient => isCookableLot(l, clock));
      setCookWithNote(null);
      setRequest({
        lots: stillChosen,
        inventory: saved,
        thresholdN: n,
        pantryEnabled: prefs.pantryEnabled,
        allergyFilter: prefs.allergyFilter,
        now: clock,
        mustUseNames: [startLot.name],
        adapter,
      });
      return;
    }
    setRequest({
      lots: chosen,
      inventory: fridge.items,
      thresholdN: n,
      pantryEnabled: prefs.pantryEnabled,
      allergyFilter: prefs.allergyFilter,
      now,
      adapter,
    });
  }, [
    lots,
    selection,
    fridge.items,
    n,
    now,
    cookWithActive,
    cookWithLot,
    refresh,
    devSourceModule,
  ]);

  // After a recorded cooking: close the results, clear the selection, reload and show the Fridge.
  const { clear: clearSelection } = selection;
  const handleCookingFinished = useCallback(() => {
    setRequest(null);
    clearSelection();
    setCookWithId(null);
    refresh();
    navigation.navigate('Fridge');
  }, [clearSelection, refresh, navigation]);

  const handleSaved = useCallback(() => {
    setAdding(false);
    refresh();
  }, [refresh]);

  // A product saved through "Add it" is NOT selected for cooking (requirement 25.5 only offers
  // the separate Add flow). It appears in the list and the user taps it.
  const handleScanAddSaved = useCallback(() => {
    setScanMode('off');
    refresh();
  }, [refresh]);
  const closeScan = useCallback(() => setScanMode('off'), []);

  // Developer-only tool for the Vision feasibility test (task 0.4). The `require` sits inside an
  // `__DEV__` conditional: Metro folds it to `false` in a production bundle, so the screen is not
  // in a Release bundle (a require behind only a runtime state would still be bundled). In a
  // development build it is loaded lazily, so the camera module is not touched until it opens.
  const Feasibility: React.ComponentType | null = __DEV__
    ? devOpen
      ? (require('./FeasibilityVisionScreen').default as React.ComponentType)
      : null
    : null;

  // Cooking Line demo (Debug only): the `require` sits inside an `__DEV__` conditional, so it is
  // loaded only when opened and a production bundle does not contain it.
  const CookingLine: React.ComponentType<{ onClose: () => void }> | null =
    __DEV__
      ? cookingLineOpen
        ? require('../dev/CookingLineScreen').default
        : null
      : null;

  // Shopping Call simulation (Debug only), same rule as above.
  const ShoppingCall: React.ComponentType<{ onClose: () => void }> | null =
    __DEV__
      ? shoppingCallOpen
        ? require('../dev/ShoppingCallScreen').default
        : null
      : null;

  const DevSourceBox: React.ComponentType<{
    source: DevSourceName;
    onChange: (s: DevSourceName) => void;
  }> | null = __DEV__ ? require('../dev/DevRecipeSourceBox').default : null;
  const ready = fridge.status === 'ready';
  const empty = ready && lots.length === 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
      testID="cook-screen"
    >
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={HEADING_MAX_SCALE}
        style={styles.title}
      >
        Cook
      </Text>

      {fridge.status === 'loading' ? (
        <View style={styles.center} testID="cook-loading">
          <ActivityIndicator color={tokens.primaryAction} />
          <Text style={styles.centerText}>Opening your fridge…</Text>
        </View>
      ) : null}

      {fridge.status === 'error' ? (
        <View style={styles.center} testID="cook-error">
          <Text
            style={styles.centerTitle}
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            Your fridge did not open
          </Text>
          <Text style={styles.centerText}>
            The phone storage could not be read. Nothing was changed.
            {fridge.error ? ` (${fridge.error})` : ''}
          </Text>
          <View style={styles.actions}>
            <PillButton label="Try again" onPress={fridge.retry} />
          </View>
        </View>
      ) : null}

      {empty ? (
        <View style={styles.center} testID="cook-empty">
          <Ghost variant="normal" size={64} testID="cook-empty-ghost" />
          <Text
            style={styles.centerTitle}
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            Nothing to cook with yet
          </Text>
          <Text style={styles.centerText}>
            No recipes can be matched because your fridge has no products. Add a
            product first.
          </Text>
          <View style={styles.actions}>
            <PillButton
              label="Add a product"
              onPress={() => setAdding(true)}
              testID="cook-add"
            />
          </View>
        </View>
      ) : null}

      {ready && !empty ? (
        <>
          <Text style={styles.intro}>
            Tap the products you want to cook with. Choosing a product does not
            change your fridge.
          </Text>

          {cookWithActive && cookWithLot ? (
            <View style={styles.cookWithBox} testID="cook-with-note">
              <Text style={styles.cookWithText}>
                {`Cooking with ${cookWithLot.name} from your fridge. Only recipes that use it are shown. Add other products or change the limit below, then tap Find recipes.`}
              </Text>
            </View>
          ) : null}
          {cookWithNote ? (
            <View style={styles.cookWithBox} testID="cook-with-gone">
              <Text style={styles.cookWithText}>{cookWithNote}</Text>
            </View>
          ) : null}

          <View style={styles.scanBox}>
            <PillButton
              label="Scan a product"
              variant="secondary"
              hint="Photograph a package you already have. It only selects your saved product."
              onPress={() => setScanMode('scan')}
              testID="cook-scan-button"
            />
          </View>

          {selectableLots.length > 0 ? (
            <Text
              style={styles.groupNote}
              testID="selected-count"
              accessibilityLiveRegion="polite"
            >
              {selectedCount === 0
                ? 'No product selected'
                : `${selectedCount} selected`}
            </Text>
          ) : null}
          {selectableLots.map(lot => (
            <View key={lot.id}>
              <CookLotCard
                lot={lot}
                now={now}
                selectable
                selected={selection.isSelected(lot.id)}
                onToggle={selection.toggle}
              />
              <View style={styles.cardGap} />
            </View>
          ))}

          {expiredLots.length > 0 ? (
            <View testID="expired-group">
              <Text
                accessibilityRole="header"
                maxFontSizeMultiplier={HEADING_MAX_SCALE}
                style={styles.groupTitle}
              >
                {USE_BY_PASSED_NOTE}
              </Text>
              <Text style={styles.groupNote}>
                These products cannot be selected for cooking.
              </Text>
              {expiredLots.map(lot => (
                <View key={lot.id}>
                  <CookLotCard
                    lot={lot}
                    now={now}
                    selectable={false}
                    selected={false}
                  />
                  <View style={styles.cardGap} />
                </View>
              ))}
            </View>
          ) : null}
        </>
      ) : null}

      {ready ? (
        <View style={styles.stepper} testID="threshold-stepper">
          <Text
            style={styles.stepperLabel}
            accessibilityRole="header"
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            Missing ingredients allowed
          </Text>
          <View style={styles.stepperRow}>
            <StepButton
              sign="−"
              label={`Allow fewer missing ingredients, now ${n}`}
              disabled={!nLoaded || n <= MIN_THRESHOLD_N}
              onPress={() => changeN(n - 1)}
              testID="n-minus"
              styles={styles}
            />
            <View
              style={styles.stepValue}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={`Missing ingredients allowed: ${n}`}
              accessibilityValue={{
                min: MIN_THRESHOLD_N,
                max: MAX_THRESHOLD_N,
                now: n,
                text: thresholdLabel(n),
              }}
              accessibilityActions={[
                { name: 'increment' },
                { name: 'decrement' },
              ]}
              onAccessibilityAction={e => {
                if (!nLoaded) {
                  return;
                }
                changeN(
                  e.nativeEvent.actionName === 'increment' ? n + 1 : n - 1,
                );
              }}
            >
              <Text style={styles.stepNumber} testID="n-value">
                {n}
              </Text>
              <Text style={styles.stepText} testID="n-label">
                {thresholdLabel(n)}
              </Text>
            </View>
            <StepButton
              sign="+"
              label={`Allow more missing ingredients, now ${n}`}
              disabled={!nLoaded || n >= MAX_THRESHOLD_N}
              onPress={() => changeN(n + 1)}
              testID="n-plus"
              styles={styles}
            />
          </View>
          {nProblem ? (
            <Text style={styles.problem} testID="n-problem">
              This setting could not be saved. It will go back to the old value
              when you reopen the app.
            </Text>
          ) : null}
        </View>
      ) : null}

      {ready && !empty ? (
        <View style={styles.findBox}>
          <PillButton
            label="Find recipes"
            disabled={selectedCount === 0}
            hint={
              selectedCount === 0
                ? 'Select at least one product first'
                : undefined
            }
            onPress={openResults}
            testID="find-recipes"
          />
          {selectedCount === 0 ? (
            <Text style={styles.findHint} testID="find-hint">
              Select at least one product to find recipes.
            </Text>
          ) : null}
        </View>
      ) : null}

      {__DEV__ ? (
        <View style={styles.devButton}>
          {DevSourceBox ? (
            <DevSourceBox source={devSource} onChange={changeDevSource} />
          ) : null}
          <View style={styles.cardGap} />
          <PillButton
            label="Developer: Vision camera test"
            variant="secondary"
            onPress={() => setDevOpen(true)}
            testID="dev-vision-test"
          />
          <View style={styles.cardGap} />
          {/* Preview only: no deduction, no selection change, no Inventory call. */}
          <PillButton
            label="Developer: preview the cooking-done animation"
            variant="secondary"
            onPress={() => setDonePreview(true)}
            testID="dev-done-preview"
          />
          <View style={styles.cardGap} />
          <PillButton
            label="Developer: Cooking Line demo (voice)"
            variant="secondary"
            onPress={() => setCookingLineOpen(true)}
            testID="dev-cooking-line"
          />
          <View style={styles.cardGap} />
          <PillButton
            label="Developer: Shopping Call (simulation)"
            variant="secondary"
            onPress={() => setShoppingCallOpen(true)}
            testID="dev-shopping-call"
          />
        </View>
      ) : null}
      {__DEV__ ? (
        <Modal
          visible={donePreview}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setDonePreview(false)}
        >
          {donePreview ? (
            <CookingDoneScreen onDone={() => setDonePreview(false)} />
          ) : null}
        </Modal>
      ) : null}
      {__DEV__ ? (
        <Modal
          visible={cookingLineOpen}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setCookingLineOpen(false)}
        >
          {CookingLine ? (
            <CookingLine onClose={() => setCookingLineOpen(false)} />
          ) : null}
        </Modal>
      ) : null}
      {__DEV__ ? (
        <Modal
          visible={shoppingCallOpen}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setShoppingCallOpen(false)}
        >
          {ShoppingCall ? (
            <ShoppingCall onClose={() => setShoppingCallOpen(false)} />
          ) : null}
        </Modal>
      ) : null}
      {__DEV__ ? (
        <Modal visible={devOpen} animationType="slide">
          {Feasibility ? <Feasibility /> : null}
          <View style={styles.close}>
            <PillButton label="Close" onPress={() => setDevOpen(false)} />
          </View>
        </Modal>
      ) : null}
      <Modal
        visible={request !== null}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setRequest(null)}
      >
        {request ? (
          <RecipeResultsScreen
            selectedLots={request.lots}
            inventory={request.inventory}
            thresholdN={request.thresholdN}
            pantryEnabled={request.pantryEnabled}
            allergyFilter={request.allergyFilter}
            now={request.now}
            mustUseNames={request.mustUseNames}
            onClose={() => setRequest(null)}
            onCookingFinished={handleCookingFinished}
            adapter={request.adapter}
          />
        ) : null}
      </Modal>
      <Modal
        visible={scanMode !== 'off'}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={closeScan}
      >
        {scanMode === 'scan' ? (
          <CookScanScreen
            now={now}
            onSelect={selection.add}
            onDone={closeScan}
            onExit={closeScan}
            onAddIt={draft => setScanMode({ add: draft })}
          />
        ) : scanMode !== 'off' ? (
          <ProductDraftScreen
            recognized={scanMode.add}
            onSaved={handleScanAddSaved}
            onCancel={closeScan}
          />
        ) : null}
      </Modal>
      <Modal
        visible={adding}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setAdding(false)}
      >
        <AddProductScreen
          onSaved={handleSaved}
          onCancel={() => setAdding(false)}
        />
      </Modal>
    </ScrollView>
  );
}
