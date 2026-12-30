import React, { useEffect, useMemo, useState } from 'react';
import { AppState, Image, PixelRatio, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { WebView } from 'react-native-webview';
import { INNER_LAB_BUILD } from '../core/innerLab';
import { labOrbResolution, makeLabOrbHtml, orbScaleX, type LabOrbMaterial } from '../core/labOrbHtml';

type Props = {
  material: LabOrbMaterial;
  size: number;
  fingerprint?: number;
  cacheFrame?: boolean;
  fallback: ImageSourcePropType;
  active: boolean;
  onInspection?: (event: 'within-touch' | 'within-release' | 'within-close') => void;
  inspectionRef?: React.RefObject<WebView | null>;
  children?: React.ReactNode;
  fallbackScale?: number;
  onReadyChange?: (ready: boolean) => void;
  onStatusChange?: (status: string) => void;
};

function OriginalOrb({ source, scale = 1 }: { source: ImageSourcePropType; scale?: number }) {
  return <Image source={source} resizeMode="contain" accessible={false} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', transform: [{ scale }] }]} />;
}

// One lossless frame per face, bounded across fingerprint and size changes.
const homeFrames = new Map<LabOrbMaterial, { pixels: number; fingerprint: number; uri: string }>();

function RenderOrb({ onInspection, inspectionRef, children, material, cacheFrame, fingerprint = 0, size, fallback, fallbackScale, onReadyChange, onStatusChange }: Omit<Props, 'active'>) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const pixels = labOrbResolution(size, PixelRatio.get());
  const snapshot = !!cacheFrame && !inspectionRef;
  const [uri, setUri] = useState(() => {
    const cached = snapshot && homeFrames.get(material);
    return cached && cached.pixels === pixels && cached.fingerprint === fingerprint ? cached.uri : undefined;
  });
  const source = useMemo(() => uri ? null : ({
    html: makeLabOrbHtml(material, pixels, !!inspectionRef, fingerprint, snapshot),
  }), [material, pixels, inspectionRef, fingerprint, snapshot, uri]);
  const imageSource = useMemo(() => uri ? { uri } : undefined, [uri]);
  useEffect(() => {
    onReadyChange?.(status === 'ready');
    return () => onReadyChange?.(false);
  }, [status, onReadyChange]);
  const fail = () => {
    if (uri && homeFrames.get(material)?.uri === uri) homeFrames.delete(material);
    setStatus('failed');
  };
  useEffect(() => {
    const name = material === 'guardian' ? 'Guardians' : material === 'ember' ? 'Inner Flame' : 'Inner';
    onStatusChange?.(status === 'ready' ? name + ': procedural frame ready' : status === 'failed' ? name + ': PNG fallback (renderer unavailable)' : name + ': preparing renderer');
  }, [status, material, onStatusChange]);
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
            homeFrames.set(material, { pixels, fingerprint, uri });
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

/** Mount only in Lab and while Home is visible. Original image is the fail-closed path. */
export default function LabProceduralOrb({ onInspection, inspectionRef, children, material, cacheFrame, fingerprint = 0, size, fallback, fallbackScale, active, onReadyChange, onStatusChange }: Props) {
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => sub.remove();
  }, []);
  if (!INNER_LAB_BUILD || !active || !foreground) return <OriginalOrb source={fallback} scale={fallbackScale} />;
  // Key by material and pixel dimensions; stale ready messages cannot uncover a different material.
  return <RenderOrb key={material + ':' + labOrbResolution(size, PixelRatio.get()) + ':' + fingerprint} fingerprint={fingerprint} cacheFrame={cacheFrame}
    onInspection={onInspection} inspectionRef={inspectionRef} onReadyChange={onReadyChange} material={material} size={size} fallback={fallback} fallbackScale={fallbackScale} onStatusChange={onStatusChange}>
    {children}
  </RenderOrb>;
}

const styles = StyleSheet.create({
  transparent: { backgroundColor: 'transparent', flex: 1 },
});
