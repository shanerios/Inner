import { getCustomerInfoReady } from '../utils/revenueCat';
import { Asset } from 'expo-asset';
import { useVideoPlayer, VideoView, usesStaticBackgrounds } from '../core/memorySafeVideo';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useRef } from 'react';
import { Alert, Animated, AppState, Easing, Image, LayoutChangeEvent, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Directions, Gesture, GestureDetector } from 'react-native-gesture-handler';
import { safePresentPaywall } from '../src/core/subscriptions/safePresentPaywall';
import { hasInnerAccess } from '../src/core/subscriptions/revenueCat';
import { isAerisLimitReached } from '../src/core/aeris/aerisUsage';
import FogPulse from '../components/FogPulse';
import HomeAuraContinuity from '../components/HomeAuraContinuity';
import SettingsModal from '../components/SettingsModal';
import { useLabOrbs } from '../components/LabOrbSession';
import { GuardianOrbLight } from '../components/GuardianOrbLight';
import { useWithinSpread } from '../hooks/useWithinSpread';
import { HomeOrbLight, useOrbMotion } from '../components/OrbLight';
import LabProceduralOrb from '../components/LabProceduralOrb';
import { INNER_LAB_BUILD } from '../core/innerLab';
import { trackOnboardingCompletedIfStarted } from '../core/onboardingAnalytics';
import { track } from '../core/analytics';
import { createGuardianPanTracker, type GuardianPanThresholds } from '../core/guardianOrbGesture';
import * as ThresholdEngine from '../src/core/thresholds/ThresholdEngine';

import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { Audio } from 'expo-av';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import LottieView from 'lottie-react-native';
import { useCallback } from 'react';
import { shouldShowDailyMicroRitual, useDailyPracticeSnapshot } from '../core/DailyRitual';
import { awardEmber, EmberState, getEmberState } from '../core/EmberEngine';
import { getLastSession, INTENTION_THEME, setLastSession } from '../core/session';
import { TimeEngine } from '../src/core/time/TimeEngine';



import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIntention } from '../core/IntentionProvider';

import * as Sentry from '@sentry/react-native';
import { Button } from 'react-native';

import { useBreath } from '../core/BreathProvider';
import { usePostHog } from 'posthog-react-native';
import { Body as _Body, Typography as _Typography, Typography } from '../core/typography';
import { useLunarWhisper } from '../hooks/useLunarWhisper';
import { useThreadSuggestion } from '../hooks/useThreadSuggestion';
import { isWalkthroughSeen, useWalkthrough } from '../hooks/useWalkthrough';
import { useScale } from '../utils/scale';
import LunarWhisperModal from '../src/lunar/LunarWhisperModal';
import ReviewPromptModal from '../components/ReviewPromptModal';
import MorningReturnCard from '../components/MorningReturnCard';
import TonightRecommendationCard from '../components/TonightRecommendationCard';
import InductionCard from '../components/InductionCard';
import IntroWelcome from '../components/IntroWelcome';
import { MIRROR_INTRO_JOURNEY } from '../core/audio/mirrorIntroJourney';
import { advanceIntroStatus, EMPTY_INTRO_STATE, getIntroState, introOffered, recordIntroEntry, type IntroState } from '../core/introState';
import { trackTourEnded, trackTourStarted, type TourSource } from '../core/tourAnalytics';
import { trackIntroAnswered, trackIntroListenPressed, trackIntroOffered, trackIntroSkipped } from '../core/introAnalytics';
import { INDUCTION_JOURNEY } from '../core/audio/inductionJourney';
import {
  advanceInductionStatus,
  EMPTY_INDUCTION_STATE,
  getInductionState,
  inductionHoldsTour,
  inductionOffer,
  recordInductionEntry,
  type InductionState,
} from '../core/inductionState';
import {
  trackInductionDismissed,
  trackInductionListenPressed,
  trackInductionOffered,
  type InductionSurface,
} from '../core/inductionAnalytics';
import ActiveExperimentHomeCard from '../components/ActiveExperimentHomeCard';
import { useMorningReturnContinuation } from '../components/MorningReturnContext';
import { deriveTonightRecommendation, type TonightRecommendation } from '../core/tonightRecommendation';
import { saveSelectedRecommendation } from '../core/recommendationMemory';
import {
  adaptiveNightProposalFromRecommendation,
  deriveAdaptiveRuleEvaluations,
} from '../core/adaptiveNight';
import { listEntries } from '../core/journalRepo';
import { loadNightRecords } from '../core/nightRecords';
import { finishJourneyMemorySession, loadJourneyMemory } from '../core/journeyMemory';
import { createRecurringSignalJourney, deriveRecurringDreamSignal, saveRecurringSignalFocus } from '../core/recurringDreamSignals';
import { FACTORY_AUDIO_JOURNEYS, proceduralAudioEngine } from '../core/audio';
import {
  findJourneyContinuation,
  journeyContinuationTimeLabel,
  journeyForContinuation,
  type JourneyContinuation,
} from '../core/journeyContinuation';
import { loadNightPlan } from '../core/nightPlans';
import {
  armPracticeExperimentNight,
  loadCurrentPracticeExperiment,
  practiceExperimentView,
  type PracticeExperiment,
} from '../core/practiceExperiments';
import { useReviewScore } from '../hooks/useReviewScore';
import { orbMoonImages } from '../src/ui/orbMoonImages';
const Body = _Body ?? ({ regular: { ..._Typography.body }, subtle: { ..._Typography.caption } } as const);
import { SpotlightTourProvider, AttachStep, TourStep, SpotlightTour, offset, shift, flip } from 'react-native-spotlight-tour';

// --- Intention Aura helpers ---
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = hex?.replace('#', '').match(/^([0-9a-f]{6}|[0-9a-f]{3})$/i);
  if (!m) return { r: 150, g: 140, b: 200 };
  let h = m[1].toLowerCase();
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const num = parseInt(h, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}
function rgbaFromTint(tint?: string, a = 0.16): string {
  const { r, g, b } = hexToRgb(tint || '#8E88D8');
  return `rgba(${r},${g},${b},${a})`;
}
function computeAuraColors(intentions?: string[] | null, fallbackFrom?: string[]): string[] {
  const keysRaw = intentions && intentions.length ? intentions : [];
  const keys = keysRaw.map(k => String(k).trim().toLowerCase()).filter(Boolean).slice(0, 2);

  if (keys.length === 1) {
    const c = (INTENTION_THEME as any)[keys[0]]?.tint || '#8E88D8';
    return [rgbaFromTint(c, 0.08), rgbaFromTint(c, 0.04)];
  } else if (keys.length >= 2) {
    const c1 = (INTENTION_THEME as any)[keys[0]]?.tint || '#8E88D8';
    const c2 = (INTENTION_THEME as any)[keys[1]]?.tint || '#8E88D8';
    return [rgbaFromTint(c1, 0.08), rgbaFromTint(c2, 0.05)];
  }
  return fallbackFrom || [rgbaFromTint('#8E88D8', 0.10), rgbaFromTint('#8E88D8', 0.04)];
}

// Helper: TitleCase for levels like 'advanced' → 'Advanced'
const toTitle = (s?: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');


const AnimatedPressable = Animated.createAnimatedComponent(Pressable);


function formatMinSec(ms?: number) {
    if (!ms || ms < 0) return '0:00';
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
}

// Map chamber names to a sensible default track id for resume fallback
const CHAMBER_DEFAULT_TRACK: Record<string, string> = {
  'chamber 1': 'chamber1_guided',
  'chamber one': 'chamber1_guided',
};

function normalizeChamberName(v?: string) {
  return (v || '').trim().toLowerCase();
}

// ─── Spotlight Tour ──────────────────────────────────────────────────────────

function TourTooltip({
  title,
  body,
  stepNum,
  total,
  onNext,
  onStop,
  onMount,
}: {
  title: string;
  body: string;
  stepNum: number;
  total: number;
  onNext: () => void;
  onStop: () => void;
  onMount?: () => void;
}) {
  useEffect(() => { onMount?.(); }, []);
  return (
    <View style={tourStyles.card}>
      <Text style={tourStyles.label}>{stepNum} of {total}</Text>
      <Text style={tourStyles.title}>{title}</Text>
      <ScrollView style={{ maxHeight: 100 }} showsVerticalScrollIndicator={false}>
        <Text style={tourStyles.body}>{body}</Text>
      </ScrollView>
      <View style={tourStyles.actions}>
        <TouchableOpacity onPress={onStop} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={tourStyles.skip}>Skip</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onNext} style={tourStyles.nextBtn}>
          <Text style={tourStyles.nextText}>{stepNum === total ? 'Done' : 'Next'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const tourStyles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(8,5,3,0.97)',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(180,140,80,0.2)',
    maxWidth: 420,
    maxHeight: 260,
    width: '65%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 10,
  },
  label: {
    fontFamily: 'Inter-ExtraLight',
    fontSize: 10,
    color: 'rgba(200,160,80,0.55)',
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 2,
  },
  title: {
    fontFamily: 'CalSans-SemiBold',
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(220,185,100,0.95)',
    marginBottom: 6,
  },
  body: {
    fontFamily: 'Inter-ExtraLight',
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
    lineHeight: 19,
    marginBottom: 8,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skip: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 13,
    fontFamily: 'Inter-ExtraLight',
  },
  nextBtn: {
    borderWidth: 1,
    borderColor: 'rgba(200,160,80,0.6)',
    backgroundColor: 'rgba(180,140,80,0.15)',
    borderRadius: 6,
    paddingVertical: 9,
    paddingHorizontal: 20,
  },
  nextText: {
    color: 'rgba(220,185,100,1)',
    fontSize: 13,
    fontFamily: 'Inter-Regular',
  },
});

// Tour step indices where the orb is the spotlight target and a real gesture
// (not just "Next") is the intended way through. Kept as constants so the
// gesture handlers and the tap handler agree on which steps they gate.
/** Tablet top cards: one column of this width, enlarged by at most TABLET_CARD_MAX_SCALE. */
const TABLET_CARD_WIDTH = 390;
const TABLET_CARD_MAX_SCALE = 1.3;
const GUARDIAN_SWIPE_STEP_INDEX = 1;
const GUARDIAN_TAP_STEP_INDEX = 2;

export default function HomeScreen({ navigation, route }: any) {
  const morningReturnContinuation = useMorningReturnContinuation();
  const [journeyContinuation, setJourneyContinuation] = React.useState<JourneyContinuation | null>(null);
  // --- DEBUG: visualize/tune orb hit area ---
  const DEBUG_ORB_HIT = false; // set to false to hide the debug ring
  const portalScale = useRef(new Animated.Value(1)).current;
  // Shared breath (0 → exhale, 1 → inhale)
  const breath = useBreath();
  const posthog = usePostHog();
  const {
    width: SCREEN_W,
    height: SCREEN_H,
    frameWidth: FRAME_W,
    frameHeight: FRAME_H,
    scale,
    verticalScale,
    matchesCompactLayout,
  } = useScale();
  const ORB_HIT_OFFSET_X = 0; // tweak to nudge hit-area horizontally
  const ORB_HIT_OFFSET_Y = verticalScale(-30); // tweak to nudge hit-area vertically
  // Treat iPads and Android tablets differently. Width and aspect ratio keep this platform-agnostic.
  // 700 rather than 768 so iPad mini (744 wide) gets the tablet layout: its screen is too squat for the phone one.
  const isTablet = SCREEN_W >= 700 && SCREEN_H / SCREEN_W < 1.9;
  // Tablets draw every interface item at its phone size multiplied by this one factor, so their proportions match.
  const tabletUi = isTablet ? Math.min(1.5, Math.max(1.25, SCREEN_H / 852)) : 1;
  // The Garden and Chambers plaques take the same share of the width as on a 393 pt phone.
  const plaqueUi = isTablet ? SCREEN_W / 393 : 1;
  const scrollDepthFull = verticalScale(240);
  const scrollParallaxMax = verticalScale(200);
  const topAffLift = verticalScale(6);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: '#0d0d1a',
          justifyContent: 'flex-start',
          alignItems: 'center',
          paddingVertical: 0,
        },
        portalWrap: {
          ...StyleSheet.absoluteFillObject,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 120,
          elevation: 120,
        },
        orbImage: {},
        orbHit: {
          position: 'absolute',
          left: '50%',
          top: '50%',
          borderRadius: 9999,
        },
        portalCore: {
          width: scale(147),
          height: scale(147),
          borderRadius: scale(90),
          backgroundColor: 'rgba(203, 179, 240, 0.35)',
        },
        portalGlow: {
          position: 'absolute',
          left: scale(-30),
          right: scale(-30),
          top: verticalScale(-30),
          bottom: verticalScale(-30),
          borderRadius: scale(220),
          backgroundColor: 'rgba(203, 179, 240, 0.18)',
        },
        actions: {
          alignItems: 'center',
          marginBottom: verticalScale(12),
          zIndex: 75,
          elevation: 75,
        },
        continuationRemaining: {
          color: 'rgba(224,217,235,0.78)',
          textAlign: 'center',
          marginTop: 2,
        },
        endPausedJourney: {
          alignSelf: 'center',
          paddingVertical: verticalScale(4),
        },
        endPausedJourneyText: {
          color: 'rgba(235,228,246,0.86)',
          fontFamily: 'Inter-Regular',
          fontSize: 12,
          textShadowColor: 'rgba(0,0,0,0.75)',
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 4,
        },
        primaryButton: {
          backgroundColor: 'rgba(207,195,224,0.16)',
          paddingVertical: isTablet ? 10 * tabletUi : matchesCompactLayout ? verticalScale(8) : verticalScale(10),
          paddingHorizontal: isTablet ? 32 * tabletUi : matchesCompactLayout ? scale(26) : scale(32),
          borderRadius: 12,
          marginBottom: verticalScale(8),
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.12)',
        },
        heroSection: {
          width: '100%',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingBottom: verticalScale(12),
          // Tablets have spare floor under My Journey; the drop makes room for the card above the welcome line.
          top: isTablet ? 28 * tabletUi : 0,
          zIndex: 70,
          elevation: 70,
        },
        intentionAffirmation: {
          marginTop: verticalScale(4),
          color: '#E8E5F3',
          fontSize: scale(14),
          opacity: 0.9,
          textAlign: 'center',
        },
        progressTrack: {
          marginTop: verticalScale(6),
          width: '86%',
          height: verticalScale(3),
          borderRadius: scale(3),
          backgroundColor: 'rgba(31,35,58,0.25)',
          alignSelf: 'center',
          overflow: 'hidden',
        },
        progressFill: {
          height: '100%',
          backgroundColor: '#6B5AE0',
        },
        modalBackdrop: {
          ...StyleSheet.absoluteFillObject,
          backgroundColor: 'rgba(0,0,0,0.55)',
          alignItems: 'center',
          justifyContent: 'center',
        },
        modalCard: {
          width: '84%',
          backgroundColor: 'rgba(18,18,32,0.96)',
          borderRadius: scale(16),
          padding: scale(20),
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.06)',
        },
        modalBtn: {
          backgroundColor: 'rgba(207,195,224,0.18)',
          paddingVertical: verticalScale(12),
          paddingHorizontal: scale(14),
          borderRadius: scale(12),
          marginTop: verticalScale(10),
        },
        tileBlur: {
          flex: 1,
          borderRadius: scale(16),
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.06)',
        },
        tileBg: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: scale(16),
        },
        tileHighlight: {
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height: verticalScale(28),
          borderTopLeftRadius: scale(16),
          borderTopRightRadius: scale(16),
        },
        navArrowHint: {
          position: 'absolute',
          width: scale(48),
          height: scale(48),
          borderRadius: scale(24),
          borderWidth: scale(2),
          borderColor: 'rgba(207,195,224,0.85)',
          backgroundColor: 'transparent',
          zIndex: 24,
        },
        navArrowLeft: {
          position: 'absolute',
          left: scale(12),
          top: verticalScale(300),
          width: scale(48),
          height: scale(48),
          borderRadius: scale(19),
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0,0,0,0.30)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.12)',
          zIndex: 300,
          elevation: 300,
        },
        navArrowRight: {
          position: 'absolute',
          right: scale(12),
          top: verticalScale(300),
          width: scale(48),
          height: scale(48),
          borderRadius: scale(19),
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0,0,0,0.30)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.12)',
          zIndex: 300,
          elevation: 300,
        },
        navZoneLeft: {
          position: 'absolute',
          left: -20 * plaqueUi,
          top: '52%',
          alignItems: 'center',
          zIndex: 61,
        },
        navZoneRight: {
          position: 'absolute',
          right: -15 * plaqueUi,
          top: '52%',
          alignItems: 'center',
          zIndex: 61,
        },
        verticalLabel: {
          flexDirection: 'column',
          alignItems: 'center',
          marginTop: 6,
        },
        navLabelCharLeft: {
          color: 'rgba(190, 150, 255, 0.85)',
          fontSize: scale(10),
          letterSpacing: 1,
          lineHeight: scale(12),
          textAlign: 'center',
          fontFamily: 'Inter-ExtraLight',
          textShadowColor: 'rgba(160, 100, 255, 0.6)',
          textShadowOffset: { width: 0, height: 0 },
          textShadowRadius: 6,
        },
        navLabelCharRight: {
          color: 'rgba(251, 168, 80, 0.85)',
          fontSize: scale(10),
          letterSpacing: 1,
          lineHeight: scale(12),
          textAlign: 'center',
          fontFamily: 'Inter-ExtraLight',
          textShadowColor: 'rgba(245, 158, 11, 0.6)',
          textShadowOffset: { width: 0, height: 0 },
          textShadowRadius: 6,
        },
        navArrowBottom: {
          position: 'absolute',
          left: '50%',
          transform: [{ translateX: -scale(24) }],
          width: scale(48),
          height: scale(48),
          borderRadius: scale(19),
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0,0,0,0.30)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.12)',
          zIndex: 300,
          elevation: 300,
        },
        navArrowText: {
          color: '#EDEAF6',
          fontSize: scale(22),
          textAlign: 'center',
          marginTop: 0,
          marginBottom: 0,
          paddingVertical: 0,
          lineHeight: scale(22),
        },
        intentionTopWrap: {
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          alignItems: 'center',
          zIndex: 200,
          elevation: 200,
        },
      }),
    [scale, verticalScale, matchesCompactLayout, tabletUi, plaqueUi],
  );

  // Orb breath scale driven by shared breath
  const orbScale = breath.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1.15] });

  // Sigil base pulse (opacity + micro scale) driven by shared breath
  const sigilOpacityBase = breath.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1.0] });
  const sigilScaleBase   = breath.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.10] });

  // Left/Right sigil values (kept same phase for cohesion)
  const sigilOpacityL = sigilOpacityBase;
  const sigilOpacityR = sigilOpacityBase;
  const sigilScaleL   = sigilScaleBase;
  const sigilScaleR   = sigilScaleBase;

  // Colored halo opacity (higher on inhale → richer color), diffuse halo (higher on exhale → softer/desaturated)
  const sigilColorOpacityL  = breath.interpolate({ inputRange: [0, 1], outputRange: [0.70, 1.00] });
  const sigilColorOpacityR  = breath.interpolate({ inputRange: [0, 1], outputRange: [0.70, 1.00] });
  const sigilDiffuseOpacityL = breath.interpolate({ inputRange: [0, 1], outputRange: [0.20, 0.10] }); // more diffuse on exhale
  const sigilDiffuseOpacityR = breath.interpolate({ inputRange: [0, 1], outputRange: [0.20, 0.10] });
  // Press feedback for orb (multiplies with breathing scale)
