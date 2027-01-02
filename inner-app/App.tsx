import { recoverJourneyCheckpoints } from './core/journeyCheckpointRecovery';
import { isResumableJourneyCheckpoint } from './core/journeyContinuation';
import React, { useEffect, useRef } from "react";
import AsyncStorage from '@react-native-async-storage/async-storage';
import OnboardingFlow from './screens/OnboardingFlow';
import { SafeAreaProvider } from "react-native-safe-area-context";
import { View, Text, Platform } from 'react-native';
import { LabOrbSession } from "./components/LabOrbSession";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { IntentionProvider } from './core/IntentionProvider';
import { BreathProvider } from './core/BreathProvider';
import { createStackNavigator, CardStyleInterpolators } from "@react-navigation/stack";

import WithinScreen from './screens/WithinScreen';
import { PROCEDURAL_ORBS } from './core/innerLab';
import SplashScreen from "./screens/SplashScreen";
import IntroScreen from "./screens/IntroScreen";
import AccountCreateScreen from "./screens/AccountCreateScreen";
import IntentionScreen from "./screens/IntentionScreen";
import EssenceScreen from "./screens/EssenceScreen";
import ChambersScreen from "./screens/ChambersScreen";
import SoundscapesScreen from "./screens/SoundscapesScreen";
import { useFonts } from "expo-font";
import { StatusBar } from 'expo-status-bar';
import JourneyPlayer from './screens/JourneyPlayer';
import LucidJourneysScreen from './screens/LucidJourneysScreen';
import LucidJourneyPlayerScreen from './screens/LucidJourneyPlayerScreen';
import CreateLucidJourneyScreen from './screens/CreateLucidJourneyScreen';
import LiveMixScreen from './screens/LiveMixScreen';
import OvernightJourneyScreen from './screens/OvernightJourneyScreen';
import PlaybackDiagnosticsScreen from './screens/PlaybackDiagnosticsScreen';
import LearnHub from './learn/screens/LearnHub';
import LessonList from './learn/screens/LessonList';
import LessonReader from './learn/screens/LessonReader';
import JournalListScreen from './screens/JournalListScreen';
import JournalEntryScreen from './screens/JournalEntryScreen';
import DreamArchiveScreen from './screens/DreamArchiveScreen';
import PracticeMemoryScreen from './screens/PracticeMemoryScreen';
import HomeScreen from './screens/HomeScreen';
import PointZeroScreen from './screens/PointZeroScreen';
import CleanSlateScreen from './screens/CleanSlateScreen';
import InnerFlameScreen from './screens/InnerFlameScreen';
import DailyRitualScreen from './screens/DailyRitualScreen';
import AerisScreen from './screens/AerisScreen';
import GuardianScreen from './screens/GuardianScreen';
import GuardianPlayerScreen from './screens/GuardianPlayerScreen';
import { Asset } from 'expo-asset';

import { Audio } from "expo-av";
import * as FileSystem from 'expo-file-system/legacy';
import * as Notifications from 'expo-notifications';
import { InteractionManager, AppState, Easing } from 'react-native';
// import NetInfo from '@react-native-community/netinfo';
import { initAudioOnce } from './core/initAudio';
import { proceduralAudioEngine } from './core/audio';
import {
  findMatchingProcessExit,
  preserveJourneyContinuationEvidence,
  loadJourneyMemory,
  reconcileInterruptedJourneyMemorySession,
  shouldReportUnexpectedTermination,
} from './core/journeyMemory';
import { cancelLucidityCueNotifications, LUCIDITY_CUE_NOTIFICATION_TYPE, scheduleReengagementNotification } from './utils/notifications';
import { createEntry } from './core/journalRepo';
import { migrateJournalBaselines } from './core/journalMigration';
import { initChottuLinkOnce } from './src/core/deeplinking/chottuLink';
// import { TRACKS, getTrackUrl } from './data/tracks';
// import { cacheRemoteOnce } from './utils/audioCache';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Preload specific long-form tracks so first play is instant
const TRACKS_TO_PRELOAD: Array<{ id: string; module: number }> = [
];

// Removed the Harmonic_Resonance track from preloading

