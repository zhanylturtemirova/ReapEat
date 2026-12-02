/**
 * Asks React Native to draw the status bar text (clock, Wi-Fi, battery) to match the APP theme:
 * light text when the app is dark, dark text when it is light, updated when the theme changes.
 *
 * Observed on the iPhone 17 simulator on 2026-12-02: this request does NOT change the status bar
 * in this project. The clock followed the simulator's appearance in all four mixed cases, and
 * `StatusBar.setHidden(true)` did not hide it either, with Info.plist
 * UIViewControllerBasedStatusBarAppearance both YES and NO (clean rebuild). So the status bar
 * text colour is decided by the iPhone, and legibility is guaranteed by `StatusBarScrim`
 * (drawn in the Fridge header), not by this component. The component stays because it is the
 * documented API and is harmless where it works. Cause not found (no native change allowed).
 */
import React from 'react';
import { StatusBar } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export default function ThemedStatusBar() {
  const { isDark } = useTheme();
  return (
    <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} animated />
  );
}
