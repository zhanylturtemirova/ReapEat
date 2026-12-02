/**
 * Shared form for one product: name, quantity, unit, date type, Expiry_Date and the
 * optional Manufacture_Date. Controlled: the screen owns the draft and the validation
 * (src/domain/productDraft.ts). Used by Add Product now; S04 and S05 reuse it.
 * Dates are typed as day, month and year, so no date picker package is needed.
 */
import React, { ReactNode, useMemo } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateType } from '../types';
import { DateParts, DraftErrors, ProductDraft } from '../domain/productDraft';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';

export interface ProductDraftFormProps {
  draft: ProductDraft;
  onChange: (next: ProductDraft) => void;
  errors: DraftErrors;
  /** S04 only: fields recognition was unsure about get a "Check this" marker (advisory). */
  uncertain?: { name?: boolean; quantity?: boolean };
  /** S04 only: slots for suggestion chips and the date question. */
  afterName?: ReactNode;
  afterQuantity?: ReactNode;
  beforeDates?: ReactNode;
}

const DATE_TYPES: Array<{ type: DateType; label: string }> = [
  { type: 'useby', label: 'Use by' },
  { type: 'bestbefore', label: 'Best before' },
  { type: 'unknown', label: 'Unknown' },
];

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    group: { marginBottom: 16 },
    label: {
      fontFamily: serifFamily,
      fontSize: 16,
      fontWeight: '700',
      color: t.headingText,
      marginBottom: 6,
    },
    help: { fontSize: 14, color: t.secondaryText, marginBottom: 6 },
    input: {
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: t.secondaryText,
      backgroundColor: t.inputBackground,
      color: t.inputText,
      fontSize: 17,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    inputError: { borderColor: t.errorText },
    error: { fontSize: 14, color: t.errorText, marginTop: 6 },
    row: { flexDirection: 'row' },
    rowGap: { width: 12 },
    grow: { flex: 1 },
    growYear: { flex: 1.4 },
    segments: { flexDirection: 'row', flexWrap: 'wrap', marginRight: -8 },
    segment: {
      minHeight: 48,
      borderRadius: 24,
      borderWidth: 2,
      borderColor: t.secondaryText,
      paddingHorizontal: 16,
      justifyContent: 'center',
      marginRight: 8,
      marginBottom: 8,
    },
    segmentActive: {
      backgroundColor: t.tabActiveBackground,
      borderColor: t.tabActiveBackground,
    },
    segmentText: { fontSize: 16, color: t.primaryText },
    segmentTextActive: {
      fontWeight: '700',
      color: t.tabActive,
    },
    labelRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
    checkBadge: {
      marginLeft: 8,
      marginBottom: 6,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 10,
      backgroundColor: t.warningBackground,
      borderWidth: 1,
      borderColor: t.datePillNearBackground,
    },
    checkBadgeText: { fontSize: 13, fontWeight: '700', color: t.warningText },
    smallLabel: { fontSize: 14, color: t.secondaryText, marginBottom: 4 },
  });

type Styles = ReturnType<typeof makeStyles>;

interface DateFieldsProps {
  idPrefix: string;
  title: string;
  value: DateParts;
  onChange: (next: DateParts) => void;
  error?: string;
  styles: Styles;
  placeholderColor: string;
  help?: string;
}

