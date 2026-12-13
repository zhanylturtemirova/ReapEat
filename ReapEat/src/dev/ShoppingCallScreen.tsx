/**
 * DEBUG ONLY. Shopping Call, stage 1: a simulated call. No phone number, no Twilio, no server.
 * Uses isolated demo stock and two original demo recipes (src/dev/shoppingCall/demoData.ts), the
 * existing match() engine and RecipeResultCard, and the same iOS voice bridge as Cooking Line.
 * Nothing is written to the user's fridge or storage.
 * Loaded only by a `require` inside an `__DEV__` conditional (see CookScreen.tsx).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PillButton from '../components/PillButton';
import RecipeResultCard from '../components/RecipeResultCard';
import { useTheme } from '../theme/ThemeContext';
import { RecipeMatchResult } from '../types';
import { createNativeVoice, Voice } from './cookingLine/voice';
import ShoppingListView from './ShoppingListView';
import { DEMO_NOW, demoInventory, runDemoSearch } from './shoppingCall/demoData';
import {
  ShoppingCallController,
  ShoppingCallState,
} from './shoppingCall/ShoppingCallController';
import { ShoppingCallSession } from './shoppingCall/ShoppingCallSession';
import { buildShoppingList } from './shoppingCall/shoppingList';

export interface ShoppingCallScreenProps {
  onClose: () => void;
  /** Tests pass a fake voice. The app uses the native iOS voice. */
  voice?: Voice;
}

const QUESTIONS = [
  'What should I buy?',
  'Do I already have cheese?',
  'What can I cook without buying anything?',
];

