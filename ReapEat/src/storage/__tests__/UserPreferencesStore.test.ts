import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserPreferencesStore } from '../UserPreferencesStore';
import { DEFAULT_USER_PREFERENCES } from '../../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('UserPreferencesStore', () => {
  it('returns default preferences when nothing is stored', async () => {
    const prefs = await UserPreferencesStore.get();
    expect(prefs).toEqual(DEFAULT_USER_PREFERENCES);
  });

  it('persists and retrieves preferences', async () => {
    await UserPreferencesStore.set({
      ...DEFAULT_USER_PREFERENCES,
      thresholdN: 3,
    });
    const prefs = await UserPreferencesStore.get();
    expect(prefs.thresholdN).toBe(3);
  });

  it('update merges patch with existing preferences', async () => {
    await UserPreferencesStore.set({
      ...DEFAULT_USER_PREFERENCES,
      allergyFilter: ['gluten'],
    });
    const updated = await UserPreferencesStore.update({ pantryEnabled: false });
    expect(updated.allergyFilter).toEqual(['gluten']);
    expect(updated.pantryEnabled).toBe(false);
  });

  it('merged result keeps all defaults for missing keys', async () => {
    // Simulate old data with missing new fields
    await AsyncStorage.setItem(
      '@reapeat/user_preferences',
      JSON.stringify({ thresholdN: 2 }),
    );
    const prefs = await UserPreferencesStore.get();
    expect(prefs.appearance).toBe('system');
    expect(prefs.pantryEnabled).toBe(true);
  });

  it('clear removes stored data', async () => {
    await UserPreferencesStore.set({
      ...DEFAULT_USER_PREFERENCES,
      thresholdN: 5,
    });
    await UserPreferencesStore.clear();
    const prefs = await UserPreferencesStore.get();
    expect(prefs.thresholdN).toBe(1); // back to default
  });
});
