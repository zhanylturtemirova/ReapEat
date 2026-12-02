/**
 * Header kitchen scene. Shows the approved watercolour art (interim cut from
 * design/approved-day-night.png) for the active theme. The image carries the
 * normal ghost on the fridge, so no separate ghost is drawn here.
 *
 * The art runs under the status bar, like the reference. The files carry a smeared band of
 * stretched pixels at the top, so the picture is cropped below it (see kitchenHeaderLayout.ts)
 * and never stretched. Height: about 30% of the screen plus the top inset.
 */
import React from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import StatusBarScrim from './StatusBarScrim';
import { kitchenDay, kitchenNight } from '../assets/reference';
import {
  ART_DAY,
  ART_NIGHT,
  headerArtLayout,
  headerSceneHeight,
} from './kitchenHeaderLayout';

export default function KitchenHeader() {
  const { tokens, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const boxHeight = headerSceneHeight(height) + insets.top;
  const layout = headerArtLayout(width, boxHeight, isDark ? ART_NIGHT : ART_DAY);

  return (
    <View
      testID={isDark ? 'kitchen-night' : 'kitchen-day'}
      accessible={false}
      style={[
        styles.wrap,
        { height: boxHeight, backgroundColor: tokens.background },
      ]}
    >
      <Image
        testID="kitchen-art"
        source={isDark ? kitchenNight : kitchenDay}
        // The box has the file's own aspect ratio, so cover never scales one axis alone.
        resizeMode="cover"
        style={[
          styles.image,
          {
          width: layout.imageWidth,
          height: layout.imageHeight,
          left: layout.left,
          top: layout.top,
          },
        ]}
        accessibilityIgnoresInvertColors
      />
      <StatusBarScrim insetTop={insets.top} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', overflow: 'hidden' },
  image: { position: 'absolute' },
});
