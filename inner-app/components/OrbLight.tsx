import React, { memo, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

export function useOrbMotion() {
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    let current = true;
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (current) setMotion(!reduced);
    }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => {
      current = false;
      setMotion(!reduced);
    });
    return () => { current = false; sub.remove(); };
  }, []);

  return motion;
}

type LightProps = {
  coreOpacity: Animated.AnimatedInterpolation<number>;
  coreScale: Animated.AnimatedInterpolation<number>;
  glintOpacity: Animated.AnimatedInterpolation<number>;
  rotation: Animated.AnimatedInterpolation<string>;
};

export function OrbLight({ coreOpacity, coreScale, glintOpacity, rotation }: LightProps) {
  return <>
    <Animated.View style={[StyleSheet.absoluteFill, {
      opacity: coreOpacity, transform: [{ scale: coreScale }],
    }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="core" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#c3ebff" />
            <Stop offset="0.32" stopColor="#75c6ff" stopOpacity={0.74} />
            <Stop offset="0.72" stopColor="#486efb" stopOpacity={0.28} />
            <Stop offset="1" stopColor="#324dea" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="50" cy="55" rx="41" ry="38" fill="url(#core)" />
      </Svg>
    </Animated.View>
    <Animated.View style={[StyleSheet.absoluteFill, {
      opacity: glintOpacity,
      transform: [{ rotate: rotation }],
    }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="glint" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#f3fbff" />
            <Stop offset="0.45" stopColor="#b1e1ff" stopOpacity={0.58} />
            <Stop offset="1" stopColor="#97c7ff" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx="50" cy="17" rx="24" ry="12" fill="url(#glint)" />
      </Svg>
    </Animated.View>
  </>;
}

// Enter gently even if WebGL becomes ready at the peak of Home's shared breath.
export const HomeOrbLight = memo(function HomeOrbLight({ breath }: { breath: Animated.Value }) {
  const motion = useOrbMotion();
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!motion) return;
    const entry = Animated.timing(fade, { toValue: 1, duration: 900, useNativeDriver: true, isInteraction: false });
    entry.start();
    return () => { entry.stop(); fade.setValue(0); };
  }, [motion, fade]);
  if (!motion) return null;
  const inputRange = [0, 0.5, 1];
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade }]}>
      <OrbLight
        coreOpacity={breath.interpolate({ inputRange, outputRange: [0, 0.14, 0.4] })}
        coreScale={breath.interpolate({ inputRange, outputRange: [0.64, 0.88, 1] })}
        glintOpacity={breath.interpolate({ inputRange, outputRange: [0.04, 0.42, 0.16] })}
        rotation={breath.interpolate({ inputRange, outputRange: ['-36deg', '6deg', '48deg'] })}
      />
    </Animated.View>
  );
});
