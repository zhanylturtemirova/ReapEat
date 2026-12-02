/**
 * S10 Confirm Usage (task 21.1, R10). The ONLY place where stock changes after cooking.
 * It proposes, the user edits, and nothing is written until "Confirm and update fridge".
 *
 * - The inventory is read when the screen opens, so proposals use current quantities.
 * - Prefill rules live in src/domain/usageProposal.ts (only comparable units, otherwise empty).
 * - One fresh cooking-session uuid per opening; one deduct call carries exactly the listed
 *   changes. A second tap is ignored while the call runs. A repeated confirm of the same
 *   session ends as "Already recorded" (DuplicateCookingSessionError) and changes nothing.
 * - InsufficientStockError and any other failure leave the fridge unchanged and say so.
 * - Rows that reach 0 stay in the database with quantity 0 (no delete); existing screens hide them.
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
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { v4 as uuidv4 } from 'uuid';
import {
  DuplicateCookingSessionError,
  Ingredient,
  InsufficientStockError,
  RecipeMatchResult,
} from '../types';
import { InventoryService } from '../storage/InventoryService';
import { dateLabel, formatQuantity } from '../domain/nearDate';
import {
  ALREADY_RECORDED_TEXT,
  BACK_TO_FRIDGE_LABEL,
  CONFIRM_LABEL,
  CONFIRM_SUMMARY_TEXT,
  ENTER_AMOUNT_TEXT,
  INSUFFICIENT_STOCK_TEXT,
  KEEP_UNCHANGED_LABEL,
  LOAD_FAILED_TEXT,
  NO_CHANGES_TEXT,
  PANTRY_USAGE_NOTE,
  QUANTITY_NOT_VERIFIED_TEXT,
  SAVE_FAILED_TEXT,
  STOCK_SHORT_NOTE,
} from '../domain/cookingText';
import {
  UsageLine,
  buildUsageLines,
  buildUsagePlan,
  changeSummaryText,
  initialAmountTexts,
  initialChecked,
} from '../domain/usageProposal';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import PillButton from '../components/PillButton';

export interface ConfirmUsageScreenProps {
  result: RecipeMatchResult;
  /** Back to the cooking steps. Changes nothing. */
  onBack: () => void;
  /** "Keep fridge unchanged". Changes nothing. */
  onKeepUnchanged: () => void;
  /** The deduction was applied. */
  onRecorded: () => void;
  /** Leaves after "Already recorded". */
  onDone: () => void;
}

type Phase = 'loading' | 'loadError' | 'ready';
type Outcome = 'none' | 'insufficient' | 'saveFailed' | 'already';

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingBottom: 4,
    },
    back: {
      minWidth: 48,
      minHeight: 48,
      paddingHorizontal: 12,
      justifyContent: 'center',
    },
    backText: { fontSize: 16, color: t.primaryText, fontWeight: '700' },
    title: {
      paddingHorizontal: 20,
      paddingBottom: 8,
      fontFamily: serifFamily,
      fontSize: 26,
      fontWeight: '700',
      color: t.headingText,
    },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
    summaryText: { fontSize: 16, color: t.primaryText, marginBottom: 12 },
    card: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 14,
      padding: 12,
      marginBottom: 10,
    },
    checkRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
    box: {
      width: 28,
      height: 28,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: t.primaryAction,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },
    boxOn: { backgroundColor: t.primaryAction },
    boxMark: { fontSize: 18, color: t.primaryActionText, fontWeight: '700' },
    lineTexts: { flex: 1 },
    lineName: { fontSize: 18, fontWeight: '700', color: t.primaryText },
    lineMeasure: { fontSize: 14, color: t.secondaryText },
    note: { fontSize: 14, color: t.primaryText, marginTop: 4 },
    needAmount: {
      fontSize: 14,
      fontWeight: '700',
      color: t.warningText,
      marginTop: 4,
    },
    lotBox: {
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: t.separator,
    },
    lotLabel: { fontSize: 14, color: t.primaryText },
    inputRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
    inputUsed: { fontSize: 15, color: t.primaryText, marginRight: 8 },
    input: {
      minWidth: 90,
      minHeight: 48,
      borderWidth: 1,
      borderRadius: 10,
      borderColor: t.inputBorder,
      backgroundColor: t.inputBackground,
      color: t.inputText,
      paddingHorizontal: 10,
      fontSize: 18,
    },
    inputError: { borderColor: t.errorText, borderWidth: 2 },
    inputUnit: { fontSize: 15, color: t.primaryText, marginLeft: 8 },
    error: { fontSize: 14, color: t.errorText, marginTop: 4 },
    changes: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 14,
      padding: 12,
      marginTop: 6,
      marginBottom: 12,
    },
    changesTitle: {
      fontFamily: serifFamily,
      fontSize: 18,
      fontWeight: '700',
      color: t.headingText,
      marginBottom: 4,
    },
    changeLine: { fontSize: 15, color: t.primaryText, marginTop: 2 },
    outcome: {
      padding: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.errorText,
      marginBottom: 12,
    },
    outcomeText: { fontSize: 15, fontWeight: '700', color: t.errorText },
    outcomeOk: { borderColor: t.separator },
    outcomeOkText: { fontSize: 15, fontWeight: '700', color: t.primaryText },
    gap: { height: 10 },
    center: { alignItems: 'center', paddingVertical: 24 },
    centerText: {
      fontSize: 16,
      color: t.secondaryText,
      textAlign: 'center',
      marginVertical: 12,
    },
  });