const portalPress = useRef(new Animated.Value(0)).current;
const portalPressScale = portalPress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  // Lavender glow overlay for orb — pulses on return from Aeris screen
  const aerisGlow = useRef(new Animated.Value(0)).current;

  // --- Embers / Inner Pulse unlock state ---
  const [emberState, setEmberState] = React.useState<EmberState | null>(null);
  const innerPulseUnlocked = !!emberState?.innerPulseUnlocked;

// --- Paywall Logic (reliable: present after Settings modal fully dismisses on iOS)
const [presentingPaywall, setPresentingPaywall] = React.useState(false);

// --- Debug: RevenueCat entitlement state (safe, no UI impact)
const ENTITLEMENT_ID = 'continuing_with_inner';

const logEntitlementState = useCallback(
  async (tag: string) => {
    try {
      const info = await getCustomerInfoReady();
      const active = Object.keys(info?.entitlements?.active ?? {});
      const has = Boolean(info?.entitlements?.active?.[ENTITLEMENT_ID]);

      __DEV__ && console.log(
        `[RC][Entitlement] ${tag} → has=${has} active=${JSON.stringify(active)}`
      );
    } catch (e) {
      __DEV__ && console.log(`[RC][Entitlement] ${tag} → error`, e);
    }
  },
  []
);

const presentPaywall = React.useCallback(() => {
  if (presentingPaywall) {
    __DEV__ && console.log('[PAYWALL] presentPaywall: already presenting, skipping');
    return;
  }
  setPresentingPaywall(true);
  __DEV__ && logEntitlementState('presentPaywall_start');
  safePresentPaywall(() => {
    // Runs only on successful purchase/restore
    __DEV__ && logEntitlementState('presentPaywall_success');
  }, 'settings', 'settings_menu').finally(() => setPresentingPaywall(false));
}, [presentingPaywall, logEntitlementState]);

// Paywall from Settings: close Settings first, present paywall AFTER Modal fully dismisses.
// We use a ref so the Settings Modal's onDismiss can fire it reliably (no stale closures).
const paywallPendingRef = React.useRef(false);

const handleSettingsPaywall = useCallback(async () => {
  try { await Haptics.selectionAsync(); } catch {}
  await logEntitlementState('settings_cta_pressed');
  paywallPendingRef.current = true;
  setShowSettings(false);
  // Android: Modal.onDismiss doesn't fire, so use a timed fallback
  if (Platform.OS === 'android') {
    setTimeout(async () => {
      if (paywallPendingRef.current) {
        paywallPendingRef.current = false;
        await presentPaywall();
      }
    }, 350);
  }
}, [logEntitlementState, presentPaywall]);

