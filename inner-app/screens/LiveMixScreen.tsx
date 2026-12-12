import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVideoPlayer, VideoView } from '../core/memorySafeVideo';
import ProceduralMixerPanel from '../components/ProceduralMixerPanel';
import {
  noticeFor,
  presentPreview,
  previewHostFor,
  previewService,
  retryPreviewMembership,
  usePreviewSnapshot,
  type PreviewNotice,
} from '../core/audio/premiumPreviewRuntime';
import { safePresentPaywall } from '../src/core/subscriptions/safePresentPaywall';
import {
  DEFAULT_PROCEDURAL_AUDIO_CONFIG,
  normalizeProceduralAudioConfig,
  proceduralAudioEngine,
  ProceduralPlaybackSession,
  startFailureMessage,
} from '../core/audio';
import type { ProceduralAudioConfig, ProceduralAudioPatch } from '../core/audio';
import { Typography } from '../core/typography';
import ScreenTopFade, { TITLE_CONTENT_GAP, TOP_FADE_OVERLAP } from '../components/ScreenTopFade';

const LAST_MIX_KEY = 'inner.audio.live-mix.last.v1';
const MIX_NOT_BEGUN_MESSAGE = 'The mix did not begin. Try again in a moment.';
const FIRST_LIVE_MIX: ProceduralAudioConfig = normalizeProceduralAudioConfig({
  ...DEFAULT_PROCEDURAL_AUDIO_CONFIG,
  toneGain: 0,
  binauralCarrierHz: 200,
  binauralDeltaHz: 6,
  binauralGain: 0.32,
  noiseColor: 'pink',
  noiseGain: 0.2,
  masterGain: 0.78,
  rampMs: 1_200,
});

