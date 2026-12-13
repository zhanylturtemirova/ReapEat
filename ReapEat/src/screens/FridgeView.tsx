/**
 * Presentational Fridge screen (S02). No navigation or storage inside, so it
 * can be tested directly. FridgeScreen wires it to storage and navigation.
 */
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ingredient } from '../types';
import { isNearDate } from '../domain/nearDate';
import { canCookWith } from '../domain/cookWith';
import { FridgeMode, FridgeStatus } from '../state/useFridge';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import FridgeHeaderControls from '../components/FridgeHeaderControls';
import Ghost from '../components/Ghost';
import IngredientCard, { cardExtrasFor } from '../components/IngredientCard';
import KitchenHeader from '../components/KitchenHeader';
import PillButton from '../components/PillButton';
import { icons } from '../assets/reference';

export interface FridgeViewProps {
  mode: FridgeMode;
  status: FridgeStatus;
  error: string | null;
  items: Ingredient[];
  now: Date;
  onTrySample: () => void;
  onBackToReal: () => void;
  onRetry: () => void;
  onCook: () => void;
  /** Opens Add Product. Never called in sample mode: that mode must not write. */
  onAdd: () => void;
  /** Opens S05 for a saved lot. Never used in sample mode: the sample is not editable. */
  onOpenItem?: (item: Ingredient) => void;
  /**
   * Opens "Allergens and settings" (S12) at the allergens section, from the Allergens button.
   * Allowed in sample mode too: settings are not sample data.
   */
  onOpenSettings?: () => void;
  /** "Cook with this" on a highlighted, cookable saved lot. Never offered in sample mode. */
  onCookWith?: (item: Ingredient) => void;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: { paddingBottom: 24 },
    body: { paddingHorizontal: 16 },
    // The title has the whole row (the controls sit over the illustration above it).
    titleRow: {
      paddingHorizontal: 16,
      marginTop: 8,
      marginBottom: 4,
    },
    title: {
      width: '100%',
      textAlign: 'center',
      fontFamily: serifFamily,
      fontSize: 30,
      fontWeight: '700',
      color: t.headingText,
    },
    banner: {
      marginHorizontal: 16,
      marginBottom: 12,
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: t.warningBackground,
      borderColor: t.datePillNearBackground,
      borderWidth: 1,
    },
    bannerTitle: {
      fontFamily: serifFamily,
      fontSize: 15,
      fontWeight: '700',
      color: t.primaryText,
    },
    bannerText: { fontSize: 13, color: t.primaryText, marginVertical: 4 },
    row: { flexDirection: 'row', marginBottom: 12 },
    gap: { width: 12 },
    spacer: { flex: 1 },
    center: {
      alignItems: 'center',
      paddingHorizontal: 24,
      paddingVertical: 24,
    },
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
    actionGap: { height: 12 },
    cta: { marginHorizontal: 16, marginTop: 8 },
  });

function chunk<T>(list: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < list.length; i += size) {
    rows.push(list.slice(i, i + size));
  }
  return rows;
}

