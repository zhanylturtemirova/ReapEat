/**
 * Reap & Eat entry point: safe area, theme, and the bottom-tab navigation
 * (Fridge / Cook / Saved). The temporary feasibility screen is reachable only
 * from the Cook tab in development builds.
 */
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './src/theme/ThemeContext';
import RootNavigator from './src/navigation/RootNavigator';
import ThemedStatusBar from './src/components/ThemedStatusBar';

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedStatusBar />
        <RootNavigator />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
