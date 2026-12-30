import PracticeOrb from '../components/PracticeOrb';
import { getRitualAudioUri } from '../core/ritualAudio';
import React, { useEffect, useRef, useState } from 'react';
import { usePostHog } from 'posthog-react-native';
import {
  Alert,
  View,
  Text,
  StyleSheet,
  Animated,
  Image,
  Pressable,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from '../core/memorySafeVideo';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import LottieView from 'lottie-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIntention } from '../core/IntentionProvider';
import { registerPracticeActivity } from '../core/DailyRitual';
import { saveThreadSignature } from '../src/core/threading/ThreadEngine';
import { useScale } from '../utils/scale';
import { trackFirstPractice } from '../core/activationAnalytics';

const AnimatedLottieView = Animated.createAnimatedComponent(LottieView);

type InnerFlameScreenProps = {
  navigation: any;
};

const INNER_FLAME_COMPLETED_KEY = 'inner_ritual_inner_flame_completed';
const INNER_FLAME_PREROLL_HEARD_KEY = 'inner_ritual_inner_flame_preroll_heard';
const INNER_FLAME_EARLY_COMPLETE_MS = 45000; // allow early completion credit after ~45s of exercise

const INTENTION_AURA: Record<string, string> = {
  calm: 'rgba(123,209,200,0.9)',
  clarity: 'rgba(255,201,121,0.9)',
  reawakening: 'rgba(197,155,255,0.9)',
  grounding: 'rgba(167,139,109,0.9)',
  expansion: 'rgba(155,167,255,0.9)',
  healing: 'rgba(255,157,182,0.9)',
};

const DEFAULT_AURA = '#5B4BFF';

export default function InnerFlameScreen({ navigation }: InnerFlameScreenProps) {
  const glowScale = useRef(new Animated.Value(0.96)).current;
  const glowOpacity = useRef(new Animated.Value(0.35)).current;

  const [hasHeardPreroll, setHasHeardPreroll] = useState(false);
  const [isExercisePlaying, setIsExercisePlaying] = useState(false);

  const audioActiveRef = useRef(true);
  const audioLoadingRef = useRef(false);
  const [audioLoading, setAudioLoading] = useState(false);

  const prerollSoundRef = useRef<Audio.Sound | null>(null);
  const exerciseSoundRef = useRef<Audio.Sound | null>(null);

  const { intentions } = useIntention();

  const posthog = usePostHog();

  const emberTint =
    (intentions && intentions.length > 0 && INTENTION_AURA[intentions[0]]) ||
    DEFAULT_AURA;

  // Caption breathing / fade-in
  const captionOpacity = useRef(new Animated.Value(0)).current;

  // Ember drift offset (tied loosely to breath cycle)
  const emberDriftOffset = useRef(new Animated.Value(0)).current;

  // Ember field "respiration" (expansion / contraction)
  const emberBreathScale = useRef(new Animated.Value(1)).current;

  // Heat shimmer ring animation
  const shimmerOpacity = useRef(new Animated.Value(0.1)).current;
  const shimmerScale = useRef(new Animated.Value(0.4)).current;

  // Track ritual completion / timing
  const hasLoggedPracticeRef = useRef(false);
  const exerciseStartRef = useRef<number | null>(null);

  const ritualStartedTrackedRef = useRef(false);

  // Video background
  const bgPlayer = useVideoPlayer(require('../assets/videos/inner_flame_bg.mp4'), player => {
    player.loop = true;
    player.muted = true;
    // Muted decorative video must not claim exclusive AVAudioSession ownership —
    // the default 'doNotMix' mode fights TrackPlayer's session on background/lock.
    player.audioMixingMode = 'mixWithOthers';
    player.play();
  });

  const logRitualCompletionOnce = () => {
    if (hasLoggedPracticeRef.current) return;
    hasLoggedPracticeRef.current = true;
    void trackFirstPractice('daily_ritual');
    posthog.capture('daily_ritual_completed', {
      ritual_id: 'inner_flame',
      completion_type: 'completed',
    });
    try {
      registerPracticeActivity('ritual');
    } catch (e) {
      console.log('[INNER FLAME] streak log error', e);
    }

    // Journey Threading v1: record this ritual as the last completed step
    try {
      saveThreadSignature({
        type: 'ritual',
        id: 'innerFlame',
        mood: 'activated',
        timestamp: Date.now(),
      });
    } catch (e) {
      console.log('[INNER FLAME] thread save error', e);
    }
  };

  // CTA scale bounce
  const beginScale = useRef(new Animated.Value(1)).current;

  const {
    scale: uiScale,
    width,
    height,
    matchesCompactLayout,
  } = useScale();

  // Treat true tablets (e.g., iPad sizes) as large screens, but exclude big phones
  const isLargeScreen = Math.min(width, height) >= 768;

  const orbSizing = React.useMemo(() => {
    // Preserve the original look on non-compact screens (e.g., Pro Max).
    // We only constrain/scale down on short/compact devices.
    if (!matchesCompactLayout) {
      const emberParticlesDiameter = isLargeScreen ? 720 : 420;
      const shimmerRingDiameter = isLargeScreen ? 610 : 390;
      const innerOrbDiameter = isLargeScreen ? 580 : 350;
      const innerOrbGlowDiameter = isLargeScreen ? 580 : 350;

      return {
        emberParticlesDiameter,
        shimmerRingDiameter,
        innerOrbDiameter,
        innerOrbGlowDiameter,
        orbStackSize: 240,
        orbOffset: -(height * 0.09),
        tabletExtraNudge: 80,
      };
    }

    // Base design sizes in this screen:
    // - inner orb: 350
    // - glow: 350
    // - heat ring: 390
    // - ember particles: 420
    const baseInner = uiScale(350);

    // Compact/SE: keep the orb from dominating.
    const compactCapInner = matchesCompactLayout ? uiScale(310) : baseInner;

    // Cap by available screen so the orb doesn't get clipped by header/footer.
    const widthCap = isLargeScreen ? width * 0.78 : width * 0.62;
    const heightCap = isLargeScreen ? height * 0.46 : height * 0.34;
    const innerDiameter = Math.min(compactCapInner, widthCap, heightCap);
    const factor = baseInner > 0 ? innerDiameter / baseInner : 1;

    const emberParticlesDiameter = uiScale(420) * factor;
    const shimmerRingDiameter = uiScale(390) * factor;
    const innerOrbDiameter = uiScale(350) * factor;
    const innerOrbGlowDiameter = uiScale(350) * factor;

    // Orb container size: keeps the visual center stable relative to absolute layers.
    const orbStackSize = uiScale(240) * factor;

    // Negative value to nudge the orb upward; scale with factor so it moves less on small screens.
    const orbOffset = -(height * 0.09) * factor;

    // Slight extra upward nudge for tablets (preserves existing behavior).
    const tabletExtraNudge = uiScale(80) * factor;

    return {
      emberParticlesDiameter,
      shimmerRingDiameter,
      innerOrbDiameter,
      innerOrbGlowDiameter,
      orbStackSize,
      orbOffset,
      tabletExtraNudge,
    };
  }, [uiScale, width, height, matchesCompactLayout, isLargeScreen]);

  const {
    orbOffset,
    tabletExtraNudge,
    emberParticlesDiameter,
    shimmerRingDiameter,
    innerOrbDiameter,
    innerOrbGlowDiameter,
    orbStackSize,
  } = orbSizing;

  // Glow / pulse for the ember orb
  useEffect(() => {
    const glowAnim = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(glowScale, {
            toValue: 1.04,
            duration: 3200,
            useNativeDriver: true,
          }),
          Animated.timing(glowOpacity, {
            toValue: 0.5,
            duration: 3200,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(glowScale, {
            toValue: 0.96,
            duration: 3200,
            useNativeDriver: true,
          }),
          Animated.timing(glowOpacity, {
            toValue: 0.3,
            duration: 3200,
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    glowAnim.start();
    return () => {
      glowAnim.stop();
    };
  }, [glowScale, glowOpacity]);

  // Load and optionally auto-play Inner Flame preroll on first visit
  useEffect(() => {
    let isMounted = true;
    audioActiveRef.current = true;

    const loadPreroll = async () => {
      try {
        const heardFlag = await AsyncStorage.getItem(INNER_FLAME_PREROLL_HEARD_KEY);
        if (!isMounted) return;

        // If preroll already heard before, don't auto-play; just show CTA
        if (heardFlag === 'true') {
          setHasHeardPreroll(true);
          return;
        }

        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          allowsRecordingIOS: false,
          staysActiveInBackground: false,
          shouldDuckAndroid: true,
        });

        const uri = await getRitualAudioUri('inner_flame_preroll');
        if (!audioActiveRef.current) return;
        const { sound } = await Audio.Sound.createAsync(
          { uri },
          { shouldPlay: false },
          status => {
            if (!audioActiveRef.current || !status.isLoaded) return;
            if (status.didJustFinish) {
              // Mark preroll as heard so future visits skip auto-play
              AsyncStorage.setItem(INNER_FLAME_PREROLL_HEARD_KEY, 'true').catch(() => {});
              setHasHeardPreroll(true);
            }
          }
        );

        if (!audioActiveRef.current) { await sound.unloadAsync(); return; }
        prerollSoundRef.current = sound;
        await sound.playAsync();
      } catch (e) {
        console.warn('[INNER FLAME] preroll load error', e);
        // If preroll fails to load/play, still allow user to start the ritual
        if (audioActiveRef.current) setHasHeardPreroll(true);
      }
    };

    loadPreroll();

    return () => {
      isMounted = false;
      audioActiveRef.current = false;
      if (prerollSoundRef.current) {
        prerollSoundRef.current.unloadAsync().catch(() => {});
        prerollSoundRef.current = null;
      }
      if (exerciseSoundRef.current) {
        exerciseSoundRef.current.unloadAsync().catch(() => {});
        exerciseSoundRef.current = null;
      }
    };
  }, []);

  // Ember drift: subtle vertical motion loosely synced with the breath cycle
  useEffect(() => {
    const driftAnim = Animated.loop(
      Animated.sequence([
        // Inhale: embers rise a bit faster
        Animated.timing(emberDriftOffset, {
          toValue: -8,
          duration: 2400,
          useNativeDriver: true,
        }),
        // Hold: keep position
        Animated.delay(1200),
        // Exhale: drift settles a bit lower
        Animated.timing(emberDriftOffset, {
          toValue: 0,
          duration: 3200,
          useNativeDriver: true,
        }),
      ])
    );

    driftAnim.start();
    return () => {
      driftAnim.stop();
    };
  }, [emberDriftOffset]);

  // Caption fade-in + breathing (inhale/hold/exhale pattern)
  useEffect(() => {
    Animated.timing(captionOpacity, {
      toValue: 1,
      duration: 700,
      useNativeDriver: true,
    }).start(() => {
      Animated.loop(
        Animated.sequence([
          // Inhale: go to full opacity
          Animated.timing(captionOpacity, {
            toValue: 1,
            duration: 3200,
            useNativeDriver: true,
          }),
          // Hold: stay at full opacity
          Animated.delay(1600),
          // Exhale: fade down gently
          Animated.timing(captionOpacity, {
            toValue: 0.25,
            duration: 3200,
            useNativeDriver: true,
          }),
        ])
      ).start();
    });
  }, [captionOpacity]);

  // Ember respiration: subtle expansion/contraction synced with breath
  useEffect(() => {
    const emberBreath = Animated.loop(
      Animated.sequence([
        // Inhale: expand slightly
        Animated.timing(emberBreathScale, {
          toValue: 1.06,
          duration: 3200,
          useNativeDriver: true,
        }),
        // Hold
        Animated.delay(1600),
        // Exhale: return to baseline
        Animated.timing(emberBreathScale, {
          toValue: 1,
          duration: 3200,
          useNativeDriver: true,
        }),
      ])
    );

    emberBreath.start();
    return () => {
      emberBreath.stop();
    };
  }, [emberBreathScale]);

  // Heat shimmer ring: subtle pulse around the orb
  useEffect(() => {
    const shimmerAnim = Animated.loop(
      Animated.sequence([
        // Inhale: shimmer brightens and expands a touch
        Animated.parallel([
          Animated.timing(shimmerOpacity, {
            toValue: 0.1,
            duration: 3200,
            useNativeDriver: true,
          }),
          Animated.timing(shimmerScale, {
            toValue: 1.2,
            duration: 3200,
            useNativeDriver: true,
          }),
        ]),
        // Hold
        Animated.delay(1600),
        // Exhale: shimmer softens back down
        Animated.parallel([
          Animated.timing(shimmerOpacity, {
            toValue: 0.05,
            duration: 3200,
            useNativeDriver: true,
          }),
          Animated.timing(shimmerScale, {
            toValue: 0.7,
            duration: 3200,
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    shimmerAnim.start();
    return () => {
      shimmerAnim.stop();
    };
  }, [shimmerOpacity, shimmerScale]);

  const handleBegin = async () => {
    if (audioLoadingRef.current) return;
    audioLoadingRef.current = true;
    setAudioLoading(true);
    try {
      const uri = await getRitualAudioUri('inner_flame_exercise');
      if (!audioActiveRef.current) return;

      // Subtle scale bounce on press
      Animated.sequence([
        Animated.timing(beginScale, {
          toValue: 0.97,
          duration: 80,
          useNativeDriver: true,
        }),
        Animated.timing(beginScale, {
          toValue: 1.03,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.timing(beginScale, {
          toValue: 1,
          duration: 80,
          useNativeDriver: true,
        }),
      ]).start();

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (!ritualStartedTrackedRef.current) {
        posthog.capture('daily_ritual_started', {
          ritual_id: 'inner_flame',
          entry_point: 'daily_ritual_screen',
        });
        ritualStartedTrackedRef.current = true;
      }

      try {
        // Stop preroll if it is still playing
        if (prerollSoundRef.current) {
          try {
            await prerollSoundRef.current.stopAsync();
          } catch {
            // ignore
          }
        }

        // If exercise sound already created, replay it; otherwise create and play
        if (exerciseSoundRef.current) {
          exerciseStartRef.current = Date.now();
          await exerciseSoundRef.current.replayAsync();
          setIsExercisePlaying(true);
        } else {
          exerciseStartRef.current = Date.now();
          const { sound } = await Audio.Sound.createAsync(
            { uri },
            { shouldPlay: false },
            status => {
              if (!audioActiveRef.current || !status.isLoaded) return;

              if (status.didJustFinish) {
                // Exercise naturally completed: mark as finished and return Home
                setIsExercisePlaying(false);

                AsyncStorage.setItem(INNER_FLAME_COMPLETED_KEY, 'true').catch(() => {});
                logRitualCompletionOnce();

                // Small safety: defer navigation slightly to avoid race conditions
                setTimeout(() => {
                  navigation.popTo('Home');
                }, 200);
              }
            }
          );
          if (!audioActiveRef.current) { await sound.unloadAsync(); return; }
          exerciseSoundRef.current = sound;
          await sound.playAsync();
          setIsExercisePlaying(true);
        }
      } catch (e) {
        console.warn('[INNER FLAME] exercise audio error', e);
        exerciseStartRef.current = null;
        throw e;
      }
    } catch {
      if (audioActiveRef.current) Alert.alert('Audio unavailable', 'Connect to the internet and try again.');
    } finally {
      audioLoadingRef.current = false;
      if (audioActiveRef.current) setAudioLoading(false);
    }
  };

  const handleReturn = async () => {
    audioActiveRef.current = false;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!ritualStartedTrackedRef.current) {
      posthog.capture('daily_ritual_started', {
        ritual_id: 'inner_flame',
        entry_point: 'daily_ritual_screen',
      });
      ritualStartedTrackedRef.current = true;
    }

    // Early completion credit if user has been in the exercise long enough
    if (exerciseStartRef.current) {
      const elapsed = Date.now() - exerciseStartRef.current;
      if (elapsed >= INNER_FLAME_EARLY_COMPLETE_MS) {
        if (!hasLoggedPracticeRef.current) {
          hasLoggedPracticeRef.current = true;
          void trackFirstPractice('daily_ritual');
          posthog.capture('daily_ritual_completed', {
            ritual_id: 'inner_flame',
            completion_type: 'early_exit_credit',
          });
          try {
            registerPracticeActivity('ritual');
          } catch (e) {
            console.log('[INNER FLAME] streak log error', e);
          }
          try {
            saveThreadSignature({
              type: 'ritual',
              id: 'innerFlame',
              mood: 'activated',
              timestamp: Date.now(),
            });
          } catch (e) {
            console.log('[INNER FLAME] thread save error', e);
          }
        }
      }
    }

    try {
      // Stop any audio that might be playing
      if (exerciseSoundRef.current) {
        try {
          await exerciseSoundRef.current.stopAsync();
        } catch {
          // ignore
        }
      }
      if (prerollSoundRef.current) {
        try {
          await prerollSoundRef.current.stopAsync();
        } catch {
          // ignore
        }
      }

      await AsyncStorage.setItem(INNER_FLAME_COMPLETED_KEY, 'true');
    } catch (e) {
      // Fail silently for now; we can add logging later if needed
      console.warn('[INNER FLAME] return error', e);
    }
    navigation.popTo('Home');
  };

  return (
    <View style={styles.container}>
      {/* Video background */}
      <VideoView
        player={bgPlayer}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
        nativeControls={false}
        allowsFullscreen={false}
        allowsPictureInPicture={false}
      />

      {/* Top gradient */}
      <LinearGradient
        colors={['rgba(0,0,0,0.6)', 'transparent']}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '25%' }}
        pointerEvents="none"
      />

      {/* Bottom gradient */}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.6)']}
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '25%' }}
        pointerEvents="none"
      />

      <LinearGradient
        colors={['rgba(18,8,22,0.15)', 'rgba(58,23,16,0.35)']}
        style={styles.overlay}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Inner Flame</Text>
          <Text style={styles.subtitle}>
            Reignite the quiet spark at the center of your chest. Breathe warmth in, and let it spread through your whole field.
          </Text>
        </View>

        {/* Orb / Ember */}
        <View style={styles.orbContainer}>
          <View
            style={[
              styles.orbStack,
              {
                width: orbStackSize,
                height: orbStackSize,
                marginTop: isLargeScreen ? orbOffset - tabletExtraNudge : orbOffset,
                transform: [{ scale: 0.6 }],
              },
            ]}
          >
            {/* Ember ash particles (Lottie) */}
            <AnimatedLottieView
              source={require('../assets/fx/inner_flame_embers.json')}
              autoPlay
              loop
              style={[
                styles.emberParticles,
                {
                  width: emberParticlesDiameter,
                  height: emberParticlesDiameter,
                  opacity: isLargeScreen ? 0.75 : 0.6,
                },
                {
                  transform: [
                    { translateY: emberDriftOffset },
                    { scale: emberBreathScale },
                  ],
                },
              ]}
            />

            {/* Heat shimmer ring (placeholder PNG, animated) */}
            <Animated.Image
              source={require('../assets/images/inner_flame_heat_ring.png')}
              style={[
                styles.shimmerRing,
                { width: shimmerRingDiameter, height: shimmerRingDiameter },
                {
                  opacity: shimmerOpacity,
                  transform: [{ scale: shimmerScale }],
                  tintColor: emberTint,
                },
              ]}
              resizeMode="contain"
            />

            {/* Ember shadow — warm amber halo at low opacity, no hard tint */}
            <Animated.Image
              source={require('../assets/images/inner_flame_orb.png')}
              style={[
                styles.innerOrbGlow,
                { width: innerOrbGlowDiameter, height: innerOrbGlowDiameter },
                {
                  opacity: glowOpacity,
                  transform: [{ scale: glowScale }],
                  tintColor: 'rgba(180, 80, 10, 1)',
                },
              ]}
              resizeMode="contain"
            />

            {/* Ember orb core — breathes with glowScale */}
            <Animated.View style={[styles.innerOrb, {
              width: innerOrbDiameter, height: innerOrbDiameter, transform: [{ scale: glowScale }],
            }]}>
              <PracticeOrb artwork="ember" heat={glowOpacity} size={innerOrbDiameter} source={require('../assets/images/inner_flame_orb.png')}>
                <Animated.Image source={require('../assets/images/inner_flame_orb.png')}
                  style={{ width: innerOrbDiameter, height: innerOrbDiameter }} resizeMode="contain" />
              </PracticeOrb>
            </Animated.View>
          </View>
        </View>

        {/* Footer / caption + CTAs */}
        <View style={styles.footer}>
          <Animated.Text
            style={[styles.orbCaption, { opacity: captionOpacity }]}
          >
            Inhale to gather warmth.
            {'\n'}
            Hold to let it build.
            {'\n'}
            Exhale to send it through your body.
          </Animated.Text>

          <View style={styles.beginButtonSlot}>
            {hasHeardPreroll && (
              <Animated.View style={{ transform: [{ scale: beginScale }] }}>
                <Pressable
                  onPress={handleBegin}
                  disabled={isExercisePlaying || audioLoading}
                  style={[
                    styles.beginButton,
                    isExercisePlaying && { opacity: 0.7 },
                  ]}
                >
                  <Text style={styles.beginLabel}>{audioLoading ? 'Loading audio…' : 'Begin Inner Flame'}</Text>
                </Pressable>
              </Animated.View>
            )}
          </View>

          <Pressable onPress={handleReturn} style={styles.returnButton}>
            <Text style={styles.returnLabel}>Return centered</Text>
          </Pressable>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 64,
    paddingBottom: 32,
    justifyContent: 'space-between',
  },
  header: {
    alignItems: 'center',
  },
  title: {
    fontFamily: 'CalSans-SemiBold',
    fontSize: 22,
    color: '#F59E0B',
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: 'Inter-ExtraLight',
    fontSize: 13,
    color: '#F0D7C3',
    textAlign: 'center',
  },
  orbContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  orbStack: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emberParticles: {
    position: 'absolute',
    width: 420,
    height: 420,
    opacity: 0.6,
  },
  shimmerRing: {
    position: 'absolute',
    width: 390,
    height: 390,
    opacity: 0.3,
  },
  innerOrbGlow: {
    position: 'absolute',
    width: 350,
    height: 350,
    opacity: 0.01,
  },
  orbCore: {
    width: 0,
    height: 0,
  },
  innerOrb: {
    width: 350,
    height: 350,
    opacity: 0.95,
  },
  orbCaption: {
    marginBottom: 20,
    fontFamily: 'Inter-ExtraLight',
    fontSize: 14,
    color: '#FBE5D4',
    textAlign: 'center',
    lineHeight: 20,
  },
  footer: {
    alignItems: 'center',
    marginTop: 24,
  },
  beginButtonSlot: {
    height: 52, // reserve vertical space for the CTA, whether visible or not
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  beginButton: {
    minWidth: 220,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(207,195,224,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beginLabel: {
    fontFamily: 'CalSans-SemiBold',
    fontSize: 15,
    color: '#F3EDE7',
    letterSpacing: 0.2,
  },
  returnButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  returnLabel: {
    fontFamily: 'CalSans-SemiBold',
    fontSize: 14,
    color: '#FFE9CF',
    textAlign: 'center',
  },
});