// Called by <SettingsModal>'s onSettingsDismiss once iOS has finished the dismiss animation
const handleSettingsModalDismissed = useCallback(async () => {
  if (paywallPendingRef.current) {
    paywallPendingRef.current = false;
    await presentPaywall();
  }
}, [presentPaywall]);

  // First arrival on Home after onboarding on this install (no-op for everyone else)
  React.useEffect(() => { void trackOnboardingCompletedIfStarted(); }, []);

  // Load Ember state once when Home mounts
  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const state = await getEmberState();
        if (mounted) setEmberState(state);
      } catch (e) {
        __DEV__ && console.log('[Ember] initial load error', e);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // --- Ember derived totals + debug logger ---
  const totalEmbers = emberState?.totalEmbers ?? 0;
  const weeklyEmbers = emberState?.weeklyEmbers ?? 0;

  React.useEffect(() => {
    if (!emberState) return;
    __DEV__ && console.log('[Ember] Home state', {
      totalEmbers,
      weeklyEmbers,
      innerPulseUnlocked,
      lastWeeklyResetAt: emberState.lastWeeklyResetAt,
    });
  }, [emberState, totalEmbers, weeklyEmbers, innerPulseUnlocked]);

// --- Quick Calm (double-tap orb) ---
const [quickCalmVisible, setQuickCalmVisible] = React.useState(false);
const [quickCalmLine, setQuickCalmLine] = React.useState('One breath.');
const quickCalmOverlayOpacity = useRef(new Animated.Value(0)).current;
const quickCalmTextOpacity = useRef(new Animated.Value(0)).current;
const quickCalmTranslateY = useRef(new Animated.Value(28)).current;
const quickCalmOrbScale = useRef(new Animated.Value(1)).current;

const triggerQuickCalm = React.useCallback(async () => {
  // If a Quick Calm is already in progress, ignore further triggers
  if (quickCalmVisible) return;

  setQuickCalmVisible(true);

  // Soft, minimal lines — we'll pick one per trigger
  const lines = [
    "You're here.",
    "The noise quiets.",
    "Peace returns.",
    "The field settles.",
    "The veil softens."
  ];
  const choice = lines[Math.floor(Math.random() * lines.length)] || 'One breath.';
  setQuickCalmLine(choice);
  posthog.capture('quick_calm_started', {
    line: choice,
    source: 'home_orb_double_tap',
  });

  quickCalmOverlayOpacity.setValue(0);
  quickCalmTextOpacity.setValue(0);
  quickCalmTranslateY.setValue(28);
  quickCalmOrbScale.setValue(1);

  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {}

  // --- Quick Calm breath sound ---
const breathSound = new Audio.Sound();
try {
  await breathSound.loadAsync(QUICKCALM_BREATH);
  await breathSound.setVolumeAsync(0.4); // gentle level
  // Start the breath just as the orb begins to swell
  try {
    await breathSound.replayAsync();
  } catch (e) {
    __DEV__ && console.log('[QuickCalm] replay error', e);
  }
} catch (e) {
  __DEV__ && console.log('[QuickCalm] load error', e);
}

  Animated.parallel([
    // Dim + soften the scene
    Animated.timing(quickCalmOverlayOpacity, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }),

    // Whisper text sequence
    Animated.sequence([
      Animated.delay(200),
      Animated.parallel([
        Animated.timing(quickCalmTextOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(quickCalmTranslateY, {
          toValue: -6,          // ends slightly above the starting line
          duration: 700,        // slower drift so it reads clearly
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(1800), // ← extended linger
      Animated.timing(quickCalmTextOpacity, {
        toValue: 0,
        duration: 600, // ← slower fade-out
        useNativeDriver: true,
      }),
    ]),

    // 🌬️ Orb inhale → exhale during Quick Calm
    Animated.sequence([
      // Inhale: grow to ~1.5x
      Animated.timing(quickCalmOrbScale, {
        toValue: 1.6,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      // Exhale: slowly settle back to 1.0 over the linger period
      Animated.timing(quickCalmOrbScale, {
        toValue: 1.0,
        duration: 3500, // ← slower, calmer exhale
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]),
    ]).start(async () => {
    // Melt the overlay back out
    Animated.timing(quickCalmOverlayOpacity, {
      toValue: 0,
      duration: 700, // ← slower melt-out
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(async () => {
      try { await breathSound.unloadAsync(); } catch {}
      setQuickCalmVisible(false);

      // 🌒 Each completed Quick Calm gently adds an Ember
      try {
        const state = await awardEmber('quickCalm');
        setEmberState(state);
      } catch (e) {
        __DEV__ && console.log('[Ember] award from QuickCalm failed', e);
      }
    });
  });
}, [
  quickCalmVisible,
  quickCalmOverlayOpacity,
  quickCalmTextOpacity,
  quickCalmTranslateY,
  quickCalmOrbScale,
  setEmberState,
  posthog,
]);

const isFocused = useIsFocused();

// --- Inner Pulse (heartbeat mode) ---
const [innerPulseEnabled, setInnerPulseEnabled] = React.useState(false);
const innerPulseValue = useRef(new Animated.Value(0)).current;

// Subtle heartbeat scale (small, but felt)
const innerPulseScale = innerPulseValue.interpolate({
  inputRange: [0, 1],
  outputRange: [0.97, 1.05],
});

// Persisted toggle: hydrate from storage when unlock state changes
React.useEffect(() => {
  let cancelled = false;
  (async () => {
    try {
      const stored = await AsyncStorage.getItem('innerPulse:enabled');
      if (cancelled) return;

      if (stored === '1') {
        setInnerPulseEnabled(true);
      } else if (stored === '0') {
        setInnerPulseEnabled(false);
      } else {
        // No preference saved yet → default to "on" only when unlocked
        setInnerPulseEnabled(!!innerPulseUnlocked);
      }
    } catch {
      if (!cancelled) {
        setInnerPulseEnabled(!!innerPulseUnlocked);
      }
    }
  })();
  return () => {
    cancelled = true;
  };
}, [innerPulseUnlocked]);

// Persist the toggle whenever it changes
React.useEffect(() => {
  AsyncStorage.setItem('innerPulse:enabled', innerPulseEnabled ? '1' : '0').catch(() => {});
}, [innerPulseEnabled]);

React.useEffect(() => {
  if (!innerPulseEnabled || !innerPulseUnlocked || !isFocused) {
    innerPulseValue.stopAnimation();
    innerPulseValue.setValue(0);
    return;
  }

  // Simple heartbeat: grow / relax / tiny pause, then loop
const loop = Animated.loop(
  Animated.sequence([
    // "lub": quick swell
    Animated.timing(innerPulseValue, {
      toValue: 1,
      duration: 360,              // was 420
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }),
    // "dub": settle back
    Animated.timing(innerPulseValue, {
      toValue: 0,
      duration: 360,              // was 520
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }),
    // tiny rest before the next beat
    Animated.delay(230),          // was 180
  ])
);

  loop.start();

  return () => {
    innerPulseValue.stopAnimation();
    innerPulseValue.setValue(0);
  };
}, [innerPulseEnabled, innerPulseUnlocked, isFocused, innerPulseValue]);

  // Hint pulse anim for side arrows
  const leftHint = useRef(new Animated.Value(0)).current;
  const rightHint = useRef(new Animated.Value(0)).current;

  const runHint = useCallback((v: Animated.Value) => {
    v.setValue(0);
    Animated.sequence([
      Animated.timing(v, { toValue: 0.5, duration: 260, useNativeDriver: true }),
      Animated.timing(v, { toValue: 1, duration: 260, useNativeDriver: true }),
    ]).start(() => v.setValue(0));
  }, []);


  const leftHintOpacity = leftHint.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.85, 1, 0.85], // always visible, slightly brighter on pulse
  });
  const leftHintScale   = leftHint.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.5],
  });

  const rightHintOpacity = rightHint.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.85, 1, 0.85], // always visible, slightly brighter on pulse
  });
  const rightHintScale   = rightHint.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.5],
  });

  const [showPicker, setShowPicker] = React.useState(false);
  // Optional personal greeting from initiation
  const [profileName, setProfileName] = React.useState<string | null>(null);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const v = await AsyncStorage.getItem('profileName');
        if (mounted) setProfileName(v);
      } catch {}
    })();
    return () => { mounted = false; };
  }, []);
  const [showSettings, setShowSettings] = React.useState(false);
  const dailySnapshot = useDailyPracticeSnapshot();


  // --- Home Helper walkthrough (first-time spotlight tour) ---

  const {
    loading: homeWalkthroughLoading,
    shouldShow: shouldShowHomeHelper,
    markSeen: markHomeHelperSeen,
  } = useWalkthrough('home_helper_v1');

  const tourRef = React.useRef<SpotlightTour>(null);
  const [tourRunning, setTourRunning] = React.useState(false);
  // True once the daily-ritual check has resolved without navigating away
  const [dailyChecked, setDailyChecked] = React.useState(false);

  const tourSourceRef = React.useRef<TourSource>('auto');
  const startTour = React.useCallback((source: TourSource = 'replay') => {
    tourSourceRef.current = source;
    tourRef.current?.start();
    setTourRunning(true);
    trackTourStarted(source);
  }, []);

  // --- The Induction: offered on Home, ahead of the tour ---
  // Someone new meets a welcome over their first Home and the tour waits for their answer; skipping it ends the
  // offer. Someone who has been using Inner gets the card.
  const [inductionState, setInductionState] = React.useState<InductionState>(EMPTY_INDUCTION_STATE);
  const [inductionLoaded, setInductionLoaded] = React.useState(false);
  // The first welcome offers the 48-second introduction and mentions The Induction as the longer one. Once the
  // introduction has been heard (or begun), a new visitor is offered The Induction once, as the card.
  const [introState, setIntroState] = React.useState<IntroState>(EMPTY_INTRO_STATE);
  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const [state, intro] = await Promise.all([getInductionState(), getIntroState()]);
      if (!active) return;
      setInductionState(state);
      setIntroState(intro);
      setInductionLoaded(true);
    })();
    return () => { active = false; };
  }, []));
  const rawInductionOffer = inductionLoaded && !homeWalkthroughLoading
    ? inductionOffer(inductionState, shouldShowHomeHelper)
    : 'none';
  const introWelcomePending = rawInductionOffer === 'welcome' && introOffered(introState);
  const inductionVisibleOffer = rawInductionOffer === 'welcome' && !introWelcomePending ? 'quiet' : rawInductionOffer;
  // Until the saved state is known the tour cannot start, so it never races ahead of the offer.
  const inductionHoldsTheTour = !inductionLoaded || (inductionHoldsTour(inductionState, shouldShowHomeHelper) && introOffered(introState));
  // The welcome never shares the screen with the tour, and the card steps aside while the tour runs.
  const introWelcomeVisible = introWelcomePending && !tourRunning;
  const inductionCardVisible = inductionVisibleOffer === 'quiet' && !tourRunning;
  // Height of whichever card is showing above the orb; used to fit it above the Guardians sigil on any screen.
  const [topCardHeight, setTopCardHeight] = React.useState(0);
  const inductionOfferedSurfaceRef = React.useRef<InductionSurface | null>(null);
  useEffect(() => {
    if (introWelcomeVisible && inductionOfferedSurfaceRef.current !== 'welcome') {
      inductionOfferedSurfaceRef.current = 'welcome';
      trackIntroOffered('new');
      void recordIntroEntry('new').then(setIntroState);
      return;
    }
    if (!inductionCardVisible || inductionOfferedSurfaceRef.current === 'card') return;
    inductionOfferedSurfaceRef.current = 'card';
    const entry = inductionState.entry ?? (introState.entry === 'new' ? 'new' : 'returning');
    trackInductionOffered(entry, 'card');
    void recordInductionEntry(entry).then(setInductionState);
  }, [introWelcomeVisible, inductionCardVisible, inductionState.entry, introState.entry]);

  // Show tour on first launch, but only after the daily check-in has cleared and the Induction has been answered
  useEffect(() => {
    if (homeWalkthroughLoading || !dailyChecked || inductionHoldsTheTour) return;
    if (shouldShowHomeHelper) {
      const t = setTimeout(() => startTour('auto'), 900);
      return () => clearTimeout(t);
    }
  }, [homeWalkthroughLoading, shouldShowHomeHelper, dailyChecked, inductionHoldsTheTour, startTour]);

  // --- Navigation helpers ---
  const goToChambers = useCallback(async () => {
    if (tourRunning) return;
    try { await Haptics.selectionAsync(); } catch {}
    navigation.navigate('Chambers');
  }, [tourRunning, navigation]);

  const goToSoundscapes = useCallback(async () => {
    if (tourRunning) return;
    try { await Haptics.selectionAsync(); } catch {}
    navigation.navigate('Soundscapes');
  }, [tourRunning, navigation]);

  const goToLearnHub = useCallback(async () => {
    if (tourRunning) return;
    try { await Haptics.selectionAsync(); } catch {}
    navigation.navigate('LearnHub');
  }, [tourRunning, navigation]);

  // Lunar Whisper modal (long‑press orb)
  const [showLunarModal, setShowLunarModal] = React.useState(false);

  // Review prompt
  const [showReviewPrompt, setShowReviewPrompt] = React.useState(false);
  const reviewPromptCheckedRef = React.useRef(false);
  const { checkAndPrompt } = useReviewScore();

  // Review requests are intentionally lower priority than Home's entry flows.
  // Waiting until those flows have settled prevents two native modals from
  // replacing one another on Android and leaving this prompt visibly stale.
  useEffect(() => {
    if (
      reviewPromptCheckedRef.current ||
      !isFocused ||
      !dailyChecked ||
      homeWalkthroughLoading ||
      shouldShowHomeHelper ||
      tourRunning ||
      morningReturnContinuation.modalVisible ||
      morningReturnContinuation.visible
    ) {
      return;
    }

    let cancelled = false;
    const t = setTimeout(async () => {
      reviewPromptCheckedRef.current = true;
      const should = await checkAndPrompt();
      if (should && !cancelled) {
        track('review_prompt_shown');
        setShowReviewPrompt(true);
      }
    }, 3000);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [
    checkAndPrompt,
    dailyChecked,
    homeWalkthroughLoading,
    isFocused,
    morningReturnContinuation.modalVisible,
    morningReturnContinuation.visible,
    shouldShowHomeHelper,
    tourRunning,
  ]);

  // A native Modal can be removed by navigation while its React state remains
  // true. Clear that state on blur so it cannot flash again when Home returns.
  useEffect(() => {
    if (!isFocused) setShowReviewPrompt(false);
  }, [isFocused]);
  // Simple open — SettingsModal handles its own init via useEffect(visible)
  const openSettings = useCallback(() => {
    setShowSettings(true);
  }, []);

  // First launch flag for greeting
  const [hasLaunched, setHasLaunched] = React.useState(false);
  useEffect(() => {
    (async () => {
      try {
        const seen = await AsyncStorage.getItem('hasLaunched');
        if (seen) {
          // returning user
          setHasLaunched(true);
        } else {
          // first launch in this install: greet as new (not "back"), but mark for next time
          await AsyncStorage.setItem('hasLaunched', '1');
          setHasLaunched(false);
        }
      } catch {
        // safe default: treat as first visit this session
        setHasLaunched(false);
      }
    })();
  }, []);
  // Gate early orb render to avoid any brief ghosting during the screen swap
  const [veilGate, setVeilGate] = React.useState(!!route?.params?.fogStart);
  useEffect(() => {
    if (route?.params?.fogStart) {
      setVeilGate(true);
      const t = setTimeout(() => setVeilGate(false), 520);
      // Extra safety: ensure gate opens even if timers pause
      const t2 = setTimeout(() => setVeilGate(false), 1200);
      return () => { clearTimeout(t); clearTimeout(t2); };
    }
  }, [route?.params?.fogStart]);
  // Orb reveal dissolve (robust): always start at 1, then if veilGate opens, animate 0→1
  const orbReveal = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (veilGate) {
      // while the gate is closed, keep the orb fully hidden via the gate (opacity check below)
      orbReveal.stopAnimation();
      orbReveal.setValue(0);
    } else {
      // gate opened → melt in
      orbReveal.stopAnimation();
      orbReveal.setValue(0);
      Animated.timing(orbReveal, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [veilGate]);

  useEffect(() => {
    if (route?.params?.fogStart) {
      __DEV__ && console.log('[FOG] Home: seal boost start');
      (globalThis as any).__fog?.boost(0.15, 320);
    }
  }, [route?.params?.fogStart]);
  const [navigating, setNavigating] = React.useState(false);
  const lastJourneyKey = 'lastJourney';

  const startingRef = useRef(false);
  const [resumeLabel, setResumeLabel] = React.useState('My Journey');
  const [resumeSub, setResumeSub] = React.useState('');
  const [resumePct, setResumePct] = React.useState(0);
  const [tonightRecommendation, setTonightRecommendation] = React.useState<TonightRecommendation | null>(null);
  const [practiceExperiment, setPracticeExperiment] = React.useState<PracticeExperiment | null>(null);
  const [recommendationDismissed, setRecommendationDismissed] = React.useState(false);

  const refreshJourneyContinuation = useCallback(async () => {
    if (!proceduralAudioEngine.isAvailable()) {
      setJourneyContinuation(null);
      return;
    }
    try {
      const [memory, checkpoints] = await Promise.all([
        loadJourneyMemory(),
        proceduralAudioEngine.getCheckpoints?.() ?? proceduralAudioEngine.getCheckpoint().then(item => item ? [item] : []),
      ]);
      setJourneyContinuation(findJourneyContinuation(memory, checkpoints));
    } catch {
      setJourneyContinuation(null);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refreshJourneyContinuation();
  }, [refreshJourneyContinuation]));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void refreshJourneyContinuation();
    });
    return () => subscription.remove();
  }, [refreshJourneyContinuation]);

  const continuePausedJourney = useCallback(async () => {
    const continuation = journeyContinuation;
    if (!continuation) return;
    try {
      const plan = continuation.session.nightPlanId
        ? await loadNightPlan(continuation.session.nightPlanId)
        : null;
      navigation.navigate('LucidJourneyPlayer', {
        journey: journeyForContinuation(continuation.session, plan),
        nightPlanId: continuation.session.nightPlanId,
        resumeSessionId: continuation.session.id,
        resumePositionMs: continuation.checkpoint.positionMs,
        playbackKind: 'resume',
      });
    } catch {
      Alert.alert('Journey unavailable', 'Inner could not reopen the preserved journey. Please try again.');
    }
  }, [journeyContinuation, navigation]);

  const endPausedJourney = useCallback(() => {
    const continuation = journeyContinuation;
    if (!continuation) return;
    Alert.alert(
      'End this journey?',
      'This closes the paused night and keeps its interruption record in Practice Memory.',
      [
        { text: 'Keep Paused', style: 'cancel' },
        {
          text: 'End Journey',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const live = await proceduralAudioEngine.getDebugState?.().catch(() => null);
              if (live?.checkpointSessionId === continuation.session.id) {
                await proceduralAudioEngine.stop().catch(() => {});
              }
              await finishJourneyMemorySession(
                continuation.session.id,
                'user_stopped',
                continuation.checkpoint.positionMs,
                'Ended from paused journey continuation',
              );
              await proceduralAudioEngine.clearCheckpoint(continuation.session.id);
              setJourneyContinuation(null);
            })().catch(() => {
              Alert.alert('Journey not ended', 'Inner kept the journey paused so its record would not be lost.');
            });
          },
        },
      ],
    );
  }, [journeyContinuation]);
  const [experimentDismissed, setExperimentDismissed] = React.useState(false);
  const recommendationDismissKey = React.useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `recommendation:dismissed:${y}-${m}-${day}`;
  }, []);
  const experimentDismissKey = React.useMemo(() => `${recommendationDismissKey}:experiment`, [recommendationDismissKey]);
  const experimentView = React.useMemo(
    () => practiceExperiment?.status === 'active' ? practiceExperimentView(practiceExperiment) : null,
    [practiceExperiment],
  );
  const adaptiveNightProposal = React.useMemo(
    () => adaptiveNightProposalFromRecommendation(tonightRecommendation),
    [tonightRecommendation],
  );
  useEffect(() => {
    if (!tonightRecommendation) return;
    (async () => {
      try {
        const v = await AsyncStorage.getItem(recommendationDismissKey);
        setRecommendationDismissed(!!v);
      } catch {
        setRecommendationDismissed(false);
      }
    })();
  }, [recommendationDismissKey, tonightRecommendation]);
  useEffect(() => {
    if (!experimentView) return;
    (async () => {
      try { setExperimentDismissed(!!(await AsyncStorage.getItem(experimentDismissKey))); }
      catch { setExperimentDismissed(false); }
    })();
  }, [experimentDismissKey, experimentView]);

  const handleDismissRecommendation = useCallback(async () => {
    try { await Haptics.selectionAsync(); } catch {}
    setRecommendationDismissed(true);
    try { await AsyncStorage.setItem(recommendationDismissKey, '1'); } catch {}
  }, [recommendationDismissKey]);

  const handleDismissExperiment = useCallback(async () => {
    try { await Haptics.selectionAsync(); } catch {}
    setExperimentDismissed(true);
    try { await AsyncStorage.setItem(experimentDismissKey, '1'); } catch {}
  }, [experimentDismissKey]);

  useFocusEffect(useCallback(() => {
    let active = true;
    void Promise.all([listEntries(), loadNightRecords(), loadJourneyMemory(), loadCurrentPracticeExperiment()])
      .then(([entries, nightRecords, journeyMemory, currentExperiment]) => {
        if (active) {
          const evaluations = deriveAdaptiveRuleEvaluations(nightRecords);
          const excludedKinds = evaluations.flatMap(evaluation => evaluation.status !== 'paused'
            ? []
            : [evaluation.rule === 'gentler_signal'
              ? 'gentler_signal' as const
              : evaluation.rule === 'clearer_signal'
                ? 'clearer_signal' as const
                : 'repeat_environment' as const]);
          const recommendation = deriveTonightRecommendation(
            entries,
            nightRecords,
            journeyMemory.sessions,
            Date.now(),
            { excludedKinds },
          );
          setTonightRecommendation(recommendation);
          setPracticeExperiment(currentExperiment);
        }
      })
      .catch(() => {
        if (active) {
          setTonightRecommendation(null);
          setPracticeExperiment(null);
        }
      });
    return () => { active = false; };
  }, []));

  const handleTonightRecommendation = useCallback(async () => {
    if (!tonightRecommendation || startingRef.current) return;
    startingRef.current = true;
    try { await Haptics.selectionAsync(); } catch {}
    try {
      try { await saveSelectedRecommendation(tonightRecommendation); } catch {}
      if (adaptiveNightProposal) {
        navigation.navigate('OvernightJourney', {
          recommendationId: tonightRecommendation.id,
          adaptiveProposal: adaptiveNightProposal,
        });
      } else if (tonightRecommendation.kind === 'repeat_recipe' && tonightRecommendation.recipeConfiguration) {
        navigation.navigate('OvernightJourney', {
          recommendationId: tonightRecommendation.id,
          suggestedConfiguration: tonightRecommendation.recipeConfiguration,
        });
      } else if (tonightRecommendation.kind === 'recurring_signal' && tonightRecommendation.sign) {
        const signal = deriveRecurringDreamSignal(await listEntries());
        const baseJourney = FACTORY_AUDIO_JOURNEYS.find(journey => journey.id === 'lucid-signal');
        if (signal && baseJourney) {
          await saveRecurringSignalFocus(signal);
          navigation.navigate('LucidJourneyPlayer', {
            journey: createRecurringSignalJourney(baseJourney, tonightRecommendation.sign),
            playbackKind: 'factory',
          });
        } else {
          navigation.navigate('LucidJourneys');
        }
      } else {
        navigation.navigate('LucidJourneys');
      }
    } finally {
      setTimeout(() => { startingRef.current = false; }, 1000);
    }
  }, [adaptiveNightProposal, navigation, tonightRecommendation]);

  // Begins The Induction only because the person chose to; nothing here starts audio by itself.
  const handleListenInduction = useCallback(async (surface: InductionSurface) => {
    if (tourRunning || startingRef.current) return;
    startingRef.current = true;
    try { await Haptics.selectionAsync(); } catch {}
    try {
      trackInductionListenPressed(inductionState.entry ?? (surface === 'welcome' ? 'new' : 'returning'), surface);
      navigation.navigate('LucidJourneyPlayer', { journey: INDUCTION_JOURNEY, playbackKind: 'factory' });
    } finally {
      setTimeout(() => { startingRef.current = false; }, 1000);
    }
  }, [inductionState.entry, navigation, tourRunning]);

  // Begins the introduction only because the person chose to; nothing here starts audio by itself.
  const handleListenIntro = useCallback(async () => {
    if (tourRunning || startingRef.current) return;
    startingRef.current = true;
    try { await Haptics.selectionAsync(); } catch {}
    try {
      trackIntroListenPressed(introState.entry ?? 'new');
      navigation.navigate('LucidJourneyPlayer', { journey: MIRROR_INTRO_JOURNEY, playbackKind: 'factory' });
    } finally {
      setTimeout(() => { startingRef.current = false; }, 1000);
    }
  }, [introState.entry, navigation, tourRunning]);

  // Skipping the welcome ends both offers and lets the tour begin. The Induction stays in Lucid Journeys.
  const handleSkipIntro = useCallback(async () => {
    try { await Haptics.selectionAsync(); } catch {}
    trackIntroSkipped(introState.entry ?? 'new');
    trackIntroAnswered(introState.entry ?? 'new', 'skipped', 0, 0);
    setIntroState(await advanceIntroStatus('skipped'));
    setInductionState(await advanceInductionStatus('skipped'));
  }, [introState.entry]);

  // Letting the card go is the last answer: it is not offered again.
  const handleDismissInduction = useCallback(async () => {
    try { await Haptics.selectionAsync(); } catch {}
    trackInductionDismissed(inductionState.entry ?? 'returning');
    setInductionState(await advanceInductionStatus('dismissed'));
  }, [inductionState.entry]);

  const handlePracticeExperiment = useCallback(async () => {
    if (!practiceExperiment || !experimentView?.nextCondition || startingRef.current) return;
    startingRef.current = true;
    try { await Haptics.selectionAsync(); } catch {}
    try {
      const armed = await armPracticeExperimentNight(practiceExperiment.id);
      if (!armed) return;
      navigation.navigate('OvernightJourney', {
        suggestedEnvironment: experimentView.nextCondition.id,
        experimentId: practiceExperiment.id,
      });
    } finally {
      setTimeout(() => { startingRef.current = false; }, 1000);
    }
  }, [experimentView, navigation, practiceExperiment]);

  // Intentions (global)
  const { intentions, label: intentionLabel, theme } = useIntention();
  __DEV__ && console.log('[INTENTION] label=', intentionLabel);
  __DEV__ && console.log('[INTENTION] raw=', intentions);
  // Derive intention-based aura colors (fallbacks if none)
  const auraColors = React.useMemo(() => computeAuraColors(intentions), [intentions?.join('|')]);
  const auraLocations = [0, 1];
  // Debug effect: log what the component sees at runtime
  useEffect(() => {
    __DEV__ && console.log('[AURA] intentions=', intentions, '→ colors=', auraColors);
  }, [intentions, auraColors]);

  // Ritual-style affirmations per intention
  const AFFIRMATIONS: Record<string, string[]> = {
    calm: [
      'The tide of stillness carries you inward.',
      'All is quiet within the sanctum of your being.',
    ],
    lucidity: [
      'Awareness rises even within the dream.',
      'You wake inside the dream, and the veil grows thin.',
    ],
    clarity: [
      'Your attention gathers to a single point.',
      'The mind grows still, sharp, and clear.',
    ],
    grounding: [
      'Your roots sink deep into the eternal earth.',
      'Stillness anchors you to what is real and true.',
    ],
    healing: [
      'Every breath restores your body, your heart, your light.',
      'Gentle currents wash away what no longer serves you.',
    ],
    reawakening: [
      'You are more than the body that rests.',
      'Awareness slips free, steady and unafraid.',
    ],
    expansion: [
      'The horizon opens—your spirit moves without limit.',
      'You are vast, endless, and free.',
    ],
  };

  // Rotate which line we show each day (keeps it fresh but not random-chaotic)
  const variantIndex = React.useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 1);
    const dayOfYear = Math.floor((+now - +start) / 86400000); // 0..365
    return dayOfYear % 2; // pick index 0 or 1
  }, []);

  // Choose up to two lines: one for each selected intention (if present)
  const ritualLines: string[] = [];
  if (intentions && intentions.length > 0) {
    const first = intentions[0];
    const second = intentions[1];
    if (first && AFFIRMATIONS[first]) {
      const line = AFFIRMATIONS[first][variantIndex] ?? AFFIRMATIONS[first][0];
      ritualLines.push(line);
    }
    if (second && AFFIRMATIONS[second]) {
      const line = AFFIRMATIONS[second][variantIndex] ?? AFFIRMATIONS[second][0];
      ritualLines.push(line);
    }
  }

  // Inner Pulse heartbeat sound ref + loading guard
  const innerPulseSoundRef = useRef<Audio.Sound | null>(null);
  const innerPulseLoadingRef = useRef<boolean>(false);

  // Load / play / pause the Inner Pulse heartbeat loop
  useEffect(() => {
    let cancelled = false;

    const ensureInnerPulseSound = async () => {
      // Log current flags so we can see what the effect believes at runtime
      __DEV__ && console.log(
        '[InnerPulse] ensureInnerPulseSound called',
        'enabled=', innerPulseEnabled,
        'unlocked=', innerPulseUnlocked,
        'focused=', isFocused
      );

      // If we can't or shouldn't hear it right now, pause and bail
      if (!innerPulseUnlocked || !innerPulseEnabled || !isFocused) {
        if (innerPulseSoundRef.current) {
          __DEV__ && console.log('[InnerPulse] pausing heartbeat loop (not unlocked / not enabled / not focused)');
          try {
            await innerPulseSoundRef.current.pauseAsync();
          } catch {}
        }
        return;
      }

      if (innerPulseLoadingRef.current) {
        // Another load is already in progress; don't start a second one.
        return;
      }

      try {
        if (!innerPulseSoundRef.current) {
          innerPulseSoundRef.current = new Audio.Sound();
        }

        // Check current status
        let status = await innerPulseSoundRef.current
          .getStatusAsync()
          .catch(() => null as any);
        __DEV__ && console.log('[InnerPulse] pre-load status =', status);

        // Load if needed
        if (!status || !('isLoaded' in status) || !status.isLoaded) {
          innerPulseLoadingRef.current = true;
          try {
            await innerPulseSoundRef.current.loadAsync(
              require('../assets/audio/inner_pulse_heartbeat_v1.m4a')
            );
            await innerPulseSoundRef.current.setIsLoopingAsync(true);
          } finally {
            innerPulseLoadingRef.current = false;
          }
          try {
            status = await innerPulseSoundRef.current.getStatusAsync();
            __DEV__ && console.log('[InnerPulse] post-load status =', status);
          } catch {}
        }

        if (cancelled) return;

        // At this point the sound should be loaded; aggressively restart it from 0.
        try {
          await innerPulseSoundRef.current.setVolumeAsync(1.0); // TEMP: max volume for tuning
        } catch {}

        try {
          // Ensure we always restart from the beginning and actually play.
          await innerPulseSoundRef.current.stopAsync().catch(() => {});
          await innerPulseSoundRef.current.setPositionAsync(0);
          __DEV__ && console.log('[InnerPulse] starting heartbeat loop (replay from 0)');
          await innerPulseSoundRef.current.playAsync();
        } catch (e) {
          __DEV__ && console.log('[InnerPulse] play error', e);
        }

        try {
          const afterPlay = await innerPulseSoundRef.current.getStatusAsync();
          __DEV__ && console.log('[InnerPulse] status after play =', afterPlay);
        } catch {}
      } catch (e: any) {
        const msg = String(e?.message || e);
        if (msg.includes('already loading')) {
          // benign race: another load is in progress; ignore
          return;
        }
        __DEV__ && console.log('[InnerPulse] sound error', e);
      }
    };

    ensureInnerPulseSound();

    return () => {
      cancelled = true;
    };
  }, [innerPulseEnabled, innerPulseUnlocked, isFocused]);

  // --- Swipe navigation gesture (edge-aware) ---
  const SWIPE_THRESHOLD = Math.max(scale(60), SCREEN_W * 0.12); // ~12% of screen width
  const EDGE_GUARD = scale(16); // smaller edge guard so center swipes register
  const startXRef = useRef(0);

  // Disable swipes while any modal/overlay is visible (including the Home walkthrough)
  const gesturesDisabled =
    showSettings || showPicker || showLunarModal || tourRunning;
  // The upward fling that reveals the Guardian orb stays enabled during the tour
  // (unlike every other swipe) so the dedicated tour step can be completed by
  // actually performing the gesture — see flingUp below.
  const flingUpEnabled = !(showSettings || showPicker || showLunarModal);

    // Prevent double-firing when we trigger during update
    const panHandledRef = useRef(false);
  const [labProceduralOrbs, setLabProceduralOrbs, orbFingerprint] = useLabOrbs();
  const [withinIdle, setWithinIdle] = React.useState(true);
  const withinMotion = useOrbMotion();
  const returningFromWithin = useRef(false);
  const spreadEnabled = labProceduralOrbs && isFocused && !gesturesDisabled &&
    !introWelcomeVisible && !quickCalmVisible && !showReviewPrompt;

    // Edge-aware horizontal swipe to navigate between tabs
