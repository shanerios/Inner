import { personalOrbSeed } from '../core/personalOrb';
import { describeFingerprint, fingerprints, personalFormation } from '../core/orbFingerprints';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { WITHIN_IDLE_MS } from '../core/withinGesture';
import type { WebView } from 'react-native-webview';
import LabProceduralOrb from '../components/LabProceduralOrb';
import { growthDays, growthStage } from '../core/orbEvolution';
import { useLabOrbs, useOrbDays } from '../components/LabOrbSession';
import type { LabOrbMaterial } from '../core/labOrbHtml';

const materials = {
  ember: { name: 'Flame', image: require('../assets/images/inner_flame_orb.png') },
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
  const [enabled, , index, setIndex] = useLabOrbs();
  const personal = React.useMemo(() => personalFormation(index), [index]);
  const actual = growthStage(useOrbDays());
  const [preview, setPreview] = useState<number | null>(null);
  const stage = personal ? preview ?? actual : 0;
  useEffect(() => { setPreview(null); }, [index]);
  const [seedError, setSeedError] = useState(false);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { params } = useRoute<RouteProp<{ Within: { material: LabOrbMaterial; autoReturn: boolean } }, 'Within'>>();
  const [material, setMaterial] = useState<LabOrbMaterial>(params.material);
  const detail = describeFingerprint(index, material);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const leaving = useRef(false);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('');
  const web = useRef<WebView>(null);
  useEffect(() => {
    if (!ready) return;
    const slot = personal ? fingerprints.length : index;
    web.current?.injectJavaScript(`window.withinFingerprint?.(${slot},${JSON.stringify(personal)},${stage});true;`);
  }, [index, ready, personal, stage]);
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
  const [stageHeight, setStageHeight] = useState<number>();
  const available = stageHeight ?? usable - (compact ? 206 : 360);
  const size = Math.max(1, Math.min(width * 0.92, available - 8, 620));
  return (
    <LinearGradient colors={['#080b18', '#02030a', '#080916']}
      style={[styles.page, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <Pressable style={styles.mine} accessibilityRole="button" disabled={!ready}
          accessibilityLabel="My fingerprint" accessibilityState={{ selected: !!personal }}
          onPressIn={stopClock} onPressOut={restartClock}
          onPress={async () => {
            setPreview(null);
            setSeedError(false);
            try {
              const seed = await personalOrbSeed();
              if (!leaving.current && navigation.isFocused()) setIndex(seed);
            } catch { setSeedError(true); }
          }}>
          <Text style={personal ? styles.gold : styles.muted}>Mine</Text>
        </Pressable>
        <Text style={styles.title}>Within</Text>
        <Pressable onPress={leave} accessibilityRole="button" hitSlop={8} style={styles.done}>
          <Text style={styles.gold}>Done</Text>
        </Pressable>
      </View>
      <View style={styles.picker}>
        {(['inner', 'guardian', 'ember'] as const).map(key => (
          <Pressable key={key} accessibilityRole="button" accessibilityLabel={materials[key].name} accessibilityState={{ selected: key === material }}
            onPressIn={stopClock} onPressOut={restartClock} onPress={() => setMaterial(key)} style={[styles.choice, key === material && styles.selected]}>
            <Text style={key === material ? styles.gold : styles.muted}>{materials[key].name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.stage} onLayout={event => setStageHeight(Math.floor(event.nativeEvent.layout.height))}>
        {enabled && <View style={{ width: size, height: size }}>
          <LabProceduralOrb fingerprint={index} inspectionStage={stage} material={material} size={size} inspectionRef={web} active={focused}
            onInspection={event => {
              if (event === 'within-close') leave();
              else if (event === 'within-touch') stopClock();
              else restartClock();
            }}
            fallback={materials[material].image} onReadyChange={setReady} onStatusChange={setStatus} />
        </View>}
      </View>
      <View style={styles.preview}>
        {[-1, 1].map(direction => (
          <Pressable key={direction} accessibilityRole="button" disabled={!ready}
            accessibilityLabel={direction < 0 ? 'Previous fingerprint' : 'Next fingerprint'}
            onPressIn={stopClock} onPressOut={restartClock}
            onPress={() => setIndex(i => ((personal ? 0 : i) + direction + fingerprints.length) % fingerprints.length)}
            style={[styles.control, direction === 1 && styles.next]}>
            <Text style={ready ? styles.icon : styles.muted}>{direction < 0 ? '‹' : '›'}</Text>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" accessibilityLabel="Show original orb" disabled={!ready}
          onPressIn={stopClock} onPressOut={restartClock} onPress={() => setIndex(0)} style={styles.label}>
          <Text style={styles.caption}>FINGERPRINT{index && !personal ? '   ' + String(index).padStart(2, '0') + ' / ' + (fingerprints.length - 1) : ''}</Text>
          <Text accessibilityLiveRegion="polite" style={styles.gold}>{ready ? personal ? 'Mine' : fingerprints[index][0] : '—'}</Text>
        </Pressable>
      </View>
      {!compact && (
        <View style={styles.detailArea}>
          {ready && detail && (
            <Text testID="formation-detail" style={styles.detail}>
              {`${detail.feature} ${detail.path} ${detail.direction}, ${detail.position}.`}
            </Text>
          )}
        </View>
      )}
      {!compact && <View style={styles.growth}>
        {personal && ready && <Pressable accessibilityRole="button" accessibilityLabel="Preview fingerprint growth"
          accessibilityHint="Cycle through practice milestones. Your saved progress stays the same."
          onPressIn={stopClock} onPressOut={restartClock} style={styles.growthButton}
          onPress={() => setPreview(current => current === null ? (actual === 0 ? 1 : 0) : current === growthDays.length - 1 ? null : current + 1)}>
          <Text style={styles.gold}>{preview === null ? (actual ? `Growth · ${growthDays[actual]} days · Preview` : 'Preview growth') :
            `Preview · ${stage === 0 ? 'Day one' : growthDays[stage] + ' practice days'}`}</Text>
        </Pressable>}
      </View>}
      {!compact && <Text style={styles.hint}>{seedError ? 'Couldn’t load Mine. Tap Mine to retry.' : ready ? 'Drag to turn  ·  Pinch in at 1× to return' : status}</Text>}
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
  mine: { position: 'absolute', left: 22, paddingVertical: 12 },
  done: { position: 'absolute', right: 22, paddingVertical: 12 },
  picker: { width: '94%', maxWidth: 360, flexDirection: 'row', backgroundColor: '#131522', borderRadius: 24, padding: 3 },
  choice: { borderRadius: 22, flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  selected: { backgroundColor: '#302938' },
  gold: { color: '#efcf9d', fontSize: 15, fontFamily: 'CalSans-SemiBold' },
  muted: { color: '#c2c5db', fontSize: 15 },
  stage: { flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center' },
  preview: { flexDirection: 'row', width: '78%', maxWidth: 280, alignItems: 'center', marginBottom: 6 },
  next: { position: 'absolute', right: 0 },
  label: { flex: 1, marginRight: 46, alignItems: 'center', justifyContent: 'center', minHeight: 46 },
  caption: { color: '#afb2c8', fontSize: 10, letterSpacing: 1.4, marginBottom: 3 },
  growth: { height: 44 },
  growthButton: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' },
  detailArea: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 18 },
  detail: { color: '#d1c6b2', fontSize: 13, lineHeight: 19, textAlign: 'center' },
  hint: { color: '#b2b6cc', fontSize: 14, marginBottom: 18 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', width: '94%', maxWidth: 400 },
  control: { minHeight: 46, minWidth: 46, justifyContent: 'center', alignItems: 'center' },
  icon: { fontSize: 25, color: '#e3e7fb' },
});
