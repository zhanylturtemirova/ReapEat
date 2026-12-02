/**
 * One-time "costume comes off" sequence for the celebration card (ST05, R11.2).
 * The costumed ghost shows for a short moment, crossfades to the normal ghost and the ghost makes
 * one small hop, then rests still. Nothing loops. The sequence is decoration only: it never
 * blocks the screen, it is hidden from VoiceOver, and it says nothing about food.
 * Reduce Motion: only the final still normal ghost is shown at once, with no movement or fade.
 * Interim art (see src/assets/reference/README.md).
 */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import Ghost from './Ghost';

export const COSTUME_HOLD_MS = 500;
export const CROSSFADE_MS = 250;
export const HOP_HEIGHT = 14;
export const HOP_SCALE = 1.08;
// Upper bound for the whole sequence. A safety timer ends it here even if a spring has not
// reported completion, so the costume layer can never stay mounted.
export const SEQUENCE_MAX_MS = 1700;

const NORMAL_RATIO = 224 / 288;
const SPRING = {
  stiffness: 320,
  damping: 18,
  mass: 1,
  useNativeDriver: true,
} as const;

type Mode = 'pending' | 'animating' | 'done';

export default function GhostCostumeOff({ size = 120 }: { size?: number }) {
  const [mode, setMode] = useState<Mode>('pending');
  const fade = useRef(new Animated.Value(0)).current; // 0 costume, 1 normal
  const hop = useRef(new Animated.Value(0)).current;
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const started = useRef(false);

  useEffect(() => {
    alive.current = true;
    const finish = () => {
      if (safety.current) {
        clearTimeout(safety.current);
        safety.current = null;
      }
      if (alive.current) {
        setMode('done');
      }
    };
    const stop = () => {
      anim.current?.stop();
      anim.current = null;
    };
    const begin = () => {
      if (started.current) {
        return;
      }
      started.current = true;
      setMode('animating');
      const seq = Animated.sequence([
        Animated.delay(COSTUME_HOLD_MS),
        Animated.parallel([
          Animated.timing(fade, {
            toValue: 1,
            duration: CROSSFADE_MS,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.spring(hop, { toValue: 1, ...SPRING }),
            Animated.spring(hop, { toValue: 0, ...SPRING }),
          ]),
        ]),
      ]);
      anim.current = seq;
      safety.current = setTimeout(() => {
        stop();
        finish();
      }, SEQUENCE_MAX_MS);
      seq.start(({ finished }) => {
        if (finished) {
          finish();
        }
      });
    };
    const applyReduceMotion = (on: boolean) => {
      if (!alive.current) {
        return;
      }
      if (on) {
        stop();
        started.current = true; // no sequence later in this visit
        finish();
      } else {
        begin();
      }
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then(applyReduceMotion)
      .catch(() => applyReduceMotion(false));
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      applyReduceMotion,
    );
    return () => {
      alive.current = false;
      sub.remove();
      stop();
      if (safety.current) {
        clearTimeout(safety.current);
        safety.current = null;
      }
    };
  }, [fade, hop]);

  const boxStyle = { width: size, height: size * NORMAL_RATIO };
  const hopStyle = {
    transform: [
      {
        translateY: hop.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -HOP_HEIGHT],
        }),
      },
      {
        scale: hop.interpolate({
          inputRange: [0, 1],
          outputRange: [1, HOP_SCALE],
        }),
      },
    ],
  };
  return (
    <View
      style={[styles.box, boxStyle]}
      testID="ghost-costume-off"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {mode === 'done' ? (
        <View style={styles.layer} testID="ghost-final">
          <Ghost variant="normal" size={size} testID="ghost-normal-image" />
        </View>
      ) : null}
      {mode === 'animating' ? (
        <Animated.View style={[styles.layer, hopStyle]} testID="ghost-moving">
          <Animated.View
            style={[
              styles.layer,
              {
                opacity: fade.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 0],
                }),
              },
            ]}
            testID="ghost-costume-layer"
          >
            <Ghost variant="reaper" size={size} testID="ghost-costume-image" />
          </Animated.View>
          <Animated.View
            style={[styles.layer, { opacity: fade }]}
            testID="ghost-normal-layer"
          >
            <Ghost variant="normal" size={size} testID="ghost-normal-image" />
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
