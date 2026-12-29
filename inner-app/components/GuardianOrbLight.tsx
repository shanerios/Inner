import React, { memo, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import { useOrbMotion } from './OrbLight';

// Native timing only. The full WebGL star field remains a single rendered frame.
function useOrbit(duration: number) {
  const phase = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(phase, {
      toValue: 1, duration, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }));
    loop.start();
    return () => { loop.stop(); phase.setValue(0); };
  }, [phase, duration]);
  return phase;
}

function Starlight({ x, y, color, period, radius }: {
  x: number; y: number; color: string; period: number; radius: number;
}) {
  const phase = useOrbit(period);
  const opacity = phase.interpolate({
    inputRange: [0, 0.16, 0.39, 0.51, 0.76, 1],
    outputRange: [0.04, 0.11, 0.88, 0.69, 0.11, 0.04],
  });
  const id = 'star' + period;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#fff" />
            <Stop offset="0.23" stopColor={color} stopOpacity={0.75} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={x} cy={y} r={radius} fill={'url(#' + id + ')'} />
        <Path d={`M${x - 4} ${y} l3.6 -.36 .4 -5 .4 5 3.6 .36 -3.6 .36 -.4 5 -.4 -5 Z`}
          fill="#fff" opacity={0.84} />
      </Svg>
    </Animated.View>
  );
}

// A repeatable veil of fine particles, with room for the entire arc inside the rim.
const dust = Array.from({ length: 68 }, (_, i) => {
  const angle = i * 2.39996;
  const radius = 40 * Math.sqrt((i + 1) / 68);
  return <Circle key={i} cx={50 + radius * Math.cos(angle)} cy={50 + radius * Math.sin(angle)}
    r={0.16 + (i % 5) * 0.065} fill={i % 3 ? '#aedcff' : '#ffcc89'} opacity={0.32 + (i % 4) * 0.16} />;
});

function Sky({ breath }: { breath: Animated.Value }) {
  const drift = useOrbit(36000);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const entry = Animated.timing(fade, { toValue: 1, duration: 1000, useNativeDriver: true, isInteraction: false });
    entry.start();
    return () => entry.stop();
  }, [fade]);
  const inputRange = [0, 0.5, 1];
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade }]}>
      <Animated.View style={[StyleSheet.absoluteFill, {
        opacity: breath.interpolate({ inputRange, outputRange: [0.03, 0.22, 0.55] }),
        transform: [{ scale: breath.interpolate({ inputRange, outputRange: [0.86, 0.94, 1] }) }],
      }]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="ember" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#fff3b5" />
              <Stop offset="0.28" stopColor="#ffac38" stopOpacity={0.9} />
              <Stop offset="0.64" stopColor="#ff6614" stopOpacity={0.46} />
              <Stop offset="1" stopColor="#e8440a" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx="33" cy="68" rx="23" ry="17" fill="url(#ember)" transform="rotate(30 33 68)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, {
        transform: [{ rotate: drift.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
      }]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="mist" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#789dff" stopOpacity={0.24} />
              <Stop offset="1" stopColor="#6440cc" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx="53" cy="36" rx="32" ry="12" fill="url(#mist)" transform="rotate(-25 53 36)" />
          <Ellipse cx="43" cy="59" rx="20" ry="8" fill="url(#mist)" transform="rotate(-48 43 59)" />
          {dust}
        </Svg>
      </Animated.View>
      {/* Align each glint with a bright point in the original Guardian material. */}
      <Starlight x={72.6} y={22.5} color="#89ceff" period={5700} radius={10} />
      <Starlight x={24.1} y={65.3} color="#ffc460" period={8100} radius={8} />
      <Starlight x={67.8} y={78.8} color="#77c6ff" period={3900} radius={7} />
    </Animated.View>
  );
}

export const GuardianOrbLight = memo(function GuardianOrbLight({ breath }: { breath: Animated.Value }) {
  const motion = useOrbMotion();
  return motion ? <Sky breath={breath} /> : null;
});