const pan = useMemo(
  () =>
    Gesture.Pan()
      .enabled(!gesturesDisabled)
      .runOnJS(true)
      .maxPointers(spreadEnabled ? 1 : 10)
      .activeOffsetX([-scale(10), scale(10)]) // slightly easier to activate horizontal intent
      .failOffsetY([-verticalScale(16), verticalScale(16)]) // allow a bit more vertical drift before failing
      .minDistance(scale(10))
      .onStart((e) => {
        // Store where the gesture began so we can edge‑guard vs Android back swipe
        // Pan gesture events include absoluteX directly
        // @ts-ignore - RNGH event typing varies across minor versions
        startXRef.current = (e as any).absoluteX ?? 0;
        __DEV__ && console.log('[PAN] started at X:', startXRef.current);
      })
      .onUpdate(async (e) => {
        if (panHandledRef.current) return;
        // @ts-ignore - RNGH pan event exposes translationX
        const dx = (e as any).translationX ?? 0; // + right, - left
        __DEV__ && console.log('[PAN] dx:', dx);
        const startX = startXRef.current || 0;
        // Guard edges each frame too
        if (startX < EDGE_GUARD || startX > SCREEN_W - EDGE_GUARD) return;
        if (dx <= -SWIPE_THRESHOLD) {
          panHandledRef.current = true;
          __DEV__ && console.log('[PAN] navigating → Chambers');
          goToChambers();
        } else if (dx >= SWIPE_THRESHOLD) {
          panHandledRef.current = true;
          __DEV__ && console.log('[PAN] navigating → Soundscapes');
          goToSoundscapes();
        }
      })
      .onEnd(async (e) => {
        __DEV__ && console.log('[PAN] ended with dx:', (e as any).translationX);
        // @ts-ignore - RNGH pan end event exposes absoluteX/translationX
        const absX = (e as any).absoluteX ?? 0;
        // @ts-ignore
        const dx = (e as any).translationX ?? 0; // + right, - left
        const startX = startXRef.current || absX;
        if (panHandledRef.current) { panHandledRef.current = false; return; }
        // Guard Android back gesture edges
        if (startX < EDGE_GUARD || startX > SCREEN_W - EDGE_GUARD) return;

        if (dx <= -SWIPE_THRESHOLD) {
          __DEV__ && console.log('[PAN] navigating → Chambers');
          goToChambers();
          return;
        }
        if (dx >= SWIPE_THRESHOLD) {
          __DEV__ && console.log('[PAN] navigating → Soundscapes');
          goToSoundscapes();
          return;
        }
      })
      .onFinalize(() => { panHandledRef.current = false; }),
  [spreadEnabled, gesturesDisabled, SCREEN_W, goToChambers, goToSoundscapes, SWIPE_THRESHOLD, EDGE_GUARD]
);

  // Fallback short-gesture detection (fling) in case Pan is being intercepted by RN scroll responders
  // Stable refs used by flingUp/flingDown — updated each render after ORB dimensions
  // and flip callbacks are computed (avoids TDZ issues with declarations below).
  // Guardian orb face (declared here so the orb gestures below can follow it).
  const [isGuardianOrb, setIsGuardianOrb] = React.useState(false);
  const isGuardianOrbRef = React.useRef(false);
  const orbBoundsRef = useRef({ cx: 0, cy: 0, hitDiameter: 0 });
  const flipGuardianFnRef = useRef<(() => void) | null>(null);
  const flipDefaultFnRef = useRef<(() => void) | null>(null);

  const flingLeft = useMemo(
    () =>
      Gesture.Fling()
        .enabled(!gesturesDisabled)
        .runOnJS(true)
        .direction(Directions.LEFT)
        .numberOfPointers(1)
        .onStart(async (e) => {
          __DEV__ && console.log('[FLING LEFT] triggered');
          // @ts-ignore
          const absX = (e as any).absoluteX ?? 0;
          if (absX > 0 && (absX < EDGE_GUARD || absX > SCREEN_W - EDGE_GUARD)) return; // respect edge guard
          __DEV__ && console.log('[FLING LEFT] navigating → Chambers');
          goToChambers();
        }),
    [gesturesDisabled, SCREEN_W, goToChambers, EDGE_GUARD]
  );

  const flingRight = useMemo(
    () =>
      Gesture.Fling()
        .enabled(!gesturesDisabled)
        .runOnJS(true)
        .direction(Directions.RIGHT)
        .numberOfPointers(1)
        .onStart(async (e) => {
          __DEV__ && console.log('[FLING RIGHT] triggered');
          // @ts-ignore
          const absX = (e as any).absoluteX ?? 0;
          if (absX > 0 && (absX < EDGE_GUARD || absX > SCREEN_W - EDGE_GUARD)) return;
          __DEV__ && console.log('[FLING RIGHT] navigating → Soundscapes');
          goToSoundscapes();
        }),
    [gesturesDisabled, SCREEN_W, goToSoundscapes, EDGE_GUARD]
  );

  // Every gesture that reveals the Guardian orb goes through here, so a quick swipe that both the orb pan and the
  // fallback fling recognise still flips the orb, advances the tour and is reported only once.
  const revealGuardianFromGesture = useCallback((method: 'pan' | 'fling') => {
    if (isGuardianOrbRef.current || orbFlipAnimatingRef.current) return;
    // Mid-tour, this gesture only "counts" on its dedicated step — a stray
    // swipe-up while a different tooltip is showing shouldn't skip ahead.
    if (tourRunning && tourRef.current?.current !== GUARDIAN_SWIPE_STEP_INDEX) return;
    flipGuardianFnRef.current?.();
    track('guardian_orb_revealed', { method, during_tour: tourRunning });
    if (tourRunning) tourRef.current?.next();
  }, [tourRunning]);

  // Orb-scoped upward pan: a short or slow drag on the orb reveals the Guardian orb. It is attached to the orb's own
  // touch area (not the root), so it can only start on the orb with no coordinate maths, and the gesture library
  // activates it after a little upward movement. Sideways or downward movement fails it first, leaving the Garden and
  // Chambers swipes, taps and long-press untouched; upward flicks elsewhere still reach the Learn Hub fling.
  const guardianPanThresholds = useMemo<GuardianPanThresholds>(() => ({
    activateUp: verticalScale(8),
    revealUp: verticalScale(34),
    revealVelocity: 500,
    minFastUp: verticalScale(12),
    maxDrift: scale(36),
  }), [scale, verticalScale]);
  const guardianPanTracker = useMemo(() => createGuardianPanTracker(guardianPanThresholds), [guardianPanThresholds]);

  // The same drag in reverse: on the Guardian orb, a slow or quick downward drag returns to the regular orb.
  const hideGuardianFromGesture = useCallback(() => {
    if (!isGuardianOrbRef.current || orbFlipAnimatingRef.current) return;
    flipDefaultFnRef.current?.();
  }, []);

  // Direction follows the orb's face: upward reveals the Guardian orb, downward returns. Downward values are mirrored
  // so the same distance, speed and drift rules apply both ways.
  const orbPan = useMemo(() => {
    const a = guardianPanThresholds.activateUp;
    const toGuardian = !isGuardianOrb;
    const dir = toGuardian ? 1 : -1;
    const settle = toGuardian ? () => revealGuardianFromGesture('pan') : hideGuardianFromGesture;
    return Gesture.Pan()
      .enabled(flingUpEnabled)
      .runOnJS(true)
      .maxPointers(1)
      .hitSlop(scale(12))
      .activeOffsetY(toGuardian ? -a : a)
      .failOffsetY(toGuardian ? a : -a)
      .failOffsetX([-guardianPanThresholds.maxDrift, guardianPanThresholds.maxDrift])
      .onBegin(() => { guardianPanTracker.beginOnOrb(); })
      .onUpdate((e) => {
        if (guardianPanTracker.update(e.translationX, e.translationY * dir, e.velocityY * dir)) settle();
      })
      .onEnd((e) => {
        if (guardianPanTracker.end(e.translationX, e.translationY * dir, e.velocityY * dir)) settle();
      })
      .onFinalize(() => { guardianPanTracker.reset(); });
  }, [flingUpEnabled, guardianPanThresholds, guardianPanTracker, revealGuardianFromGesture, hideGuardianFromGesture, isGuardianOrb, scale]);

  // Fast upward flick: on the orb it is a fallback for the pan above; anywhere else it opens the Learn Hub.
  const flingUp = useMemo(
  () =>
    Gesture.Fling()
      .enabled(flingUpEnabled)
      .runOnJS(true)
      .direction(Directions.UP)
      .numberOfPointers(1)
      .onStart((e) => {
        __DEV__ && console.log('[FLING UP] triggered');
        const absX = (e as any).absoluteX ?? 0;
        const absY = (e as any).absoluteY ?? 0;
        const { cx, cy, hitDiameter } = orbBoundsRef.current;
        const dist = Math.sqrt((absX - cx) ** 2 + (absY - cy) ** 2);
        if (dist < hitDiameter * 1.2) {
          revealGuardianFromGesture('fling');
          return;
        }
        goToLearnHub();
      }),
  [flingUpEnabled, goToLearnHub, revealGuardianFromGesture]
);

  const flingDown = useMemo(
  () =>
    Gesture.Fling()
      .enabled(!gesturesDisabled)
      .runOnJS(true)
      .direction(Directions.DOWN)
      .numberOfPointers(1)
      .onStart((e) => {
        const absX = (e as any).absoluteX ?? 0;
        const absY = (e as any).absoluteY ?? 0;
        const { cx, cy, hitDiameter } = orbBoundsRef.current;
        const dist = Math.sqrt((absX - cx) ** 2 + (absY - cy) ** 2);
        if (dist < hitDiameter * 1.2 && isGuardianOrbRef.current) {
          flipDefaultFnRef.current?.();
        }
      }),
  [gesturesDisabled]
);

  const navControlsGesture = useMemo(() => Gesture.Native(), []);
  // Some Android devices (gesture nav, certain emulators) report a smaller `window` height than the full
  // device screen. Use `screen` height to compute any extra space below the window and bleed the BG into it.
  const NAV_FUDGE = 0;
  // Aspect profile — treat wide (short AR) devices slightly differently for orb sizing/placement
  const AR = SCREEN_H / SCREEN_W;
  const isWide = AR < 1.95;       // e.g., Galaxy Ultra–class, custom wide emulators
  const isTall = AR > 2.10;       // very tall phones (Edge/Xperia–like)

  // Short-phone class (e.g. iPhone SE): smaller orb — see utils/scale matchesCompactLayout + !isTablet
  const isCompactPhone = !isTablet && matchesCompactLayout;

  const isLargeW = SCREEN_W >= 420;

  // Video background player
  const bgPlayer = useVideoPlayer(require('../assets/images/home_revamp.mp4'), player => {
    player.loop = true;
    player.muted = true;
    // Muted decorative video must not claim exclusive AVAudioSession ownership —
    // the default 'doNotMix' mode fights TrackPlayer's session on background/lock.
    player.audioMixingMode = 'mixWithOthers';
    player.play();
  });

  const SIGIL_JOURNAL = require('../assets/sigils/journal_button.png');
  const SIGIL_COMMUNITY = require('../assets/sigils/community_button.png');
  const HALO_LAVENDER = require('../assets/sigils/sigil_halo_lavender.png');
  const HALO_GOLD = require('../assets/sigils/sigil_halo_gold.png');
  const HALO_DIFFUSE = require('../assets/sigils/sigil_halo_diffuse.png');
  // Lunar Whisper: two-sprite swap (default orb ⇄ moon-phase orb)
  const DEFAULT_ORB_SRC = require('../assets/images/orb-enhanced.png');
  const GUARDIAN_ORB_SRC = require('../assets/images/guardian_orb.png');
  const GUARDIAN_ENTRY_SIGIL = require('../assets/images/guardian_active.png');
