/**
 * Header kitchen scene. Shows the approved watercolour art (interim cut from
 * design/approved-day-night.png) for the active theme. The image carries the
 * normal ghost on the fridge, so no separate ghost is drawn here.
 *
 * The scene takes a fixed share of the screen height (about 38%, clamped), like
 * the reference, so the cards and the CTA always stay visible below it.
 */
import React from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { kitchenDay, kitchenNight } from '../assets/reference';

export default function KitchenHeader() {
  const { tokens, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Share of the screen for the illustration; clamped so it is sensible on any device.
  const sceneHeight = Math.max(210, Math.min(height * 0.38, 320));

  return (
    <View
      testID={isDark ? 'kitchen-night' : 'kitchen-day'}
      accessible={false}
      style={[
        styles.wrap,
        {
          height: sceneHeight + insets.top,
          backgroundColor: tokens.background,
        },
      ]}
    >
      <Image
        source={isDark ? kitchenNight : kitchenDay}
        resizeMode="cover"
        // Fill the band including the status-bar area; the art has a soft top band baked in.
        style={styles.image}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
