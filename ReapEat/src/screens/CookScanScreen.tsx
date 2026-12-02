/**
 * Cook scan (S13 with the lot picker S14 and the date review): photograph a package you already
 * own, find your saved lot, and add it to the Selected_Ingredients (requirements 25 and 26).
 *
 * What it does, in order:
 *  1. `ScanFlow` (variant 'cook') captures the package photo and an optional date photo and
 *     recognises them. Permission is asked only because the user tapped "Scan a product" on the
 *     Cook tab, which mounted this screen.
 *  2. The recognised name (suggested name, or a chip the user taps) and the scanned date (only
 *     when the DateParser said `ok`, see cookScanQuery.ts) go to the ProductMatcher together
 *     with the saved lots read from `readInventory`.
 *  3. none: "No saved product matches". single: a proposal. multiple: a picker, nothing
 *     pre-selected. A lot only joins after a tap. If the scanned date differs from the stored
 *     one, the user first sees both dates; the stored lot is never edited.
 *  4. Confirming calls `onSelect(lot.id)` once, then the Scan_Result (PhotoGhostOverlay) shows
 *     the stored name and date. "Done" returns to the Cook list.
 *
 * THIS MODULE NEVER WRITES TO THE INVENTORY (R25.6). Its only storage access is the read
 * method `allIngredients`, which is the default of `readInventory`. It cannot create, update,
 * remove or deduct a lot. "Add it" only hands the recognised draft to the caller (`onAddIt`);
 * the caller opens the existing Add review (S04), which is a different module. Selecting is the
 * caller's `onSelect`, so this file has no write call of any kind.
 */
import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ingredient, RecognizedProductDraft } from '../types';
import { CameraAccess } from '../integrations/camera/cameraAccess';
import { RecognitionAdapter } from '../integrations/recognition';
import { InventoryService } from '../storage/InventoryService';
import { getUsableDate } from '../domain/nearDate';
import { nameOptionsOf, scannedDateOf } from '../domain/cookScanQuery';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import DateReviewSheet from '../components/DateReviewSheet';
import LotPickerSheet from '../components/LotPickerSheet';
import PhotoGhostOverlay from '../components/PhotoGhostOverlay';
import PillButton from '../components/PillButton';
import ScanMatchProposalView from '../components/ScanMatchProposalView';
import ScanFlow from './ScanFlow';
import { CookScanMatch, useCookScanMatch } from '../state/useCookScanMatch';

export interface CookScanScreenProps {
  now: Date;
  /** Adds the lot to the Selected_Ingredients. The caller's selection must be idempotent. */
  onSelect: (lotId: string) => void;
  /** "Done" after a confirmed lot: back to the Cook list. */
  onDone: (lotId: string) => void;
  /** Back, or "Choose from my list": back to the Cook list with nothing added. */
  onExit: () => void;
  /** "Add it": open the existing Add review with the recognised draft. */
  onAddIt: (draft: RecognizedProductDraft) => void;
  /** READ ONLY. Defaults to the saved lots. Tests inject an in-memory list. */
  readInventory?: () => Promise<Ingredient[]>;
  camera?: CameraAccess;
  recognition?: RecognitionAdapter;
}

const readSavedLots = (): Promise<Ingredient[]> =>
  InventoryService.allIngredients();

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
    panel: {
      padding: 16,
      borderRadius: 12,
      backgroundColor: t.cardSurface,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    panelTitle: {
      fontFamily: serifFamily,
      fontSize: 20,
      fontWeight: '700',
      color: t.headingText,
      marginBottom: 8,
    },
    panelText: { fontSize: 16, color: t.primaryText, marginBottom: 12 },
    centre: { alignItems: 'center', paddingVertical: 24 },
    gap: { height: 12 },
    chipsBox: { marginTop: 16 },
    chipsLabel: { fontSize: 14, color: t.secondaryText, marginBottom: 6 },
    chips: { flexDirection: 'row', flexWrap: 'wrap' },
    chip: {
      minHeight: 44,
      borderRadius: 22,
      borderWidth: 2,
      borderColor: t.secondaryText,
      paddingHorizontal: 14,
      justifyContent: 'center',
      marginRight: 8,
      marginBottom: 8,
    },
    chipActive: {
      backgroundColor: t.tabActiveBackground,
      borderColor: t.tabActiveBackground,
    },
    chipText: { fontSize: 15, color: t.primaryText },
    chipTextActive: { fontWeight: '700', color: t.tabActive },
    resultNote: {
      fontSize: 14,
      color: t.secondaryText,
      marginTop: 12,
      marginBottom: 12,
    },
  });

