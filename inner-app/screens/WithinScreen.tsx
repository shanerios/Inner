import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { WITHIN_IDLE_MS } from '../core/withinGesture';
import type { WebView } from 'react-native-webview';
import LabProceduralOrb from '../components/LabProceduralOrb';
import { useLabOrbs } from '../components/LabOrbSession';
import type { LabOrbMaterial } from '../core/labOrbHtml';

const materials = {
  guardian: { name: 'Guardians', image: require('../assets/images/guardian_orb.png') },
  inner: { name: 'Inner', image: require('../assets/images/orb-enhanced.png') },
};
const controls = [
  ['left', '↶', 'Rotate left'], ['out', '−', 'Zoom out'], ['reset', 'Reset', 'Reset view'],
  ['in', '+', 'Zoom in'], ['right', '↷', 'Rotate right'],
] as const;

export default function WithinScreen() {
  const navigation = useNavigation();
  const focused = useIsFocused();
  const [enabled] = useLabOrbs();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { params } = useRoute<RouteProp<{ Within: { material: LabOrbMaterial; autoReturn: boolean } }, 'Within'>>();
  const [material, setMaterial] = useState<LabOrbMaterial>(params.material);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const leaving = useRef(false);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('');
  const web = useRef<WebView>(null);
  const stopClock = useCallback(() => {
    if (idle.current !== null) clearTimeout(idle.current);
    idle.current = null;
  }, []);
  const leave = useCallback(() => {
    if (leaving.current || !navigation.isFocused() || AppState.currentState !== 'active') return;
    leaving.current = true;
    stopClock();
    navigation.goBack();
  }, [navigation, stopClock]);
  const restartClock = useCallback(() => {
    stopClock();
    if (params.autoReturn && focused && foreground && ready && !leaving.current) {
      idle.current = setTimeout(leave, WITHIN_IDLE_MS);
    }
  }, [params.autoReturn, focused, foreground, ready, leave, stopClock]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      stopClock();
      setForeground(state === 'active');
    });
    return () => sub.remove();
  }, [stopClock]);
  useEffect(() => {
    restartClock();
    return stopClock;
  }, [restartClock, stopClock]);
  const usable = height - insets.top - insets.bottom;
  const compact = usable < 530;
  const size = Math.max(1, Math.min(width * 0.92, usable - (compact ? 154 : 272), 620));
  return (
    <LinearGradient colors={['#080b18', '#02030a', '#080916']}
      style={[styles.page, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Within</Text>
        <Pressable onPress={leave} accessibilityRole="button" hitSlop={8} style={styles.done}>
          <Text style={styles.gold}>Done</Text>
        </Pressable>
      </View>
      <View style={styles.picker}>
        {(['inner', 'guardian'] as const).map(key => (
          <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === material }}
            onPressIn={stopClock} onPressOut={restartClock} onPress={() => setMaterial(key)} style={[styles.choice, key === material && styles.selected]}>
            <Text style={key === material ? styles.gold : styles.muted}>{materials[key].name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.stage}>
        {enabled && <View style={{ width: size, height: size }}>
          <LabProceduralOrb material={material} size={size} inspectionRef={web} active={focused}
            onInspection={event => {
              if (event === 'within-close') leave();
              else if (event === 'within-touch') stopClock();
              else restartClock();
            }}
            fallback={materials[material].image} onReadyChange={setReady} onStatusChange={setStatus} />
        </View>}
      </View>
      {!compact && <Text style={styles.hint}>{ready ? 'Drag to turn  ·  Pinch in at 1× to return' : status}</Text>}
      <View style={[styles.controls, !compact && { marginBottom: 28 }]}>
        {controls.map(([action, label, name]) => (
          <Pressable key={action} accessibilityRole="button" accessibilityLabel={name}
            onPressIn={stopClock} onPressOut={restartClock} disabled={!ready} style={({ pressed }) => [styles.control, { opacity: !ready ? 0.3 : pressed ? 0.5 : 1 }]}
            onPress={() => web.current?.injectJavaScript(`window.withinControl?.('${action}');true;`)}>
            <Text style={action === 'reset' ? styles.gold : styles.icon}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center' },
  header: { height: 58, width: '100%', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'CalSans-SemiBold', color: '#f5f0e9', fontSize: 25 },
  done: { position: 'absolute', right: 22, paddingVertical: 12 },
  picker: { flexDirection: 'row', backgroundColor: '#131522', borderRadius: 24, padding: 3 },
  choice: { borderRadius: 22, minWidth: 108, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  selected: { backgroundColor: '#302938' },
  gold: { color: '#efcf9d', fontSize: 15, fontFamily: 'CalSans-SemiBold' },
  muted: { color: '#c2c5db', fontSize: 15 },
  stage: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  hint: { color: '#b2b6cc', fontSize: 14, marginBottom: 18 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', width: '94%', maxWidth: 400 },
  control: { minHeight: 46, minWidth: 46, justifyContent: 'center', alignItems: 'center' },
  icon: { fontSize: 25, color: '#e3e7fb' },
});
