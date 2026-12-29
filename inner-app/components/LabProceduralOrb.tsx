import React, { useEffect, useMemo, useState } from 'react';
import { AppState, Image, PixelRatio, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { WebView } from 'react-native-webview';
import { INNER_LAB_BUILD } from '../core/innerLab';
import { labOrbResolution, makeLabOrbHtml, type LabOrbMaterial } from '../core/labOrbHtml';

type Props = {
  material: LabOrbMaterial;
  size: number;
  fallback: ImageSourcePropType;
  active: boolean;
  children?: React.ReactNode;
  fallbackScale?: number;
  onReadyChange?: (ready: boolean) => void;
  onStatusChange?: (status: string) => void;
};

function OriginalOrb({ source, scale = 1 }: { source: ImageSourcePropType; scale?: number }) {
  return <Image source={source} resizeMode="contain" accessible={false} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', transform: [{ scale }] }]} />;
}

function RenderOrb({ children, material, size, fallback, fallbackScale, onReadyChange, onStatusChange }: Omit<Props, 'active'>) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const pixels = labOrbResolution(size, PixelRatio.get());
  const source = useMemo(() => ({ html: makeLabOrbHtml(material, pixels) }), [material, pixels]);
  useEffect(() => {
    onReadyChange?.(status === 'ready');
    return () => onReadyChange?.(false);
  }, [status, onReadyChange]);
  const fail = () => setStatus('failed');
  useEffect(() => {
    const name = material === 'guardian' ? 'Guardians' : 'Inner';
    onStatusChange?.(status === 'ready' ? name + ': procedural frame ready' : status === 'failed' ? name + ': PNG fallback (renderer unavailable)' : name + ': preparing renderer');
  }, [status, material, onStatusChange]);
  useEffect(() => {
    if (status !== 'loading') return;
    const timer = setTimeout(fail, 8000);
    return () => clearTimeout(timer);
  }, [status]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessible={false}>
      {status !== 'ready' && <OriginalOrb source={fallback} scale={fallbackScale} />}
      {status !== 'failed' && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: status === 'ready' ? 1 : 0 }]}
          importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <WebView
            source={source}
            originWhitelist={['*']}
            onShouldStartLoadWithRequest={({ url }) => url === 'about:blank' || url.startsWith('data:text/html')}
            onMessage={({ nativeEvent }) => {
              if (nativeEvent.data === 'orb-ready') setStatus(prev => prev === 'failed' ? prev : 'ready');
              else if (nativeEvent.data === 'orb-failed') fail();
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
export default function LabProceduralOrb({ children, material, size, fallback, fallbackScale, active, onReadyChange, onStatusChange }: Props) {
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => sub.remove();
  }, []);
  if (!INNER_LAB_BUILD || !active || !foreground) return <OriginalOrb source={fallback} scale={fallbackScale} />;
  // Key by material and pixel dimensions; stale ready messages cannot uncover a different material.
  return <RenderOrb key={material + ':' + labOrbResolution(size, PixelRatio.get())}
    onReadyChange={onReadyChange} material={material} size={size} fallback={fallback} fallbackScale={fallbackScale} onStatusChange={onStatusChange}>
    {children}
  </RenderOrb>;
}

const styles = StyleSheet.create({
  transparent: { backgroundColor: 'transparent', flex: 1 },
});