export default function ConfirmUsageScreen({
  result,
  onBack,
  onKeepUnchanged,
  onRecorded,
  onDone,
}: ConfirmUsageScreenProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();

  // A fresh id for every opening of this screen. The screen unmounts when it closes.
  const sessionId = useRef<string | null>(null);
  if (sessionId.current === null) {
    sessionId.current = uuidv4();
  }
  const submitting = useRef(false);
  const mounted = useRef(true);

  const [phase, setPhase] = useState<Phase>('loading');
  const [lines, setLines] = useState<UsageLine[]>([]);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [outcome, setOutcome] = useState<Outcome>('none');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setPhase('loading');
    try {
      const all: Ingredient[] = await InventoryService.allIngredients();
      if (!mounted.current) {
        return;
      }
      const built = buildUsageLines(result, all, new Date());
      setLines(built);
      setTexts(initialAmountTexts(built));
      setChecked(initialChecked(built));
      setPhase('ready');
    } catch {
      if (mounted.current) {
        setPhase('loadError');
      }
    }
  }, [result]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const plan = useMemo(
    () => buildUsagePlan(lines, texts, checked),
    [lines, texts, checked],
  );
  const hasErrors = Object.keys(plan.errors).length > 0;
  const recorded = outcome === 'already';
  const canConfirm =
    phase === 'ready' &&
    !busy &&
    !recorded &&
    !hasErrors &&
    plan.changes.length > 0;

  const confirm = useCallback(async () => {
    if (submitting.current || !canConfirm) {
      return;
    }
    submitting.current = true;
    setBusy(true);
    setOutcome('none');
    try {
      await InventoryService.deduct(plan.amounts, sessionId.current as string);
      if (mounted.current) {
        onRecorded();
      }
      // Stay "submitting": a success never re-enables the button.
    } catch (e) {
      if (!mounted.current) {
        return;
      }
      if (e instanceof DuplicateCookingSessionError) {
        setOutcome('already');
      } else if (e instanceof InsufficientStockError) {
        setOutcome('insufficient');
        submitting.current = false;
      } else {
        setOutcome('saveFailed');
        submitting.current = false;
      }
      setBusy(false);
    }
  }, [canConfirm, plan.amounts, onRecorded]);

  const setText = (lotId: string, value: string) => {
    setOutcome(o => (o === 'already' ? o : 'none'));
    setTexts(prev => ({ ...prev, [lotId]: value }));
  };
  const toggle = (key: string) =>
    setChecked(prev => ({ ...prev, [key]: !prev[key] }));

  return (
    <View style={styles.screen} testID="confirm-usage-screen">
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to the cooking steps"
          onPress={onBack}
          style={styles.back}
          testID="usage-back"
        >
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
      </View>
      <Text
        style={styles.title}
        accessibilityRole="header"
        maxFontSizeMultiplier={HEADING_MAX_SCALE}
      >
        Used ingredients?
      </Text>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        testID="usage-scroll"
      >
        {phase === 'loading' ? (
          <View style={styles.center} testID="usage-loading">
            <ActivityIndicator color={tokens.primaryAction} />
            <Text style={styles.centerText}>Opening your fridge…</Text>
          </View>
        ) : null}

        {phase === 'loadError' ? (
          <View style={styles.center} testID="usage-load-error">
            <Text style={styles.centerText}>{LOAD_FAILED_TEXT}</Text>
            <PillButton label="Try again" onPress={load} testID="usage-retry" />
            <View style={styles.gap} />
            <PillButton
              label={KEEP_UNCHANGED_LABEL}
              variant="secondary"
              onPress={onKeepUnchanged}
              testID="usage-keep-error"
            />
          </View>
        ) : null}

        {phase === 'ready' ? (
          <>
            <Text style={styles.summaryText} testID="usage-intro">
              {CONFIRM_SUMMARY_TEXT}
            </Text>

            {lines.length === 0 ? (
              <Text style={styles.note} testID="usage-no-lines">
                None of this recipe's ingredients match a product in your
                fridge, so there is nothing to reduce.
              </Text>
            ) : null}

            {lines.map(line => (
              <View
                key={line.key}
                style={styles.card}
                testID={`usage-line-${line.key}`}
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: checked[line.key] === true }}
                  accessibilityLabel={`${line.name}${
                    line.measureText ? `, recipe says ${line.measureText}` : ''
                  }`}
                  onPress={() => toggle(line.key)}
                  style={styles.checkRow}
                  testID={`usage-check-${line.key}`}
                >
                  <View
                    style={[
                      styles.box,
                      checked[line.key] === true ? styles.boxOn : null,
                    ]}
                  >
                    {checked[line.key] === true ? (
                      <Text
                        style={styles.boxMark}
                        importantForAccessibility="no"
                      >
                        ✓
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.lineTexts}>
                    <Text style={styles.lineName}>{line.name}</Text>
                    {line.measureText !== '' ? (
                      <Text style={styles.lineMeasure}>
                        Recipe: {line.measureText}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>

                {line.isPantry ? (
                  <Text style={styles.note} testID={`usage-pantry-${line.key}`}>
                    {PANTRY_USAGE_NOTE}
                  </Text>
                ) : null}
                {!line.isPantry && line.needsAmount ? (
                  <Text
                    style={styles.needAmount}
                    testID={`usage-need-amount-${line.key}`}
                  >
                    {QUANTITY_NOT_VERIFIED_TEXT}. {ENTER_AMOUNT_TEXT}
                  </Text>
                ) : null}
                {line.stockShort ? (
                  <Text style={styles.note}>{STOCK_SHORT_NOTE}</Text>
                ) : null}

                {checked[line.key] === true
                  ? line.lots.map(({ lot }) => {
                      const err = plan.errors[lot.id];
                      return (
                        <View
                          key={lot.id}
                          style={styles.lotBox}
                          testID={`usage-lot-${lot.id}`}
                        >
                          <Text style={styles.lotLabel}>
                            {`${dateLabel(
                              lot,
                            )}. In your fridge: ${formatQuantity(
                              lot.quantity,
                              lot.unit,
                            )}`}
                          </Text>
                          <View style={styles.inputRow}>
                            <Text style={styles.inputUsed}>Used</Text>
                            <TextInput
                              value={texts[lot.id] ?? ''}
                              onChangeText={v => setText(lot.id, v)}
                              keyboardType="decimal-pad"
                              placeholder="0"
                              placeholderTextColor={tokens.inputPlaceholder}
                              accessibilityLabel={`Amount of ${
                                lot.name
                              } used, ${dateLabel(lot)}, in ${
                                lot.unit
                              }. In your fridge: ${formatQuantity(
                                lot.quantity,
                                lot.unit,
                              )}`}
                              style={[
                                styles.input,
                                err ? styles.inputError : null,
                              ]}
                              testID={`usage-amount-${lot.id}`}
                            />
                            <Text style={styles.inputUnit}>{lot.unit}</Text>
                          </View>
                          {err ? (
                            <Text
                              style={styles.error}
                              accessibilityLiveRegion="polite"
                              testID={`usage-error-${lot.id}`}
                            >
                              {err}
                            </Text>
                          ) : null}
                        </View>
                      );
                    })
                  : null}
              </View>
            ))}

            <View style={styles.changes} testID="usage-changes">
              <Text
                style={styles.changesTitle}
                accessibilityRole="header"
                maxFontSizeMultiplier={HEADING_MAX_SCALE}
              >
                This will change
              </Text>
              {plan.changes.length === 0 ? (
                <Text style={styles.changeLine} testID="usage-no-changes">
                  {NO_CHANGES_TEXT}
                </Text>
              ) : (
                plan.changes.map(c => (
                  <Text
                    key={c.lotId}
                    style={styles.changeLine}
                    testID={`usage-change-${c.lotId}`}
                  >
                    {changeSummaryText(c)}
                  </Text>
                ))
              )}
            </View>

            {outcome === 'insufficient' ? (
              <View style={styles.outcome} testID="usage-insufficient">
                <Text
                  style={styles.outcomeText}
                  accessibilityLiveRegion="polite"
                >
                  {INSUFFICIENT_STOCK_TEXT}
                </Text>
              </View>
            ) : null}
            {outcome === 'saveFailed' ? (
              <View style={styles.outcome} testID="usage-save-failed">
                <Text
                  style={styles.outcomeText}
                  accessibilityLiveRegion="polite"
                >
                  {SAVE_FAILED_TEXT}
                </Text>
              </View>
            ) : null}
            {outcome === 'already' ? (
              <View
                style={[styles.outcome, styles.outcomeOk]}
                testID="usage-already"
              >
                <Text
                  style={styles.outcomeOkText}
                  accessibilityLiveRegion="polite"
                >
                  {ALREADY_RECORDED_TEXT}
                </Text>
              </View>
            ) : null}

            {recorded ? (
              <PillButton
                label={BACK_TO_FRIDGE_LABEL}
                onPress={onDone}
                testID="usage-done"
              />
            ) : (
              <>
                <PillButton
                  label={CONFIRM_LABEL}
                  disabled={!canConfirm}
                  hint={
                    hasErrors
                      ? 'Fix the amounts marked above first'
                      : plan.changes.length === 0
                      ? NO_CHANGES_TEXT
                      : undefined
                  }
                  onPress={confirm}
                  testID="usage-confirm"
                />
                <View style={styles.gap} />
                <PillButton
                  label={KEEP_UNCHANGED_LABEL}
                  variant="secondary"
                  disabled={busy}
                  onPress={onKeepUnchanged}
                  testID="usage-keep"
                />
              </>
            )}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
