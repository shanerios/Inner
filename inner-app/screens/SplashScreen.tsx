import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View, StyleSheet, Image, Platform, Text, Dimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import WordmarkSvg from '../assets/wordmark-glow.svg';
import { Typography, _Body } from '../core/typography';
import { useVideoPlayer, VideoView } from '../core/memorySafeVideo';
import SplashAwakening from '../components/SplashAwakening';
import LabProceduralOrb from '../components/LabProceduralOrb';
import { useLabOrbs } from '../components/LabOrbSession';
import { useNavigation, useRoute, useIsFocused } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { Audio } from 'expo-av';
import { initAudioOnce } from '../core/initAudio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getOrCreateAnalyticsUserId } from '../core/analyticsIdentity';
import { usePostHog } from 'posthog-react-native';
import { isIntentionRecheckDue } from '../core/session';
import { trackOnboardingStarted } from '../core/onboardingAnalytics';
import { getSplashLayout, SPLASH_ORB_REST_SCALE } from '../core/splashLayout';

const Body = _Body ?? ({
  regular: { ...Typography.body },
  subtle:  { ...Typography.caption },
} as const);

/** The intro video is 8 seconds; allow a short late start and a grace period before finishing without its end event. */
const INTRO_END_WATCHDOG_MS = 10_500;
/** Checks for a silent intro sound: this many times, this far apart, and only while it has barely begun. */
const INTRO_SOUND_RETRIES = 6;
const INTRO_SOUND_RETRY_MS = 350;
const INTRO_SOUND_RESTART_WINDOW_MS = 2500;
const SPLASH_TIMESTAMP_KEY = 'inner.splash.lastOpenTimestamp';
const SPLASH_SKIPPED_TIMESTAMP_KEY = 'inner.splash.lastSkippedTimestamp';
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
export default function SplashScreen() {
  const [labOrbs, , fingerprint] = useLabOrbs();
  const route = useRoute();
  const focused = useIsFocused();
  const preview = labOrbs && (route.params as { labPreview?: boolean } | undefined)?.labPreview === true;
  const [shaderReady, setShaderReady] = useState(false);
  const [viewport, setViewport] = useState({ width: SCREEN_W, height: SCREEN_H });
  const layout = getSplashLayout(viewport.width, viewport.height);
  // Scale needed for the orb to cover the full screen; the diagonal works on any device size.
  const engulfScale = Math.ceil(
    Math.hypot(viewport.width, viewport.height) / ((layout.orbSize / 2) * SPLASH_ORB_REST_SCALE)
  ) + 1;
  const navigation = useNavigation();
  const posthog = usePostHog();
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const orbOpacity = useRef(new Animated.Value(0)).current;
  const orbScale = useRef(new Animated.Value(1)).current;
  const navigating = useRef(false);
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const whooshSound = useRef<Audio.Sound | null>(null);
  const ambientSound = useRef<Audio.Sound | null>(null);

  // True once the user has completed onboarding at least once — gates the
  // orb's default destination (Home) and the long-press "replay ritual" pill.
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  // True when intentions were set 48+ hours ago — routes the orb through a
  // quick re-tune instead of straight to Home.
  const [intentionRecheckDue, setIntentionRecheckDue] = useState(false);
  const [showReturnHome, setShowReturnHome] = useState(false);
  const returnHomeOpacity = useRef(new Animated.Value(0)).current;
  const returnHomeTranslateY = useRef(new Animated.Value(6)).current;
  const returnHomeHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Video state
  const [showVideo, setShowVideo] = useState(false);
  const showVideoRef = useRef(false);
  // After video ends/skip, show the static final frame PNG behind the orb UI
  const [showFinalFrame, setShowFinalFrame] = useState(false);
  const [showSkip, setShowSkip] = useState(false);
  const [uiReady, setUiReady] = useState(false);
  const skipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ONBOARDING_KEYS = [
    'inner.hasCompletedOnboarding',
    'inner.hasCompletedOnboarding.v1',
    'inner.onboarding.complete',
    'inner.onboarding.complete.v1',
    'hasCompletedOnboarding',
  ] as const;

  const [orbSource, setOrbSource] = useState(
    Platform.OS === 'android'
      ? require('../assets/splash.webp')
      : require('../assets/splash_ios.png')
  );

  const resolvedOrb = Image.resolveAssetSource(orbSource);

  const videoPlayer = useVideoPlayer(require('../assets/images/splash-intro.mp4'), player => {
    player.loop = false;
    player.muted = false;
  }, { enabled: showVideo, autoplay: showVideo });

  const fadeInUI = () => {
    setUiReady(true);
    titleOpacity.setValue(0);
    subtitleOpacity.setValue(0);
    orbOpacity.setValue(0);
    Animated.sequence([
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 1800,
          delay: 800,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 1800,
          delay: 800,
          useNativeDriver: true,
        }),
        Animated.timing(orbOpacity, {
          toValue: 1,
          duration: 1800,
          delay: 800,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(subtitleOpacity, {
        toValue: 1,
        duration: 3000,
        delay: 400,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleVideoEnd = () => {
    // The end of the intro can be reported by the video, by Skip, or by the watchdog below; only the first counts.
    if (!showVideoRef.current) return;
    if (skipTimerRef.current) {
      clearTimeout(skipTimerRef.current);
      skipTimerRef.current = null;
    }
    if (ambientSound.current) {
      ambientSound.current.setVolumeAsync(0).catch(() => {});
      setTimeout(() => { ambientSound.current?.stopAsync().catch(() => {}); }, 500);
    }
    showVideoRef.current = false;
    setShowSkip(false);
    setShowVideo(false);
    setShowFinalFrame(true);
    fadeInUI();
  };

  const handleSkip = async () => {
    if (!preview) {
      try {
        await AsyncStorage.setItem(SPLASH_SKIPPED_TIMESTAMP_KEY, String(Date.now()));
      } catch {}
    }

    videoPlayer.pause();
    if (ambientSound.current) {
      ambientSound.current.setVolumeAsync(0).catch(() => {});
      setTimeout(() => { ambientSound.current?.stopAsync().catch(() => {}); }, 300);
    }
    handleVideoEnd();
  };

  useEffect(() => {
    logoOpacity.setValue(0);
    titleOpacity.setValue(0);
    subtitleOpacity.setValue(0);
    orbOpacity.setValue(0);
    orbScale.setValue(1);
    overlayOpacity.setValue(0);
    if (__DEV__) console.log('[SplashScreen] Orb resolved asset', resolvedOrb);

    const startVideo = () => {
      setShowFinalFrame(true);
      showVideoRef.current = true;
      setShowVideo(true);
      skipTimerRef.current = setTimeout(() => setShowSkip(true), 2000);
    };
    (async () => {
      if (preview) {
        startVideo();
        return;
      }
      const now = Date.now();

      // User ID init
      try {
        const userId = await getOrCreateAnalyticsUserId();
        if (userId) posthog?.identify(userId);
      } catch {}

      // Timestamp check
      try {
        const values = new Map(await AsyncStorage.multiGet([SPLASH_TIMESTAMP_KEY, SPLASH_SKIPPED_TIMESTAMP_KEY]));
        const raw = values.get(SPLASH_TIMESTAMP_KEY);
        const skippedRaw = values.get(SPLASH_SKIPPED_TIMESTAMP_KEY);
        await AsyncStorage.setItem(SPLASH_TIMESTAMP_KEY, String(now));
        const last = raw ? parseInt(raw, 10) : 0;
        const lastSkipped = skippedRaw ? parseInt(skippedRaw, 10) : 0;
        const recentlySkipped = !!lastSkipped && (now - lastSkipped) < TWELVE_HOURS_MS;
        const shouldPlayVideo = !recentlySkipped && (!raw || (now - last) > TWO_HOURS_MS);
        if (shouldPlayVideo) {
          startVideo();
        } else {
          // Under 2h or recently skipped: skip video entirely, show final frame as background
          setShowFinalFrame(true);
          fadeInUI();
        }
      } catch {
        setShowFinalFrame(true);
        fadeInUI();
      }
    })();

    return () => {
      if (returnHomeHideTimer.current) {
        clearTimeout(returnHomeHideTimer.current);
        returnHomeHideTimer.current = null;
      }
      if (skipTimerRef.current) {
        clearTimeout(skipTimerRef.current);
        skipTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!showVideo) return;
    let cancelled = false;

    // Ensure video is unmuted (init callback may not re-run on subsequent mounts)
    try { (videoPlayer as any).muted = false; } catch {}
    videoPlayer.play();

    (async () => {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          shouldDuckAndroid: false,
        });
      } catch {}
      if (cancelled) return;
      if (ambientSound.current) {
        ambientSound.current.replayAsync().catch(() => {});
      }
      // The intro sound is its own file (the video has no audio track), and Android can refuse a play
      // while audio focus is still settling. For the first two seconds, start it again whenever it
      // is loaded but not playing. A sound that loads after this window starts from loadAmbient.
      for (let attempt = 0; attempt < INTRO_SOUND_RETRIES && !cancelled && showVideoRef.current; attempt++) {
        await new Promise<void>(resolve => setTimeout(() => resolve(), INTRO_SOUND_RETRY_MS));
        if (cancelled || !showVideoRef.current) return;
        const sound = ambientSound.current;
        if (!sound) continue;
        try {
          const status = await sound.getStatusAsync();
          if (status.isLoaded && !status.isPlaying && status.positionMillis < INTRO_SOUND_RESTART_WINDOW_MS) {
            if (__DEV__) console.log('[SplashScreen] intro sound not playing, starting it again', attempt + 1);
            await sound.replayAsync();
          } else if (status.isLoaded && status.isPlaying) {
            return;
          }
        } catch (e) {
          if (__DEV__) console.log('[SplashScreen] intro sound retry failed', e);
        }
      }
    })();

    const endSub = videoPlayer.addListener('playToEnd', () => {
      handleVideoEnd();
    });

    // Safety net: the wordmark, tagline and orb only appear once the intro is over. If the native
    // end-of-video event is ever lost, finish the intro on our own rather than leave the screen stuck.
    const watchdog = setTimeout(() => {
      if (showVideoRef.current) handleVideoEnd();
    }, INTRO_END_WATCHDOG_MS);

    return () => {
      cancelled = true;
      clearTimeout(watchdog);
      endSub.remove();
    };
  }, [showVideo]);

  useEffect(() => {
    let isMounted = true;
    const loadSound = async () => {
      try {
        const { sound } = await Audio.Sound.createAsync(
          require('../assets/audio/Whoosh.aac')
        );
        if (isMounted) {
          whooshSound.current = sound;
          await sound.setVolumeAsync(0.9);
        }
      } catch (e) {
        // noop
      }
    };
    loadSound();
    return () => {
      isMounted = false;
      whooshSound.current?.unloadAsync();
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const loadAmbient = async () => {
      try {
        await initAudioOnce();
        const { sound } = await Audio.Sound.createAsync(
          require('../assets/audio/splash_intro.aac')
        );
        if (!isMounted) { sound.unloadAsync(); return; }
        ambientSound.current = sound;
        await sound.setVolumeAsync(0.85);
        // Play immediately if the video already started while we were loading
        if (showVideoRef.current) {
          try {
            await Audio.setAudioModeAsync({
              playsInSilentModeIOS: true,
              staysActiveInBackground: true,
              shouldDuckAndroid: false,
            });
          } catch {}
          sound.replayAsync().catch(() => {});
        }
      } catch (e) {
        // noop
      }
    };
    loadAmbient();
    return () => {
      isMounted = false;
      ambientSound.current?.unloadAsync();
      ambientSound.current = null;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const onboardingValues = await AsyncStorage.multiGet([...ONBOARDING_KEYS]);
        const complete = onboardingValues.some(([, value]) => value === 'true' || value === '1');
        if (!mounted) return;
        setOnboardingComplete(complete);
        if (complete) {
          const due = await isIntentionRecheckDue();
          if (mounted) setIntentionRecheckDue(due);
        }
      } catch {}
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const hideReturnHome = () => {
    if (!showReturnHome) return;

    Animated.parallel([
      Animated.timing(returnHomeOpacity, {
        toValue: 0,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.timing(returnHomeTranslateY, {
        toValue: 6,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowReturnHome(false);
    });

    if (returnHomeHideTimer.current) {
      clearTimeout(returnHomeHideTimer.current);
      returnHomeHideTimer.current = null;
    }
  };

  const revealReturnHome = () => {
    if (!onboardingComplete) return;
    if (showReturnHome) return;

    setShowReturnHome(true);
    returnHomeOpacity.setValue(0);
    returnHomeTranslateY.setValue(6);

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    Animated.parallel([
      Animated.timing(returnHomeOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(returnHomeTranslateY, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();

    if (returnHomeHideTimer.current) {
      clearTimeout(returnHomeHideTimer.current);
      returnHomeHideTimer.current = null;
    }
    returnHomeHideTimer.current = setTimeout(() => {
      hideReturnHome();
    }, 5000);
  };

  // Shared "orb engulfs the screen" transition — both a plain tap and the
  // long-press ritual replay use the same physical gesture, only the
  // destination decided in `onDone` differs.
  const playEngulfThen = (onDone: () => void) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (whooshSound.current) {
      whooshSound.current.replayAsync();
    }
    Animated.parallel([
      Animated.timing(orbScale, {
        toValue: engulfScale,
        duration: 1400,
        useNativeDriver: true
      }),
      Animated.timing(subtitleOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true
      }),
      Animated.timing(titleOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true
      }),
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 450,
        delay: 1250,
        useNativeDriver: true
      }),
      // No fade-out for orbOpacity here; orb remains visible while scaling.
    ]).start(() => {
      navigating.current = false;
      onDone();
    });
  };

  const handlePress = () => {
    if (navigating.current) return;
    navigating.current = true;
    if (preview) {
      playEngulfThen(() => navigation.goBack());
      return;
    }
    if (showReturnHome) hideReturnHome();
    if (!onboardingComplete) {
      posthog?.capture('onboarding_splash_tapped');
      // The first-run flow goes straight from here to Intention, so this tap is where onboarding starts.
      void trackOnboardingStarted();
    }
    playEngulfThen(() => {
      if (!onboardingComplete) {
        // First run — straight to Intention Tuning, which doubles as the
        // onboarding question. The cinematic Intro stays available via long-press replay.
        // @ts-ignore
        navigation.navigate('Intention', { returnTo: 'Home' });
      } else if (intentionRecheckDue) {
        // Returning, but it's been 48+ hours — a quick re-tune before Home.
        // @ts-ignore
        navigation.reset({ index: 0, routes: [{ name: 'Intention', params: { fromSettings: true, returnTo: 'Home' } }] });
      } else {
        // @ts-ignore
        navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
      }
    });
  };

  const handleReplayRitual = () => {
    if (navigating.current) return;
    navigating.current = true;
    hideReturnHome();
    playEngulfThen(() => {
      // @ts-ignore
      navigation.navigate('Intro');
    });
  };

  return (
    <View
      style={{ flex: 1, backgroundColor: '#0d0d1a' }}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width !== viewport.width || layout.height !== viewport.height) {
          setViewport({ width: layout.width, height: layout.height });
        }
      }}
    >
      <StatusBar style="light" backgroundColor="#0d0d1a" translucent={false} />

      {/* Static final frame — shown after video ends and on 2h throttle path */}
      {showFinalFrame && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image
            source={require('../assets/images/final-frame.png')}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />
        </View>
      )}

      {/* Intro video — unmounts when done so final-frame PNG takes over */}
      {showVideo && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <VideoView
            player={videoPlayer}
            releaseStillOnFirstFrame
            contentFit="cover"
            style={StyleSheet.absoluteFill}
            nativeControls={false}
            allowsFullscreen={false}
            allowsPictureInPicture={false}
          />
        </View>
      )}

      {/* Skip button */}
      {showVideo && showSkip && (
        <Pressable
          onPress={handleSkip}
          hitSlop={16}
          accessibilityRole="button"
          accessibilityLabel="Skip intro"
          style={styles.skipButton}
        >
          <Text style={styles.skipText}>skip</Text>
        </Pressable>
      )}

      {/* Orb — absolutely positioned so scale origin is fixed on screen (no drift) */}
      <Pressable
        onPress={handlePress}
        onLongPress={preview ? undefined : revealReturnHome}
        delayLongPress={850}
        hitSlop={20}
        accessibilityRole="button"
        accessibilityLabel={preview ? 'Inner orb. Tap to return home.' : onboardingComplete ? 'Inner orb. Tap to enter. Long press to replay the intro ritual.' : 'Inner orb. Tap to begin.'}
        style={[
          styles.orbPressable,
          {
            left: layout.orbLeft,
            top: layout.orbTop,
          },
          { pointerEvents: showVideo ? 'none' : 'auto' } as any,
        ]}
      >
        <Animated.View
          style={{
            width: layout.orbSize,
            height: layout.orbSize,
            opacity: orbOpacity,
            // Only scale here — no translate — so the expand originates from this fixed screen position
            transform: [{ scale: Animated.multiply(orbScale, SPLASH_ORB_REST_SCALE) }],
          }}
        >
          {/* Prewarm behind the movie. At the cut, use the existing native fade
              once. An early skip locks in the original image for this replay. */}
          {labOrbs && focused && (!preview || showVideo || shaderReady) ? (
            <SplashAwakening ready={uiReady && shaderReady && !showVideo}
              size={layout.shaderSize} inset={layout.shaderInset}>
              <LabProceduralOrb cacheFrame="splash" fingerprint={fingerprint}
                active material="inner" size={layout.shaderSize} fallback={orbSource}
                fallbackScale={0.984 / 0.765} onReadyChange={setShaderReady}
              />
            </SplashAwakening>
          ) : (
          <Image
            source={orbSource}
            style={{ width: '100%', height: '100%', borderRadius: layout.orbSize / 2, opacity: 1 }}
            resizeMode="contain"
            onError={(e) => {
              if (__DEV__) console.warn('[SplashScreen] Orb image failed to load', e?.nativeEvent);
              setOrbSource(require('../assets/splash_ios.png'));
            }}
            onLoad={() => console.log('[SplashScreen] Orb image loaded')}
          />
          )}
        </Animated.View>
      </Pressable>

      {/* Wordmark — placed on the artwork. It overlaps the orb's box, so it must not take touches. */}
      <Animated.View pointerEvents="none" style={[styles.wordmarkWrapper, { top: layout.wordmarkTop, opacity: titleOpacity }]}>
        <View style={{ width: 650, height: layout.wordmarkHeight }}>
          <WordmarkSvg width="100%" height="100%" preserveAspectRatio="xMidYMid meet" />
        </View>
      </Animated.View>

      {/* Tagline — absolutely positioned, independent of wordmark and orb */}
      <Animated.View pointerEvents="none" style={[styles.taglineWrapper, { bottom: viewport.height * 0.22, opacity: titleOpacity }]}>
        <Animated.Text
          style={{
            ...Typography.body,
            color: 'white',
            textAlign: 'center',
          }}
          accessibilityLabel="Awaken the inner you"
          accessible={true}
        >
          Awaken the inner you.
        </Animated.Text>
        <Animated.Text
          style={{
            fontFamily: 'Inter-ExtraLight',
            fontSize: 14,
            color: '#ccc',
            textAlign: 'center',
            marginTop: 4,
            opacity: subtitleOpacity,
          }}
          accessibilityLabel="Touch the orb to continue."
          accessible={true}
        >
          Touch the orb to begin.
        </Animated.Text>
      </Animated.View>

      {/* Replay ritual — absolutely positioned so it never shifts the orb */}
      {showReturnHome && (
        <Pressable
          onPress={hideReturnHome}
          hitSlop={10}
          style={[styles.returnHomeWrapper, { bottom: viewport.height * 0.16 }]}
        >
          <Animated.View
            style={{
              opacity: returnHomeOpacity,
              transform: [{ translateY: returnHomeTranslateY }],
            }}
          >
            <Pressable
              onPress={handleReplayRitual}
              style={({ pressed }) => [
                {
                  paddingVertical: 10,
                  paddingHorizontal: 16,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: 'rgba(207,195,224,0.38)',
                  backgroundColor: pressed ? 'rgba(15, 12, 36, 0.85)' : 'rgba(15, 12, 36, 0.65)',
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Replay the intro ritual"
            >
              <Animated.Text
                style={{
                  fontFamily: 'CalSans-SemiBold',
                  fontSize: 13,
                  letterSpacing: 0.35,
                  color: 'rgba(244,241,255,0.86)',
                  textAlign: 'center',
                }}
              >
                Replay the Ritual
              </Animated.Text>
            </Pressable>
          </Animated.View>
        </Pressable>
      )}

      {/* Dim/Blur Overlay during transition */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { opacity: overlayOpacity }]}>
        <BlurView intensity={75} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: 0.9 }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  orbPressable: {
    position: 'absolute',
  },
  wordmarkWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  taglineWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  returnHomeWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  skipButton: {
    position: 'absolute',
    bottom: 48,
    right: 28,
  },
  skipText: {
    fontFamily: 'Inter-ExtraLight',
    fontSize: 13,
    color: 'rgba(255,255,255,0.45)',
    letterSpacing: 0.5,
  },
});
