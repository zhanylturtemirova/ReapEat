/**
 * DEBUG ONLY (Shopping Call simulation). Shows a ShoppingList in four groups: selected for the
 * search, needed and already at home, to buy, and amounts that cannot be checked.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import {
  buyLineText,
  checkLineText,
  ShoppingList,
} from './shoppingCall/shoppingList';

export default function ShoppingListView({ list }: { list: ShoppingList }) {
  const { tokens } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        box: {
          backgroundColor: tokens.cardSurface,
          borderColor: tokens.cardBorder,
          borderWidth: 1,
          borderRadius: 16,
          padding: 12,
          marginBottom: 12,
        },
        title: { fontSize: 16, fontWeight: '700', color: tokens.primaryText, marginBottom: 6 },
        label: { fontWeight: '700' },
        line: { fontSize: 14, color: tokens.primaryText, marginTop: 6 },
        note: { fontSize: 13, color: tokens.secondaryText, marginTop: 6 },
      }),
    [tokens],
  );
  return (
    <View style={styles.box} testID="shopping-list">
      <Text style={styles.title}>{`Shopping list: ${list.recipeTitle}`}</Text>
      <Text style={styles.line} testID="sl-selected">
        <Text style={styles.label}>Selected for the search: </Text>
        {list.selectedUsed.length > 0 ? list.selectedUsed.join(', ') : 'none'}
      </Text>
      <Text style={styles.line} testID="sl-have">
        <Text style={styles.label}>Also needed, already at home: </Text>
        {list.alreadyHave.length > 0 ? list.alreadyHave.join(', ') : 'none'}
      </Text>
      <Text style={styles.line} testID="sl-buy">
        <Text style={styles.label}>To buy: </Text>
        {list.toBuy.length > 0 ? list.toBuy.map(buyLineText).join('; ') : 'nothing'}
      </Text>
      {list.toCheck.length > 0 ? (
        <Text style={styles.line} testID="sl-check">
          <Text style={styles.label}>Quantity needs checking: </Text>
          {list.toCheck.map(checkLineText).join(' · ')}
        </Text>
      ) : null}
      {list.optional.length > 0 ? (
        <Text style={styles.note} testID="sl-optional">
          {`Optional (not on the list): ${list.optional.join('; ')}`}
        </Text>
      ) : null}
    </View>
  );
}
