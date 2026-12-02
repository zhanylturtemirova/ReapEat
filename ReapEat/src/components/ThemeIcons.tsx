/**
 * Sun and crescent moon icons, drawn with plain Views (react-native-svg is not installed).
 * Original simple drawings made for this app: a disc with eight short rays, and a disc with a
 * second disc laid over it, offset up and to the right, in the colour of the surface behind.
 * They carry no text; the control that holds them has the accessibility label.
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';

const RAY_COUNT = 8;

export function SunIcon({
  color,
  size = 24,
}: {
  color: string;
  size?: number;
}) {
  const core = size * 0.42;
  const rayLength = size * 0.17;
  const rayWidth = Math.max(2, size * 0.1);
  return (
    <View
      testID="theme-icon-sun"
      accessible={false}
      style={{ width: size, height: size }}
    >
      <View
        style={[
          styles.center,
          {
            width: core,
            height: core,
            borderRadius: core / 2,
            backgroundColor: color,
            left: (size - core) / 2,
            top: (size - core) / 2,
          },
        ]}
      />
      {Array.from({length: RAY_COUNT}, (_, k) => (
        <View
          key={k}
          pointerEvents="none"
          style={[
            styles.rayBox,
            {
              width: size,
              height: size,
              transform: [{ rotate: `${k * (360 / RAY_COUNT)}deg` }],
            },
          ]}
        >
          <View
            style={{
              width: rayWidth,
              height: rayLength,
              borderRadius: rayWidth / 2,
              backgroundColor: color,
            }}
          />
        </View>
      ))}
    </View>
  );
}

/**
 * `biteColor` must be an opaque colour equal to what lies directly behind the icon, or the
 * crescent shows a visible disc.
 */
export function MoonIcon({
  color,
  biteColor,
  size = 24,
}: {
  color: string;
  biteColor: string;
  size?: number;
}) {
  const body = size * 0.8;
  const bite = size * 0.66;
  return (
    <View
      testID="theme-icon-moon"
      accessible={false}
      style={{ width: size, height: size }}
    >
      <View
        style={[
          styles.center,
          {
            width: body,
            height: body,
            borderRadius: body / 2,
            backgroundColor: color,
            left: size * 0.04,
            top: size * 0.16,
          },
        ]}
      />
      <View
        style={[
          styles.center,
          {
            width: bite,
            height: bite,
            borderRadius: bite / 2,
            backgroundColor: biteColor,
            left: size * 0.36,
            top: size * 0.02,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute' },
  rayBox: { position: 'absolute', left: 0, top: 0, alignItems: 'center' },
});
