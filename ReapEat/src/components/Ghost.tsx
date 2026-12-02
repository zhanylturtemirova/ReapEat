/**
 * Ghost image. 'reaper' is the costumed near-date ghost (use soon). 'normal' is the plain ghost
 * for calm states. Both are interim art cut from the reference image and are still images, so
 * they already satisfy Reduce Motion. The costume must only appear with the near-date meaning.
 */
import React from 'react';
import { Image, StyleSheet } from 'react-native';
import { ghostNormal, ghostReaper } from '../assets/reference';

// Cut art sizes: reaper 196 x 96, normal 288 x 224.
const REAPER_RATIO = 96 / 196;
const NORMAL_RATIO = 224 / 288;

interface Props {
  variant?: 'normal' | 'reaper';
  size?: number; // target width
  testID?: string;
}

export default function Ghost({
  variant = 'normal',
  size = 48,
  testID,
}: Props) {
  const reaper = variant === 'reaper';
  const ratio = reaper ? REAPER_RATIO : NORMAL_RATIO;
  return (
    <Image
      testID={testID}
      source={reaper ? ghostReaper : ghostNormal}
      resizeMode="contain"
      accessible={false}
      accessibilityIgnoresInvertColors
      style={[styles.img, { width: size, height: size * ratio }]}
    />
  );
}

const styles = StyleSheet.create({ img: {} });
