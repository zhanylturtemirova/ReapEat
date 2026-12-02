import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { foodImages } from '../assets/reference';

interface Props {
  name: string;
  size?: number;
}

/** Matches an ingredient name to a reference food picture, if one exists. */
export function hasFoodImage(name: string): boolean {
  const lower = name.toLowerCase();
  return Object.keys(foodImages).some(key => lower.includes(key));
}

export default function FoodImage({ name, size = 56 }: Props) {
  const lower = name.toLowerCase();
  const key = Object.keys(foodImages).find(k => lower.includes(k));
  if (!key) {
    return <View style={{ width: size, height: size }} />;
  }
  return (
    <Image
      source={foodImages[key]}
      resizeMode="contain"
      accessible={false}
      accessibilityIgnoresInvertColors
      style={[styles.img, { width: size, height: size }]}
    />
  );
}

const styles = StyleSheet.create({ img: {} });
