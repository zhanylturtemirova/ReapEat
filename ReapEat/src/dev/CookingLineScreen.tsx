/**
 * DEBUG ONLY. Cooking Line demo: S09 (CookingStepsScreen) for the one original demo recipe, with
 * Read aloud / Stop / Repeat buttons and a hold-to-talk button. S09's own Previous and Next
 * buttons, the Repeat button and spoken commands all go through one CookingLineController, so
 * there is a single current step. Voice is optional: if the microphone or speech recognition is
 * refused or missing, the buttons and Read aloud keep working.
 * Loaded only by a `require` inside an `__DEV__` conditional (see CookScreen.tsx).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import CookingStepsScreen from '../screens/CookingStepsScreen';
import PillButton from '../components/PillButton';
import { useTheme } from '../theme/ThemeContext';
import { CookingLineController } from './cookingLine/CookingLineController';
import { tomatoGarlicToast } from './cookingLine/tomatoGarlicToast';
import { toReapEatRecipe } from './cookingLine/toReapEatRecipe';
import { createNativeVoice, Voice } from './cookingLine/voice';

export interface CookingLineScreenProps {
  onClose: () => void;
  /** Tests pass a fake voice. The app uses the native iOS voice. */
  voice?: Voice;
}

export default function CookingLineScreen({ onClose, voice }: CookingLineScreenProps) {
  const { tokens } = useTheme();
  const recipe = useMemo(() => toReapEatRecipe(tomatoGarlicToast), []);
  const controller = useRef<CookingLineController | null>(null);
  if (controller.current === null) {
    controller.current = new CookingLineController(
      tomatoGarlicToast,
      voice ?? createNativeVoice(),
    );
  }
  const c = controller.current;
  const [state, setState] = useState(c.getState());

  useEffect(() => {
    const unsubscribe = c.subscribe(setState);
    return () => {
      unsubscribe();
      c.dispose(); // leaving the screen stops speech and the microphone
    };
  }, [c]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        panel: {
          paddingHorizontal: 16,
          paddingTop: 8,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderColor: tokens.cardBorder,
        },
        row: { flexDirection: 'row', marginBottom: 8 },
        cell: { flex: 1, marginRight: 8 },
        talk: {
          minHeight: 56,
          borderRadius: 28,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: state.listening ? tokens.primaryAction : tokens.cardBorder,
          marginBottom: 8,
        },
        talkText: { fontSize: 17, fontWeight: '700', color: tokens.primaryText },
        small: { fontSize: 14, color: tokens.secondaryText, marginBottom: 4 },
        notice: { fontSize: 14, color: tokens.primaryText, marginBottom: 6 },
      }),
    [tokens, state.listening],
  );

  const panel = (
    <View style={styles.panel} testID="cooking-line-panel">
      <View style={styles.row}>
        <View style={styles.cell}>
          <PillButton
            label="Read aloud"
            variant="secondary"
            compact
            onPress={() => c.readAloud()}
            testID="cl-read-aloud"
          />
        </View>
        <View style={styles.cell}>
          <PillButton
            label="Repeat"
            variant="secondary"
            compact
            onPress={() => c.repeat()}
            testID="cl-repeat"
          />
        </View>
        <View style={styles.cell}>
          <PillButton
            label="Stop"
            variant="secondary"
            compact
            onPress={() => c.stopSpeaking()}
            testID="cl-stop"
          />
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Hold to talk"
        accessibilityHint="Hold, say a command such as Next step, then let go"
        disabled={state.ended}
        onPressIn={() => {
          c.pressTalk();
        }}
        onPressOut={() => {
          c.releaseTalk();
        }}
        style={styles.talk}
        testID="cl-talk"
      >
        <Text style={styles.talkText}>
          {state.listening ? 'Listening… let go to send' : 'Hold to talk'}
        </Text>
      </Pressable>
      {state.notice ? (
        <Text style={styles.notice} testID="cl-notice">
          {state.notice}
        </Text>
      ) : null}
      {state.lastHeard ? (
        <Text style={styles.small} testID="cl-heard">
          {`You: ${state.lastHeard}`}
        </Text>
      ) : null}
      <Text style={styles.small} testID="cl-reply">
        {`Assistant: ${state.lastReply}`}
      </Text>
      {state.ended ? (
        <Text style={styles.notice} testID="cl-ended">
          Session ended. Close this screen and open it again to restart.
        </Text>
      ) : null}
    </View>
  );

  return (
    <CookingStepsScreen
      recipe={recipe}
      stepIndex={state.stepIndex}
      onStepChange={index => {
        if (index > state.stepIndex) {
          c.next();
        } else if (index < state.stepIndex) {
          c.back();
        }
      }}
      onBack={onClose}
      onFinish={onClose}
      extra={panel}
    />
  );
}
