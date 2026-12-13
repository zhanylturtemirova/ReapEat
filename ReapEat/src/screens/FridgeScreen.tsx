import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useFridge } from '../state/useFridge';
import FridgeView from './FridgeView';
import AddProductScreen from './AddProductScreen';
import IngredientDetailScreen from './IngredientDetailScreen';
import SettingsScreen from './SettingsScreen';
import { Ingredient } from '../types';
import type { RootTabParamList } from '../navigation/types';

type Props = BottomTabScreenProps<RootTabParamList, 'Fridge'>;

export default function FridgeScreen({ navigation }: Props) {
  const fridge = useFridge();
  const firstFocus = useRef(true);
  const [adding, setAdding] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const { refresh } = fridge;

  // Reload the real inventory whenever the tab is shown again (not on first focus:
  // the hook already loads on mount).
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );

  // Dates are compared with "today": reload when the app returns to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refresh();
      }
    });
    return () => sub.remove();
  }, [refresh]);

  // Saving returns to the Fridge and reloads it, so the new lot shows at once.
  const handleSaved = useCallback(() => {
    setAdding(false);
    refresh();
  }, [refresh]);

  // S05: only a saved lot opens. A sample card is never passed here (and is refused again).
  const openItem = useCallback((item: Ingredient) => {
    if (!item.isSample) {
      setEditing(item);
    }
  }, []);
  // After a save or a remove the Fridge reloads, so name, date, quantity and ghost are new.
  const handleEditDone = useCallback(() => {
    setEditing(null);
    refresh();
  }, [refresh]);

  return (
    <>
      <FridgeView
        mode={fridge.mode}
        status={fridge.status}
        error={fridge.error}
        items={fridge.items}
        now={fridge.now}
        onTrySample={fridge.showSample}
        onBackToReal={fridge.showReal}
        onRetry={fridge.retry}
        onCook={() => navigation.navigate('Cook')}
        onCookWith={item =>
          navigation.navigate('Cook', { cookWithLotId: item.id })
        }
        onAdd={() => setAdding(true)}
        onOpenItem={openItem}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <Modal
        visible={settingsOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setSettingsOpen(false)}
      >
        {settingsOpen ? (
          <SettingsScreen
            onClose={() => setSettingsOpen(false)}
            initialSection="allergens"
          />
        ) : null}
      </Modal>
      <Modal
        visible={editing !== null}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setEditing(null)}
      >
        {editing ? (
          <IngredientDetailScreen
            ingredient={editing}
            now={fridge.now}
            onSaved={handleEditDone}
            onRemoved={handleEditDone}
            onCancel={() => setEditing(null)}
          />
        ) : null}
      </Modal>
      <Modal
        visible={adding}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setAdding(false)}
      >
        <AddProductScreen
          onSaved={handleSaved}
          onCancel={() => setAdding(false)}
        />
      </Modal>
    </>
  );
}
