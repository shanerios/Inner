import { useOrbDays } from './LabOrbSession';
import { growthStage } from '../core/orbEvolution';
import { isPersonalOrbSeed } from '../core/orbFingerprints';
import { framePath, findFrame, storeFrame, discardFrame } from '../core/orbFrameCache';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Image, PixelRatio, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { WebView } from 'react-native-webview';
import { PROCEDURAL_ORBS } from '../core/innerLab';
import { labOrbResolution, makeLabOrbHtml, orbScaleX, type LabOrbMaterial } from '../core/labOrbHtml';

type Props = {
  material: LabOrbMaterial;
  size: number;
  fingerprint?: number;
  // Home (true) and splash persist separately. Practice snapshots last one mount.
  cacheFrame?: boolean | 'transient' | 'splash';
  fallback: ImageSourcePropType;
  active: boolean;
  onInspection?: (event: 'within-touch' | 'within-release' | 'within-close') => void;
  inspectionStage?: number;
  inspectionRef?: React.RefObject<WebView | null>;
  children?: React.ReactNode;
  fallbackScale?: number;
  onReadyChange?: (ready: boolean) => void;
  onStatusChange?: (status: string) => void;
};

function OriginalOrb({ source, scale = 1 }: { source: ImageSourcePropType; scale?: number }) {
  return <Image source={source} resizeMode="contain" accessible={false} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', transform: [{ scale }] }]} />;
}

function RenderOrb({ stage, onInspection, inspectionRef, children, material, cacheFrame, fingerprint = 0, size, fallback, fallbackScale, onReadyChange, onStatusChange }: Omit<Props, 'active'> & { stage: number }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const pixels = labOrbResolution(size, PixelRatio.get());
  const snapshot = !!cacheFrame && !inspectionRef;
  const path = snapshot && (cacheFrame === true || cacheFrame === 'splash')
    ? framePath(cacheFrame === true ? 'home' : 'splash', material, pixels, fingerprint, stage) : undefined;
  // null waits for disk. undefined starts a fresh render.
  const [uri, setUri] = useState<string | null | undefined>(path ? null : undefined);
  useEffect(() => {
    if (!path) return;
    let active = true;
    void findFrame(path).then(hit => { if (active) setUri(hit); });
    return () => { active = false; };
  }, [path]);
  // Start Within on the selected artwork. Subsequent changes use the live
  // inspector bridge so the current rotation and zoom survive each change.
  const [initial] = useState({ fingerprint, stage });
  const drawIndex = inspectionRef ? initial.fingerprint : fingerprint;
  const drawStage = inspectionRef ? initial.stage : stage;
  const source = useMemo(() => uri !== undefined ? null : ({
    html: makeLabOrbHtml(material, pixels, !!inspectionRef, drawIndex, snapshot, drawStage),
  }), [material, pixels, inspectionRef, drawIndex, snapshot, uri, drawStage]);
  const imageSource = useMemo(() => uri ? { uri } : undefined, [uri]);
  useEffect(() => {
    onReadyChange?.(status === 'ready');
    return () => onReadyChange?.(false);
  }, [status, onReadyChange]);
  const fail = () => {
    if (path && uri === path) {
      void discardFrame(path);
      setStatus('loading');
      setUri(undefined);
      return;
    }
    setStatus('failed');
  };
  useEffect(() => {
    const name = material === 'guardian' ? 'Guardians' : material === 'ember' ? 'Inner Flame' : 'Inner';
    onStatusChange?.(status === 'ready' ? name + (path && uri === path ? ': saved frame ready' : ': procedural frame ready') : status === 'failed' ? name + ': Original artwork (renderer unavailable)' : name + ': preparing renderer');
  }, [status, material, onStatusChange, path, uri]);
  useEffect(() => {
    if (status !== 'loading') return;
    const timer = setTimeout(fail, 8000);
    return () => clearTimeout(timer);
  }, [status, uri, material]);

  return (
    <View pointerEvents={inspectionRef ? 'auto' : 'none'} style={StyleSheet.absoluteFill} accessible={false}>
      {status !== 'ready' && <OriginalOrb source={fallback} scale={fallbackScale} />}
      {status !== 'failed' && uri && imageSource && (
        <Image source={imageSource} accessible={false} fadeDuration={0} resizeMode="contain"
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: status === 'ready' ? 1 : 0,
            transform: [{ scaleX: orbScaleX(material) }] }]}
          onLoad={() => {
            if (path && uri !== path) void storeFrame(path, uri);
            setStatus('ready');
          }}
          onError={fail} />
      )}
      {status !== 'failed' && source && (
        <View pointerEvents={inspectionRef ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { opacity: status === 'ready' ? 1 : 0 }]}
          importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <WebView
            ref={inspectionRef}
            source={source}
            originWhitelist={['*']}
            onShouldStartLoadWithRequest={({ url }) => url === 'about:blank' || url.startsWith('data:text/html')}
            onMessage={({ nativeEvent }) => {
              if (snapshot) {
                const frame = nativeEvent.data;
                if (frame.startsWith('data:image/png;base64,iVBOR') && frame.length <= 6000000) setUri(frame);
                else fail();
                return;
              }
              if (nativeEvent.data === 'orb-ready') setStatus(prev => prev === 'failed' ? prev : 'ready');
              else if (nativeEvent.data === 'orb-failed') fail();
              else if (inspectionRef && status === 'ready' && (nativeEvent.data === 'within-touch' ||
                nativeEvent.data === 'within-release' || nativeEvent.data === 'within-close')) {
                onInspection?.(nativeEvent.data);
              }
            }}
            onError={fail}
            onHttpError={fail}
            onRenderProcessGone={fail}
            onContentProcessDidTerminate={fail}
            androidLayerType="hardware"
            style={styles.transparent}
            containerStyle={styles.transparent}
            scrollEnabled={false}
            bounces={false}
            automaticallyAdjustContentInsets={false}
            javaScriptEnabled
            javaScriptCanOpenWindowsAutomatically={false}
            allowFileAccess={false}
            allowUniversalAccessFromFileURLs={false}
            domStorageEnabled={false}
            mixedContentMode="never"
            setSupportMultipleWindows={false}
            accessible={false}
          />
        </View>
      )}
      {status === 'ready' && children}
    </View>
  );
}

