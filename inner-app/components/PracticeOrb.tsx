import React from 'react';
import { Animated, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { useIsFocused } from '@react-navigation/native';
import { ORB_IMAGE_FILL } from '../core/splashLayout';
import { useLabOrbs } from './LabOrbSession';
import LabProceduralOrb from './LabProceduralOrb';

type Props = React.PropsWithChildren<{
  size: number;
  heat?: Animated.Value;
  source: ImageSourcePropType;
  artwork?: 'splash' | 'home' | 'ember';
}>;

// Keep the original square, parent animation and hit area. The splash image
// includes transparent padding and the procedural surface is already centred.
export default function PracticeOrb({ size, source, artwork = 'splash', heat, children }: Props) {
  const [enabled, , fingerprint] = useLabOrbs();
  const focused = useIsFocused();
  if (!enabled || !focused) return <>{children}</>;
  const scale = artwork === 'splash' ? ORB_IMAGE_FILL / .984 : artwork === 'ember' ? .897 / .984 : 1;
  const diameter = size * scale;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: diameter, height: diameter }}>
        <LabProceduralOrb cacheFrame="transient" active material={artwork === 'ember' ? 'ember' : 'inner'} fingerprint={fingerprint} size={diameter}
          fallback={source} fallbackScale={1 / scale}>
          {artwork === 'ember' && heat && <EmberLight heat={heat} />}
        </LabProceduralOrb>
      </View>
    </View>
  );
}

// Reuse the ritual's native breath. No additional clock or shader redraws.
function EmberLight({ heat }: { heat: Animated.Value }) {
  const opacity = heat.interpolate({ inputRange: [.3, .5], outputRange: [.02, .35], extrapolate: 'clamp' });
  const translateY = heat.interpolate({ inputRange: [.3, .5], outputRange: [0, -5], extrapolate: 'clamp' });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity, transform: [{ translateY }] }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="coal" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#ffb445" />
            <Stop offset=".48" stopColor="#ff5e11" stopOpacity=".54" />
            <Stop offset="1" stopColor="#ee3104" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx="53" cy="77" rx="31" ry="20" fill="url(#coal)" />
        <Ellipse cx="61" cy="29" rx="20" ry="19" fill="url(#coal)" opacity=".58" />
      </Svg>
    </Animated.View>
  );
}
