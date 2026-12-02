/**
 * A soft veil behind the status bar so the clock, Wi-Fi and battery stay legible over the art.
 * The status bar text follows the iPhone's appearance (light text when the iPhone is dark, dark
 * text when it is light; see ThemedStatusBar). So the veil follows the iPhone too: a dark veil
 * when the iPhone is dark, a light veil when it is light. When the app and the iPhone agree
 * the veil is close to the art already; when they differ it is what keeps the text readable.
 * It fades out downwards in small steps (no gradient library is installed).
 */
import React from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';
import { dayTokens, nightTokens } from '../theme/tokens';

export const SCRIM_STEPS = 12;
export const SCRIM_FADE_EXTRA = 24;
export const SCRIM_MAX_OPACITY = 0.55;

export interface ScrimStrip {
  top: number;
  height: number;
  opacity: number;
}

/**
 * Layers that all start at the top and end at different depths. Where k layers overlap the veil
 * has opacity 1-(1-o)^k, so it falls from SCRIM_MAX_OPACITY at the top to about zero in small
 * steps (no hairline seams between neighbouring strips).
 */
export function scrimStrips(insetTop: number): ScrimStrip[] {
  const total = insetTop + SCRIM_FADE_EXTRA;
  const each = 1 - Math.pow(1 - SCRIM_MAX_OPACITY, 1 / SCRIM_STEPS);
  return Array.from({ length: SCRIM_STEPS }, (_v, i) => ({
    top: 0,
    height: (total * (SCRIM_STEPS - i)) / SCRIM_STEPS,
    opacity: each,
  }));
}

export function scrimColor(osIsDark: boolean): string {
  return osIsDark ? nightTokens.background : dayTokens.background;
}

export default function StatusBarScrim({ insetTop }: { insetTop: number }) {
  const osIsDark = useColorScheme() === 'dark';
  const color = scrimColor(osIsDark);
  return (
    <View
      testID="status-bar-scrim"
      pointerEvents="none"
      accessible={false}
      style={styles.wrap}
    >
      {scrimStrips(insetTop).map((s, i) => (
        <View
          key={i}
          testID="status-bar-scrim-strip"
          style={[
            styles.strip,
            {
              top: s.top,
              height: s.height,
              opacity: s.opacity,
              backgroundColor: color,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0 },
  strip: { position: 'absolute', left: 0, right: 0 },
});
