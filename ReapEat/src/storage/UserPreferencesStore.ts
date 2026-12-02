/**
 * UserPreferencesStore — persist and retrieve UserPreferences via AsyncStorage.
 * Requirements: R5.6, R6.1, R16.3
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserPreferences, DEFAULT_USER_PREFERENCES } from '../types';

const PREFS_KEY = '@reapeat/user_preferences';

export const UserPreferencesStore = {
  async get(): Promise<UserPreferences> {
    try {
      const json = await AsyncStorage.getItem(PREFS_KEY);
      if (!json) return { ...DEFAULT_USER_PREFERENCES };
      const stored = JSON.parse(json) as Partial<UserPreferences>;
      // Merge with defaults so new fields added in future versions have values
      return { ...DEFAULT_USER_PREFERENCES, ...stored };
    } catch {
      return { ...DEFAULT_USER_PREFERENCES };
    }
  },

  async set(prefs: UserPreferences): Promise<void> {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  },

  async update(patch: Partial<UserPreferences>): Promise<UserPreferences> {
    const current = await UserPreferencesStore.get();
    const updated = { ...current, ...patch };
    await UserPreferencesStore.set(updated);
    return updated;
  },

  async clear(): Promise<void> {
    await AsyncStorage.removeItem(PREFS_KEY);
  },
};