const QUICKCALM_BREATH = require('../assets/audio/quickcalm_breath_v1_mastered.m4a');

  // --- Guardian Orb flip state ---
  const [activeOrbSrc, setActiveOrbSrc] = React.useState<any>(DEFAULT_ORB_SRC);
  // Session-only, opt-in Lab experiment. Relaunch always restores the original PNGs.

  const [labOrbStatus, setLabOrbStatus] = React.useState('Waiting for Home');
  const orbFlipScaleX = useRef(new Animated.Value(1)).current;
  const orbFlipAnimatingRef = useRef(false);

  const flipToGuardian = useCallback(() => {
    if (orbFlipAnimatingRef.current || isGuardianOrbRef.current) return;
    orbFlipAnimatingRef.current = true;
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); } catch {}
    const HALF = 220;
    Animated.timing(orbFlipScaleX, {
      toValue: 0,
      duration: HALF,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      setActiveOrbSrc(GUARDIAN_ORB_SRC);
      isGuardianOrbRef.current = true;
      setIsGuardianOrb(true);
      Animated.timing(orbFlipScaleX, {
        toValue: 1,
        duration: HALF,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }).start(() => { orbFlipAnimatingRef.current = false; });
    });
  }, [orbFlipScaleX]);

  const flipToDefault = useCallback(() => {
    if (orbFlipAnimatingRef.current || !isGuardianOrbRef.current) return;
    orbFlipAnimatingRef.current = true;
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); } catch {}
    const HALF = 220;
    Animated.timing(orbFlipScaleX, {
      toValue: 0,
      duration: HALF,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      setActiveOrbSrc(DEFAULT_ORB_SRC);
      isGuardianOrbRef.current = false;
      setIsGuardianOrb(false);
      Animated.timing(orbFlipScaleX, {
        toValue: 1,
        duration: HALF,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }).start(() => { orbFlipAnimatingRef.current = false; });
    });
  }, [orbFlipScaleX]);

  // Keep fling gesture refs in sync each render
  flipGuardianFnRef.current = flipToGuardian;
  flipDefaultFnRef.current = flipToDefault;

  // Tour steps live inside the component (rather than module scope) because the
  // two Guardian steps below close over orb state/refs to gate on a real
  // gesture instead of just a "Next" tap. flipToGuardian/flipToDefault and
  // tourRef are stable across renders, so this only needs to build once.
  // Keeps every tooltip clear of the screen edges — the extra bottom margin
  // (beyond the safe-area inset) stops it from ever crowding the home indicator.
  const tourShiftInsets = useSafeAreaInsets();
  const tourShiftPadding = React.useMemo(() => ({
    top: 8,
    left: 8,
    right: 8,
    bottom: tourShiftInsets.bottom + 20,
  }), [tourShiftInsets.bottom]);
  const HOME_TOUR_STEPS = React.useMemo(() => ([
    {
      floatingProps: { middleware: [offset(12), shift({ padding: tourShiftPadding }), flip()], placement: 'bottom' },
      render: ({ next, stop }: any) => (
        <TourTooltip
          title="The Orb"
          body="Your entry point. Tap to open Lucid Journeys, double-tap for a moment of calm, or press and hold to check the moon phase."
          stepNum={1}
          total={8}
          onNext={next}
          onStop={stop}
        />
      ),
    },
    {
      floatingProps: { middleware: [offset(12), shift({ padding: tourShiftPadding }), flip()], placement: 'bottom' },
      render: ({ next, stop }: any) => (
        <TourTooltip
          title="The Guardians"
          body="Drag upward on the orb, slowly or quickly, to reveal the Guardian orb."
          stepNum={2}
          total={8}
          onNext={next}
          onStop={stop}
        />
      ),
    },
    {
      floatingProps: { middleware: [offset(12), shift({ padding: tourShiftPadding }), flip()], placement: 'bottom' },
      render: ({ next, stop }: any) => (
        <TourTooltip
          title="Guardian Hall"
          body="Tap the Guardian orb to enter the hall where the five Guardians reside. The Guardians sigil above the portal opens it too, any time."
          stepNum={3}
          total={8}
          onNext={() => {
            if (isGuardianOrbRef.current) flipDefaultFnRef.current?.();
            next();
          }}
          onStop={stop}
          onMount={() => {
            // Copy above only makes sense with a guardian orb on screen — if the
            // user pressed Next through the swipe step instead of swiping, reveal
            // it for them so the tap still has something to demonstrate.
            if (!isGuardianOrbRef.current) flipGuardianFnRef.current?.();
          }}
        />
      ),
    },
    {
      floatingProps: { middleware: [offset(12), shift({ padding: tourShiftPadding })], placement: 'top' },
      render: ({ next, stop }: any) => (
        <TourTooltip
          title="The Garden"
          body={"Press or swipe right to left for looping psychoacoustic environments."}
          stepNum={4}
          total={8}
          onNext={next}
          onStop={stop}
        />
      ),
    },
    {
      floatingProps: { middleware: [offset(12), shift({ padding: tourShiftPadding })], placement: 'top' },
      render: ({ next, stop }: any) => (
        <TourTooltip
          title="The Chambers"
          body={"Press or swipe left from right side for guided descent. Structured experiences from beginning to end."}
          stepNum={5}
          total={8}
          onNext={next}
          onStop={stop}
        />
      ),
    },
    {
      floatingProps: { middleware: [offset(12), shift({ padding: tourShiftPadding }), flip()], placement: 'right' },
      render: ({ next, stop }: any) => (
        <TourTooltip
          title="Dream Journal"
          body="The quill sigil opens your dream journal. Log what you've experienced, set intentions, and track your inner journey."
          stepNum={6}
          total={8}
          onNext={next}
          onStop={stop}
        />
      ),
    },
    {
      floatingProps: { middleware: [offset(12), shift({ padding: tourShiftPadding }), flip()], placement: 'left' },
      render: ({ next, stop }: any) => (
        <TourTooltip
          title="Aeris"
          body="The orb sigil opens Aeris: your AI guide for reflection, pattern recognition, and deeper understanding of your practice."
          stepNum={7}
          total={8}
          onNext={next}
          onStop={stop}
        />
      ),
    },
    {
      floatingProps: { middleware: [offset(12), shift({ padding: tourShiftPadding }), flip()], placement: 'top' },
      render: ({ next, stop }: any) => (
        <TourTooltip
          title="The Archive"
          body="Press below for the science and practice behind Inner including lessons, techniques, and deeper context."
          stepNum={8}
          total={8}
          onNext={next}
          onStop={stop}
        />
      ),
    },
  ] as unknown as TourStep[]), [tourShiftPadding]);

  // --- Threshold Moment (post-chamber / ritual acknowledgment) ---
  const [thresholdLine, setThresholdLine] = React.useState<string | null>(null);
  const thresholdOpacity = useRef(new Animated.Value(0)).current;
  __DEV__ && console.log('[QuickCalm] asset id =', QUICKCALM_BREATH);
  // Glow padding for halo images
  const GLOW_PAD = scale(18);
  // Enable/disable Lunar Whisper (later can come from Settings)
  const lunarEnabled = true;
  // Timed sprite swap (preloads default + current phase)
  const { currentSrc: orbCurrentSrc, phase: orbPhase, showMoon: orbShowMoon } = useLunarWhisper({
    defaultSrc: DEFAULT_ORB_SRC,
    enabled: lunarEnabled,
    minIntervalMs: 30_000,
    maxIntervalMs: 90_000,
    showDurationMs: 3_000,
  });
  // Stable moon overlay source (do not depend on showMoon so fade-out can complete)
  const moonOverlaySrc = orbMoonImages[orbPhase];
  // Moon overlay alpha (base orb remains fully visible; we only fade the moon layer)
  const orbSwapAlpha = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // Only trigger the sequence when the moon whisper starts.
    if (!orbShowMoon) return;
    orbSwapAlpha.stopAnimation();
    orbSwapAlpha.setValue(0);
    Animated.sequence([
      Animated.timing(orbSwapAlpha, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.delay(1000),
      Animated.timing(orbSwapAlpha, {
        toValue: 0,
        duration: 1200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [orbShowMoon]);
  // Edge-to-edge sizing (fill the entire screen, behind system UI)
  const insets = useSafeAreaInsets();
  const SAFE_W = SCREEN_W;
  const SAFE_H = SCREEN_H;

  // Full-bleed cover inside the entire screen (no top/bottom gaps)
  const BG_BOX_W = SCREEN_W;
  const BG_VERTICAL_SHIFT = 0;
  const BG_BOX_LEFT = 0;

  const HERO_MIN = Math.max(verticalScale(300), SCREEN_H - verticalScale(480)); // ensures CTA sits near bottom of first viewport

  // Orb anchored inside the background box — baseline tuned for Pixel 7, with gentle AR-based tweaks
  // Orb anchored inside the background box — baseline tuned for phones, with tablet tweaks
  const phoneOrbPctBase = isWide ? 0.315 : 0.3;
  const phoneOrbPct = isCompactPhone ? phoneOrbPctBase * 0.88 : phoneOrbPctBase;
  const ORB_SIZE_PCT = isTablet ? 0.26 : phoneOrbPct;

// The portal is painted into the background video, which fills the whole root frame with a "cover" crop, so where
// the portal lands on screen depends on the screen's shape. Anchor the orb and sigils to the portal's position in the
// video (measured on the 936x2208 frame) and work out where the crop puts it, so they track it on every screen.
const HOME_VIDEO_W = 936;
const HOME_VIDEO_H = 2208;
const PORTAL_VIDEO_X = 465;      // centre of the portal opening
const PORTAL_VIDEO_Y = 826;
const GUARDIAN_VIDEO_Y = 576;    // the small engraved circle above the portal
const SIGIL_ROW_VIDEO_Y = 1117;  // the medallion below the portal, which the Journal and Aeris sigils flank

const widthFitScale = FRAME_W / HOME_VIDEO_W;
const coverScale = Math.max(widthFitScale, FRAME_H / HOME_VIDEO_H);
const videoOffsetX = (FRAME_W - HOME_VIDEO_W * coverScale) / 2;
const videoOffsetY = (FRAME_H - HOME_VIDEO_H * coverScale) / 2;
const videoToScreenY = (videoY: number) => videoOffsetY + videoY * coverScale;

// Orb size follows the screen width; on very tall screens the video is height-fit and the portal grows, so the orb does too.
const ORB_WIDTH = BG_BOX_W * ORB_SIZE_PCT * (coverScale / widthFitScale);
const ORB_LEFT  = videoOffsetX + PORTAL_VIDEO_X * coverScale - ORB_WIDTH / 2;
const ORB_TOP   = videoToScreenY(PORTAL_VIDEO_Y) - ORB_WIDTH / 2;

  const ORB_HIT_DIAMETER = Math.min(
    scale(isCompactPhone ? 135 : 150),
    ORB_WIDTH * 1.06,
  );

  // Update stable refs used by flingUp/flingDown each render (avoids stale closure issues)
  orbBoundsRef.current = {
    cx: ORB_LEFT + ORB_WIDTH / 2,
    cy: ORB_TOP + ORB_WIDTH / 2,
    hitDiameter: ORB_HIT_DIAMETER,
  };

  // Sigils: placed symmetrically below the orb base, sized relative to bg width
  const SIGIL_SIZE_PCT = 0.11;
  const SIGIL_SIZE = BG_BOX_W * SIGIL_SIZE_PCT;

  // Horizontal centers (symmetry around orb center ~0.499)
  const SIGIL_LEFT_CENTER_X  = BG_BOX_LEFT + BG_BOX_W * 0.34;
  const SIGIL_RIGHT_CENTER_X = BG_BOX_LEFT + BG_BOX_W * 0.66;

  // Convert centers to top-left for absolute positioning
  const SIGIL_LEFT_LEFT  = SIGIL_LEFT_CENTER_X  - SIGIL_SIZE / 2 - scale(15);
  const SIGIL_RIGHT_LEFT = SIGIL_RIGHT_CENTER_X - SIGIL_SIZE / 2 + scale(15);
  const SIGIL_TOP = videoToScreenY(SIGIL_ROW_VIDEO_Y) - SIGIL_SIZE / 2;
  const SIGIL_LEFT_TOP  = SIGIL_TOP;
  const SIGIL_RIGHT_TOP = SIGIL_TOP;

  // Guardians entry: a sigil set into the small engraved circle on the archway above the portal,
  // the same size as the Journal and Aeris sigils. Anchored to the artwork in the video on every device.
  const GUARDIAN_ENTRY_SIZE = SIGIL_SIZE;
  const GUARDIAN_ENTRY_CENTER_Y = videoToScreenY(GUARDIAN_VIDEO_Y);
  const GUARDIAN_ENTRY_LEFT = ORB_LEFT + ORB_WIDTH / 2 - GUARDIAN_ENTRY_SIZE / 2;
  const GUARDIAN_ENTRY_TOP = GUARDIAN_ENTRY_CENTER_Y - GUARDIAN_ENTRY_SIZE / 2;

  // The Induction, Tonight, Morning Return and experiment cards share one slot. On phones it is above the
  // Guardians sigil, and the card is shrunk, if it must be, to end there. Tablets crop the archway too high for
  // that, so their slot is the open space under the Journal and Aeris sigils.
  const TOP_CARD_TOP = isTablet ? SIGIL_TOP + SIGIL_SIZE + verticalScale(4) : insets.top + verticalScale(16);
  const topCardRoom = isTablet ? 0 : GUARDIAN_ENTRY_TOP - verticalScale(8) - TOP_CARD_TOP;
  // Short phones have too little room above the sigil for a card's description.
  const compactTopCard = !isTablet && SCREEN_H < 700;
  const topCardMaxScale = isTablet ? TABLET_CARD_MAX_SCALE : 1;
  // Phones inset the card within the screen; the tablet column is already the card's width.
  const topCardColumnStyle = isTablet
    ? { alignSelf: 'center' as const, width: '100%' as const }
    : { alignSelf: 'center' as const, width: '78%' as const, maxWidth: scale(380), paddingHorizontal: scale(6) };
  const topCardScale = topCardHeight > 0 && topCardRoom > 0 ? Math.min(topCardMaxScale, Math.max(0.7, topCardRoom / topCardHeight)) : topCardMaxScale;
  const onTopCardLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (Math.abs(next - topCardHeight) > 1) setTopCardHeight(next);
  };
  const topCardStyle = {
    position: 'absolute' as const,
    top: TOP_CARD_TOP,
    // Phones: full width. Tablets: a phone-sized column, centred, then enlarged by the transform.
    left: isTablet ? (SCREEN_W - TABLET_CARD_WIDTH) / 2 : 0,
    right: isTablet ? (SCREEN_W - TABLET_CARD_WIDTH) / 2 : 0,
    zIndex: 80,
    elevation: 80,
    transform: [{ scale: topCardScale }],
    transformOrigin: 'top center',
  };

  // Welcome message fade-up
  const msgOpacity = useRef(new Animated.Value(0)).current;
  const msgTranslate = useRef(new Animated.Value(verticalScale(10))).current; // starts slightly lower

  // Top intention header fade/slide (appears after a short delay)
  const topAffOpacity = useRef(new Animated.Value(0)).current;
  const topAffTranslate = useRef(new Animated.Value(-topAffLift)).current;

  // Shimmer for "My Journey" button
  const shimmerX = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = () => {
      shimmerX.setValue(0);
      Animated.timing(shimmerX, {
        toValue: 1,
        duration: 5200,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        setTimeout(run, 1000);
      });
    };
    run();
    return () => shimmerX.stopAnimation();
  }, [shimmerX]);

  // Scroll-driven depth (0 = outer sanctum → 1 = deeper chamber)
  const scrollY = useRef(new Animated.Value(0)).current;
  const depth = scrollY.interpolate({
    inputRange: [0, scrollDepthFull],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  // Parallax/attenuation for orb as you descend
  const orbParallaxScale = scrollY.interpolate({
    inputRange: [0, scrollParallaxMax],
    outputRange: [1, 0.98],
    extrapolate: 'clamp',
  });
  const orbParallaxOpacity = scrollY.interpolate({
    inputRange: [0, scrollParallaxMax],
    outputRange: [1, 0.92],
    extrapolate: 'clamp',
  });

  // Dust dims slightly with depth
  const dustOpacity = depth.interpolate({ inputRange: [0, 1], outputRange: [0.26, 0.16] });

  // Vignette deepens with chamber depth
  const vignetteOpacity = depth.interpolate({ inputRange: [0, 1], outputRange: [0.14, 0.42] });


  // Tap feedback for sigils (multiplies with idle pulse)
  const sigilPressL = useRef(new Animated.Value(0)).current;
  const sigilPressR = useRef(new Animated.Value(0)).current;
  const sigilPressScaleL = sigilPressL.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });
  const sigilPressScaleR = sigilPressR.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });
  // Dedicated nav-tap scale for the Aeris sigil (1 → 1.15 → 1 on press)
  const aerisNavSigilScale = useRef(new Animated.Value(1)).current;

  // Preload key imagery to avoid first-frame delay
  useEffect(() => {
    Asset.fromModule(SIGIL_JOURNAL).downloadAsync();
    Asset.fromModule(SIGIL_COMMUNITY).downloadAsync();
    Asset.fromModule(HALO_LAVENDER).downloadAsync();
    Asset.fromModule(HALO_GOLD).downloadAsync();
    Asset.fromModule(HALO_DIFFUSE).downloadAsync();
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          await loadResumeInfo();
          // Threshold Moments: check for a queued line and display it once
          try {
            const pendingKey = 'inner.threshold.pendingLine.v1';

            // Density-aware dwell + TimeEngine handshake helpers
            const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
            const computeThresholdDwellMs = (line: string, meta?: { id?: string | null; source?: string | null }) => {
              const text = (line || '').trim();
              const chars = text.length;
              const words = text.length ? text.split(/\s+/).filter(Boolean).length : 0;

              // Readability-driven dwell: base + per-word + per-char
              // (intentionally generous because this is a rare, "you notice it" moment)
              const base = 1600;
              const perWord = 85;
              const perChar = 10;
              let ms = base + words * perWord + chars * perChar;

              // Big-moment linger (TimeEngine id handshake)
              const id = (meta?.id || '').toString();
              const isBigMoment = (() => {
                // Examples: streak.21, return.after_21, return.after_30
                if (!id) return false;
                if (id.startsWith('streak.')) {
                  const n = Number(id.split('.')[1]);
                  return Number.isFinite(n) && n >= 14;
                }
                if (id.includes('after_')) {
                  const m = id.match(/after_(\d+)/);
                  const n = m ? Number(m[1]) : NaN;
                  return Number.isFinite(n) && n >= 14;
                }
                return false;
              })();
              if (isBigMoment) ms += 900;

              // Clamp so it never feels intrusive
              return clamp(ms, 2400, 5600);
            };

            // ThresholdEngine handshake: on arriving Home, allow a deferred moment to be queued.
            // // (This will no-op most of the time, and it will respect your "sometimes don't fire" rules.)
            try {
                await ThresholdEngine.maybeQueueThreshold({ event: { type: 'app_open' } });
            } catch {}

            // Highest priority: queued threshold line (e.g., from JourneyPlayer completion)
            // Back-compat: may be a raw string OR a JSON payload: { line, id?, source? }
            const raw = await AsyncStorage.getItem(pendingKey);
            let queued: { line: string; id?: string; source?: string } | null = null;

            if (raw) {
              // Remove immediately so it only ever shows once
              await AsyncStorage.removeItem(pendingKey);

              const trimmed = raw.trim();
              if (trimmed.startsWith('{')) {
                try {
                  const parsed = JSON.parse(trimmed);
                  if (parsed && typeof parsed.line === 'string') {
                    queued = {
                      line: parsed.line,
                      id: typeof parsed.id === 'string' ? parsed.id : undefined,
                      source: typeof parsed.source === 'string' ? parsed.source : 'queued',
                    };
                  }
                } catch {
                  // fall through to treat it as a string below
                }
              }

              // If JSON parse failed or it wasn't JSON, treat as raw line
              if (!queued) {
                queued = { line: trimmed, source: 'queued' };
              }
            }

            // Begin with queued line if present
            let lineToShow: string | null = queued?.line || null;

            // DEV override — force a line so you can see the overlay in action.
            // lineToShow = 'The veil softens.';

            // Fallback: if nothing is queued, allow TimeEngine to surface a time-based threshold
            // Handshake: capture `res.id` so Home can "linger" on big moments.
            let timeId: string | null = null;
            if (!lineToShow) {
              try {
                // TimeEngine.tick returns a structured result (and may be async)
                const res: any = await TimeEngine.tick();

                // Preferred path: structured result
                const maybeLine = typeof res?.line === 'string' ? res.line : null;
                if (typeof res?.id === 'string') timeId = res.id;

                // Back-compat: if an older tick() returns a string directly
                const legacyLine = typeof res === 'string' ? res : null;

                const next = (maybeLine || legacyLine || '').trim();
                if (next.length > 0) {
                  lineToShow = next;
                }
              } catch (e) {
                __DEV__ && console.log('[TimeEngine] tick error', e);
              }
            }

            if (lineToShow && !cancelled) {
              const dwellMs = computeThresholdDwellMs(lineToShow, {
                id: queued?.id || timeId,
                source: queued?.source || (timeId ? 'time' : null),
              });

              setThresholdLine(lineToShow);

              thresholdOpacity.setValue(0);
              Animated.sequence([
                Animated.timing(thresholdOpacity, {
                  toValue: 1,
                  duration: 400,
                  useNativeDriver: true,
                }),
                // ↑ fade-in
                Animated.delay(dwellMs),
                Animated.timing(thresholdOpacity, {
                  toValue: 0,
                  duration: 1000, // melt-out
                  useNativeDriver: true,
                }),
              ]).start(() => {
                setThresholdLine(null);
              });
            }
          } catch (e) {
            __DEV__ && console.log('[Threshold] home display error', e);
          }
        } catch (e) {
          __DEV__ && console.log('Threshold effect error', e);
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      // Within is part of this Home visit. Preserve the face and entry checks.
      if (returningFromWithin.current) {
        returningFromWithin.current = false;
        return;
      }
      if (isGuardianOrbRef.current) flipDefaultFnRef.current?.();
      let cancelled = false;
      setDailyChecked(false);
      morningReturnContinuation.setHomeEntryReady(false);

      const checkDaily = async () => {
        try {
          // A new visitor's first opens are the welcome and the tour. Arrive waits until the tour is done, so they are
          // not met by one screen after another; it appears from the next opens on.
          const tourDone = await isWalkthroughSeen('home_helper_v1');
          const show = tourDone && (await shouldShowDailyMicroRitual());
          if (!cancelled && show) {
            navigation.navigate('DailyRitual');
          } else if (!cancelled) {
            setDailyChecked(true);
            morningReturnContinuation.setHomeEntryReady(true);
          }
        } catch (e) {
          __DEV__ && console.log('[HOME] daily micro check error', e);
          if (!cancelled) {
            setDailyChecked(true);
            morningReturnContinuation.setHomeEntryReady(true);
          }
        }
      };

      checkDaily();

      return () => {
        cancelled = true;
      };
    }, [morningReturnContinuation.setHomeEntryReady, navigation])
  );

   useEffect(() => () => {
    innerPulseSoundRef.current?.unloadAsync().catch(() => {});
    if (orbTapTimeoutRef.current) {
      clearTimeout(orbTapTimeoutRef.current);
      orbTapTimeoutRef.current = null;
    }
  }, []);

  // Soft lavender orb glow when returning from Aeris
  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('aerisJustClosed')
        .then((val) => {
          if (val !== 'true') return;
          AsyncStorage.removeItem('aerisJustClosed').catch(() => {});
          aerisGlow.stopAnimation();
          aerisGlow.setValue(0);
          Animated.sequence([
            Animated.timing(aerisGlow, { toValue: 0.15, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
            Animated.timing(aerisGlow, { toValue: 0.07, duration: 600, useNativeDriver: true }),
            Animated.timing(aerisGlow, { toValue: 0.12, duration: 400, useNativeDriver: true }),
            Animated.timing(aerisGlow, { toValue: 0,    duration: 700, useNativeDriver: true }),
          ]).start();
        })
        .catch(() => {});
    }, [aerisGlow])
  );

  // Fade/slide in the welcome message on mount
  useEffect(() => {
    Animated.parallel([
      Animated.timing(msgOpacity, {
        toValue: 1,
        duration: 800,
        delay: 250,
        useNativeDriver: true,
      }),
      Animated.timing(msgTranslate, {
        toValue: 0,
        duration: 800,
        delay: 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Reveal the intention header after a brief pause (ritual beat)
  useEffect(() => {
    const hasIntention = !!(intentions && intentions.length > 0);
    if (hasIntention) {
      topAffOpacity.setValue(0);
      topAffTranslate.setValue(-topAffLift);
      Animated.parallel([
        Animated.timing(topAffOpacity, {
          toValue: 1,
          duration: 4000,
          delay: 2000, // ~2s after screen enters
          useNativeDriver: true,
        }),
        Animated.timing(topAffTranslate, {
          toValue: 0,
          duration: 700,
          delay: 2000,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      // reset when no intentions
      topAffOpacity.setValue(0);
      topAffTranslate.setValue(-topAffLift);
    }
  }, [intentions, topAffOpacity, topAffTranslate, topAffLift]);


  const handleChangeIntentions = useCallback(async () => {
  // Soft tick to confirm the tap
  try {
    await Haptics.selectionAsync();
  } catch {}

  // Close the settings modal first so the transition feels clean
  setShowSettings(false);

  // Tiny delay so the modal has time to dismiss before we move screens
  setTimeout(() => {
    // ⬇️ Use whatever route name you actually use for your intentions flow
    // e.g. 'Essence', 'Intentions', 'OnboardingIntentions', etc.
    navigation.navigate('Intention', { fromSettings: true });
  }, 220);
}, [navigation, setShowSettings]);

  const handleOpenPlaybackDiagnostics = useCallback(() => {
    setShowSettings(false);
    setTimeout(() => {
      navigation.navigate('PlaybackDiagnostics');
    }, 220);
  }, [navigation, setShowSettings]);

  const getLastJourney = async () => {
    try {
      const raw = await AsyncStorage.getItem(lastJourneyKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };


  const saveLastJourney = async (journey: { id: string; chamber?: string }) => {
    try { await AsyncStorage.setItem(lastJourneyKey, JSON.stringify(journey)); } catch {}
  };

const openGuardianHall = (source: 'home_entry' | 'orb') => {
  track('guardian_hall_opened', { source });
  navigation.navigate('Guardian');
};

// The visible Guardians sigil under the orb: a direct way into the Guardian Hall, so the orb gesture is never the only one.
const handleGuardianEntryPress = async () => {
  track('guardian_entry_selected', { during_tour: tourRunning });
  try { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
  if (tourRunning) {
    // Mid-tour it completes the Guardian Hall step, like tapping the Guardian orb, without leaving Home.
    if (tourRef.current?.current === GUARDIAN_TAP_STEP_INDEX) {
      if (isGuardianOrbRef.current) flipDefaultFnRef.current?.();
      tourRef.current?.next();
    }
    return;
  }
  openGuardianHall('home_entry');
};

const handleOrbTap = async () => {
  __DEV__ && console.log('[HOME] Orb tapped');
  if (tourRunning) {
    // Mid-tour, tapping the revealed Guardian orb teaches the gesture without
    // actually taking the user to the Guardian screen — it just satisfies the
    // step and moves the tour along.
    if (isGuardianOrbRef.current) {
      try { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
      flipDefaultFnRef.current?.();
      tourRef.current?.next();
    }
    return;
  }

  if (isGuardianOrbRef.current) {
    try { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
    openGuardianHall('orb');
    return;
  }

  // Haptic feedback
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch (e) {
    __DEV__ && console.log('[HOME] Haptics error on orb tap:', e);
  }

  navigation.navigate('LucidJourneys');
};

// Track last orb tap + pending timer for Quick Calm double-tap detection
const lastOrbTapRef = useRef(0);
const orbTapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
const ORB_DOUBLE_TAP_DELAY = 260;

const cancelOrbTap = useCallback(() => {
  if (orbTapTimeoutRef.current) clearTimeout(orbTapTimeoutRef.current);
  orbTapTimeoutRef.current = null;
  lastOrbTapRef.current = 0;
}, []);
const openWithin = useCallback(() => {
  if (!navigation.isFocused() || orbFlipAnimatingRef.current || returningFromWithin.current) return;
  cancelOrbTap();
  returningFromWithin.current = true;
  setShowSettings(false);
  void Haptics.selectionAsync().catch(() => {});
  navigation.navigate('Within', {
    material: isGuardianOrbRef.current ? 'guardian' : 'inner',
    autoReturn: withinIdle,
  });
}, [cancelOrbTap, navigation, withinIdle]);
const spread = useWithinSpread(spreadEnabled, orbBoundsRef, cancelOrbTap, openWithin);
const rootGesture = useMemo(() => {
  const swipes = Gesture.Race(pan, Gesture.Exclusive(flingLeft, flingRight, flingDown), flingUp);
  return spreadEnabled ? Gesture.Race(spread.gesture, swipes) : swipes;
}, [pan, flingLeft, flingRight, flingDown, flingUp, spread.gesture, spreadEnabled]);
const spreadVisual = spreadEnabled && withinMotion ? spread.progress : null;


// Double-tap handler: second tap within ORB_DOUBLE_TAP_DELAY triggers Quick Calm.
// If no second tap arrives, a single tap is handled by handleOrbTap.
const handleOrbPress = React.useCallback(async () => {
  if ((spreadEnabled && spread.multi.current) || returningFromWithin.current) return;
  const now = Date.now();
  const last = lastOrbTapRef.current;

  // If we already have a timestamp and we're within the window → treat as double-tap
  if (last && now - last < ORB_DOUBLE_TAP_DELAY) {
    // Clear any pending single-tap timer
    if (orbTapTimeoutRef.current) {
      clearTimeout(orbTapTimeoutRef.current);
      orbTapTimeoutRef.current = null;
    }
    lastOrbTapRef.current = 0;

    // Quick Calm instead of the single-tap action
    await triggerQuickCalm();
    return;
  }

  // Otherwise, this is the first tap – store timestamp and schedule the ritual modal.
  lastOrbTapRef.current = now;

  // Clear any existing timer just in case
  if (orbTapTimeoutRef.current) {
    clearTimeout(orbTapTimeoutRef.current);
    orbTapTimeoutRef.current = null;
  }

  orbTapTimeoutRef.current = setTimeout(() => {
    orbTapTimeoutRef.current = null;
    // Only treat it as a single tap if no second tap arrived in time
    handleOrbTap();
  }, ORB_DOUBLE_TAP_DELAY);
}, [handleOrbTap, triggerQuickCalm, spreadEnabled, spread.multi]);

const handleOrbLongPress = async () => {
  if ((spreadEnabled && spread.multi.current) || returningFromWithin.current) return;
  await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  setShowLunarModal(true);
};

  const loadResumeInfo = useCallback(async () => {
    try {
      // Prefer last *content* snapshot
      const rawContent = await AsyncStorage.getItem('player:lastContent'); // { trackId, positionMs, durationMs, chamber? }
      const content = rawContent ? JSON.parse(rawContent) : null;

      let base = content;

      // Fallback to generic last snapshot
      if (!base) {
        const rawLast = await AsyncStorage.getItem('player:last');
        const fallback = rawLast ? JSON.parse(rawLast) : null;
        if (fallback) base = fallback;
      }

      const last = await getLastSession();

      // derive id/chamber
      const id = base?.trackId || (last ? last.id : undefined);
      const chamber = base?.chamber; // session doesn't carry a chamber label

      // If nothing valid, reset to "My Journey"
      if (!id) {
        setResumeLabel('My Journey');
        setResumeSub('');
        setResumePct(0);
        return;
      }

      // progress snapshot (position/duration)
      const snapRaw = await AsyncStorage.getItem(`player:progress:${id}`);
      const snap = snapRaw ? JSON.parse(snapRaw) : null;

      const position = snap?.positionMs ?? base?.positionMs ?? 0;
      const duration = snap?.durationMs ?? base?.durationMs ?? 0;
      const pct = duration > 0 ? Math.max(0, Math.min(1, position / duration)) : 0;
      const remaining = duration > 0 ? Math.max(0, duration - position) : 0;

      const hasPlayable = duration > 0;
      const hasMappedChamber = !!(chamber && CHAMBER_DEFAULT_TRACK[normalizeChamberName(chamber)]);

      if (hasPlayable || hasMappedChamber) {
        setResumeLabel(chamber ? `Resume • ${chamber}` : 'Resume');
        setResumeSub(hasPlayable ? `${formatMinSec(position)} / ${formatMinSec(duration)}  •  ${formatMinSec(remaining)} left` : '');
        setResumePct(pct);
      } 
      
      if (!hasPlayable && !hasMappedChamber && last) {
        setResumeLabel(last.type === 'journey' ? 'Resume - Chamber' : 'Resume - Soundscape');
        setResumeSub('');
        setResumePct(0);
        return;
      }

      else {
        setResumeLabel('My Journey');
        setResumeSub('');
        setResumePct(0);
      }
    } catch {
      setResumeLabel('My Journey');
      setResumeSub('');
      setResumePct(0);
    }
  }, []);

  const startJourney = async (id: string, chamber?: string) => {
    await saveLastJourney({ id, chamber });              // keep existing fallback for now
    await setLastSession({ type: 'journey', id });       // <-- add this
    navigation.navigate('JourneyPlayer', { id, chamber });
    setShowPicker(false);
  };

  // Helper to get the best resume target (lastJourney or player:last)
  const getResumeTarget = useCallback(async (): Promise<{ id: string; chamber?: string } | null> => {
    try {
      // 1) Prefer last *content*
      const rawContent = await AsyncStorage.getItem('player:lastContent');
      const lastContent = rawContent ? JSON.parse(rawContent) : null;
      if (lastContent?.trackId) {
        return { id: lastContent.trackId, chamber: lastContent.chamber };
      }

      // 2) Fallbacks
      const rawLast = await AsyncStorage.getItem('player:last');
      const playerLast = rawLast ? JSON.parse(rawLast) : null;
      const lastJourney = await getLastJourney();

      let id: string | undefined = playerLast?.trackId || lastJourney?.id;
      let chamber: string | undefined = lastJourney?.chamber || playerLast?.chamber;

      // Map from chamber label if needed
      if (!id && chamber) {
        const key = normalizeChamberName(chamber);
        const mapped = CHAMBER_DEFAULT_TRACK[key];
        if (mapped) id = mapped;
      }

      return id ? { id, chamber } : null;
    } catch {
      return null;
    }
  }, []);

  const resumeFromOrbMenu = async () => {
  try {
    const last = await getLastSession();
    if (last) {
      if (last.type === 'journey') {
        navigation.navigate('JourneyPlayer', { id: last.id });
      } else {
        navigation.navigate('JourneyPlayer', { trackId: last.id });
      }
    } else {
  // no last session → begin at Outer Sanctum by default
  navigation.navigate('JourneyPlayer', { id: 'outer_sanctum', chamber: 'Chamber 1' });
}
  } finally {
    setShowPicker(false);
  }
};

// TouchableOpacity suppresses the release tap after a recognized long press.
const openQuickRituals = useCallback(() => {
  if (navigating || quickCalmVisible || showPicker) return;
  setShowPicker(true);
  void Haptics.selectionAsync().catch(() => {});
}, [navigating, quickCalmVisible, showPicker]);

// --- Ritual quick-start handlers ---
const openPointZero = useCallback(async () => {
  try { await Haptics.selectionAsync(); } catch {}
  navigation.navigate('PointZero');
  setShowPicker(false);
}, [navigation]);

const openCleanSlate = useCallback(async () => {
  try { await Haptics.selectionAsync(); } catch {}
  navigation.navigate('CleanSlate');
  setShowPicker(false);
}, [navigation]);

const openInnerFlame = useCallback(async () => {
  try { await Haptics.selectionAsync(); } catch {}
  navigation.navigate('InnerFlame');
  setShowPicker(false);
}, [navigation]);

  // Journey Threading – surface last step inside Ritual Modal
  const { suggestion: threadSuggestion } = useThreadSuggestion();

  // --- Journey Threading: continue suggested next step from Ritual Modal ---
  const handleThreadContinue = React.useCallback(async () => {
    if (!threadSuggestion) return;
    const s: any = threadSuggestion;
    const targetType: string | undefined = s.targetType;
    const targetId: string | undefined = s.targetId;

    if (!targetType || !targetId) return;

    try { await Haptics.selectionAsync(); } catch {}

    if (targetType === 'ritual') {
      if (targetId === 'pointZero') {
        navigation.navigate('PointZero');
      } else if (targetId === 'cleanSlate') {
        navigation.navigate('CleanSlate');
      } else if (targetId === 'innerFlame') {
        navigation.navigate('InnerFlame');
      }
    } else if (targetType === 'chamber') {
      navigation.navigate('JourneyPlayer', { id: targetId });
    } else if (targetType === 'soundscape') {
      navigation.navigate('JourneyPlayer', { trackId: targetId });
    } else if (targetType === 'lesson') {
      // For now, route to LearnHub; later we can deep-link into the exact lesson
      navigation.navigate('LearnHub', { focusLessonId: targetId });
    }

    setShowPicker(false);
  }, [threadSuggestion, navigation]);

  const threadLine = React.useMemo(() => {
    if (!threadSuggestion) return '';
    const s: any = threadSuggestion;
    const t = s.targetType as string | undefined;
    const typeLabel =
      t === 'ritual' ? 'Ritual' :
      t === 'chamber' ? 'Chamber' :
      t === 'soundscape' ? 'Soundscape' :
      t === 'lesson' ? 'Lesson' :
      'Path';

    const name =
      s.label ||
      s.displayName ||
      s.lastLabel ||
      s.targetName ||
      s.targetId ||
      'Your last step';

    const mood = s.mood ? ` · ${toTitle(String(s.mood))}` : '';

    return `${typeLabel}: ${name}${mood}`;
  }, [threadSuggestion]);

  // Ritual modal copy tuned to current intentions
  const ritualSubtitle = React.useMemo(() => {
    const base = 'Choose a 60-second reset or resume where you left off.';
    if (!intentions || intentions.length === 0) return base;

    const pathLabel =
      intentions.length === 1
        ? intentions[0].toLowerCase()
        : intentions.map((i) => i.toLowerCase()).join(' · ');

    return `Choose a 60-second reset tuned to your ${pathLabel} path, or resume where you left off.`;
  }, [intentions]);

  // If the current thread suggestion is a ritual, capture which one for highlighting
  const ritualTargetId = React.useMemo(() => {
    if (!threadSuggestion) return null;
    const s: any = threadSuggestion;
    return s.targetType === 'ritual' ? s.targetId : null;
  }, [threadSuggestion]);

  const isPointZeroRecommended = ritualTargetId === 'pointZero';
  const isCleanSlateRecommended = ritualTargetId === 'cleanSlate';
  const isInnerFlameRecommended = ritualTargetId === 'innerFlame';

  return (
  <View style={{ flex: 1 }}>
  <SpotlightTourProvider
    ref={tourRef}
    steps={HOME_TOUR_STEPS}
    overlayColor="rgba(0,0,0,1)"
    overlayOpacity={0.82}
    onBackdropPress="continue"
    onStop={({ index, isLast }) => {
      trackTourEnded(isLast ? 'completed' : 'skipped', tourSourceRef.current, index);
      setTourRunning(false);
      // Skip can land while the orb is mid-demonstration (guardian state) —
      // leave the home screen the way the user found it.
      if (isGuardianOrbRef.current) flipDefaultFnRef.current?.();
      markHomeHelperSeen();
    }}
    nativeDriver={false}
  >
  <GestureDetector gesture={rootGesture}>
    <View style={styles.container}>
      {/* Background — full-root like every other full-screen video screen. */}
      <View
        style={StyleSheet.absoluteFillObject}
      >
        <VideoView
          player={bgPlayer}
          contentFit="cover"
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [{ scale: 1 }],
            },
          ]}
          nativeControls={false}
          allowsFullscreen={false}
          allowsPictureInPicture={false}
        />
      </View>
      {/* HomeAuraContinuity overlay, below orb & sigils */}
      <HomeAuraContinuity />
      {/* Micro fog pulse — subtle reactivation drift */}
      <FogPulse />
      {/* Intention aura overlay — static gradient tied to current intentions (RGBA-based) */}
      <LinearGradient
        colors={auraColors as [string, string, ...string[]]}
        locations={auraLocations as any}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFillObject}
        pointerEvents="none"
      />
      <StatusBar style="light" backgroundColor="transparent" translucent />

      {/* Top-left Home Help ("?") */}
      <Pressable
        onPress={() => startTour('replay')}
        accessibilityRole="button"
        accessibilityLabel="Open Home guide"
        accessibilityHint="Shows a short walkthrough of this screen"
        style={{
          position: 'absolute',
          left: isTablet ? 16 * tabletUi : scale(12),
          top: insets.top + verticalScale(8),
          width: isTablet ? 36 * tabletUi : scale(36),
          height: isTablet ? 36 * tabletUi : scale(36),
          borderRadius: isTablet ? 18 * tabletUi : scale(18),
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0,0,0,0.30)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.12)',
          zIndex: 121,
          elevation: 121,
          opacity: quickCalmVisible ? 0 : 0.9,
        }}
        pointerEvents={quickCalmVisible ? 'none' : 'auto'}
        hitSlop={scale(12)}
        onPressIn={async () => { try { await Haptics.selectionAsync(); } catch {} }}
      >
        <Text style={{ color: '#EDEAF6', fontSize: isTablet ? 18 * tabletUi : scale(18), lineHeight: isTablet ? 18 * tabletUi : scale(18) }}>?</Text>
      </Pressable>
      {/* Top-right Settings gear */}
      <Pressable
        onPress={openSettings}
        accessibilityRole="button"
        accessibilityLabel="Open settings"
        accessibilityHint={profileName ? 'Change how Inner refers to you' : 'Edit how Inner addresses you'}
        style={{
          position: 'absolute',
          right: isTablet ? 16 * tabletUi : scale(12),
          top: insets.top + verticalScale(8),
          width: isTablet ? 36 * tabletUi : scale(36),
          height: isTablet ? 36 * tabletUi : scale(36),
          borderRadius: isTablet ? 18 * tabletUi : scale(18),
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(0,0,0,0.30)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.12)',
          zIndex: 121,
          elevation: 121,
          opacity: quickCalmVisible ? 0 : 0.9,
        }}
        pointerEvents={quickCalmVisible ? 'none' : 'auto'}
        hitSlop={scale(12)}
        onPressIn={async () => { try { await Haptics.selectionAsync(); } catch {} }}
      >
        <Text style={{ color: '#EDEAF6', fontSize: isTablet ? 18 * tabletUi : scale(18), lineHeight: isTablet ? 18 * tabletUi : scale(18) }}>⚙︎</Text>
      </Pressable>
      
      {/* Threshold Moment overlay */}
      {thresholdLine && (
        <Animated.View
        pointerEvents="none"
        style={[
            StyleSheet.absoluteFillObject,
            {
                backgroundColor: 'rgba(6,6,16,0.72)',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: thresholdOpacity,
                zIndex: 999,
                elevation: 999,
            },
        ]}
        >
            <Text
            style={{
                fontFamily: 'Inter-ExtraLight',
                fontSize: scale(18),
                letterSpacing: scale(0.6),
                color: 'rgba(240,236,255,0.95)',
                textAlign: 'center',
                paddingHorizontal: scale(28),
            }}
            >
                {thresholdLine}
                </Text>
        </Animated.View>
)}

      {/* Quick Calm overlay and drifting text */}
      {quickCalmVisible && (
        <>
          {/* Scene softening overlay for Quick Calm */}
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFillObject,
              {
                opacity: quickCalmOverlayOpacity,
                backgroundColor: 'rgba(10,6,26,0.55)',
                zIndex: 110,
                elevation: 110,
              },
            ]}
          />

          {/* Whisper text drifting up near the lower screen */}
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: SCREEN_H * 0.65,
              alignItems: 'center',
              zIndex: 111,
              elevation: 111,
            }}
          >
            <Animated.Text
              style={{
                fontFamily: 'Inter-ExtraLight',
                fontSize: scale(16),
                letterSpacing: scale(0.6),
                color: 'rgba(240,236,255,0.98)',
                textAlign: 'center',
                opacity: quickCalmTextOpacity,
                transform: [{ translateY: quickCalmTranslateY }],
              }}
            >
              {quickCalmLine}
            </Animated.Text>
          </Animated.View>
        </>
      )}

      {/* Daily streak pill – combined rituals + learning */}
      {dailySnapshot?.streakCount ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: insets.top + verticalScale(10),
            right: scale(56),
            zIndex: 90,
            elevation: 90,
          }}
        >
          <BlurView
            intensity={40}
            tint="dark"
            style={{
              borderRadius: 999,
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.10)',
              backgroundColor: 'rgba(6,6,16,0.88)',
            }}
          >
            <LinearGradient
              colors={[
                'rgba(255,190,140,0.45)',
                'rgba(180,120,255,0.30)',
              ]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={{
                paddingHorizontal: scale(14),
                paddingVertical: verticalScale(6),
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              {/* Ember dot */}
              <View
                style={{
                  width: scale(8),
                  height: scale(8),
                  borderRadius: scale(4),
                  marginRight: scale(8),
                  backgroundColor: 'rgba(255,214,170,0.95)',
                  shadowColor: '#FFD6AA',
                  shadowOpacity: 0.9,
                  shadowOffset: { width: 0, height: 0 },
                  shadowRadius: scale(8),
                }}
              />

              {/* Main streak label */}
              <Text
                style={{
                  fontFamily: 'CalSans-SemiBold',
                  fontSize: scale(12),
                  color: '#F9F5FF',
                  marginRight: scale(4),
                }}
                numberOfLines={1}
              >
                {dailySnapshot.streakCount === 1
                  ? '1 day in a row'
                  : `${dailySnapshot.streakCount} days in a row`}
              </Text>

              {/* Soft contextual hint */}
              <Text
                style={{
                  fontFamily: 'Inter-ExtraLight',
                  fontSize: scale(11),
                  color: 'rgba(244,236,255,0.92)',
                }}
                numberOfLines={1}
              >
                {dailySnapshot.activeToday
                  ? 'Streak is safe for today.'
                  : 'Keep it alive tonight.'}
              </Text>
            </LinearGradient>
          </BlurView>
        </View>
      ) : null}

      {/* Dust overlay – above bg, below orb & UI */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: dustOpacity }}>
        <LottieView
          source={require('../assets/animations/dust-drift.json')}
          autoPlay
          loop
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
          speed={0.8}
        />
      </Animated.View>

      {/* Vignette overlay – simplified to full-screen gradients to avoid rectangular seams */}
      <Animated.View style={[StyleSheet.absoluteFillObject, { opacity: vignetteOpacity }]} pointerEvents="none">
        {/* Vertical fade (top→bottom) */}
        <LinearGradient
          colors={["rgba(0,0,0,0.00)", "rgba(0,0,0,0.65)"]}
          locations={[0, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {/* Horizontal fade (edges→center) */}
        <LinearGradient
          colors={["rgba(0,0,0,0.50)", "rgba(0,0,0,0.00)", "rgba(0,0,0,0.50)"]}
          locations={[0, 0.5, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Morning Return, active experiment, evidence-based recommendation, or the Induction card */}
      {morningReturnContinuation.visible ? (
        <View
          pointerEvents="box-none"
          onLayout={onTopCardLayout}
          style={topCardStyle}
        >
          <View style={topCardColumnStyle}>
            <MorningReturnCard
              visible
              onOpen={morningReturnContinuation.open}
              onDismiss={morningReturnContinuation.dismiss}
            />
          </View>
        </View>
      ) : experimentView && !experimentDismissed ? (
        <View
          pointerEvents="box-none"
          onLayout={onTopCardLayout}
          style={topCardStyle}
        >
          <View style={topCardColumnStyle}>
            <ActiveExperimentHomeCard
              compact={compactTopCard}
              view={experimentView}
              onOpen={() => { void handlePracticeExperiment(); }}
              onDismiss={() => { void handleDismissExperiment(); }}
            />
          </View>
        </View>
      ) : tonightRecommendation && !recommendationDismissed ? (
        <View
          pointerEvents="box-none"
          onLayout={onTopCardLayout}
          style={topCardStyle}
        >
          <View style={topCardColumnStyle}>
            <TonightRecommendationCard
              compact={compactTopCard}
              recommendation={tonightRecommendation}
              onOpen={() => { void handleTonightRecommendation(); }}
              onDismiss={() => { void handleDismissRecommendation(); }}
            />
          </View>
        </View>
      ) : inductionCardVisible ? (
        <View
          pointerEvents="box-none"
          onLayout={onTopCardLayout}
          style={topCardStyle}
        >
          <View style={topCardColumnStyle}>
            <InductionCard
              compact={compactTopCard}
              onBegin={() => { void handleListenInduction('card'); }}
              onDismiss={() => { void handleDismissInduction(); }}
            />
          </View>
        </View>
      ) : null}


      {/* Portal / Orb */}
      <View style={styles.portalWrap} pointerEvents="box-none">
        {spreadVisual && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {
          backgroundColor: '#02030a', opacity: Animated.multiply(spreadVisual, 0.76),
        }]} />}
        {/* Orb layers — scaleY driven by guardian flip animation (vertical fold) */}
        <Animated.View
          style={{
            position: 'absolute',
            left: ORB_LEFT,
            top: ORB_TOP,
            width: ORB_WIDTH,
            height: ORB_WIDTH,
            transform: spreadVisual ? [
              { translateY: Animated.multiply(spreadVisual, (SCREEN_H / 2 - ORB_TOP - ORB_WIDTH / 2) * 0.65) },
              { scale: Animated.add(1, Animated.multiply(spreadVisual, 0.9)) },
              { scaleY: orbFlipScaleX },
            ] : [{ scaleY: orbFlipScaleX }],
          }}
        >
          {/* Base orb — source swaps between default and guardian at flip midpoint */}
          {INNER_LAB_BUILD && labProceduralOrbs ? (
          <Animated.View
            pointerEvents="none"
            accessibilityRole="image"
            accessibilityLabel={'Home orb'}
            style={[
              styles.orbImage,
              {
                position: 'absolute',
                left: 0,
                top: 0,
                width: ORB_WIDTH,
                height: ORB_WIDTH,
                transform: [{
                  scale: Animated.multiply(
                    Animated.multiply(
                      Animated.multiply(
                        Animated.multiply(orbScale, orbParallaxScale),
                        portalPressScale
                      ),
                      quickCalmOrbScale
                    ),
                    innerPulseScale
                  ),
                }],
                opacity: orbParallaxOpacity,
              },
            ]}
          >
            <LabProceduralOrb
              cacheFrame
              fingerprint={orbFingerprint}
              material={isGuardianOrb ? 'guardian' : 'inner'}
              size={ORB_WIDTH}
              fallback={activeOrbSrc}
              active={isFocused && !showSettings && !introWelcomeVisible}
              onStatusChange={setLabOrbStatus}
            >
              {!usesStaticBackgrounds && (isGuardianOrb
                ? <GuardianOrbLight breath={breath} />
                : <HomeOrbLight breath={breath} />)}
            </LabProceduralOrb>
          </Animated.View>
          ) : (
          <Animated.Image
            source={activeOrbSrc}
            resizeMode="contain"
            accessibilityRole="image"
            accessibilityLabel={'Home orb'}
            style={[
              styles.orbImage,
              {
                position: 'absolute',
                left: 0,
                top: 0,
                width: ORB_WIDTH,
                height: ORB_WIDTH,
                transform: [{
                  scale: Animated.multiply(
                    Animated.multiply(
                      Animated.multiply(
                        Animated.multiply(orbScale, orbParallaxScale),
                        portalPressScale
                      ),
                      quickCalmOrbScale
                    ),
                    innerPulseScale
                  ),
                }],
                opacity: orbParallaxOpacity,
              },
            ]}
          />
          )}

          {/* Moon overlay — only visible in default orb state */}
          {!isGuardianOrb && (
            <Animated.Image
              source={moonOverlaySrc}
              resizeMode="contain"
              accessible={false}
              style={[
                styles.orbImage,
                {
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: ORB_WIDTH,
                  height: ORB_WIDTH,
                  transform: [{
                    scale: Animated.multiply(
                      Animated.multiply(
                        Animated.multiply(
                          Animated.multiply(orbScale, orbParallaxScale),
                          portalPressScale
                        ),
                        quickCalmOrbScale
                      ),
                      innerPulseScale
                    ),
                  }],
                  opacity: Animated.multiply(orbParallaxOpacity, orbSwapAlpha),
                },
              ]}
            />
          )}

          {/* Aeris continuity glow */}
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: ORB_WIDTH,
              height: ORB_WIDTH,
              borderRadius: ORB_WIDTH / 2,
              backgroundColor: 'rgba(181, 169, 255, 1)',
              opacity: aerisGlow,
            }}
          />
        </Animated.View>


        {/* Orb spotlight beacon — sized to visual orb bounds, not the hit area.
            Covers steps 0-2: the intro, the swipe-to-reveal step, and the tap step. */}
        <AttachStep
          index={[0, 1]}
          style={{ position: 'absolute', left: ORB_LEFT, top: ORB_TOP, width: ORB_WIDTH, height: ORB_WIDTH }}
        >
          <View pointerEvents="none" style={{ width: ORB_WIDTH, height: ORB_WIDTH }} />
        </AttachStep>

        {/* The Guardian Hall step lights the orb and the Guardians sigil above it, since either one enters the hall. */}
        <AttachStep
          index={2}
          style={{
            position: 'absolute',
            left: ORB_LEFT,
            top: GUARDIAN_ENTRY_TOP,
            width: ORB_WIDTH,
            height: ORB_TOP + ORB_WIDTH - GUARDIAN_ENTRY_TOP,
            pointerEvents: 'none',
          }}
        >
          <View pointerEvents="none" style={{ width: ORB_WIDTH, height: ORB_TOP + ORB_WIDTH - GUARDIAN_ENTRY_TOP }} />
        </AttachStep>

        {/* Journal sigil spotlight target */}
        <AttachStep
          index={5}
          style={{ position: 'absolute', left: SIGIL_LEFT_LEFT, top: SIGIL_LEFT_TOP, width: SIGIL_SIZE, height: SIGIL_SIZE }}
        >
          <View pointerEvents="none" style={{ width: SIGIL_SIZE, height: SIGIL_SIZE }} />
        </AttachStep>

        {/* Aeris sigil spotlight target */}
        <AttachStep
          index={6}
          style={{ position: 'absolute', left: SIGIL_RIGHT_LEFT, top: SIGIL_RIGHT_TOP, width: SIGIL_SIZE, height: SIGIL_SIZE }}
        >
          <View pointerEvents="none" style={{ width: SIGIL_SIZE, height: SIGIL_SIZE }} />
        </AttachStep>

        {/* Tap target limited to orb center so list below remains touchable */}
        <GestureDetector gesture={orbPan}>
        <AnimatedPressable
          pointerEvents="box-only"
          onPress={handleOrbPress}
          onLongPress={handleOrbLongPress}
          delayLongPress={800}
          hitSlop={0}
          pressRetentionOffset={0}
          onLayout={(e) => {
            const { x, y, width, height } = e.nativeEvent.layout;
            __DEV__ && console.log('[DEBUG ORB] layout:', { x, y, width, height });
          }}
          onPressIn={async () => {
            try { await Haptics.selectionAsync(); } catch {}
            portalPress.stopAnimation();
            portalPress.setValue(0);
            Animated.timing(portalPress, {
              toValue: 1,
              duration: 120,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }).start();
          }}
          onPressOut={() => {
            Animated.timing(portalPress, {
              toValue: 0,
              duration: 160,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }).start();
          }}
          style={[
            {
              position: 'absolute',
              left: ORB_LEFT + ORB_WIDTH / 2,
              top: ORB_TOP + ORB_WIDTH / 2,
              width: ORB_HIT_DIAMETER,
              height: ORB_HIT_DIAMETER,
              borderRadius: ORB_HIT_DIAMETER / 2,
              transform: [
                { translateX: (-ORB_HIT_DIAMETER / 2) + ORB_HIT_OFFSET_X },
                { translateY: (-ORB_HIT_DIAMETER / 2) + ORB_HIT_OFFSET_Y },
                { scale: Animated.multiply(
                    Animated.multiply(
                      Animated.multiply(orbScale, orbParallaxScale),
                      portalPressScale
                    ),
                    quickCalmOrbScale
                  )
                },
              ],
              ...(DEBUG_ORB_HIT ? {
                backgroundColor: 'rgba(255, 0, 0, 0.12)',
                borderWidth: 1,
                borderColor: 'rgba(255, 230, 0, 0.9)',
              } : null),
            },
          ]}
        >
          {DEBUG_ORB_HIT ? (
            <>
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 0,
                  width: 2,
                  height: '100%',
                  backgroundColor: 'rgba(255,230,0,0.9)',
                  transform: [{ translateX: -1 }],
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: 0,
                  height: 2,
                  width: '100%',
                  backgroundColor: 'rgba(255,230,0,0.9)',
                  transform: [{ translateY: -1 }],
                }}
              />
            </>
          ) : null}
        </AnimatedPressable>
        </GestureDetector>

        {/* Sigil visibility gate — hides both sigils during Quick Calm without
            removing them from portalWrap's stacking context (keeps touches working) */}
        {/* collapsable={false}: at full opacity this wrapper has only layout props, so Android flattens it away, and
            fading it in and out for Quick Calm re-parents its children, which can leave the orb unable to take touches. */}
        <View collapsable={false} style={{ ...StyleSheet.absoluteFillObject, opacity: quickCalmVisible ? 0 : 1 }} pointerEvents="box-none">
        {/* Left Sigil Halo — Lavender (soft PNG radial) */}
        {/* Glow art is wider than its sigil; it must not take touches from the card below. */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Animated.Image
            source={HALO_LAVENDER}
            resizeMode="contain"
            style={{
              position: 'absolute',
              left: SIGIL_LEFT_LEFT - GLOW_PAD * 2,
              top: SIGIL_LEFT_TOP - GLOW_PAD * 2,
              width: SIGIL_SIZE + GLOW_PAD * 4,
              height: SIGIL_SIZE + GLOW_PAD * 4,
              opacity: sigilColorOpacityL,
              transform: [{ scale: sigilScaleL }],
              zIndex: 55,
            }}
          />
          {/* Left Sigil Diffusion — soft white */}
          <Animated.Image
            source={HALO_DIFFUSE}
            resizeMode="contain"
            style={{
              position: 'absolute',
              left: SIGIL_LEFT_LEFT - GLOW_PAD * 1.4,
              top: SIGIL_LEFT_TOP - GLOW_PAD * 1.4,
              width: SIGIL_SIZE + GLOW_PAD * 2.8,
              height: SIGIL_SIZE + GLOW_PAD * 2.8,
              opacity: sigilDiffuseOpacityL,
              transform: [{ scale: sigilScaleL }],
              zIndex: 55.5,
            }}
          />
        </View>
        {/* Left Sigil — Journal / Reflections */}
        <Animated.View
          style={{
            position: 'absolute',
            left: SIGIL_LEFT_LEFT,
            top: SIGIL_LEFT_TOP,
            width: SIGIL_SIZE,
            height: SIGIL_SIZE,
            transform: [{ scale: Animated.multiply(sigilScaleL, sigilPressScaleL) }],
            opacity: sigilOpacityL,
            zIndex: 56,
            elevation: 56,
          }}
          pointerEvents="box-none"
        >
          <Pressable
            onPress={async () => {
              try { await Haptics.selectionAsync(); } catch {}
              try {
                navigation.navigate('Journal');
              } catch (e) {
                __DEV__ && console.log('[Nav] Journal route missing, implement screen route:', e);
              }
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Open Journal"
            style={{ flex: 1 }}
            onPressIn={async () => {
              try { await Haptics.selectionAsync(); } catch {}
              sigilPressL.stopAnimation();
              sigilPressL.setValue(0);
              Animated.timing(sigilPressL, {
                toValue: 1,
                duration: 120,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }).start();
            }}
            onPressOut={() => {
              Animated.timing(sigilPressL, {
                toValue: 0,
                duration: 160,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }).start();
            }}
          >
            <Image source={SIGIL_JOURNAL} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
          </Pressable>
        </Animated.View>

        {/* Right Sigil Halo — Gold (soft PNG radial) */}
        {/* Glow art is wider than its sigil; it must not take touches from the card below. */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Animated.Image
            source={HALO_GOLD}
            resizeMode="contain"
            style={{
              position: 'absolute',
              left: SIGIL_RIGHT_LEFT - GLOW_PAD * 2,
              top: SIGIL_RIGHT_TOP - GLOW_PAD * 2,
              width: SIGIL_SIZE + GLOW_PAD * 4,
              height: SIGIL_SIZE + GLOW_PAD * 4,
              opacity: sigilColorOpacityR,
              transform: [{ scale: sigilScaleR }],
              zIndex: 55,
            }}
          />
          {/* Right Sigil Diffusion — soft white */}
          <Animated.Image
            source={HALO_DIFFUSE}
            resizeMode="contain"
            style={{
              position: 'absolute',
              left: SIGIL_RIGHT_LEFT - GLOW_PAD * 1.4,
              top: SIGIL_RIGHT_TOP - GLOW_PAD * 1.4,
              width: SIGIL_SIZE + GLOW_PAD * 2.8,
              height: SIGIL_SIZE + GLOW_PAD * 2.8,
              opacity: sigilDiffuseOpacityR,
              transform: [{ scale: sigilScaleR }],
              zIndex: 55.5,
            }}
          />
        </View>
        {/* Right Sigil — Community / Resonance */}
        <Animated.View
          style={{
            position: 'absolute',
            left: SIGIL_RIGHT_LEFT,
            top: SIGIL_RIGHT_TOP,
            width: SIGIL_SIZE,
            height: SIGIL_SIZE,
            transform: [{ scale: Animated.multiply(Animated.multiply(sigilScaleR, sigilPressScaleR), aerisNavSigilScale) }],
            opacity: sigilOpacityR,
            zIndex: 56,
            elevation: 56,
          }}
          pointerEvents="box-none"
        >
          <Pressable
            onPress={() => {
              try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); } catch {}
              aerisNavSigilScale.stopAnimation();
              aerisNavSigilScale.setValue(1);
              portalPress.stopAnimation();
              portalPress.setValue(0);
              Animated.parallel([
                Animated.sequence([
                  Animated.timing(aerisNavSigilScale, { toValue: 1.15, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
                  Animated.timing(aerisNavSigilScale, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
                ]),
                Animated.sequence([
                  Animated.timing(portalPress, { toValue: -0.625, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
                  Animated.timing(portalPress, { toValue: 0, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
                ]),
              ]).start(async () => {
                const [hasAccess, limitReached] = await Promise.all([
                  hasInnerAccess(),
                  isAerisLimitReached(),
                ]);
                if (!hasAccess && limitReached) {
                  safePresentPaywall(() => {
                    try { navigation.navigate('Aeris'); } catch {}
                  }, 'aeris', 'aeris_limit_home');
                  return;
                }
                try { navigation.navigate('Aeris'); } catch {}
              });
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Open Aeris"
            style={{ flex: 1 }}
            onPressIn={async () => {
              try { await Haptics.selectionAsync(); } catch {}
              sigilPressR.stopAnimation();
              sigilPressR.setValue(0);
              Animated.timing(sigilPressR, {
                toValue: 1,
                duration: 120,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }).start();
            }}
            onPressOut={() => {
              Animated.timing(sigilPressR, {
                toValue: 0,
                duration: 160,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }).start();
            }}
          >
            <Image source={SIGIL_COMMUNITY} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
          </Pressable>
        </Animated.View>

        {/* Guardians entry — opens the Guardian Hall directly; the orb gesture remains as the immersive way in. */}
        <Pressable
          onPress={handleGuardianEntryPress}
          hitSlop={{ top: 0, left: 8, right: 8, bottom: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Guardians"
          accessibilityHint="Opens the Guardian Hall"
          style={({ pressed }) => ({
            position: 'absolute',
            left: GUARDIAN_ENTRY_LEFT,
            // The touch box starts just above the visible ring, so it cannot take a tap meant for the card's buttons.
            top: GUARDIAN_ENTRY_TOP + GUARDIAN_ENTRY_SIZE * 0.2,
            width: GUARDIAN_ENTRY_SIZE,
            height: GUARDIAN_ENTRY_SIZE * 0.8,
            opacity: pressed ? 0.4 : 0.6,
            zIndex: 56,
            elevation: 56,
          })}
        >
          <Image
            source={GUARDIAN_ENTRY_SIGIL}
            resizeMode="contain"
            style={{ width: GUARDIAN_ENTRY_SIZE, height: GUARDIAN_ENTRY_SIZE, marginTop: -GUARDIAN_ENTRY_SIZE * 0.2 }}
          />
        </Pressable>
        </View>{/* end sigil visibility gate */}
      </View>{/* end portalWrap */}

      <View
        pointerEvents="box-none"
        style={{
          alignSelf: 'stretch',
          alignItems: 'center',
          paddingTop: verticalScale(360),
          paddingBottom: verticalScale(40),
        }}
      >
        {/* Hero section (keeps welcome + CTA visually centered) */}
        <View
          pointerEvents="box-none"
          style={[styles.heroSection, { minHeight: HERO_MIN }]}> 
          {/* Message */}
          <Animated.Text
            style={[
              Body.regular,
              {
                fontFamily: 'Inter-ExtraLight',
                letterSpacing: scale(0.3),
                color: '#EDEAF6',
                opacity: msgOpacity,
                transform: [{ translateY: msgTranslate }],
                marginTop: verticalScale(8),
                marginBottom: verticalScale(12),
                textAlign: 'center',
              },
              matchesCompactLayout && {
                fontSize: scale(15),
                lineHeight: Math.round(scale(22)),
              },
              isTablet && { fontSize: 16 * tabletUi, lineHeight: 22 * tabletUi },
            ]}
          >
            {profileName
              ? (hasLaunched ? `Welcome back, ${profileName}` : `Welcome, ${profileName}`)
              : (hasLaunched ? 'Welcome back to your sanctum' : 'Welcome to your sanctum')}
          </Animated.Text>


          {/* Primary CTA(s) */}
          <View style={[styles.actions, INNER_LAB_BUILD && { marginBottom: 0 }]} pointerEvents="box-none">
            <TouchableOpacity
              onLongPress={INNER_LAB_BUILD ? openQuickRituals : undefined}
              delayLongPress={500}
              accessibilityHint={INNER_LAB_BUILD ? 'Press and hold for Quick Rituals' : undefined}
              accessibilityActions={INNER_LAB_BUILD ? [{ name: 'rituals', label: 'Open Quick Rituals' }] : undefined}
              onAccessibilityAction={event => {
                if (INNER_LAB_BUILD && event.nativeEvent.actionName === 'rituals') openQuickRituals();
              }}
              onPress={async () => {
                if (navigating) return;
                setNavigating(true);
                try {
                    try { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
                    // A paused Overnight Journey takes priority over the last soundscape.
                    if (journeyContinuation) {
                      await continuePausedJourney();
                      return;
                    }
                    const last = await getLastSession();
                    if (last) {
                        if (last.type === 'journey') {
                            navigation.navigate('JourneyPlayer', { id: last.id });
                    } else {
                            navigation.navigate('JourneyPlayer', { trackId: last.id });
                        }
                    } else {
                    // no last session → let user choose their path
                    setShowPicker(true);
                    }
                } finally {
                setTimeout(() => setNavigating(false), 400);
                }
              }}
              hitSlop={0}
              pressRetentionOffset={0}
              activeOpacity={0.95}
              disabled={navigating}
              style={[styles.primaryButton, { overflow: 'hidden', opacity: navigating ? 0.7 : 1 }]}
              accessibilityRole="button"
              accessibilityLabel={journeyContinuation
                ? `Continue your paused Overnight Journey. ${journeyContinuationTimeLabel(journeyContinuation.remainingMs)}`
                : resumeLabel}
            >
              {/* Static top gloss */}
              <LinearGradient
                colors={['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.00)']}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />

              {/* Moving shimmer band */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: verticalScale(-12),
                  bottom: verticalScale(-12),
                  width: scale(80),
                  opacity: 0.45,
                  transform: [
                    {
                      translateX: shimmerX.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-scale(220), scale(260)],
                      }),
                    },
                    { rotate: '-18deg' },
                  ],
                }}
              >
                <LinearGradient
                  colors={['rgba(255,255,255,0.00)', 'rgba(199,170,255,.9)', 'rgba(255,255,255,0.00)']}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={{ flex: 1 }}
                />
              </Animated.View>

              <Text
                style={[
                  Typography.title,
                  {
                    color: '#F3EDE7',
                    lineHeight: 20,
                  },
                  matchesCompactLayout && {
                    fontSize: scale(16),
                    lineHeight: Math.round(scale(23)),
                  },
                  isTablet && { fontSize: 18 * tabletUi, lineHeight: 24 * tabletUi },
                ]}
              >
                {' '}
                {journeyContinuation ? 'Continue your journey' : resumeLabel}{' '}
              </Text>
              {!!journeyContinuation && (
                <Text style={[Typography.caption, styles.continuationRemaining]}>
                  {journeyContinuationTimeLabel(journeyContinuation.remainingMs)}
                </Text>
              )}
              {false && !!resumeSub && <Text style={[Typography.caption, { color: '#2B2F46', textAlign: 'center', marginTop: 2, opacity: 0.8 }]}>{resumeSub}</Text>}
              {false && (
                <View style={styles.progressTrack}>
                  <Animated.View style={[styles.progressFill, { width: `${Math.round(resumePct * 100)}%` }]} />
                </View>
              )}
            </TouchableOpacity>
            {INNER_LAB_BUILD && !quickCalmVisible && (
              <Text pointerEvents="none" accessible={false}
                style={{ fontFamily: 'Inter-Regular', fontSize: 12, color: '#d2c5b5', marginBottom: 4 }}>
                Hold for rituals
              </Text>
            )}
            {!!journeyContinuation && (
              <TouchableOpacity
                onPress={endPausedJourney}
                hitSlop={{ top: 10, bottom: 10, left: 20, right: 20 }}
                accessibilityRole="button"
                accessibilityLabel="End the paused Overnight Journey"
                style={styles.endPausedJourney}
              >
                <Text style={styles.endPausedJourneyText}>End this night</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
        {/* Cards row (no scrolling) */}
      </View>

      {/* --- NAV ARROWS OVERLAY (absolute, high zIndex/elevation) --- */}
      <GestureDetector gesture={navControlsGesture}>
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 100,
          }}
        >
        {/* Left: Soundscapes */}
        {/* Spotlight targets for left/right nav labels */}
        <AttachStep
          index={3}
          style={{ position: 'absolute', left: 0, top: '53%', width: 60 * plaqueUi, height: 200 * plaqueUi }}
        >
          <View pointerEvents="none" style={{ width: 60 * plaqueUi, height: 210 * plaqueUi }} />
        </AttachStep>
        <AttachStep
          index={4}
          style={{ position: 'absolute', right: 0, top: '53%', width: 60 * plaqueUi, height: 200 * plaqueUi }}
        >
          <View pointerEvents="none" style={{ width: 20 * tabletUi, height: 130 * tabletUi }} />
        </AttachStep>

        {/* Left  The Garden */}
        <TouchableOpacity
          style={[styles.navZoneLeft, { elevation: 101 }]}
          onPress={() => navigation.navigate('Soundscapes')}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel="Go to The Garden"
        >
          <Image
            source={require('../assets/images/garden_nav.png')}
            style={{ width: 60 * plaqueUi, height: 240 * plaqueUi }}
            resizeMode="contain"
          />
        </TouchableOpacity>

        {/* Right The Chambers */}
        <TouchableOpacity
          style={[styles.navZoneRight, { elevation: 101 }]}
          onPress={() => navigation.navigate('Chambers')}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go to The Chambers"
        >
          <Image
            source={require('../assets/images/chambers_nav.png')}
            style={{ width: 60 * plaqueUi, height: 240 * plaqueUi }}
            resizeMode="contain"
          />
        </TouchableOpacity>

        {/* Bottom: The Archives */}
        <AttachStep
          index={7}
          style={{ position: 'absolute', bottom: 0, alignSelf: 'center', width: isTablet ? 200 * tabletUi : '50%', elevation: 101 }}
        >
          <Pressable
            onPress={goToLearnHub}
            accessibilityRole="button"
            accessibilityLabel="Open The Archives"
            style={{ width: '100%', elevation: 101 }}
          >
            <Image
              source={require('../assets/images/archive_nav.png')}
              style={{ width: '100%', height: undefined, aspectRatio: 2.2 }}
              resizeMode="contain"
            />
          </Pressable>
        </AttachStep>
        </View>
      </GestureDetector>
      <LunarWhisperModal
        visible={showLunarModal}
        phase={orbPhase}
        onClose={() => setShowLunarModal(false)}
        onReflect={() => {
          setShowLunarModal(false);
          try { Haptics.selectionAsync(); } catch {}
          navigation.navigate('Journal');
        }}
      />
                  {/* Orb Menu – Orb Rituals + Resume */}
           <Modal
        visible={showPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPicker(false)}
      >
        <View style={StyleSheet.absoluteFillObject}>
          {/* Backdrop – tap to close */}
          <Pressable
            style={[
              StyleSheet.absoluteFillObject,
              { backgroundColor: 'rgba(3,3,12,0.78)' },
            ]}
            onPress={() => setShowPicker(false)}
            accessibilityRole="button"
            accessibilityLabel="Close ritual menu"
            accessibilityHint="Dismisses the ritual options and returns you to the Home screen"
          />

          {/* Centered card */}
          <View pointerEvents="box-none"
            style={{
              flex: 1,
              justifyContent: 'center',
              alignItems: 'center',
              paddingHorizontal: scale(24),
              paddingVertical: Math.max(insets.top, insets.bottom, 16),
            }}
          >
            <ScrollView
              style={{ flexGrow: 0, width: '100%', maxWidth: scale(420), borderRadius: scale(20) }}
              contentContainerStyle={{
                borderRadius: scale(20),
                paddingVertical: verticalScale(18),
                paddingHorizontal: scale(18),
                backgroundColor: 'rgba(8,8,20,0.96)',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.12)',
              }}
            >
             {threadSuggestion && (
                <View
                  style={{
                    marginBottom: verticalScale(14),
                    paddingBottom: verticalScale(10),
                    borderBottomWidth: 1,
                    borderBottomColor: 'rgba(255,255,255,0.08)',
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'CalSans-SemiBold',
                      fontSize: scale(15),
                      color: '#F5F1FF',
                      marginBottom: verticalScale(4),
                      textAlign: 'center',
                    }}
                  >
                    Continue your thread
                  </Text>

                  {!!threadLine && (
                    <Text
                      style={{
                        fontFamily: 'CalSans-Semibold',
                        fontSize: scale(16),
                        color: '#D4CCE9',
                        marginBottom: verticalScale(8),
                        textAlign: 'center',
                      }}
                    >
                      {threadLine}
                    </Text>
                  )}

                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={handleThreadContinue}
                    style={{
                      alignSelf: 'center',
                      borderRadius: 999,
                      paddingVertical: verticalScale(7),
                      paddingHorizontal: scale(14),
                      backgroundColor: 'rgba(180,140,255,0.20)',
                      borderWidth: 1,
                      borderColor: 'rgba(220,200,255,0.60)',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'Inter-ExtraLight',
                        fontSize: scale(13),
                        letterSpacing: scale(0.4),
                        color: '#F9F5FF',
                      }}
                    >
                      Continue from here
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              {/* Header */}
              <Text
                style={[
                  Typography.title,
                  {
                    fontFamily: 'CalSans-SemiBold',
                    color: '#F4F1FF',
                    fontSize: scale(20),
                    textAlign: 'center',
                    letterSpacing: scale(0.3),
                    marginBottom: verticalScale(4),
                  },
                ]}
              >
                Quick Rituals
              </Text>
              <Text
                style={[
                  Body.subtle,
                  {
                    fontFamily: 'Inter-ExtraLight',
                    color: '#CAC3ED',
                    fontSize: scale(13),
                    textAlign: 'center',
                    marginBottom: verticalScale(16),
                  },
                ]}
              >
                {ritualSubtitle}
              </Text>

              {/* Ritual options */}
              <View style={{ gap: scale(8), marginBottom: verticalScale(10) }}>
                {/* Point 0 */}
                <Pressable
                  onPress={openPointZero}
                  accessibilityRole="button"
                  accessibilityLabel="Point 0 ritual"
                  accessibilityHint="Opens a one minute grounding ritual to drop beneath the noise"
                  style={[
                    {
                      borderRadius: scale(14),
                      paddingVertical: verticalScale(10),
                      paddingHorizontal: scale(12),
                      backgroundColor: 'rgba(255,255,255,0.02)',
                      borderWidth: 1,
                      borderColor: 'rgba(181,169,255,0.35)',
                    },
                    isPointZeroRecommended && {
                      borderColor: 'rgba(230,215,255,0.85)',
                      backgroundColor: 'rgba(40,24,68,0.55)',
                      shadowColor: '#E6D7FF',
                      shadowOpacity: 0.45,
                      shadowRadius: scale(16),
                      shadowOffset: { width: 0, height: 0 },
                      elevation: 6,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: 'CalSans-SemiBold',
                      fontSize: scale(14),
                      letterSpacing: scale(0.7),
                      textTransform: 'uppercase',
                      color: '#B5A9FF',
                      marginBottom: verticalScale(2),
                    }}
                  >
                    Point 0 · Ground
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter-ExtraLight',
                      fontSize: scale(15),
                      color: '#F0EEF8',
                      marginBottom: verticalScale(2),
                    }}
                  >
                    Drop beneath the noise.
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter-ExtraLight',
                      fontSize: scale(12),
                      color: '#C4BDD8',
                    }}
                  >
                    Best when your nervous system feels loud or scattered.
                  </Text>
                </Pressable>

                {/* Clean Slate */}
                <Pressable
                  onPress={openCleanSlate}
                  accessibilityRole="button"
                  accessibilityLabel="Clean Slate ritual"
                  accessibilityHint="Opens a one minute clarity ritual to clear mental fog"
                  style={[
                    {
                      borderRadius: scale(14),
                      paddingVertical: verticalScale(10),
                      paddingHorizontal: scale(12),
                      backgroundColor: 'rgba(255,255,255,0.02)',
                      borderWidth: 1,
                      borderColor: 'rgba(148,231,255,0.32)',
                    },
                    isCleanSlateRecommended && {
                      borderColor: 'rgba(208,244,255,0.90)',
                      backgroundColor: 'rgba(10,36,54,0.60)',
                      shadowColor: '#D0F4FF',
                      shadowOpacity: 0.45,
                      shadowRadius: scale(16),
                      shadowOffset: { width: 0, height: 0 },
                      elevation: 6,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: 'CalSans-SemiBold',
                      fontSize: scale(14),
                      letterSpacing: scale(0.7),
                      textTransform: 'uppercase',
                      color: '#93E1FF',
                      marginBottom: verticalScale(2),
                    }}
                  >
                    Clean Slate · Clarity
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter-ExtraLight',
                      fontSize: scale(15),
                      color: '#F0EEF8',
                      marginBottom: verticalScale(2),
                    }}
                  >
                    Clear the inner screen.
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter-ExtraLight',
                      fontSize: scale(12),
                      color: '#C4BDD8',
                    }}
                  >
                    Best between tasks, or before a deep session.
                  </Text>
                </Pressable>

                {/* Inner Flame */}
                <Pressable
                  onPress={openInnerFlame}
                  accessibilityRole="button"
                  accessibilityLabel="Inner Flame ritual"
                  accessibilityHint="Opens a one minute ritual to reconnect with your inner fire"
                  style={[
                    {
                      borderRadius: scale(14),
                      paddingVertical: verticalScale(10),
                      paddingHorizontal: scale(12),
                      backgroundColor: 'rgba(255,255,255,0.02)',
                      borderWidth: 1,
                      borderColor: 'rgba(255,190,140,0.38)',
                    },
                    isInnerFlameRecommended && {
                      borderColor: 'rgba(255,220,188,0.95)',
                      backgroundColor: 'rgba(54,30,12,0.60)',
                      shadowColor: '#FFDCC0',
                      shadowOpacity: 0.45,
                      shadowRadius: scale(16),
                      shadowOffset: { width: 0, height: 0 },
                      elevation: 6,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: 'CalSans-SemiBold',
                      fontSize: scale(14),
                      letterSpacing: scale(0.7),
                      textTransform: 'uppercase',
                      color: '#FFC895',
                      marginBottom: verticalScale(2),
                    }}
                  >
                    Inner Flame · Renew
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter-ExtraLight',
                      fontSize: scale(15),
                      color: '#F0EEF8',
                      marginBottom: verticalScale(2),
                    }}
                  >
                    Remember your spark.
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter-ExtraLight',
                      fontSize: scale(12),
                      color: '#C4BDD8',
                    }}
                  >
                    Best when you feel flat, uninspired, or drained.
                  </Text>
                </Pressable>
              </View>

              {/* Resume section */}
              <View
                style={{
                  borderTopWidth: 1,
                  borderTopColor: 'rgba(255,255,255,0.08)',
                  paddingTop: verticalScale(10),
                  marginTop: verticalScale(4),
                  gap: scale(8),
                }}
              >
                <Pressable
                  onPress={resumeFromOrbMenu}
                  accessibilityRole="button"
                  accessibilityLabel="Resume last journey"
                  accessibilityHint="Continue the last Chamber or Soundscape you were in"
                  style={{
                    borderRadius: 12,
                    paddingVertical: matchesCompactLayout ? verticalScale(8) : verticalScale(10),
                    paddingHorizontal: matchesCompactLayout ? scale(12) : scale(14),
                    backgroundColor: 'rgba(207,195,224,0.16)',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.12)',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'CalSans-SemiBold',
                      fontSize: matchesCompactLayout ? scale(14) : scale(15),
                      color: '#F3EDE7',
                      letterSpacing: scale(0.2),
                      textAlign: 'center',
                      width: '100%',
                      marginBottom: resumeSub ? verticalScale(2) : 0,
                    }}
                  >
                    {resumeLabel || 'Resume journey'}
                  </Text>
                  {Boolean(resumeSub) && (
                    <Text
                      style={{
                        fontFamily: 'Inter-ExtraLight',
                        fontSize: matchesCompactLayout ? scale(11) : scale(12),
                        color: 'rgba(237,232,250,0.70)',
                      }}
                    >
                      {resumeSub}
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  onPress={() => setShowPicker(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Close ritual menu"
                  accessibilityHint="Return to the Home screen without starting a ritual"
                  style={{
                    alignSelf: 'center',
                    paddingVertical: verticalScale(4),
                    paddingHorizontal: scale(8),
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter-ExtraLight',
                      fontSize: scale(13),
                      color: '#EDEAF6',
                    }}
                  >
                    Not right now
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      {/* The first welcome: a veil over Home with the orb in its place, offering the introduction and mentioning The Induction */}
      {introWelcomeVisible ? (
        <IntroWelcome
          orbSource={activeOrbSrc}
          orbLeft={ORB_LEFT}
          orbTop={ORB_TOP}
          orbSize={ORB_WIDTH}
          topInset={insets.top}
          bottomInset={insets.bottom}
          onListen={() => { void handleListenIntro(); }}
          onSkip={() => { void handleSkipIntro(); }}
        />
      ) : null}
      {/* Settings + Privacy + Clear Cache */}
      <SettingsModal
        labProceduralOrbs={labProceduralOrbs}
        onLabProceduralOrbsChange={(enabled) => { setLabOrbStatus('Waiting for Home'); setLabProceduralOrbs(enabled); }}
        labOrbStatus={labOrbStatus}
        onOpenWithin={openWithin}
        withinIdle={withinIdle}
        onWithinIdleChange={setWithinIdle}
        onPreviewLabSplash={() => {
          setShowSettings(false);
          navigation.push('Splash', { labPreview: true });
        }}
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        onSettingsDismiss={handleSettingsModalDismissed}
        profileName={profileName}
        onProfileNameSaved={setProfileName}
        onChangeIntentions={handleChangeIntentions}
        onOpenPaywall={handleSettingsPaywall}
        onOpenPlaybackDiagnostics={handleOpenPlaybackDiagnostics}
        innerPulseUnlocked={innerPulseUnlocked}
        innerPulseEnabled={innerPulseEnabled}
        onInnerPulseToggle={setInnerPulseEnabled}
        weeklyEmbers={weeklyEmbers}
        totalEmbers={totalEmbers}
      />
      <ReviewPromptModal
        visible={showReviewPrompt}
        onDismiss={() => setShowReviewPrompt(false)}
      />
    </View>
    </GestureDetector>
  </SpotlightTourProvider>
  </View>
    );
}