async function preloadTracks() {
  try {
    const assets = await Promise.all(
      TRACKS_TO_PRELOAD.map((t) => Asset.fromModule(t.module).downloadAsync())
    );
    // Cache resolved local URIs globally so JourneyPlayer can load via URI (no re-copy)
    (globalThis as any).__TRACK_URIS = Object.fromEntries(
      assets.map((a, idx) => [TRACKS_TO_PRELOAD[idx].id, a.localUri ?? a.uri])
    );
    console.log('[PRELOAD] Tracks cached:', Object.keys((globalThis as any).__TRACK_URIS));
  } catch (e) {
    console.log('[PRELOAD] Error preloading audio', e);
  }
}

import FogTransitionOverlay from './components/FogTransitionOverlay';
import MorningReturnHost from './components/MorningReturnHost';
import PaywallScreen from './screens/PaywallScreen';
import { navigationRef } from './src/navigation/navigationRef';
import * as Sentry from '@sentry/react-native';
import { initializeMemoryTelemetry } from './core/memorySafeVideo';
import { PostHogProvider, usePostHog } from 'posthog-react-native';
import * as Application from 'expo-application';
import { classifyBuild, initAnalytics, resolvePostHogConfig } from './core/analytics';
import { initRevenueCatOnce } from './utils/revenueCat';
import { loadLabEntitlementMode } from './core/labEntitlement';
import { sanitizeSentryEvent, scrubBreadcrumb } from './core/sentrySanitizer';

// One classification for the whole app: production, beta, internal, lab or dev. It tags every PostHog
// event (build_channel) and the Sentry environment, so Lab and dev crashes never read as production.
const BUILD_CHANNEL = classifyBuild({
  applicationId: Application.applicationId,
  labEnv: process.env.EXPO_PUBLIC_INNER_LAB,
  channelEnv: process.env.EXPO_PUBLIC_INNER_CHANNEL,
  isDev: __DEV__,
});

Sentry.init({
  environment: BUILD_CHANNEL,
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,

  // Adds more context data to events (IP address, cookies, user, etc.)
  // For more information, visit: https://docs.sentry.io/platforms/react-native/data-management/data-collected/
  sendDefaultPii: false,

  // Enable Logs
  enableLogs: false,

  // Keep native crash/ANR coverage explicit, and recover Android native-crash
  // tombstones from ApplicationExitInfo on the next launch.
  enableNative: true,
  enableNativeCrashHandling: true,
  enableNdk: true,
  enableTombstone: true,

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,

  beforeSend: sanitizeSentryEvent,
  // Scrub at the source so nothing derived from a dream reaches the JavaScript or the native scope.
  beforeBreadcrumb: scrubBreadcrumb,
});

initializeMemoryTelemetry();

type RootStackParamList = {
  Within: { material: 'inner' | 'guardian'; autoReturn: boolean };
  Splash: { labPreview: true } | undefined;
  Intro: undefined;
  Intention: undefined;
  EssenceScreen: undefined;
  Home: undefined;
  LearnHub: undefined;
  LessonList: { trackId: 'lucid' | 'obe' };
  LessonReader: { trackId: 'lucid' | 'obe'; lessonId: string };
  Chambers: undefined;
  Soundscapes: { category?: string; showExplorerWelcome?: boolean } | undefined;
  JourneyPicker: undefined;
  LucidJourneys: undefined;
  CreateLucidJourney: undefined;
  LiveMix: undefined;
  OvernightJourney: {
    suggestedEnvironment?: string;
    suggestedCuePlan?: 'gentle' | 'standard';
    recommendationId?: string;
    experimentId?: string;
    adaptiveProposal?: import('./core/adaptiveNight').AdaptiveNightProposal;
    suggestedConfiguration?: import('./core/nightPlans').NightPlanConfiguration;
  } | undefined;
  PlaybackDiagnostics: undefined;
  LucidJourneyPlayer: {
    journeyId?: string;
    journey?: import('./core/audio').FactoryAudioJourney;
    nightPlanId?: string;
    resumeSessionId?: string;
    resumePositionMs?: number;
    playbackKind?: import('./src/core/subscriptions/playbackPolicy').PlaybackStartKind;
  };
  JourneyPlayer: { trackId?: string; chamber?: string; proceduralJourneyId?: string; openLiveMix?: boolean } | undefined;
  Glossary: { trackId: 'lucid' | 'obe' };
  Journal: undefined;
  JournalEntry: { id: string; isNew?: boolean };
  DreamArchive: undefined;
  PracticeMemory: undefined;
  Guardian: undefined;
  GuardianPlayer: { trackId: string };
  PointZero: undefined;
  CleanSlate: undefined;
  InnerFlame: undefined;
  DailyRitual: undefined;
  Aeris: undefined;
  Paywall: undefined;
  AccountCreate: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();

// Soft “veil lift” transition: gentle fade-in + stronger upward settle + more noticeable dark veil overlay
const veilLiftInterpolator = ({ current }: any) => {
  const progress = current.progress;

  const opacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [22, 0], // Stronger upward settle
  });

  const overlayOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.28], // More noticeable veil
  });

  return {
    cardStyle: {
      opacity,
      transform: [{ translateY }],
    },
    overlayStyle: {
      // Purple-tinted veil (Inner midnight / plum) instead of pure black
      backgroundColor: '#1A1026',
      opacity: overlayOpacity,
    },
  };
};

const InnerTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#0d0d1a', // Inner midnight
    card: '#0d0d1a',
    primary: '#d4af37',
    text: '#ffffff',
    border: 'transparent',
    notification: DarkTheme.colors.notification,
  },
};

// Deep-links a notification tap into the right screen. "wake" creates a
// fresh entry and drops the user straight into writing — the notification's
// whole point is capturing a dream before it fades, so skip the list.
// "reengagement" is generic ("come back"), so it lands on Home like a plain
// orb tap would for a returning user.
async function handleNotificationResponse(response: Notifications.NotificationResponse | null) {
  if (!response) return;
  const type = response.notification.request.content.data?.type;
  if (!navigationRef.isReady()) return;

  if (type === 'wake') {
    try {
      const entry = await createEntry({ kind: 'dream', captureInput: { method: 'morning_quick_capture' } });
      // Home sits beneath JournalEntry so the entry's own back button has
      // somewhere to go — a bare single-route reset leaves goBack() with
      // nothing and RETURN throws "action not handled".
      // @ts-ignore
      navigationRef.reset({
        index: 1,
        routes: [{ name: 'Home' }, { name: 'JournalEntry', params: { id: entry.id, isNew: true } }],
      });
    } catch {}
  } else if (type === 'reengagement') {
    // @ts-ignore
    navigationRef.reset({ index: 0, routes: [{ name: 'Home' }] });
  } else if (type === LUCIDITY_CUE_NOTIFICATION_TYPE) {
    // Tapping the cue means they're awake and looking at the phone — cancel
    // any later cues so the rest of the night isn't interrupted again.
    void cancelLucidityCueNotifications();
    // @ts-ignore
    navigationRef.reset({ index: 0, routes: [{ name: 'Home' }] });
  }
}

