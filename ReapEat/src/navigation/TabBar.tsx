import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { TAB_LABEL_MAX_SCALE, serifFamily } from '../theme/typography';
import { icons } from '../assets/reference';
import { ThemeTokens } from '../theme/tokens';

const ICONS: Record<string, number> = {
  Fridge: icons.fridge,
  Cook: icons.pot,
  Saved: icons.bookmark,
};

const makeStyles = (t: ThemeTokens) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      backgroundColor: t.tabBarBackground,
      borderTopColor: t.separator,
      borderTopWidth: 1,
      paddingHorizontal: 12,
      paddingTop: 8,
    },
    tab: {
      flex: 1,
      minHeight: 56,
      marginHorizontal: 4,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 6,
    },
    tabActive: { backgroundColor: t.tabActiveBackground },
    icon: { width: 26, height: 26, marginBottom: 2 },
    label: { fontFamily: serifFamily, fontSize: 14, fontWeight: '600' },
    labelActive: { color: t.tabActive },
    labelInactive: { color: t.tabInactive },
  });

export default function TabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const { tokens } = useTheme();
  const styles = useMemo(() => makeStyles(tokens), [tokens]);
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const { options } = descriptors[route.key];
        const label =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : route.name;
        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            testID={`tab-${route.name}`}
            style={[styles.tab, focused ? styles.tabActive : null]}
          >
            <Image
              source={ICONS[route.name]}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
              style={[
                styles.icon,
                { tintColor: focused ? tokens.tabActive : tokens.tabInactive },
              ]}
            />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              maxFontSizeMultiplier={TAB_LABEL_MAX_SCALE}
              style={[
                styles.label,
                focused ? styles.labelActive : styles.labelInactive,
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
