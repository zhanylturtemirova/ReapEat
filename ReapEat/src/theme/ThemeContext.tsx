/**
 * ThemeEngine — React Context providing design tokens based on appearance setting.
 * Requirements: R14.1, R14.2
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Appearance, ColorSchemeName } from 'react-native';
import { AppearanceSetting, UserPreferences, DEFAULT_USER_PREFERENCES } from '../types';
import { UserPreferencesStore } from '../storage/UserPreferencesStore';
import { ThemeTokens, dayTokens, nightTokens } from './tokens';

// ─── Context shape ────────────────────────────────────────────────────────────

interface ThemeContextValue {
  tokens: ThemeTokens;
  isDark: boolean;
  appearance: AppearanceSetting;
  setAppearance: (setting: AppearanceSetting) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  tokens: dayTokens,
  isDark: false,
  appearance: 'system',
  setAppearance: async () => {},
});

// ─── Provider ─────────────────────────────────────────────────────────────────

function resolveIsDark(setting: AppearanceSetting, systemScheme: ColorSchemeName | null): boolean {
  if (setting === 'dark') return true;
  if (setting === 'light') return false;
  return systemScheme === 'dark';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearanceState] = useState<AppearanceSetting>(
    DEFAULT_USER_PREFERENCES.appearance,
  );
  const [systemScheme, setSystemScheme] = useState<ColorSchemeName | null>(
    Appearance.getColorScheme(),
  );

  // Load persisted appearance on mount
  useEffect(() => {
    UserPreferencesStore.get().then((prefs: UserPreferences) => {
      setAppearanceState(prefs.appearance);
    });
  }, []);

  // Listen for OS-level theme changes
  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme);
    });
    return () => sub.remove();
  }, []);

  const setAppearance = useCallback(async (setting: AppearanceSetting) => {
    setAppearanceState(setting);
    await UserPreferencesStore.update({ appearance: setting });
  }, []);

  const isDark = resolveIsDark(appearance, systemScheme);
  const tokens = isDark ? nightTokens : dayTokens;

  const value = useMemo<ThemeContextValue>(
    () => ({ tokens, isDark, appearance, setAppearance }),
    [tokens, isDark, appearance, setAppearance],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
