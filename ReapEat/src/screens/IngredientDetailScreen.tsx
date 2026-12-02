/**
 * Ingredient Detail (S05): edit or remove one saved lot (requirement 3, 22). The form is the
 * shared ProductDraftForm, prefilled with the saved values. Save updates the SAME id through
 * InventoryService.update; Remove asks first, then calls InventoryService.remove. Nothing is
 * written on Back or Cancel. No recognition parts, no camera. The sample fridge never opens it.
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
import { Ingredient } from '../types';
import {
  buildEditedIngredient,
  draftFromIngredient,
  draftsDiffer,
  ProductDraft,
  validateDraft,
} from '../domain/productDraft';
import { passedNote } from '../domain/nearDate';
import { InventoryService } from '../storage/InventoryService';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import PillButton from '../components/PillButton';
import ProductDraftForm from '../components/ProductDraftForm';
import { SAVE_NEEDS_TEXT } from './AddProductScreen';

export interface IngredientEditService {
  update(ingredient: Ingredient): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface IngredientDetailScreenProps {
  /** The saved lot as loaded from storage. Never a sample lot. */
  ingredient: Ingredient;
  now: Date;
  onSaved: () => void;
  onRemoved: () => void;
  onCancel: () => void;
  service?: IngredientEditService;
}

export const SAVE_FAILED_TEXT =
  'The changes were not saved. Nothing was changed.';
export const REMOVE_FAILED_TEXT =
  'The product was not removed. Nothing was changed.';
export const SAVED_DATE_PASSED_NOTE = 'The saved date has passed.';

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
    dateNote: {
      fontSize: 14,
      color: t.warningText,
      backgroundColor: t.warningBackground,
      borderRadius: 10,
      padding: 8,
      marginBottom: 12,
    },
    error: { fontSize: 15, color: t.errorText, marginBottom: 12 },
    gap: { height: 12 },
    removeBox: { marginTop: 24 },
  });

export default function IngredientDetailScreen({
  ingredient,
  now,
  onSaved,
  onRemoved,
  onCancel,
  service = InventoryService,
}: IngredientDetailScreenProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  const initial = useMemo(() => draftFromIngredient(ingredient), [ingredient]);
  const [draft, setDraft] = useState<ProductDraft>(initial);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // A second tap while the first write runs must not write twice.
  const started = useRef(false);

  const dirty = draftsDiffer(draft, initial);
  const { errors, canSave } = validateDraft(draft, true);
  const datePassed = passedNote(ingredient, now) !== null;
  const note = passedNote(ingredient, now);

  const requestLeave = () => {
    if (busy) {
      return;
    }
    if (dirty) {
      setConfirmRemove(false);
      setConfirmDiscard(true);
    } else {
      onCancel();
    }
  };

  const save = async () => {
    if (started.current || !dirty) {
      return;
    }
    const edited = buildEditedIngredient(ingredient, draft);
    if (edited === null) {
      return;
    }
    started.current = true;
    setBusy('save');
    setProblem(null);
    try {
      await service.update(edited);
    } catch {
      started.current = false;
      setBusy(null);
      setProblem(SAVE_FAILED_TEXT);
      return;
    }
    onSaved();
  };

  const remove = async () => {
    if (started.current) {
      return;
    }
    started.current = true;
    setBusy('remove');
    setProblem(null);
    try {
      await service.remove(ingredient.id);
    } catch {
      started.current = false;
      setBusy(null);
      setConfirmRemove(false);
      setProblem(REMOVE_FAILED_TEXT);
      return;
    }
    onRemoved();
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID="ingredient-detail-screen"
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={requestLeave}
          style={styles.back}
          testID="detail-back"
        >
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          style={styles.title}
          numberOfLines={2}
        >
          Edit product
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        testID="detail-scroll"
      >
        {confirmDiscard ? (
          <View style={styles.panel} testID="discard-panel">
            <Text
              style={styles.panelTitle}
              maxFontSizeMultiplier={HEADING_MAX_SCALE}
            >
              Discard your changes?
            </Text>
            <Text style={styles.panelText}>
              Nothing has been saved. The product stays as it was.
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

        {confirmRemove ? (
          <View style={styles.panel} testID="remove-panel">
            <Text
              style={styles.panelTitle}
              maxFontSizeMultiplier={HEADING_MAX_SCALE}
            >
              {`Remove ${ingredient.name} from your fridge? This cannot be undone.`}
            </Text>
            <Text style={styles.panelText}>
              The product disappears from your fridge. Recipes you cooked are
              not affected, and no other product is changed.
            </Text>
            <PillButton
              label="Cancel"
              variant="secondary"
              compact
              onPress={() => setConfirmRemove(false)}
              disabled={busy === 'remove'}
              testID="remove-cancel"
            />
            <View style={styles.panelGap} />
            <PillButton
              label={busy === 'remove' ? 'Removing…' : 'Remove'}
              variant="secondary"
              compact
              onPress={remove}
              disabled={busy === 'remove'}
              testID="remove-confirm"
            />
          </View>
        ) : null}

        {datePassed && note ? (
          <Text style={styles.dateNote} testID="saved-date-note">
            {`${SAVED_DATE_PASSED_NOTE} ${note} If the date was entered wrongly, correct it below.`}
          </Text>
        ) : null}

        <ProductDraftForm draft={draft} onChange={setDraft} errors={errors} />

        {!canSave ? (
          <Text style={styles.note} testID="save-needs">
            {SAVE_NEEDS_TEXT}
          </Text>
        ) : null}
        <Text style={styles.note}>
          To have none left, use Remove. The quantity must stay above 0.
        </Text>
        {problem ? (
          <Text
            style={styles.error}
            accessibilityLiveRegion="polite"
            testID="detail-error"
          >
            {problem}
          </Text>
        ) : null}

        <PillButton
          label={busy === 'save' ? 'Saving…' : 'Save'}
          onPress={save}
          disabled={!canSave || !dirty || busy !== null}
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
        <View style={styles.removeBox}>
          <PillButton
            label="Remove product"
            variant="secondary"
            hint={`Asks before removing ${ingredient.name}`}
            onPress={() => {
              setConfirmDiscard(false);
              setConfirmRemove(true);
            }}
            disabled={busy !== null}
            testID="remove-button"
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