export default function ShoppingCallScreen({ onClose, voice }: ShoppingCallScreenProps) {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const [thresholdN, setThresholdN] = useState(1);
  const [cheeseGrams, setCheeseGrams] = useState(50);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [inCall, setInCall] = useState(false);

  const inventory = useMemo(() => demoInventory({ cheeseGrams }), [cheeseGrams]);
  // The existing matcher decides what fits. Nothing is pre-written.
  const results = useMemo(
    () => runDemoSearch({ thresholdN, cheeseGrams, inventory }),
    [thresholdN, cheeseGrams, inventory],
  );
  const strict = useMemo(
    () => runDemoSearch({ thresholdN: 0, cheeseGrams, inventory }),
    [cheeseGrams, inventory],
  );
  const chosen: RecipeMatchResult | null =
    results.find(r => r.recipe.id === chosenId) ?? null;
  const list = useMemo(
    () => (chosen ? buildShoppingList(chosen, inventory, DEMO_NOW) : null),
    [chosen, inventory],
  );

  const session = useMemo(
    () =>
      inCall && chosen
        ? new ShoppingCallSession({ chosen, strictMatches: strict, inventory, now: DEMO_NOW })
        : null,
    [inCall, chosen, strict, inventory],
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        screen: { flex: 1, backgroundColor: tokens.background },
        content: { padding: 16, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 },
        title: { fontSize: 22, fontWeight: '700', color: tokens.primaryText },
        text: { fontSize: 14, color: tokens.primaryText, marginTop: 6 },
        small: { fontSize: 13, color: tokens.secondaryText, marginTop: 6 },
        banner: {
          marginTop: 10,
          padding: 10,
          borderRadius: 10,
          backgroundColor: tokens.warningBackground,
          borderColor: tokens.datePillNearBackground,
          borderWidth: 1,
        },
        bannerText: { fontSize: 15, fontWeight: '700', color: tokens.warningText },
        row: { flexDirection: 'row', marginTop: 10 },
        cell: { flex: 1, marginRight: 8 },
        sectionTitle: { fontSize: 16, fontWeight: '700', color: tokens.primaryText, marginTop: 16, marginBottom: 6 },
        reply: {
          padding: 12,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: tokens.cardBorder,
          backgroundColor: tokens.cardSurface,
          marginTop: 12,
        },
        input: {
          borderWidth: 1,
          borderColor: tokens.cardBorder,
          borderRadius: 12,
          padding: 10,
          color: tokens.primaryText,
          marginTop: 10,
        },
        talk: {
          minHeight: 56,
          borderRadius: 28,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: tokens.cardBorder,
          marginTop: 10,
        },
        talkText: { fontSize: 17, fontWeight: '700', color: tokens.primaryText },
        gap: { height: 8 },
      }),
    [tokens, insets.top, insets.bottom],
  );

  if (inCall && chosen && session) {
    return (
      <CallView
        key={`${chosen.recipe.id}-${cheeseGrams}`}
        styles={styles}
        voice={voice}
        session={session}
        titleOf={id => strict.concat(results).find(r => r.recipe.id === id)?.recipe.title ?? null}
        onLeave={() => setInCall(false)}
      />
    );
  }

  const atHome = inventory.map(i => `${i.name} ${i.quantity} ${i.unit}`);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} testID="shopping-call-plan">
      <Text style={styles.title} accessibilityRole="header">
        Shopping Call (simulation)
      </Text>
      <Text style={styles.small}>
        Demo data only. Nothing is written to your fridge. No real phone call is made.
      </Text>

      <Text style={styles.sectionTitle}>Demo basket</Text>
      <Text style={styles.text} testID="basket-selected">
        Selected for the search: Eggs 3 pcs
      </Text>
      <Text style={styles.text} testID="basket-home">
        {`At home, not selected: ${atHome.filter(a => !a.startsWith('Eggs')).join(', ')}`}
      </Text>
      <Text style={styles.text}>Butter: none at home</Text>
      <View style={styles.row}>
        {[50, 20].map(g => (
          <View key={g} style={styles.cell}>
            <PillButton
              label={`Cheese ${g} g${g === cheeseGrams ? ' ✓' : ''}`}
              variant="secondary"
              compact
              onPress={() => {
                setCheeseGrams(g);
                setChosenId(null);
              }}
              testID={`cheese-${g}`}
            />
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Missing ingredients allowed (N)</Text>
      <View style={styles.row}>
        {[0, 1, 2].map(n => (
          <View key={n} style={styles.cell}>
            <PillButton
              label={`N = ${n}${n === thresholdN ? ' ✓' : ''}`}
              variant="secondary"
              compact
              onPress={() => {
                setThresholdN(n);
                if (!results.some(r => r.recipe.id === chosenId)) {
                  setChosenId(null);
                }
              }}
              testID={`n-${n}`}
            />
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Recipes that fit (tap one to choose)</Text>
      {results.length === 0 ? (
        <Text style={styles.text} testID="no-results">
          No recipe fits at N = {thresholdN}.
        </Text>
      ) : (
        results.map(r => (
          <View key={r.recipe.id}>
            <RecipeResultCard
              result={r}
              onPress={() => setChosenId(r.recipe.id)}
              testID={`result-${r.recipe.id}`}
            />
            {r.recipe.id === chosenId ? (
              <Text style={styles.small} testID={`chosen-${r.recipe.id}`}>
                Chosen
              </Text>
            ) : null}
          </View>
        ))
      )}

      {list ? <ShoppingListView list={list} /> : null}

      <PillButton
        label="Simulate shopping call"
        disabled={chosen === null}
        hint={chosen === null ? 'Choose a recipe first' : undefined}
        onPress={() => setInCall(true)}
        testID="simulate-call"
      />
      <View style={styles.gap} />
      <PillButton label="Close" variant="secondary" onPress={onClose} testID="shopping-close" />
    </ScrollView>
  );
}

interface CallViewProps {
  styles: Record<string, any>;
  voice?: Voice;
  session: ShoppingCallSession;
  titleOf: (id: string) => string | null;
  onLeave: () => void;
}

function CallView({ styles, voice, session, titleOf, onLeave }: CallViewProps) {
  const controller = useRef<ShoppingCallController | null>(null);
  if (controller.current === null) {
    controller.current = new ShoppingCallController(session, voice ?? createNativeVoice(), titleOf);
  }
  const c = controller.current;
  const [state, setState] = useState<ShoppingCallState>(c.getState());
  const [typed, setTyped] = useState('');
  const { tokens } = useTheme();

  useEffect(() => {
    const unsubscribe = c.subscribe(setState);
    c.start();
    return () => {
      unsubscribe();
      c.dispose(); // leaving the screen stops speech and the microphone
    };
  }, [c]);

  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
      testID="shopping-call-call"
    >
      <View style={styles.banner} testID="simulated-call-banner">
        <Text style={styles.bannerText}>Simulated call</Text>
        <Text style={styles.small}>No phone number, no Twilio, no real call.</Text>
      </View>

      <View style={styles.reply}>
        {state.lastHeard ? (
          <Text style={styles.small} testID="call-heard">{`You: ${state.lastHeard}`}</Text>
        ) : null}
        <Text style={styles.text} testID="call-reply">
          {state.lastReply}
        </Text>
        {state.speaking ? <Text style={styles.small}>Speaking…</Text> : null}
        {state.ended ? (
          <Text style={styles.small} testID="call-ended">
            Call ended.
          </Text>
        ) : null}
      </View>
      {state.notice ? (
        <Text style={styles.small} testID="call-notice">
          {state.notice}
        </Text>
      ) : null}

      <Text style={styles.sectionTitle}>Shopping list</Text>
      <ShoppingListView list={state.recommendation} />

      {state.pendingTitle ? (
        <View style={styles.row}>
          <View style={styles.cell}>
            <PillButton
              label={`Yes, switch to ${state.pendingTitle.toLowerCase()}`}
              compact
              onPress={() => c.ask('yes')}
              testID="call-yes"
            />
          </View>
          <View style={styles.cell}>
            <PillButton label="No, keep" variant="secondary" compact onPress={() => c.ask('no')} testID="call-no" />
          </View>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Ask</Text>
      {QUESTIONS.map((q, i) => (
        <View key={q}>
          <PillButton
            label={q}
            variant="secondary"
            disabled={state.ended}
            onPress={() => c.ask(q)}
            testID={`ask-${i}`}
          />
          <View style={styles.gap} />
        </View>
      ))}
      <TextInput
        style={styles.input}
        value={typed}
        onChangeText={setTyped}
        placeholder="Type a question"
        placeholderTextColor={tokens.secondaryText}
        editable={!state.ended}
        onSubmitEditing={() => {
          if (typed.trim() !== '') {
            c.ask(typed);
            setTyped('');
          }
        }}
        returnKeyType="send"
        testID="call-input"
      />
      <View style={styles.row}>
        <View style={styles.cell}>
          <PillButton
            label="Ask"
            compact
            disabled={state.ended || typed.trim() === ''}
            onPress={() => {
              c.ask(typed);
              setTyped('');
            }}
            testID="call-ask"
          />
        </View>
        <View style={styles.cell}>
          <PillButton label="Repeat" variant="secondary" compact disabled={state.ended} onPress={() => c.repeat()} testID="call-repeat" />
        </View>
        <View style={styles.cell}>
          <PillButton label="End" variant="secondary" compact disabled={state.ended} onPress={() => c.end()} testID="call-end" />
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Hold to talk"
        accessibilityHint="Hold, ask a question, then let go"
        disabled={state.ended}
        onPressIn={() => {
          c.pressTalk();
        }}
        onPressOut={() => {
          c.releaseTalk();
        }}
        style={[styles.talk, state.listening ? { backgroundColor: tokens.primaryAction } : null]}
        testID="call-talk"
      >
        <Text style={styles.talkText}>
          {state.listening ? 'Listening… let go to send' : 'Hold to talk'}
        </Text>
      </Pressable>
      <View style={styles.gap} />
      <PillButton label="Back to the plan" variant="secondary" onPress={onLeave} testID="call-back" />
    </ScrollView>
  );
}
