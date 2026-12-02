/** Honest "not available yet" screen used by Cook and Saved. */
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { ThemeTokens } from '../theme/tokens';
import { HEADING_MAX_SCALE, serifFamily } from '../theme/typography';
import Ghost from './Ghost';

interface Props {
  title: string;
  heading: string;
  body: string;
  unavailable: string[];
  children?: React.ReactNode;
  testID?: string;
}

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: { padding: 20 },
    title: {
      fontFamily: serifFamily,
      fontSize: 30,
      fontWeight: '700',
      color: t.headingText,
      marginBottom: 12,
    },
    card: {
      backgroundColor: t.cardSurface,
      borderColor: t.cardBorder,
      borderWidth: 1,
      borderRadius: 18,
      padding: 18,
      alignItems: 'center',
    },
    heading: {
      fontFamily: serifFamily,
      fontSize: 22,
      fontWeight: '700',
      color: t.headingText,
      textAlign: 'center',
      marginTop: 12,
      marginBottom: 8,
    },
    body: { fontSize: 16, color: t.primaryText, textAlign: 'center' },
    listTitle: {
      alignSelf: 'flex-start',
      marginTop: 18,
      marginBottom: 6,
      fontSize: 15,
      fontWeight: '700',
      color: t.secondaryText,
    },
    item: { alignSelf: 'flex-start', fontSize: 15, color: t.secondaryText },
  });

export default function PlaceholderScreen({
  title,
  heading,
  body,
  unavailable,
  children,
  testID,
}: Props) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
      testID={testID}
    >
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={HEADING_MAX_SCALE}
        style={styles.title}
      >
        {title}
      </Text>
      <View style={styles.card}>
        <Ghost variant="normal" size={60} />
        <Text style={styles.heading}>{heading}</Text>
        <Text style={styles.body}>{body}</Text>
        <Text style={styles.listTitle}>Not available yet:</Text>
        {unavailable.map(line => (
          <Text key={line} style={styles.item}>
            • {line}
          </Text>
        ))}
      </View>
      {children}
    </ScrollView>
  );
}
