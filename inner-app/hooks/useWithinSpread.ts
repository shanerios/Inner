import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { spreadProgress, startOrbSpread } from '../core/withinGesture';

export function useWithinSpread(
  enabled: boolean,
  bounds: React.RefObject<{ cx: number; cy: number; hitDiameter: number }>,
  start: () => void,
  enter: () => void,
) {
  // A frozen navigation screen can detach a native animation before its final
  // value reaches JS. Never reuse the previous gesture's value on return.
  const [preview, setPreview] = useState<Animated.Value | null>(null);
  const multi = useRef(false);
  const session = useMemo(() => {
    let initial = 0, amount = 0;
    let active: Animated.Value | null = null;
    const clear = () => {
      initial = amount = 0;
      active = null;
      setPreview(null);
    };
    const gesture = Gesture.Pinch().enabled(enabled).runOnJS(true)
      .onTouchesDown(({ allTouches }) => {
        clear();
        multi.current = allTouches.length > 1;
        initial = startOrbSpread(allTouches, bounds.current);
        if (initial) start();
      })
      .onTouchesMove(({ allTouches }) => {
        if (!initial || allTouches.length !== 2) return;
        const [a, b] = allTouches;
        amount = spreadProgress(initial, Math.hypot(a.x - b.x, a.y - b.y));
        if (!active && amount > 0) {
          active = new Animated.Value(0);
          setPreview(active);
        }
        active?.setValue(amount);
      })
      .onEnd((_, success) => {
        if (success && initial && amount >= 1) {
          // Remove both the scrim and scale before navigation freezes Home.
          clear();
          enter();
        }
      })
      .onFinalize(() => {
        const cancelled = active;
        active = null;
        initial = amount = 0;
        if (cancelled) {
          Animated.timing(cancelled, { toValue: 0, duration: 200, useNativeDriver: true })
            .start(() => setPreview(value => value === cancelled ? null : value));
        }
      });
    return { gesture, clear };
  }, [enabled, bounds, start, enter]);

  useEffect(() => {
    session.clear();
    multi.current = false;
    if (!enabled) return;
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') session.clear();
    });
    return () => sub.remove();
  }, [session, enabled]);

  return { gesture: session.gesture, progress: preview, multi };
}
