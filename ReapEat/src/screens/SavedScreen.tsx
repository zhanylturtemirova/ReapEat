/** The Saved tab (S11): reloads its list each time the tab is focused. */
import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import SavedRecipesScreen from './SavedRecipesScreen';

export default function SavedScreen() {
  const [token, setToken] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setToken(t => t + 1);
    }, []),
  );
  // The first focus bumps the token once; the list reloads silently, which is harmless.
  return <SavedRecipesScreen refreshToken={token} />;
}
