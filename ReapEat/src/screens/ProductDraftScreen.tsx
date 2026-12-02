/**
 * S04 Review Product Draft. One recognised product in the shared ProductDraftForm, the captured
 * photo above it. Prefilled ONLY with what recognition returned. Dates follow
 * src/domain/reviewDraft.ts: an ambiguous or keyword-less date is never typed silently, and Save
 * stays disabled until the user decided. Save calls the Inventory service with exactly ONE new
 * lot. Cancel and Back write nothing; unsaved edits ask first (ST07).
 * `ProductDraftView` is presentational so a development tool can drive the same hook.
 */
import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RecognizedProductDraft } from '../types';
import {
  buildIngredient,
  validateDraft,
  ProductDraft,
} from '../domain/productDraft';
import { DateChoice, kindLabel, typeQuestion } from '../domain/reviewDraft';
import { ReviewDraftController, useReviewDraft } from '../state/useReviewDraft';
import { InventoryService } from '../storage/InventoryService';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import PillButton from '../components/PillButton';
import ProductDraftForm from '../components/ProductDraftForm';
import { photoSource } from '../components/photoSource';
import type { AddProductService } from './AddProductScreen';

export interface ProductDraftScreenProps {
  recognized: RecognizedProductDraft;
  onSaved: () => void;
  /** Leave without saving (Inventory unchanged). */
  onCancel: () => void;
  service?: AddProductService;
}

export const REVIEW_SAVE_NEEDS =
  'Save needs a name, a quantity above 0, and a decision about the date we found.';

/** Writes exactly one new lot. Returns false when the form is not valid (nothing written). */
export async function saveReviewedProduct(
  service: AddProductService,
  form: ProductDraft,
): Promise<boolean> {
  const fields = buildIngredient(form);
  if (fields === null) {
    return false;
  }
  await service.add([service.createNew(fields)]);
  return true;
}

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
    photo: {
      width: '100%',
      height: 200,
      borderRadius: 16,
      backgroundColor: t.cardSurface,
      marginBottom: 8,
    },
    intro: { fontSize: 14, color: t.secondaryText, marginBottom: 12 },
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
      color: t.warningText,
      marginBottom: 4,
    },
    panelText: { fontSize: 15, color: t.warningText, marginVertical: 6 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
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
    chipsLabel: { fontSize: 14, color: t.secondaryText, marginTop: 6 },
    group: { marginTop: 8 },
    groupTitle: { fontSize: 15, fontWeight: '700', color: t.warningText },
    note: { fontSize: 14, color: t.secondaryText, marginBottom: 12 },
    saveError: { fontSize: 15, color: t.errorText, marginBottom: 12 },
    gap: { height: 12 },
    discardPanel: {
      marginBottom: 16,
      padding: 12,
      borderRadius: 12,
      backgroundColor: t.cardSurface,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    discardTitle: {
      fontFamily: serifFamily,
      fontSize: 17,
      fontWeight: '700',
      color: t.primaryText,
    },
    discardText: { fontSize: 15, color: t.primaryText, marginVertical: 6 },
  });

type Styles = ReturnType<typeof makeStyles>;