function JourneyPicker() {
  return (
    <View style={{ flex: 1, backgroundColor: '#0d0d1a', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#ffffff', fontSize: 20 }}>Journey Picker (placeholder)</Text>
    </View>
  );
}



// Lab and dev builds use EXPO_PUBLIC_POSTHOG_KEY_LAB when set; otherwise they share the production
// project and every event carries build_channel. Literal process.env.EXPO_PUBLIC_* references are
// required so Expo can inline them.
const POSTHOG_CONFIG = resolvePostHogConfig(BUILD_CHANNEL, {
  prodKey: process.env.EXPO_PUBLIC_POSTHOG_KEY,
  labKey: process.env.EXPO_PUBLIC_POSTHOG_KEY_LAB,
  host: process.env.EXPO_PUBLIC_POSTHOG_HOST,
});

/** Hands the client to the shared analytics helper and registers channel/internal super properties. */
function AnalyticsBoot() {
  const posthog = usePostHog();

  React.useEffect(() => {
    if (!posthog) return;
    initAnalytics(posthog, BUILD_CHANNEL).catch(() => {});
  }, [posthog]);

  return null;
}

export default Sentry.wrap(function App() {
  const previousRouteName = useRef<string | undefined>(undefined);
  const [fontsLoaded] = useFonts({
    'CalSans-Regular': require('./assets/fonts/CalSans-Regular.ttf'),
    'CalSans-SemiBold': require('./assets/fonts/calsans-semibold.otf'),
    'Inter-ExtraLight': require('./assets/fonts/Inter-ExtraLight.ttf'),
  });

  const [fogVisible, setFogVisible] = React.useState(false);
  const [sealBoost, setSealBoost] = React.useState(0);
  const [currentRouteName, setCurrentRouteName] = React.useState<string | undefined>(undefined);

  // Expose global controls so screens can trigger the shared fog without remounting
  React.useEffect(() => {
    (globalThis as any).__fog = {
      show: () => setFogVisible(true),
      hide: () => setFogVisible(false),
      boost: (amount: number = 0.12, ms: number = 900) => {
        setSealBoost(amount);
        setTimeout(() => setSealBoost(0), ms);
      },
    };
    return () => { (globalThis as any).__fog = undefined; };
  }, []);


  // Configure RevenueCat once at startup so entitlement checks work on a cold start without a paywall
  // visit. Not awaited: it never blocks navigation or audio, and readers configure on demand if they
  // get there first.
  useEffect(() => {
    initRevenueCatOnce().catch(() => {});
  }, []);

  // Inner Lab builds only: restore the entitlement switch's stored choice (does nothing in a production install).
  useEffect(() => {
    void loadLabEntitlementMode();
  }, []);

  // Start deferred deep-link resolution after React's first render instead of
  // during module evaluation. Paywall entry points initialize RevenueCat when needed.
  useEffect(() => {
    initChottuLinkOnce();
  }, []);

  // Notification tap deep-linking: covers both the app already running
  // (live listener) and a cold launch triggered by the tap itself (checked
  // once navigation is ready, via onReady below).
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);
    return () => sub.remove();
  }, []);

  // paywallController now uses navigationRef directly — no registration needed here.

  // Safety auto-hide: fog will always disappear after 7 seconds
  React.useEffect(() => {
    if (!fogVisible) return;
    const t = setTimeout(() => setFogVisible(false), 7000);
    return () => clearTimeout(t);
  }, [fogVisible]);

  // Reconcile native evidence after launch. A live matching session is left
  // alone; older terminal receipts can still be acknowledged independently.
  useEffect(() => {
    (async () => {
      try {
        if (!proceduralAudioEngine.isAvailable()) return;
        const [processExits, memory] = await Promise.all([
          proceduralAudioEngine.getHistoricalProcessExitInfo(),
          loadJourneyMemory(),
        ]);
        await recoverJourneyCheckpoints(proceduralAudioEngine, async checkpoint => {
          const session = memory.sessions.find(item => item.id === checkpoint.sessionId);
          // A recent interrupted Overnight Journey is a choice, not an
          // automatic failure. Home will offer Continue or End and retain the
          // checkpoint until one of those paths has been saved successfully.
          const matchingExit = session
            ? findMatchingProcessExit(session.startedAt, checkpoint, processExits)
            : undefined;
          if (isResumableJourneyCheckpoint(checkpoint, session)) {
            await preserveJourneyContinuationEvidence(checkpoint, AsyncStorage, Date.now, processExits);
            if (shouldReportUnexpectedTermination(checkpoint, matchingExit)) {
              const diagnostic = {
                outcome: 'continuation_offered',
                checkpointAgeMs: Math.max(0, Date.now() - checkpoint.lastUpdatedAt),
                positionMs: checkpoint.positionMs,
                playbackState: checkpoint.playbackState,
                engineRunning: checkpoint.engineRunning,
                audioRoute: checkpoint.audioRoute,
                audioFocus: checkpoint.audioFocus,
                desiredPlaying: checkpoint.desiredPlaying,
                pauseReason: checkpoint.pauseReason,
                lastStopReason: checkpoint.lastStopReason,
                exitReason: matchingExit?.reason ?? 'unavailable',
                exitReasonCode: matchingExit?.reasonCode,
                exitTimestamp: matchingExit?.timestamp,
                exitDescription: matchingExit?.description,
                processImportance: matchingExit?.importance,
                processStatus: matchingExit?.status,
                pssKb: matchingExit?.pssKb,
                rssKb: matchingExit?.rssKb,
              };
              Sentry.addBreadcrumb({
                category: 'media.lifecycle',
                level: 'warning',
                message: 'Previous overnight playback ended unexpectedly; continuation preserved',
                data: diagnostic,
              });
              Sentry.withScope(scope => {
                scope.setContext('overnight_termination', diagnostic);
                scope.setTag('overnight_outcome', 'continuation_offered');
                scope.setTag('android_exit_reason', matchingExit?.reason ?? 'unavailable');
                Sentry.captureMessage('Overnight playback ended unexpectedly', 'warning');
              });
            }
            return false;
          }
          const outcome = await reconcileInterruptedJourneyMemorySession(
            checkpoint,
            AsyncStorage,
            Date.now,
            processExits,
          );
          if (outcome && shouldReportUnexpectedTermination(checkpoint, matchingExit)) {
            const diagnostic = {
              outcome,
              checkpointAgeMs: Math.max(0, Date.now() - checkpoint.lastUpdatedAt),
              positionMs: checkpoint.positionMs,
              playbackState: checkpoint.playbackState,
              engineRunning: checkpoint.engineRunning,
              audioRoute: checkpoint.audioRoute,
              audioFocus: checkpoint.audioFocus,
              desiredPlaying: checkpoint.desiredPlaying,
              pauseReason: checkpoint.pauseReason,
              lastStopReason: checkpoint.lastStopReason,
              exitReason: matchingExit?.reason ?? 'unavailable',
              exitReasonCode: matchingExit?.reasonCode,
              exitTimestamp: matchingExit?.timestamp,
              exitDescription: matchingExit?.description,
              processImportance: matchingExit?.importance,
              processStatus: matchingExit?.status,
              pssKb: matchingExit?.pssKb,
              rssKb: matchingExit?.rssKb,
            };
            Sentry.addBreadcrumb({
              category: 'media.lifecycle',
              level: 'warning',
              message: 'Previous overnight playback ended unexpectedly',
              data: diagnostic,
            });
            Sentry.withScope(scope => {
              scope.setContext('overnight_termination', diagnostic);
              scope.setTag('overnight_outcome', outcome);
              scope.setTag('android_exit_reason', matchingExit?.reason ?? 'unavailable');
              Sentry.captureMessage('Overnight playback ended unexpectedly', 'warning');
            });
          }
        });
      } catch (error) {
        // The recovery mechanism is itself what's supposed to explain a bad
        // night -- if it throws, that failure must not disappear silently,
        // or we lose visibility into exactly the cases we most need to see.
        Sentry.captureException(error, {
          tags: { context: 'overnight_checkpoint_recovery' },
        });
      }
    })();
  }, []);

  // Initialize audio engine and background warmups
  useEffect(() => {
    initAudioOnce().catch(() => {});

    InteractionManager.runAfterInteractions(() => {
      preloadStartupAssets().catch(() => {});
      warmStaticAssets().catch(() => {});
      warmCdnHead().catch(() => {});
      cleanAudioCache().catch(() => {});
    });

    // Preserve baselines for older journal entries, a few at a time and only once
    // startup has settled. Counts only are reported; never journal content.
    const baselineTimer = setTimeout(() => {
      InteractionManager.runAfterInteractions(() => {
        migrateJournalBaselines()
          .then((result) => {
            if (result.failed > 0) {
              Sentry.addBreadcrumb({
                category: 'journal.migration',
                level: 'warning',
                message: 'baseline migration incomplete',
                data: { failed: result.failed, total: result.total },
              });
            }
          })
          .catch(() => {});
      });
    }, 4000);

    // Every open/foreground pushes the "come back" reminder further out —
    // an active user keeps deferring it forever; a lapsed one leaves the
    // last-scheduled one to actually fire. No-ops if permission was never
    // granted (this never prompts on its own — see utils/notifications.ts).
    scheduleReengagementNotification().catch(() => {});

    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        cleanAudioCache().catch(() => {});
        scheduleReengagementNotification().catch(() => {});
      }
    });
    return () => { clearTimeout(baselineTimer); sub.remove(); };
  }, []);

  if (!fontsLoaded) return null;

  return (
    <PostHogProvider
      apiKey={POSTHOG_CONFIG.apiKey}
      autocapture={false}
      options={{
        host: POSTHOG_CONFIG.host,
        captureAppLifecycleEvents: true,
        disabled: POSTHOG_CONFIG.disabled,
      }}
    >
      <AnalyticsBoot />
      <SafeAreaProvider>
        <BreathProvider>
          <IntentionProvider>
            <LabOrbSession>
            <NavigationContainer
              theme={InnerTheme}
              ref={navigationRef}
              onReady={() => {
                const current = (navigationRef.getCurrentRoute() as any)?.name as string | undefined;
                previousRouteName.current = current;
                setCurrentRouteName(current);
                // Cold launch via a notification tap — the live listener above
                // only catches taps while already running.
                Notifications.getLastNotificationResponseAsync().then(handleNotificationResponse);
              }}
              onStateChange={() => {
                const current = (navigationRef.getCurrentRoute() as any)?.name as string | undefined;
                setCurrentRouteName(current);
                if (!current || current === previousRouteName.current) return;
                Sentry.addBreadcrumb({
                  category: 'navigation.lifecycle',
                  level: 'info',
                  message: 'screen changed',
                  data: { from: previousRouteName.current, to: current },
                });
                Sentry.setTag('navigation.current_screen', current);
                previousRouteName.current = current;
              }}
            >
              <StatusBar style="light" backgroundColor="#0d0d1a" translucent={false} />
              <MorningReturnHost currentRouteName={currentRouteName}>
              <Stack.Navigator initialRouteName="Splash"
                detachInactiveScreens
                screenOptions={{
                  headerShown: false,
                  freezeOnBlur: true,
                  cardStyle: { backgroundColor: '#0d0d1a' },
                  cardStyleInterpolator: CardStyleInterpolators.forFadeFromCenter,
                  transitionSpec: {
                    open:  { animation: 'timing', config: { duration: 500 } },
                    close: { animation: 'timing', config: { duration: 500 } },
                  },
                }}
              >
                {PROCEDURAL_ORBS && <Stack.Screen name="Within" component={WithinScreen} options={{ gestureEnabled: false }} />}
                <Stack.Screen name="Splash" component={SplashScreen} />
                <Stack.Screen name="Intro" component={IntroScreen} />
                <Stack.Screen
                  name="Intention"
                  component={IntentionScreen}
                  options={{
                    cardStyle: { backgroundColor: 'transparent' },
                    presentation: 'transparentModal',
                  }}
                />
                <Stack.Screen
                  name="EssenceScreen"
                  component={EssenceScreen}
                  options={{
                    cardStyle: { backgroundColor: 'transparent' },
                    presentation: 'transparentModal',
                  }}
                />
                <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
                <Stack.Screen name="LearnHub" component={LearnHub} options={{ headerShown: false }} />
                <Stack.Screen name="LessonList" component={LessonList} options={{ headerShown: false }} />
                <Stack.Screen
                  name="LessonReader"
                  component={LessonReader}
                  listeners={{
                    transitionStart: (e) => {
                      // Only on open (not closing)
                      // @ts-ignore
                      if (e?.data?.closing) return;
                      try {
                        (globalThis as any).__fog?.show?.();
                        (globalThis as any).__fog?.boost?.(0.08, 1200);
                        setTimeout(() => (globalThis as any).__fog?.hide?.(), 1200);
                      } catch {}
                    },
                    focus: () => {
                      // Fallback: ensure a tiny haze even if transition events are missed
                      try {
                        (globalThis as any).__fog?.show?.();
                        (globalThis as any).__fog?.boost?.(0.06, 900);
                        setTimeout(() => (globalThis as any).__fog?.hide?.(), 900);
                      } catch {}
                    },
                  }}
                  options={{
                    headerShown: false,
                    cardOverlayEnabled: true,
                    cardStyleInterpolator: veilLiftInterpolator,
                    transitionSpec: {
                      open: { animation: 'timing', config: { duration: 1100, easing: Easing.out(Easing.cubic) } },
                      close:{ animation: 'timing', config: { duration: 650, easing: Easing.out(Easing.cubic) } },
                    },
                  }}
                />
                <Stack.Screen name="Chambers" component={ChambersScreen} options={{ headerShown: false }} />
                <Stack.Screen name="Soundscapes" component={SoundscapesScreen} options={{ headerShown: false }} />
                <Stack.Screen name="JourneyPicker" component={JourneyPicker} />
                <Stack.Screen name="LucidJourneys" component={LucidJourneysScreen} options={{ headerShown: false }} />
                <Stack.Screen name="CreateLucidJourney" component={CreateLucidJourneyScreen} options={{ headerShown: false }} />
                <Stack.Screen name="LiveMix" component={LiveMixScreen} options={{ headerShown: false }} />
                <Stack.Screen name="OvernightJourney" component={OvernightJourneyScreen} options={{ headerShown: false }} />
                <Stack.Screen name="PlaybackDiagnostics" component={PlaybackDiagnosticsScreen} options={{ headerShown: false }} />
                <Stack.Screen name="LucidJourneyPlayer" component={LucidJourneyPlayerScreen} options={{ headerShown: false }} />
                <Stack.Screen name="JourneyPlayer" component={JourneyPlayer} options={{ headerShown: false, presentation: 'transparentModal' }} />
                <Stack.Screen name="Glossary" component={require('./learn/screens/GlossaryScreen').default} options={{ headerShown: false }} />
                <Stack.Screen
                  name="Journal"
                  component={JournalListScreen}
                  options={{ headerShown: true, headerTransparent: true, headerTitle: '' }}
                />
                <Stack.Screen
                  name="JournalEntry"
                  component={JournalEntryScreen}
                  listeners={{
                    transitionStart: (e) => {
                      // Only on open (not closing)
                      // @ts-ignore
                      if (e?.data?.closing) return;
                      try {
                        (globalThis as any).__fog?.show?.();
                        (globalThis as any).__fog?.boost?.(0.08, 1200);
                        setTimeout(() => (globalThis as any).__fog?.hide?.(), 1200);
                      } catch {}
                    },
                    focus: () => {
                      // Fallback: ensure a tiny haze even if transition events are missed
                      try {
                        (globalThis as any).__fog?.show?.();
                        (globalThis as any).__fog?.boost?.(0.06, 900);
                        setTimeout(() => (globalThis as any).__fog?.hide?.(), 900);
                      } catch {}
                    },
                  }}
                  options={{
                    headerShown: true,
                    headerTransparent: true,
                    headerTitle: '',
                    cardOverlayEnabled: true,
                    cardStyleInterpolator: veilLiftInterpolator,
                    transitionSpec: {
                      open: { animation: 'timing', config: { duration: 1100, easing: Easing.out(Easing.cubic) } },
                      close:{ animation: 'timing', config: { duration: 650, easing: Easing.out(Easing.cubic) } },
                    },
                  }}
                />
                <Stack.Screen
                  name="PracticeMemory"
                  component={PracticeMemoryScreen}
                  options={{ headerShown: true, headerTransparent: true, headerTitle: '' }}
                />
                <Stack.Screen name="DreamArchive" component={DreamArchiveScreen} options={{ headerShown: false }} />
                <Stack.Screen name="Guardian" component={GuardianScreen} options={{ headerShown: false }} />
                <Stack.Screen name="GuardianPlayer" component={GuardianPlayerScreen} options={{ headerShown: false }} />
                <Stack.Screen name="PointZero" component={PointZeroScreen} options={{ headerShown: false }} />
                <Stack.Screen name="CleanSlate" component={CleanSlateScreen} options={{ headerShown: false }} />
                <Stack.Screen name="InnerFlame" component={InnerFlameScreen} options={{ headerShown: false }} />
                <Stack.Screen name="DailyRitual" component={DailyRitualScreen} options={{ headerShown: false }} />
                <Stack.Screen
                  name="Aeris"
                  component={AerisScreen}
                  listeners={{
                    transitionStart: (e) => {
                      // @ts-ignore
                      if (e?.data?.closing) return;
                      try {
                        (globalThis as any).__fog?.show?.();
                        (globalThis as any).__fog?.boost?.(0.08, 1200);
                        setTimeout(() => (globalThis as any).__fog?.hide?.(), 1200);
                      } catch {}
                    },
                    focus: () => {
                      try {
                        (globalThis as any).__fog?.show?.();
                        (globalThis as any).__fog?.boost?.(0.06, 900);
                        setTimeout(() => (globalThis as any).__fog?.hide?.(), 900);
                      } catch {}
                    },
                  }}
                  options={{
                    headerShown: false,
                    cardOverlayEnabled: true,
                    cardStyleInterpolator: veilLiftInterpolator,
                    transitionSpec: {
                      open:  { animation: 'timing', config: { duration: 900, easing: Easing.out(Easing.cubic) } },
                      close: { animation: 'timing', config: { duration: 600, easing: Easing.out(Easing.cubic) } },
                    },
                  }}
                />
                <Stack.Screen
                  name="Paywall"
                  component={PaywallScreen}
                  options={{ headerShown: false, presentation: 'modal' }}
                />
                <Stack.Screen
                  name="AccountCreate"
                  component={AccountCreateScreen}
                  options={{ headerShown: false, presentation: 'modal' }}
                />
              </Stack.Navigator>
              </MorningReturnHost>
              <FogTransitionOverlay
                visible={fogVisible}
                tint={'#5e3b7c'}
                onHidden={() => setFogVisible(false)}
                sealBoost={sealBoost}
              />
            </NavigationContainer>
            </LabOrbSession>
          </IntentionProvider>
        </BreathProvider>
      </SafeAreaProvider>
    </PostHogProvider>
  );
});