// Home loses focus before the next screen covers it. Keep only an already
// decoded Home image through that transition, never a live renderer.
function OrbGate({ active, onReadyChange, children, ...props }: Props & { stage: number }) {
  const [ready, setReady] = useState(false);
  const reportReady = useCallback((value: boolean) => {
    setReady(value);
    onReadyChange?.(value);
  }, [onReadyChange]);
  if (!active && !(props.cacheFrame === true && !props.inspectionRef && ready)) {
    return <OriginalOrb source={props.fallback} scale={props.fallbackScale} />;
  }
  return <RenderOrb {...props} onReadyChange={reportReady}>{active && children}</RenderOrb>;
}

export default function LabProceduralOrb(props: Props) {
  const { inspectionRef, inspectionStage, material, cacheFrame, fingerprint = 0, size, fallback, fallbackScale } = props;
  const days = useOrbDays();
  const stage = isPersonalOrbSeed(fingerprint) ? (inspectionRef ? inspectionStage ?? 0 : growthStage(days)) : 0;
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => sub.remove();
  }, []);
  if (!PROCEDURAL_ORBS || !foreground) return <OriginalOrb source={fallback} scale={fallbackScale} />;
  // Key by material and pixel dimensions; stale ready messages cannot uncover a different material.
  const variant = inspectionRef ? 'within' : [cacheFrame, fingerprint, stage].join(':');
  return <OrbGate {...props} stage={stage} key={[variant, material, labOrbResolution(size, PixelRatio.get())].join(':')} />;
}

const styles = StyleSheet.create({
  transparent: { backgroundColor: 'transparent', flex: 1 },
});
