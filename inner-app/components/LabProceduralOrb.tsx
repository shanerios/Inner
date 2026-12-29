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
  onStatusChange: (status: string) => void;
};

function OriginalOrb({ source }: { source: ImageSourcePropType }) {
  return <Image source={source} resizeMode="contain" accessible={false} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />;
}

function RenderOrb({ material, size, fallback, onStatusChange }: Omit<Props, 'active'>) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const pixels = labOrbResolution(size, PixelRatio.get());
  const source = useMemo(() => ({ html: makeLabOrbHtml(material, pixels) }), [material, pixels]);
  const fail = () => setStatus('failed');
  useEffect(() => {
    const name = material === 'guardian' ? 'Guardians' : 'Inner';
    onStatusChange(status === 'ready' ? name + ': procedural frame ready' : status === 'failed' ? name + ': PNG fallback (renderer unavailable)' : name + ': preparing renderer');
  }, [status, material, onStatusChange]);
  useEffect(() => {
    if (status !== 'loading') return;
    const timer = setTimeout(fail, 8000);
    return () => clearTimeout(timer);
  }, [status]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessible={false}>
      {status !== 'ready' && <OriginalOrb source={fallback} />}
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
    </View>
  );
}

/** Mount only in Lab and while Home is visible. Original image is the fail-closed path. */
export default function LabProceduralOrb({ material, size, fallback, active, onStatusChange }: Props) {
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => sub.remove();
  }, []);
  if (!INNER_LAB_BUILD || !active || !foreground) return <OriginalOrb source={fallback} />;
  // Key by material and pixel dimensions; stale ready messages cannot uncover a different material.
  return <RenderOrb key={material + ':' + labOrbResolution(size, PixelRatio.get())}
    material={material} size={size} fallback={fallback} onStatusChange={onStatusChange} />;
}

const styles = StyleSheet.create({
  transparent: { backgroundColor: 'transparent', flex: 1 },
});