export function CookScanResultView({
  match,
  now,
  onDone,
  onExit,
  onAddIt,
}: {
  match: CookScanMatch;
  now: Date;
  onDone: (lotId: string) => void;
  onExit: () => void;
  onAddIt: (draft: RecognizedProductDraft) => void;
}) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  const { view, draft, name, pickedId } = match;

  const options = draft ? nameOptionsOf(draft) : [];
  const confirmed = view.kind === 'confirmed';
  const lastResult = view.kind === 'result' ? view.result : null;
  const showChips =
    options.length > 0 &&
    ['result', 'noName', 'declined', 'readError'].includes(view.kind);

  const manualButtons = (
    <>
      <PillButton
        label="Choose from my list"
        variant="secondary"
        onPress={onExit}
        testID="scan-choose-list"
      />
      {draft ? (
        <>
          <View style={styles.gap} />
          <PillButton
            label="Add it"
            variant="secondary"
            hint="Opens the Add product review. Nothing is saved until you save there."
            onPress={() => onAddIt(name ? { ...draft, name } : draft)}
            testID="scan-add-it"
          />
        </>
      ) : null}
    </>
  );

  let body: React.ReactNode = null;
  if (view.kind === 'matching') {
    body = (
      <View style={styles.centre} testID="scan-matching">
        <ActivityIndicator size="large" color={tokens.primaryAction} />
        <Text style={styles.panelText}>Looking in your saved products…</Text>
      </View>
    );
  } else if (view.kind === 'readError') {
    body = (
      <View style={styles.panel} testID="scan-read-error">
        <Text
          style={styles.panelTitle}
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
        >
          Your saved products could not be read
        </Text>
        <Text style={styles.panelText}>
          Nothing was changed. You can try again or choose from your list.
        </Text>
        <PillButton
          label="Try again"
          onPress={() => draft && name && match.search(draft, name)}
          testID="scan-read-retry"
        />
        <View style={styles.gap} />
        <PillButton
          label="Choose from my list"
          variant="secondary"
          onPress={onExit}
          testID="scan-choose-list"
        />
      </View>
    );
  } else if (view.kind === 'noName') {
    body = (
      <View style={styles.panel} testID="scan-no-name">
        <Text
          style={styles.panelTitle}
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
        >
          No product name was read
        </Text>
        <Text style={styles.panelText}>
          {options.length > 0
            ? 'Tap one of the lines below if it is the name, or choose from your list.'
            : 'The photo had text, but no line looked like a product name. You can choose from your list.'}
        </Text>
        {manualButtons}
      </View>
    );
  } else if (view.kind === 'declined') {
    body = (
      <View style={styles.panel} testID="scan-declined">
        <Text
          style={styles.panelTitle}
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
        >
          Nothing was selected
        </Text>
        <Text style={styles.panelText}>
          You can tap another name below, choose from your list, or add it as a
          new product.
        </Text>
        {manualButtons}
      </View>
    );
  } else if (view.kind === 'differs' && draft) {
    const scanned = scannedDateOf(draft);
    const stored = getUsableDate(view.lot);
    body =
      scanned && stored ? (
        <DateReviewSheet
          scannedDate={scanned}
          storedDate={stored}
          onConfirm={() => match.confirmLot(view.lot)}
          onCancel={() => match.decline()}
        />
      ) : null;
  } else if (view.kind === 'confirmed' && draft) {
    body = (
      <View testID="scan-result">
        <PhotoGhostOverlay photoUri={draft.photoUri} lot={view.lot} now={now} />
        <Text style={styles.resultNote} testID="scan-result-note">
          Added to your selection for cooking. Your fridge was not changed.
        </Text>
        <PillButton
          label="Done"
          onPress={() => onDone(view.lot.id)}
          testID="scan-done"
        />
      </View>
    );
  } else if (lastResult) {
    if (lastResult.status === 'none') {
      body = (
        <View style={styles.panel} testID="scan-none">
          <Text
            style={styles.panelTitle}
            accessibilityRole="header"
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            No saved product matches
          </Text>
          <Text style={styles.panelText}>
            {`We looked for "${
              name ?? ''
            }" in your saved products. Nothing was added or changed.`}
          </Text>
          {manualButtons}
        </View>
      );
    } else if (lastResult.status === 'single') {
      const { candidate, dateStatus, isExpiredUseBy: expired } = lastResult;
      body = (
        <ScanMatchProposalView
          lot={candidate}
          dateStatus={dateStatus}
          isExpiredUseBy={expired}
          now={now}
          onYes={() => match.chooseLot(candidate, dateStatus === 'differs')}
          onNo={() => (expired ? onExit() : match.decline())}
        />
      );
    } else {
      const { candidates } = lastResult;
      body = (
        <LotPickerSheet
          candidates={candidates}
          pickedId={pickedId}
          now={now}
          onPick={match.pick}
          onConfirm={() => {
            const c = candidates.find(x => x.lot.id === pickedId);
            if (c && !c.isExpiredUseBy) {
              match.chooseLot(c.lot, c.dateStatus === 'differs');
            }
          }}
          onCancel={onExit}
        />
      );
    }
  }

  return (
    <View style={styles.screen} testID="cook-scan-screen">
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onExit}
          style={styles.back}
          testID="cook-scan-back"
        >
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          style={styles.title}
        >
          {confirmed ? 'Your product' : 'Scan a product'}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {body}
        {showChips ? (
          <View style={styles.chipsBox} testID="name-chips">
            <Text style={styles.chipsLabel}>
              Names read from the photo. Tap another one to search again.
            </Text>
            <View style={styles.chips}>
              {options.map(option => {
                const active = option === name;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityLabel={`Search for ${option}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      if (draft && !active) {
                        match.search(draft, option);
                      }
                    }}
                    style={[styles.chip, active ? styles.chipActive : null]}
                    testID={`name-chip-${option}`}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active ? styles.chipTextActive : null,
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

export default function CookScanScreen({
  now,
  onSelect,
  onDone,
  onExit,
  onAddIt,
  readInventory = readSavedLots,
  camera,
  recognition,
}: CookScanScreenProps) {
  const match = useCookScanMatch({ now, onSelect, readInventory });
  if (match.view.kind === 'scan') {
    return (
      <ScanFlow
        variant="cook"
        camera={camera}
        recognition={recognition}
        onRecognised={match.recognised}
        onExit={onExit}
      />
    );
  }
  return (
    <CookScanResultView
      match={match}
      now={now}
      onDone={onDone}
      onExit={onExit}
      onAddIt={onAddIt}
    />
  );
}