function DateFields({
  idPrefix,
  title,
  value,
  onChange,
  error,
  styles,
  placeholderColor,
  help,
}: DateFieldsProps) {
  const inputStyle = [styles.input, error ? styles.inputError : null];
  return (
    <View style={styles.group} testID={`${idPrefix}-group`}>
      <Text style={styles.label} accessibilityRole="header">
        {title}
      </Text>
      {help ? <Text style={styles.help}>{help}</Text> : null}
      <View style={styles.row}>
        <View style={styles.grow}>
          <Text style={styles.smallLabel}>Day</Text>
          <TextInput
            style={inputStyle}
            value={value.day}
            onChangeText={day => onChange({ ...value, day })}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="DD"
            placeholderTextColor={placeholderColor}
            accessibilityLabel={`${title}, day`}
            testID={`${idPrefix}-day`}
          />
        </View>
        <View style={styles.rowGap} />
        <View style={styles.grow}>
          <Text style={styles.smallLabel}>Month</Text>
          <TextInput
            style={inputStyle}
            value={value.month}
            onChangeText={month => onChange({ ...value, month })}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="MM"
            placeholderTextColor={placeholderColor}
            accessibilityLabel={`${title}, month`}
            testID={`${idPrefix}-month`}
          />
        </View>
        <View style={styles.rowGap} />
        <View style={styles.growYear}>
          <Text style={styles.smallLabel}>Year</Text>
          <TextInput
            style={inputStyle}
            value={value.year}
            onChangeText={year => onChange({ ...value, year })}
            keyboardType="number-pad"
            maxLength={4}
            placeholder="YYYY"
            placeholderTextColor={placeholderColor}
            accessibilityLabel={`${title}, year`}
            testID={`${idPrefix}-year`}
          />
        </View>
      </View>
      {error ? (
        <Text
          style={styles.error}
          accessibilityLiveRegion="polite"
          testID={`${idPrefix}-error`}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function CheckThis({ styles, id }: { styles: Styles; id: string }) {
  return (
    <View style={styles.checkBadge} testID={id}>
      <Text style={styles.checkBadgeText}>Check this</Text>
    </View>
  );
}

export default function ProductDraftForm({
  draft,
  onChange,
  errors,
  uncertain,
  afterName,
  afterQuantity,
  beforeDates,
}: ProductDraftFormProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const set = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) =>
    onChange({ ...draft, [key]: value });

  return (
    <View testID="product-draft-form">
      <View style={styles.group}>
        <View style={styles.labelRow}>
          <Text style={styles.label} maxFontSizeMultiplier={HEADING_MAX_SCALE}>
            Name
          </Text>
          {uncertain?.name ? (
            <CheckThis styles={styles} id="check-name" />
          ) : null}
        </View>
        <TextInput
          style={[styles.input, errors.name ? styles.inputError : null]}
          value={draft.name}
          onChangeText={v => set('name', v)}
          placeholder="For example: Milk"
          placeholderTextColor={tokens.inputPlaceholder}
          autoCapitalize="sentences"
          returnKeyType="next"
          accessibilityLabel="Name"
          testID="draft-name"
        />
        {errors.name ? (
          <Text style={styles.error} testID="draft-name-error">
            {errors.name}
          </Text>
        ) : null}
        {afterName}
      </View>

      <View style={styles.row}>
        <View style={styles.grow}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Quantity</Text>
            {uncertain?.quantity ? (
              <CheckThis styles={styles} id="check-quantity" />
            ) : null}
          </View>
          <TextInput
            style={[styles.input, errors.quantity ? styles.inputError : null]}
            value={draft.quantity}
            onChangeText={v => set('quantity', v)}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={tokens.inputPlaceholder}
            accessibilityLabel="Quantity"
            testID="draft-quantity"
          />
        </View>
        <View style={styles.rowGap} />
        <View style={styles.grow}>
          <Text style={styles.label}>Unit</Text>
          <TextInput
            style={styles.input}
            value={draft.unit}
            onChangeText={v => set('unit', v)}
            autoCapitalize="none"
            placeholder="g, ml, pcs"
            placeholderTextColor={tokens.inputPlaceholder}
            accessibilityLabel="Unit, optional"
            testID="draft-unit"
          />
        </View>
      </View>
      <View style={styles.group}>
        {errors.quantity ? (
          <Text style={styles.error} testID="draft-quantity-error">
            {errors.quantity}
          </Text>
        ) : null}
        {afterQuantity}
      </View>

      {beforeDates}

      <View style={styles.group}>
        <Text style={styles.label} accessibilityRole="header">
          Date type
        </Text>
        <View style={styles.segments}>
          {DATE_TYPES.map(({ type, label }) => {
            const selected = draft.dateType === type;
            return (
              <Pressable
                key={type}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                onPress={() => set('dateType', type)}
                style={[styles.segment, selected ? styles.segmentActive : null]}
                testID={`draft-datetype-${type}`}
              >
                <Text
                  style={[
                    styles.segmentText,
                    selected ? styles.segmentTextActive : null,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {draft.dateType !== 'unknown' ? (
        <DateFields
          idPrefix="draft-expiry"
          title="Expiry date"
          value={draft.expiry}
          onChange={expiry => set('expiry', expiry)}
          error={errors.expiry}
          styles={styles}
          placeholderColor={tokens.inputPlaceholder}
          help="The date printed on the package."
        />
      ) : null}

      <DateFields
        idPrefix="draft-manufacture"
        title="Manufacture date (optional)"
        value={draft.manufacture}
        onChange={manufacture => set('manufacture', manufacture)}
        error={errors.manufacture}
        styles={styles}
        placeholderColor={tokens.inputPlaceholder}
        help="The production date. It does not set an expiry."
      />
    </View>
  );
}
