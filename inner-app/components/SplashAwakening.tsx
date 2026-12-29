import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { OrbLight, useOrbMotion } from './OrbLight';

type Props = React.PropsWithChildren<{ ready: boolean; size: number; inset: number }>;

// The same WebView stays mounted through the cut. Only native opacity and
// transforms animate, so the expensive material still draws exactly once.
export default function SplashAwakening({ ready, size, inset, children }: Props) {
  const time = useRef(new Animated.Value(0)).current;
  const motion = useOrbMotion();
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!motion || !ready || settled) return;
    const breath = Animated.timing(time, {
      toValue: 1, delay: 1450, duration: 4800,
      easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    });
    breath.start(({ finished }) => { if (finished) setSettled(true); });
    return () => { breath.stop(); time.setValue(0); };
  }, [motion, ready, settled, time]);

  // Sample a smooth asymmetric rise and fall for native interpolation.
  const curve = (peak: number, amount: number, base = 0) => {
    const inputRange = Array.from({ length: 41 }, (_, i) => i / 40);
    return time.interpolate({
      inputRange,
      outputRange: inputRange.map(t => {
        const phase = t < peak ? t / peak : (1 - t) / (1 - peak);
        return base + amount * (1 - Math.cos(Math.PI * phase)) / 2;
      }),
    });
  };
  const awake = ready && motion && !settled;
  return (
    <Animated.View pointerEvents="none" style={{
      position: 'absolute', top: inset, left: inset, width: size, height: size,
      transform: [{ scale: awake ? curve(0.44, 0.036, 1) : 1 }],
    }}>
      {children}
      {awake && (
        <OrbLight
          coreOpacity={curve(0.37, 0.46)}
          coreScale={curve(0.51, 0.28, 0.72)}
          glintOpacity={curve(0.5, 0.52)}
          rotation={time.interpolate({ inputRange: [0, 1], outputRange: ['-38deg', '58deg'] })}
        />
      )}
    </Animated.View>
  );
}