function Chip({
  label,
  selected,
  onPress,
  styles,
  testID,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  styles: Styles;
  testID: string;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipActive : null]}
      testID={testID}
    >
      <Text style={[styles.chipText, selected ? styles.chipTextActive : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

const CHOICES: Array<{ choice: DateChoice; label: string }> = [
  { choice: 'useby', label: 'Use by' },
  { choice: 'bestbefore', label: 'Best before' },
  { choice: 'discard', label: 'This is not an expiry date (discard)' },
];

const REASON_TEXT: Record<string, string> = {
  twoDigitYear:
    'The year has two digits, so the century is a reading, not a fact.',
  multipleReadings: 'The same digits can be read in more than one order.',
  multipleDates: 'More than one date was found.',
  noDay: 'The day is missing.',
  unreadable: 'The date is hard to read.',
};

export function ProductDraftView({
  recognized,
  review,
  saving,
  saveError,
  confirmDiscard,
  onKeepEditing,
  onDiscard,
  onSave,
  onBack,
}: {
  recognized: RecognizedProductDraft;
  review: ReviewDraftController;
  saving: boolean;
  saveError: string | null;
  confirmDiscard: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
  onSave: () => void;
  onBack: () => void;
}) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  const { state } = review;
  const dirty = review.dirty;
  const { errors } = validateDraft(state.form, dirty);
  const { date } = state;
  const question = typeQuestion(state);

  const nameChips =
    recognized.nameCandidates.length > 0 ? (
      <View testID="name-chips">
        <Text style={styles.chipsLabel}>Other names we read:</Text>
        <View style={styles.chips}>
          {recognized.nameCandidates.map((c, i) => (
            <Chip
              key={`${c.text}-${i}`}
              label={c.text}
              selected={state.form.name === c.text}
              onPress={() => review.pickName(c.text)}
              styles={styles}
              testID={`name-chip-${i}`}
            />
          ))}
        </View>
      </View>
    ) : null;

  const quantityChips =
    recognized.quantity === null && recognized.quantityCandidates.length > 0 ? (
      <View testID="quantity-chips">
        <Text style={styles.chipsLabel}>
          We read more than one quantity. Tap the right one:
        </Text>
        <View style={styles.chips}>
          {recognized.quantityCandidates.map((c, i) => (
            <Chip
              key={`${c.rawText}-${i}`}
              label={`${c.quantity} ${c.unit}`}
              selected={
                state.form.quantity === String(c.quantity) &&
                state.form.unit === c.unit
              }
              onPress={() => review.pickQuantity(c.quantity, c.unit)}
              styles={styles}
              testID={`qty-chip-${i}`}
            />
          ))}
        </View>
      </View>
    ) : null;

  const dateBlock =
    date.mode === 'none' ? null : (
      <View style={styles.panel} testID="date-review">
        {date.mode === 'ambiguous' ? (
          <View testID="date-ambiguous">
            <Text
              style={styles.panelTitle}
              accessibilityRole="header"
              maxFontSizeMultiplier={HEADING_MAX_SCALE}
            >
              We are not sure about the date
            </Text>
            <Text style={styles.panelText}>
              Expiry date stays empty until you choose. Tap the reading that is
              right, or type the date yourself.
            </Text>
            {date.groups.map((g, gi) => (
              <View key={`${g.rawText}-${gi}`} style={styles.group}>
                <Text style={styles.groupTitle} testID={`date-group-${gi}`}>
                  {`Printed: ${g.rawText} (${kindLabel(g.kind)})`}
                </Text>
                {g.candidates.length === 0 ? (
                  <Text style={styles.panelText}>
                    No full day could be read from this one.
                  </Text>
                ) : (
                  <View style={styles.chips}>
                    {g.candidates.map(c => (
                      <Chip
                        key={c.key}
                        label={c.label}
                        accessibilityLabel={`${c.label}, ${kindLabel(c.kind)}`}
                        selected={date.selectedKey === c.key}
                        onPress={() => review.pickDate(c.key)}
                        styles={styles}
                        testID={`date-chip-${c.key}`}
                      />
                    ))}
                  </View>
                )}
              </View>
            ))}
            {date.reasons.length > 0 ? (
              <Text style={styles.panelText}>
                {date.reasons.map(r => REASON_TEXT[r] ?? r).join(' ')}
              </Text>
            ) : null}
            <View style={styles.chips}>
              <Chip
                label="Type a date"
                selected={date.typedByUser}
                onPress={review.typeMyself}
                styles={styles}
                testID="type-a-date"
              />
              <Chip
                label="None of these (no date)"
                selected={
                  date.choice === 'discard' && date.selectedKey === null
                }
                onPress={review.discardAmbiguous}
                styles={styles}
                testID="no-date"
              />
            </View>
            {date.typedByUser ? (
              <Text style={styles.panelText} testID="type-date-note">
                Choose the date type and type the date in the form below.
              </Text>
            ) : null}
          </View>
        ) : null}

        {question ? (
          <View testID="date-type-question">
            <Text
              style={styles.panelTitle}
              accessibilityRole="header"
              maxFontSizeMultiplier={HEADING_MAX_SCALE}
            >
              {question}
            </Text>
            <View style={styles.chips}>
              {CHOICES.map(({ choice, label }) => (
                <Chip
                  key={choice}
                  label={label}
                  selected={date.choice === choice}
                  onPress={() => review.answerType(choice)}
                  styles={styles}
                  testID={`date-choice-${choice}`}
                />
              ))}
            </View>
          </View>
        ) : null}

        {date.choice === 'discard' ? (
          <Text style={styles.panelText} testID="date-discarded">
            No date will be saved with this product.
          </Text>
        ) : null}
        {!date.resolved ? (
          <Text style={styles.panelText} testID="date-undecided">
            Decide about the date before saving.
          </Text>
        ) : null}
      </View>
    );

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID="product-draft-screen"
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onBack}
          style={styles.back}
          testID="draft-back"
        >
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          style={styles.title}
        >
          Check the product
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {confirmDiscard ? (
          <View style={styles.discardPanel} testID="discard-panel">
            <Text
              style={styles.discardTitle}
              maxFontSizeMultiplier={HEADING_MAX_SCALE}
            >
              Discard this product?
            </Text>
            <Text style={styles.discardText}>
              Nothing has been saved. Your fridge stays as it is.
            </Text>
            <PillButton
              label="Keep editing"
              variant="secondary"
              compact
              onPress={onKeepEditing}
              testID="keep-editing"
            />
            <View style={styles.gap} />
            <PillButton
              label="Discard"
              variant="secondary"
              compact
              onPress={onDiscard}
              testID="discard"
            />
          </View>
        ) : null}

        <Image
          source={photoSource(recognized.photoUri)}
          style={styles.photo}
          resizeMode="contain"
          accessibilityLabel="Your photo of the package"
          testID="draft-photo"
        />
        <Text style={styles.intro}>
          We filled in only what we could read from your photos. Please check
          every field. A date or a photo never shows that food is safe to eat.
        </Text>

        <ProductDraftForm
          draft={state.form}
          onChange={review.setForm}
          errors={errors}
          uncertain={state.uncertain}
          afterName={nameChips}
          afterQuantity={quantityChips}
          beforeDates={dateBlock}
        />

        {!review.canSave ? (
          <Text style={styles.note} testID="save-needs">
            {REVIEW_SAVE_NEEDS}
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
          label={saving ? 'Saving…' : 'Save to fridge'}
          onPress={onSave}
          disabled={!review.canSave || saving}
          hint={review.canSave ? undefined : REVIEW_SAVE_NEEDS}
          testID="save-button"
        />
        <View style={styles.gap} />
        <PillButton
          label="Cancel"
          variant="secondary"
          onPress={onBack}
          testID="cancel-button"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export default function ProductDraftScreen({
  recognized,
  onSaved,
  onCancel,
  service = InventoryService,
}: ProductDraftScreenProps) {
  const review = useReviewDraft(recognized);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // A second tap while the first save runs must not create a second lot.
  const saveStarted = useRef(false);

  const requestLeave = () => {
    if (saving) {
      return;
    }
    if (review.dirty) {
      setConfirmDiscard(true);
    } else {
      onCancel();
    }
  };

  const save = async () => {
    if (saveStarted.current || !review.canSave) {
      return;
    }
    saveStarted.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const written = await saveReviewedProduct(service, review.state.form);
      if (!written) {
        saveStarted.current = false;
        setSaving(false);
        return;
      }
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

  return (
    <ProductDraftView
      recognized={recognized}
      review={review}
      saving={saving}
      saveError={saveError}
      confirmDiscard={confirmDiscard}
      onKeepEditing={() => setConfirmDiscard(false)}
      onDiscard={onCancel}
      onSave={save}
      onBack={requestLeave}
    />
  );
}
