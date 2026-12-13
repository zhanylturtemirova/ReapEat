/**
 * Add Product (S03). One product per save. The manual form needs no camera and no permission.
 * "Scan with camera" opens the scan flow (ScanFlow, then S04); the camera permission is asked
 * only when the user taps it (R1.5, R21.1). Nothing is written until Save; Cancel and Back
 * leave the Inventory unchanged (R21.6). Presentational props make it testable: the
 * caller decides what happens after a save or a cancel.
 */
import React, { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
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
import {
  buildIngredient,
  emptyDraft,
  isDirty,
  ProductDraft,
  validateDraft,
} from '../domain/productDraft';
import { InventoryService } from '../storage/InventoryService';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import PillButton from '../components/PillButton';
import ProductDraftForm from '../components/ProductDraftForm';
import ProductDraftScreen from './ProductDraftScreen';
import ScanFlow from './ScanFlow';
import { useScanCaptureOwnership } from '../state/useScanCaptureOwnership';

export interface AddProductService {
  createNew(partial: Omit<Ingredient, 'id'>): Ingredient;
  add(ingredients: Ingredient[]): Promise<void>;
}

export interface AddProductScreenProps {
  onSaved: () => void;
  onCancel: () => void;
  service?: AddProductService;
  /** Tests inject these; the app uses the real camera access and native recognition. */
  camera?: CameraAccess;
  recognition?: RecognitionAdapter;
}

type Mode = 'form' | 'scan' | 'review';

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
    content: { paddingHorizontal: 16, paddingBottom: 24 },
    panel: {
      marginBottom: 16,
      padding: 12,
      borderRadius: 12,
      backgroundColor: t.warningBackground,
      borderWidth: 1,
      borderColor: t.datePillNearBackground,
    },
    panelTitle: {
      fontFamily: serifFamily,
      fontSize: 17,
      fontWeight: '700',
      color: t.primaryText,
    },
    panelText: { fontSize: 15, color: t.primaryText, marginVertical: 6 },
    panelGap: { height: 8 },
    note: { fontSize: 14, color: t.secondaryText, marginBottom: 12 },
    scanBox: { marginBottom: 16 },
    scanNote: { fontSize: 14, color: t.secondaryText, marginTop: 8 },
    saveError: { fontSize: 15, color: t.errorText, marginBottom: 12 },
    gap: { height: 12 },
  });

export const SAVE_NEEDS_TEXT =
  'Save needs a name, a quantity above 0, and a real date when the type is Use by or Best before.';

export default function AddProductScreen({
  onSaved,
  onCancel,
  service = InventoryService,
  camera,
  recognition,
}: AddProductScreenProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('form');
  const [recognized, setRecognized] = useState<RecognizedProductDraft | null>(
    null,
  );
  // SEC-02A: the review screen shows the scanned label photo; it is released when this screen goes away
  // (save, cancel, discard, back) or the draft is replaced. The saved product never keeps the photo.
  useScanCaptureOwnership(recognized?.photoUri);
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // A second tap while the first save runs must not create a second lot.
  const saveStarted = useRef(false);

  const dirty = isDirty(draft);
  const { errors, canSave } = validateDraft(draft, dirty);

  const requestLeave = () => {
    if (saving) {
      return;
    }
    if (dirty) {
      setConfirmDiscard(true);
    } else {
      onCancel();
    }
  };

  const save = async () => {
    if (saveStarted.current) {
      return;
    }
    const fields = buildIngredient(draft);
    if (fields === null) {
      return;
    }
    saveStarted.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      await service.add([service.createNew(fields)]);
    } catch (e) {
      saveStarted.current = false;
      setSaving(false);
      setSaveError(
        `The product was not saved. Nothing was changed.${
          e instanceof Error ? ` (${e.message})` : ''
        }`,
      );
      return;
    }
    onSaved();
  };

  // The camera is opened only by the Scan button below (R1.5, R21.1). Nothing on this
  // screen asks for a permission before that tap.
  if (mode === 'scan') {
    return (
      <ScanFlow
        camera={camera}
        recognition={recognition}
        onRecognised={d => {
          setRecognized(d);
          setMode('review');
        }}
        onExit={() => setMode('form')}
      />
    );
  }
  if (mode === 'review' && recognized) {
    return (
      <ProductDraftScreen
        recognized={recognized}
        service={service}
        onSaved={onSaved}
        onCancel={onCancel}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID="add-product-screen"
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={requestLeave}
          style={styles.back}
          testID="add-back"
        >
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          style={styles.title}
        >
          Add product
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {confirmDiscard ? (
          <View style={styles.panel} testID="discard-panel">
            <Text
              style={styles.panelTitle}
              maxFontSizeMultiplier={HEADING_MAX_SCALE}
            >
              Discard this product?
            </Text>
            <Text style={styles.panelText}>
              Nothing has been saved. Your fridge stays as it is.
            </Text>
            <PillButton
              label="Keep editing"
              variant="secondary"
              compact
              onPress={() => setConfirmDiscard(false)}
              testID="keep-editing"
            />
            <View style={styles.panelGap} />
            <PillButton
              label="Discard"
              variant="secondary"
              compact
              onPress={onCancel}
              testID="discard"
            />
          </View>
        ) : null}

        <View style={styles.scanBox}>
          <PillButton
            label="Scan with camera"
            variant="secondary"
            hint="Photograph a package. You check everything before it is saved."
            onPress={() => setMode('scan')}
            disabled={saving}
            testID="scan-button"
          />
          <Text style={styles.scanNote}>
            Or enter the product by hand below. No camera access is needed.
          </Text>
        </View>

        <ProductDraftForm draft={draft} onChange={setDraft} errors={errors} />

        {!canSave ? (
          <Text style={styles.note} testID="save-needs">
            {SAVE_NEEDS_TEXT}
          </Text>
        ) : null}
        {saveError ? (
          <Text
            style={styles.saveError}
            accessibilityLiveRegion="polite"
            testID="save-error"
          >
            {saveError}
          </Text>
        ) : null}

        <PillButton
          label={saving ? 'Saving…' : 'Save'}
          onPress={save}
          disabled={!canSave || saving}
          hint={canSave ? undefined : SAVE_NEEDS_TEXT}
          testID="save-button"
        />
        <View style={styles.gap} />
        <PillButton
          label="Cancel"
          variant="secondary"
          onPress={requestLeave}
          testID="cancel-button"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