async function warmStaticAssets() {
  try {
    await Asset.loadAsync([
      require('./assets/images/orb-player-cover.png'),
    ]);
  } catch {}
}

async function preloadStartupAssets() {
  try {
    await preloadTracks();
    await Asset.fromModule(require('./assets/fx/fog.webp')).downloadAsync().catch(() => {});
  } catch {}
}

async function warmCdnHead() {
  try {
    await fetch('https://f005.backblazeb2.com/file/inner-audio/ping.txt', { method: 'HEAD' });
  } catch {}
}

async function warmAudioSmallSet() {
  // Stream-first policy: do not silently download/cache remote audio on app start.
  // Offline caching should be explicit (e.g., via a future “Download for offline” action).
  return;
}

// Conservative cleanup of stale audio cache to prevent bloat and speed IO
async function cleanAudioCache() {
  try {
    const AUDIO_EXTS = ['.m4a', '.aac', '.mp3', '.m4b', '.wav', '.ogg'];
    const MAX_BYTES = 300 * 1024 * 1024; // 300 MB safety cap
    const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
    const CLEANUP_KEY = 'inner.audioCache.lastCleanup.v1';
    const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
    const CACHE_DIR = `${FileSystem.cacheDirectory}inner_audio/`;
    const now = Date.now();
    const lastCleanup = Number(await AsyncStorage.getItem(CLEANUP_KEY)) || 0;
    if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;

    const cacheInfo = await FileSystem.getInfoAsync(CACHE_DIR);
    if (!cacheInfo.exists || !cacheInfo.isDirectory) {
      await AsyncStorage.setItem(CLEANUP_KEY, String(now));
      return;
    }
    const candidates: { uri: string; size: number; mtime: number }[] = [];

    // Helper to scan a directory shallowly and collect audio-like files
    const scanDir = async (dir: string) => {
      let names: string[] = [];
      try { names = await FileSystem.readDirectoryAsync(dir); } catch { return; }
      for (const name of names) {
        const uri = dir.endsWith('/') ? dir + name : dir + '/' + name;
        let info;
        try { info = await FileSystem.getInfoAsync(uri); } catch { continue; }
        if (!info || !info.exists) continue;
        if (info.isDirectory) continue;
        const lower = name.toLowerCase();
        if (AUDIO_EXTS.some(ext => lower.endsWith(ext))) {
          const mtime = (info.modificationTime ?? now / 1000) * 1000; // Expo returns seconds
          candidates.push({ uri, size: info.size ?? 0, mtime });
        }
      }
    };

    // Scan only the app-owned offline-audio cache.
    await scanDir(CACHE_DIR);

    if (!candidates.length) {
      await AsyncStorage.setItem(CLEANUP_KEY, String(now));
      return;
    }

    // 1) Purge by age
    const tooOld = candidates.filter(f => now - f.mtime > MAX_AGE_MS);
    for (const f of tooOld) {
      try { await FileSystem.deleteAsync(f.uri, { idempotent: true }); } catch {}
    }

    // 2) Enforce disk budget
    const remaining = candidates.filter(f => !(tooOld.some(t => t.uri === f.uri)));
    let total = remaining.reduce((sum, f) => sum + (f.size || 0), 0);
    if (total > MAX_BYTES) {
      // delete oldest first
      const byOldest = [...remaining].sort((a, b) => a.mtime - b.mtime);
      for (const f of byOldest) {
        if (total <= MAX_BYTES) break;
        try {
          await FileSystem.deleteAsync(f.uri, { idempotent: true });
          total -= f.size || 0;
        } catch {}
      }
    }
    await AsyncStorage.setItem(CLEANUP_KEY, String(now));
  } catch {
    // Swallow errors; cleanup is best-effort only
  }
}