export default function FridgeView({
  mode,
  status,
  error,
  items,
  now,
  onTrySample,
  onBackToReal,
  onRetry,
  onCook,
  onAdd,
  onOpenItem,
  onOpenSettings,
  onCookWith,
}: FridgeViewProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const { fontScale } = useWindowDimensions();
  // Very large text: one column so names, quantities and dates never truncate.
  const columns = fontScale >= 1.35 ? 1 : 2;
  const rows = useMemo(() => chunk(items, columns), [items, columns]);
  // One height for every card: budget the optional lines only if some card shows them.
  const extras = useMemo(() => cardExtrasFor(items, now), [items, now]);
  const sample = mode === 'sample';
  const [sampleAddNote, setSampleAddNote] = useState(false);
  const handleAdd = () => {
    if (sample) {
      setSampleAddNote(true);
    } else {
      onAdd();
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      testID="fridge-screen"
    >
      <View>
        <KitchenHeader />
        <FridgeHeaderControls
          onAdd={handleAdd}
          onOpenAllergens={onOpenSettings}
        />
      </View>

      <View style={styles.titleRow}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          // One line normally; two centered lines where the single-column fallback applies.
          numberOfLines={columns === 1 ? 2 : 1}
          style={styles.title}
        >
          {sample ? 'Sample fridge' : 'My little fridge'}
        </Text>
      </View>
      {sample ? (
        <View style={styles.banner} testID="sample-banner">
          <Text
            style={styles.bannerTitle}
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            Example food, not yours
          </Text>
          <Text style={styles.bannerText}>
            A sample fridge to show how Reap & Eat looks. Nothing here is saved
            or mixed with your real fridge.
          </Text>
          <Text style={styles.bannerText} testID="sample-edit-note">
            Sample cards cannot be edited. They are not your food.
          </Text>
          {sampleAddNote ? (
            <Text style={styles.bannerText} testID="sample-add-note">
              Products you add are saved to your real fridge, not to this
              sample. Go back to your fridge first, then tap +.
            </Text>
          ) : null}
          <PillButton
            label="Back to my fridge"
            variant="secondary"
            compact
            onPress={() => {
              setSampleAddNote(false);
              onBackToReal();
            }}
            testID="back-to-real"
          />
        </View>
      ) : null}

      {status === 'loading' ? (
        <View style={styles.center} testID="fridge-loading">
          <ActivityIndicator color={tokens.primaryAction} />
          <Text style={styles.centerText}>Opening your fridge…</Text>
        </View>
      ) : null}

      {status === 'error' ? (
        <View style={styles.center} testID="fridge-error">
          <Text
            style={styles.centerTitle}
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            Your fridge did not open
          </Text>
          <Text style={styles.centerText}>
            The phone storage could not be read. Nothing was changed.
            {error ? ` (${error})` : ''}
          </Text>
          <View style={styles.actions}>
            <PillButton label="Try again" onPress={onRetry} />
          </View>
        </View>
      ) : null}

      {status === 'ready' && items.length === 0 ? (
        <View style={styles.center} testID="fridge-empty">
          <Ghost variant="normal" size={64} testID="fridge-empty-ghost" />
          <Text
            style={styles.centerTitle}
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
          >
            Your fridge is empty
          </Text>
          <Text style={styles.centerText}>
            Add a product by hand or with a photo, or look at a sample fridge to
            see how Reap & Eat works.
          </Text>
          <View style={styles.actions}>
            <PillButton
              label="Add a product"
              onPress={onAdd}
              testID="empty-add"
            />
            <View style={styles.actionGap} />
            <PillButton
              label="Try a sample fridge"
              variant="secondary"
              onPress={onTrySample}
            />
          </View>
        </View>
      ) : null}

      {status === 'ready' && items.length > 0 ? (
        <>
          <View style={styles.body}>
            {rows.map((row, rowIndex) => {
              const rowHasGhost = row.some(i => isNearDate(i, now));
              return (
                <View key={rowIndex} style={styles.row}>
                  {row.map((item, i) => (
                    <React.Fragment key={item.id}>
                      {i > 0 ? <View style={styles.gap} /> : null}
                      <IngredientCard
                        ingredient={item}
                        now={now}
                        reserveGhostSlot={rowHasGhost}
                        extras={extras}
                        onPress={
                          sample || item.isSample ? undefined : onOpenItem
                        }
                        onCookWith={
                          !sample && onCookWith && canCookWith(item, now)
                            ? onCookWith
                            : undefined
                        }
                      />
                    </React.Fragment>
                  ))}
                  {columns === 2 && row.length === 1 ? (
                    <>
                      <View style={styles.gap} />
                      <View style={styles.spacer} />
                    </>
                  ) : null}
                </View>
              );
            })}
          </View>
          <View style={styles.cta}>
            <PillButton
              label="What can I cook?"
              iconSource={icons.ctaPot}
              hint="Opens the Cook tab"
              onPress={onCook}
              testID="cook-cta"
            />
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}