export default function LiveMixScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const sessionRef = useRef(new ProceduralPlaybackSession(proceduralAudioEngine));
  const [config, setConfig] = useState(FIRST_LIVE_MIX);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<PreviewNotice | null>(null);
  const previewSnapshot = usePreviewSnapshot();
  const presentation = presentPreview(previewSnapshot);
  const previewHost = previewHostFor(sessionRef.current);

  const background = useVideoPlayer(require('../assets/videos/lucidscreen.mp4'), player => {
    player.loop = true;
    player.muted = true;
    player.audioMixingMode = 'mixWithOthers';
    player.play();
  });

  useEffect(() => {
    let active = true;
    const session = sessionRef.current;
    const start = async () => {
      try {
        const raw = await AsyncStorage.getItem(LAST_MIX_KEY);
        const restored = raw ? normalizeProceduralAudioConfig(JSON.parse(raw)) : FIRST_LIVE_MIX;
        if (!active) return;
        if (!session.isAvailable()) throw new Error('Live Mix is unavailable in this build.');
        // A restored premium world is an explicit selection: it must be granted again.
        const review = await previewService.reviewStart(previewHostFor(session), restored);
        if (!active) return;
        setConfig(review.config);
        setNotice(noticeFor(review));
        await session.start(review.config, 'Inner Live Mix');
        if (!active) return;
        previewService.sync();
        setIsPlaying(true);
      } catch (startError) {
        if (__DEV__) console.log('[LIVEMIX] start failed', startError);
        if (active) setError(startFailureMessage(startError, MIX_NOT_BEGUN_MESSAGE));
      }
    };
    void start();
    return () => {
      active = false;
      void session.stop().finally(() => previewService.detach(previewHostFor(session)));
    };
  }, []);

  useEffect(() => {
    let active = true;
    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState !== 'active') {
        // Persist the open segment before the process can be suspended or killed.
        previewService.checkpoint();
        return;
      }
      // The JS clock may have been suspended. Expire and reconcile now, not later.
      void previewService.refreshMembership();
      void sessionRef.current.reconcilePlaybackState()
        .then(nativeState => {
          if (active) setIsPlaying(nativeState === 'playing');
          previewService.sync();
        })
        .catch(() => {});
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const applyPatch = useCallback(async (patch: ProceduralAudioPatch) => {
    try {
      const session = sessionRef.current;
      const review = await previewService.review(previewHostFor(session), patch);
      setNotice(noticeFor(review));
      await session.update(review.patch);
      previewService.sync();
      const next = session.getConfig();
      if (!next) return;
      setConfig(next);
      void AsyncStorage.setItem(LAST_MIX_KEY, JSON.stringify(next));
    } catch (patchError) {
      setError(patchError instanceof Error ? patchError.message : String(patchError));
    }
  }, []);

  const onNoticeAction = useCallback((kind: 'membership' | 'retry') => {
    if (kind === 'membership') {
      void safePresentPaywall(() => previewService.sync(), 'mixer');
      return;
    }
    void retryPreviewMembership().then(() => setNotice(null));
  }, []);

  const togglePlayback = async () => {
    try {
      const nativeState = await sessionRef.current.reconcilePlaybackState();
      if (nativeState === 'playing') {
        await sessionRef.current.pause();
        previewService.checkpoint();
      } else {
        await sessionRef.current.play();
        previewService.sync();
      }
      setIsPlaying(sessionRef.current.isPlaying());
    } catch (playbackError) {
      if (__DEV__) console.log('[LIVEMIX] playback failed', playbackError);
      setError(startFailureMessage(playbackError, MIX_NOT_BEGUN_MESSAGE));
    }
  };

  const returnToJourneys = async () => {
    await sessionRef.current.stop().catch(() => {});
    navigation.goBack();
  };

  // The header holds the title, subtitle and Play button. Its measured bottom is where the fade must still be solid.
  const [headerBottom, setHeaderBottom] = useState(0);
  const titleBottom = headerBottom > 0 ? headerBottom : insets.top + 214 - TITLE_CONTENT_GAP + (Platform.OS === 'android' ? 30 : 0);
  const mixerTop = titleBottom + TITLE_CONTENT_GAP;
  // The title band starts just above the title; the mixer is cut off at its bottom so scrolled controls disappear
  // behind it instead of showing over the video above.
  const titleTop = insets.top + 126 + (Platform.OS === 'android' ? 30 : 0);
  const bandBottom = titleBottom + 6;
  const mixerClipTop = Math.min(bandBottom, mixerTop);

  return (
    <View style={styles.root}>
      <VideoView player={background} contentFit="cover" style={StyleSheet.absoluteFill} nativeControls={false} allowsFullscreen={false} allowsPictureInPicture={false} />
      <View style={styles.veil} pointerEvents="none" />
      <View onLayout={event => setHeaderBottom(event.nativeEvent.layout.height)} style={[styles.header, { paddingTop: insets.top + 126 + (Platform.OS === 'android' ? 30 : 0) }]}>
        <Text style={[Typography.display, styles.title]}>Live Mix</Text>
        <Text style={[Typography.body, styles.subtitle]}>Shape sound in real time.</Text>
        <Pressable onPress={() => void togglePlayback()} accessibilityRole="button" accessibilityLabel={isPlaying ? 'Pause live mix' : 'Play live mix'} style={styles.playButton}>
          <Text style={styles.playText}>{isPlaying ? 'PAUSE' : 'PLAY'}</Text>
        </Pressable>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
      <View style={[styles.mixer, { top: mixerClipTop, bottom: insets.bottom + 62, overflow: 'hidden' }]}>
        <ProceduralMixerPanel
          config={config}
          onPatch={applyPatch}
          isPlaying={isPlaying}
          onClose={() => {}}
          standalone
          contentTopInset={mixerTop - mixerClipTop}
          preview={{
            labelFor: presentation.labelFor as (world: string) => string | null,
            note: presentation.note,
            notice,
            onNoticeAction,
          }}
        />
      </View>
      <ScreenTopFade from={titleTop - 28} feather={28} solid={bandBottom} end={mixerTop + TOP_FADE_OVERLAP} zIndex={1} />
      <Pressable onPress={() => void returnToJourneys()} accessibilityRole="button" accessibilityLabel="Return to Lucid Journeys" style={[styles.returnButton, { bottom: insets.bottom + 16 }]}>
        <Text style={styles.returnText}>RETURN</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#02040B' },
  veil: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.62)' },
  header: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 2 },
  title: { color: '#F5F2FC', fontSize: 24, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 12 },
  subtitle: { color: '#D6D0DF', fontFamily: 'Inter-ExtraLight', fontSize: 13, marginTop: 5 },
  playButton: { marginTop: 9, paddingHorizontal: 18, paddingVertical: 7, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(210,198,255,0.42)', backgroundColor: 'rgba(169,149,245,0.16)' },
  playText: { color: '#F0EBFA', fontFamily: 'Inter-Medium', fontSize: 9, letterSpacing: 1.5 },
  error: { color: '#D8BFCB', fontFamily: 'Inter-Light', fontSize: 10, marginTop: 6 },
  mixer: { position: 'absolute', left: 10, right: 10 },
  returnButton: { position: 'absolute', alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 13 },
  returnText: { color: '#E8E2F2', fontFamily: 'Inter-Medium', fontSize: 10, letterSpacing: 2.1 },
});
