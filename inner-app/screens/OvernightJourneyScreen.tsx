import JourneyActions from '../components/JourneyActions';
import { NIGHT_DURATIONS as DURATIONS, loadSavedNights, removeNight, writeNight, type NightSettings, type SavedNight } from '../core/savedNights';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import ScreenTopFade, { TITLE_CONTENT_GAP, TOP_FADE_OVERLAP } from '../components/ScreenTopFade';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVideoPlayer, VideoView } from '../core/memorySafeVideo';
import {
  overnightJourney,
  compileOvernightProtocol,
  createAcceleratedOvernightProtocol,
  createNightSeed,
  createRecognitionOvernightProtocol,
  DEFAULT_PROCEDURAL_AUDIO_CONFIG,
  proceduralAudioEngine,
  ProceduralPlaybackSession,
  OVERNIGHT_WORLD_PROFILES,
} from '../core/audio';
import { getLucidSignalCuePlan, LucidSignalCuePlan } from '../core/lucidSignalLearning';
import {
  getRecognitionSignalId,
  getRecognitionSignalGainScale,
  MAX_RECOGNITION_SIGNAL_GAIN_SCALE,
  MIN_RECOGNITION_SIGNAL_GAIN_SCALE,
  recognitionSignalPlayback,
  recognitionSignalById,
  RECOGNITION_SIGNALS,
  RecognitionSignalId,
  setRecognitionSignalId,
  setRecognitionSignalGainScale,
} from '../core/recognitionSignals';
import { Typography } from '../core/typography';
import { INNER_LAB_BUILD } from '../core/innerLab';
import { loadBedsideMotion, summarizeBedsideMotion } from '../core/bedsideMotion';
import { trackOvernightConfigured } from '../core/journeyAnalytics';
import { attachNightPlanToJourneyMemory, createMorningReturnTestSession, interruptedBeforeRelaunchLabel, loadJourneyMemory, type JourneyMemorySession } from '../core/journeyMemory';
import { changedFields, createNightPlan, type NightPlanConfiguration, type NightPlanSource } from '../core/nightPlans';
import { buildGenerationNotes } from '../core/generationLevers';
import { withPreparationFocus } from '../core/audio/preparationFocus';
import { withPreparationVoice } from '../core/audio/voiceGuidance';
import { cachedVoicePlan, prefetchVoicePack, type VoicePackProgress } from '../core/audio/voiceClips';
import { getVoiceGuidanceEnabled, setVoiceGuidanceEnabled } from '../core/voiceGuidancePrefs';
import { createNightRecipeV2, nightRecipeCueSummary } from '../core/nightRecipes';
import { RECOGNITION_ONLY_CUE_FADE_IN_MS, RECOGNITION_ONLY_SIGNAL_GAIN_CAP } from '../core/overnightMode';
import type { NightRecipeRecognitionIntention } from '../core/nightRecipes';
import { experimentContextForPractice, loadCurrentPracticeExperiment } from '../core/practiceExperiments';
import { loadSelectedRecommendation, recommendationForPracticeContext } from '../core/recommendationMemory';
import type { AdaptiveNightProposal } from '../core/adaptiveNight';
import {
  activeRecurringSignalFocus,
  loadRecurringSignalFocus,
  recurringSignalObservation,
  recurringSignalPrompt,
  type RecurringSignalFocus,
} from '../core/recurringDreamSignals';
import { loadNightRecords } from '../core/nightRecords';
import { derivePracticeState, type PracticeStateV1 } from '../core/practiceState';
import { openPaywall } from '../src/core/subscriptions/paywallController';
import { resolveMembership, type MembershipStatus } from '../src/core/subscriptions/membership';
import LabEntitlementSwitch from '../components/LabEntitlementSwitch';
import { checkStartAccess, isPremiumOvernightEnvironment } from '../src/core/subscriptions/playbackPolicy';

type OvernightEnvironment = NightSettings['environment'];
type OvernightFeel = 'gentle' | 'deep' | 'immersive';

const ENVIRONMENTS: Array<{ id: OvernightEnvironment; label: string }> =
  OVERNIGHT_WORLD_PROFILES.map(({ id, label }) => ({ id, label }));
const FEELS: Array<{ id: OvernightFeel; label: string }> = [
  { id: 'gentle', label: 'Gentle' },
  { id: 'deep', label: 'Deep' },
  { id: 'immersive', label: 'Immersive' },
];

function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining ? `${hours}h ${remaining}m` : `${hours}h`;
}

function clockLabel(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.round(milliseconds / 1_000));
  const hours = Math.floor(totalSeconds / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function signalLevelLabel(value: number): string {
  if (value <= 0.7) return 'Gentle';
  if (value <= 0.85) return 'Soft';
  if (value <= 1) return 'Balanced';
  if (value <= 1.1) return 'Clear';
  return 'Present';
}

function roundedSignalLevel(value: number): number {
  return Math.round(value * 20) / 20;
}

/** What the voice pack is doing, in a line the practitioner can act on. */
function voicePackStatusLine(progress: VoicePackProgress | null): string {
  if (!progress || progress.phase === 'checking') return 'Checking the voice pack…';
  if (progress.phase === 'unreachable') return 'Could not reach the voice pack, so tonight is text only';
  if (progress.phase === 'empty') return 'The voice pack is not published yet, so tonight is text only';
  if (progress.phase === 'ready') return `Voice ready · ${progress.done} of ${progress.total} clips on this phone`;
  const failure = progress.failed ? ` · ${progress.failed} failed${progress.lastFailure ? ` (${progress.lastFailure})` : ''}` : '';
  return progress.done >= progress.total
    ? `Voice ready${failure}`
    : `Getting the voice pack · ${progress.done} of ${progress.total}${failure}`;
}

function recognitionIntentionForFocus(
  focus: RecurringSignalFocus | null,
): NightRecipeRecognitionIntention | undefined {
  if (!focus) return undefined;
  return {
    type: 'recurring_dream_sign',
    sign: focus.sign,
    selectedAt: focus.setAt,
    evidence: {
      appearances: focus.count,
      rememberedDreams: focus.rememberedDreams,
    },
    ...(focus.completedPractice ? { completedPractice: focus.completedPractice } : {}),
  };
}

function eventLabel(event: JourneyMemorySession['events'][number]): string {
  if (event.type === 'stage_changed') return `Entered ${event.stageId ?? 'stage'}`;
  if (event.type === 'cue_played') return `Signal · ${event.cueId ?? 'cue'}`;
  if (event.type === 'recognition_signal_selected') return `Selected signal · ${event.signalId ?? 'unknown'}`;
  if (event.type === 'recognition_signal_fired') {
    const drift = event.driftMs === undefined ? '' : ` · drift ${Math.round(event.driftMs)}ms`;
    return `Native signal fired · ${event.signalId ?? 'unknown'}${drift}`;
  }
  if (event.type === 'previous_session_interrupted_unexpectedly') return interruptedBeforeRelaunchLabel(event);
  if (event.type === 'voice_clips_planned') return `Voice guidance planned${event.message ? ` · ${event.message}` : ''}`;
  if (event.type === 'voice_clips_loaded') return `Voice clips loaded${event.message ? ` · ${event.message}` : ''}`;
  if (event.type === 'voice_clip_started') return `Voice guidance · ${event.cueId ?? 'clip'}`;
  if (event.type === 'voice_clip_missing') return `Voice guidance unavailable${event.cueId ? ` · ${event.cueId}` : ''}${event.reason ? ` · ${event.reason}` : ''}${event.message ? ` · ${event.message}` : ''}`;
  if (event.type === 'recognition_signal_held') return `Native signal held until playback settled · ${event.cueId ?? 'cue'}`;
  if (event.type === 'seeked') return `Scrubbed from ${clockLabel(event.fromPositionMs ?? 0)}`;
  if (event.type === 'app_state_changed') return `App state · ${event.appState ?? event.reason ?? 'changed'}`;
  if (event.type === 'playback_paused') return `Playback paused${event.reason ? ` · ${event.reason}` : ''}`;
  if (event.type === 'playback_resumed') return `Playback resumed${event.reason ? ` · ${event.reason}` : ''}`;
  if (event.type === 'playback_stopped') return `Playback stopped${event.reason ? ` · ${event.reason}` : ''}`;
  if (event.type === 'start_step') return `Start · ${event.reason ?? 'step'}${event.message ? ` · ${event.message}` : ''}`;
  if (event.type === 'start_stalled') return `Start stalled${event.reason ? ` · ${event.reason}` : ''}${event.message ? ` · ${event.message}` : ''}`;
  if (event.type === 'sleep_timer_fired') return `Sleep timer fired${event.message ? ` · ${event.message}` : ''}`;
  if (event.type === 'audio_route_changed') return `Audio route · ${event.route ?? 'changed'}${event.reason ? ` · ${event.reason}` : ''}`;
  if (event.type === 'interruption_began') return `Interruption began${event.reason ? ` · ${event.reason}` : ''}`;
  if (event.type === 'interruption_ended') return `Interruption ended${event.reason ? ` · ${event.reason}` : ''}`;
  if (event.type === 'user_stopped') return 'Stopped by user';
  if (event.type === 'recovered_interrupted') return `Recovered after interruption${event.message ? ` · ${event.message}` : ''}`;
  if (event.type === 'abandoned_interrupted') return `Abandoned after interruption${event.message ? ` · ${event.message}` : ''}`;
  if (event.type === 'os_terminated') return `Ended by the OS${event.message ? ` · ${event.message}` : ''}`;
  if (event.type === 'unknown') return `Ended, reason unknown${event.message ? ` · ${event.message}` : ''}`;
  if (event.type === 'completed') return 'Journey completed';
  if (event.type === 'error') return `Error${event.message || event.reason ? ` · ${event.message ?? event.reason}` : ''}`;
  return 'Journey started';
}

export default function OvernightJourneyScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const adaptiveProposal = route.params?.adaptiveProposal as AdaptiveNightProposal | undefined;
  const suggestedConfiguration = route.params?.suggestedConfiguration as NightPlanConfiguration | undefined;
  const suggestedDuration = suggestedConfiguration?.durationMinutes as (typeof DURATIONS)[number] | undefined;
  const [durationMinutes, setDurationMinutes] = useState<(typeof DURATIONS)[number]>(
    suggestedDuration && DURATIONS.includes(suggestedDuration) ? suggestedDuration : 450,
  );
  const suggestedEnvironment = adaptiveProposal?.proposedConfiguration.environment
    ?? suggestedConfiguration?.environment
    ?? route.params?.suggestedEnvironment;
  const initialEnvironment = ENVIRONMENTS.some(item => item.id === suggestedEnvironment)
    ? suggestedEnvironment as OvernightEnvironment
    : 'ocean';
  const [environment, setEnvironment] = useState<OvernightEnvironment>(initialEnvironment);
  const environmentRef = useRef(environment);
  environmentRef.current = environment;
  const isExperimentNight = !!route.params?.experimentId;
  const [membership, setMembership] = useState<MembershipStatus>('unknown');
  const [environmentNotice, setEnvironmentNotice] = useState<string | null>(null);
  const environmentLabel = (id: string) => ENVIRONMENTS.find(item => item.id === id)?.label ?? id;

  // Resolve membership whenever this screen gains focus, including after the paywall.
  // An experiment night is never silently swapped, because that would change its results.
  useFocusEffect(useCallback(() => {
    let active = true;
    void resolveMembership().then(status => {
      if (!active) return;
      setMembership(status);
      const current = environmentRef.current;
      if (status === 'member' || status === 'unknown' || !isPremiumOvernightEnvironment(current)) {
        if (status === 'member') setEnvironmentNotice(null);
        return;
      }
      if (isExperimentNight) {
        setEnvironmentNotice(`This night belongs to an Ocean and Temple comparison. ${environmentLabel(current)} needs Inner: Deeper, so Inner has not started it.`);
        return;
      }
      setEnvironment('ocean');
      setEnvironmentNotice(`${environmentLabel(current)} is part of Inner: Deeper, so Ocean is selected.`);
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExperimentNight]));

  // Inner Lab only: after the entitlement switch changes, read the membership again and apply it as a focus would.
  const applyLabEntitlement = async () => {
    const status = await resolveMembership();
    setMembership(status);
    const current = environmentRef.current;
    if (status === 'member') {
      setEnvironmentNotice(null);
    } else if (status !== 'unknown' && isPremiumOvernightEnvironment(current) && !isExperimentNight) {
      setEnvironment('ocean');
      setEnvironmentNotice(`${environmentLabel(current)} is part of Inner: Deeper, so Ocean is selected.`);
    }
  };

  const selectEnvironment = async (id: OvernightEnvironment) => {
    if (!isPremiumOvernightEnvironment(id)) {
      setEnvironment(id);
      setEnvironmentNotice(null);
      return;
    }
    const status = await resolveMembership();
    setMembership(status);
    if (status === 'member') {
      setEnvironment(id);
      setEnvironmentNotice(null);
      return;
    }
    if (status === 'unknown') {
      Alert.alert('Membership not confirmed', 'Inner could not confirm your Inner: Deeper membership just now. Check your connection and try again.');
      return;
    }
    openPaywall(undefined, undefined, 'overnight');
  };
  const [feel, setFeel] = useState<OvernightFeel>(adaptiveProposal?.proposedConfiguration.feel ?? suggestedConfiguration?.feel ?? 'gentle');
  const [signalId, setSignalId] = useState<RecognitionSignalId>('ascending');
  const [cuePlan, setCuePlan] = useState<LucidSignalCuePlan>(
    adaptiveProposal?.proposedConfiguration.cuePlan
      ?? suggestedConfiguration?.cuePlan
      ?? (route.params?.suggestedCuePlan === 'gentle' ? 'gentle' : 'standard'),
  );
  const suggestedSignalGainScale = adaptiveProposal?.proposedConfiguration.signalGainScale
    ?? suggestedConfiguration?.signalGainScale;
  const [signalGainScale, setSignalGainScale] = useState(suggestedSignalGainScale ?? 1);
  const [previewingSignal, setPreviewingSignal] = useState(false);
  const [accelerated, setAccelerated] = useState(false);
  const [quietNight, setQuietNight] = useState(false);
  const [recognitionOnly, setRecognitionOnly] = useState(false);
  // The saved full-journey level, restored when Recognition Only is switched off.
  const fullJourneyGainRef = useRef<number | null>(null);
  const nightEnvironment: OvernightEnvironment | 'none' = recognitionOnly ? 'none' : environment;
  const nightMode = recognitionOnly ? 'recognition_only' as const : 'full' as const;
  const [voiceGuidance, setVoiceGuidance] = useState(true);
  const [nights, setNights] = useState<SavedNight[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [savingNotice, setSavingNotice] = useState('');
  useEffect(() => {
    if (!savingNotice) return;
    const timer = setTimeout(() => setSavingNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [savingNotice]);
  const [readyToSave, setReadyToSave] = useState(false);
  const selected = nights.find(n => n.id === selectedId);
  const manual = !isExperimentNight && !adaptiveProposal && !route.params?.recommendationId && !suggestedConfiguration
    && !route.params?.suggestedEnvironment && !route.params?.suggestedCuePlan;
  const settings: NightSettings = { durationMinutes, environment, feel, signalId, signalGainScale, cuePlan, recognitionOnly, quietNight, voiceGuidance };
  useEffect(() => {
    let active = true;
    if (manual) void loadSavedNights().then(list => { if (active) setNights(list); })
      .catch(() => { if (active) Alert.alert('Saved nights unavailable', 'You can still set up tonight manually.'); });
    return () => { active = false; };
  }, [manual]);
  const [voicePack, setVoicePack] = useState<VoicePackProgress | null>(null);
  const [recognitionFocus, setRecognitionFocus] = useState<RecurringSignalFocus | null>(null);
  const [practiceState, setPracticeState] = useState<PracticeStateV1 | null>(null);
  const [inspectorVisible, setInspectorVisible] = useState(false);
  const [latestMemory, setLatestMemory] = useState<JourneyMemorySession | null>(null);
  const [latestMotion, setLatestMotion] = useState<string | null>(null);
  const [planExplanation, setPlanExplanation] = useState<{ source: string; reason?: string }>({ source: 'SHAPED BY YOU' });
  const previewSessionRef = useRef(new ProceduralPlaybackSession(proceduralAudioEngine));
  const previewStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewRequestRef = useRef(0);
  const background = useVideoPlayer(require('../assets/videos/lucidscreen.mp4'), player => {
    player.loop = true; player.muted = true; player.audioMixingMode = 'mixWithOthers'; player.play();
  });

  useEffect(() => {
    let active = true;
    void (async () => {
      const [storedSignal, storedPlan, voice] = await Promise.all([getRecognitionSignalId(), getLucidSignalCuePlan(), getVoiceGuidanceEnabled()]);
      const initialSignal = (adaptiveProposal?.proposedConfiguration.signalId as RecognitionSignalId | undefined)
        ?? (suggestedConfiguration?.signalId as RecognitionSignalId | undefined)
        ?? storedSignal;
      const storedLevel = await getRecognitionSignalGainScale(initialSignal);
      if (!active) return;
      setVoiceGuidance(voice);
      setSignalId(initialSignal);
      setSignalGainScale(suggestedSignalGainScale ?? storedLevel);
      if (!adaptiveProposal?.proposedConfiguration.cuePlan && !suggestedConfiguration?.cuePlan && !route.params?.suggestedCuePlan) setCuePlan(storedPlan);
    })().catch(() => {}).finally(() => { if (active) setReadyToSave(true); });
    return () => { active = false; };
  }, [adaptiveProposal, route.params?.suggestedCuePlan, suggestedConfiguration, suggestedSignalGainScale]);

  useEffect(() => {
    let active = true;
    void Promise.all([loadRecurringSignalFocus(), loadNightRecords(), loadJourneyMemory()]).then(([focus, records, memory]) => {
      if (!active) return;
      setRecognitionFocus(activeRecurringSignalFocus(focus));
      setPracticeState(derivePracticeState(records, Date.now(), memory.sessions));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (route.params?.experimentId) {
        const experiment = await loadCurrentPracticeExperiment();
        if (active && experiment && experiment.id === route.params.experimentId) {
          setPlanExplanation({ source: 'PERSONAL EXPERIMENT', reason: experiment.question });
          return;
        }
      }
      if (adaptiveProposal) {
        if (active) setPlanExplanation({ source: "INNER'S ADAPTIVE PLAN", reason: adaptiveProposal.reason });
        return;
      }
      if (route.params?.recommendationId) {
        const recommendation = await loadSelectedRecommendation();
        if (active && recommendation && recommendation.id === route.params.recommendationId) {
          setPlanExplanation({ source: 'INNER RECOMMENDATION', reason: recommendation.reason });
          return;
        }
      }
      if (active) setPlanExplanation({ source: 'SHAPED BY YOU' });
    })();
    return () => { active = false; };
  }, [adaptiveProposal, route.params?.experimentId, route.params?.recommendationId]);

  // Spoken preparation: on by default, off for Quiet Night (speech on a speaker carries) and for accelerated tests.
  const voiceWillPlay = voiceGuidance && !quietNight && !(accelerated && INNER_LAB_BUILD);
  useEffect(() => {
    // Keep the whole voice pack on the device, whatever the sign, so asking for a file never reveals it
    // and a poor connection later cannot cost the voice.
    if (!voiceWillPlay) return undefined;
    let active = true;
    void prefetchVoicePack(undefined, progress => { if (active) setVoicePack(progress); }).catch(() => {});
    return () => { active = false; };
  }, [voiceWillPlay]);

  const previewRecipe = useMemo(() => createNightRecipeV2({
    durationMinutes,
    environment: nightEnvironment,
    mode: nightMode,
    feel,
    signalId,
    cuePlan,
    signalGainScale,
    recognitionIntention: recognitionIntentionForFocus(recognitionFocus),
    learningObjective: practiceState ? {
      id: practiceState.objective.id,
      title: practiceState.objective.title,
      rulesVersion: practiceState.rulesVersion,
      derivedAt: practiceState.derivedAt,
    } : undefined,
    seed: 1,
    createdAt: 0,
  }), [cuePlan, durationMinutes, feel, nightEnvironment, nightMode, practiceState, recognitionFocus, signalGainScale, signalId]);
  const compiled = useMemo(() => {
    const realProtocol = createRecognitionOvernightProtocol({
      sleepDurationMinutes: durationMinutes,
      environment: nightEnvironment,
      mode: nightMode,
      signalId,
      cuePlan,
      feel,
      recognitionWindows: previewRecipe.recognition.windows,
    });
    return compileOvernightProtocol(
      accelerated && INNER_LAB_BUILD ? createAcceleratedOvernightProtocol(realProtocol) : realProtocol,
      DEFAULT_PROCEDURAL_AUDIO_CONFIG,
    );
  }, [accelerated, cuePlan, durationMinutes, feel, nightEnvironment, nightMode, previewRecipe, signalId]);
  const recognitionWindows = previewRecipe.recognition.windows.length;

  const stopSignalPreview = useCallback(async () => {
    previewRequestRef.current += 1;
    if (previewStopTimerRef.current) clearTimeout(previewStopTimerRef.current);
    previewStopTimerRef.current = null;
    await previewSessionRef.current.stop().catch(() => {});
    setPreviewingSignal(false);
  }, []);

  const previewSignal = useCallback(async (previewSignalId = signalId, previewGainScale = signalGainScale) => {
    const request = previewRequestRef.current + 1;
    previewRequestRef.current = request;
    if (previewStopTimerRef.current) clearTimeout(previewStopTimerRef.current);
    previewStopTimerRef.current = null;
    try {
      const playback = await recognitionSignalPlayback(previewSignalId);
      if (request !== previewRequestRef.current) return;
      await previewSessionRef.current.stop().catch(() => {});
      await previewSessionRef.current.start({
        ...DEFAULT_PROCEDURAL_AUDIO_CONFIG,
        toneGain: 0,
        binauralGain: 0,
        noiseColor: null,
        noiseGain: 0,
        environment: 'none',
        environmentGain: 0,
        templeGain: 0,
        masterGain: 0.35,
      }, 'Signal Preview');
      if (request !== previewRequestRef.current) return;
      await previewSessionRef.current.setRecognitionSignal(
        playback.signalId,
        playback.uri,
        playback.gain * previewGainScale,
      );
      // The same fade a Recognition Only night applies to every signal; a full journey previews unchanged.
      await previewSessionRef.current.triggerCue(recognitionOnly ? RECOGNITION_ONLY_CUE_FADE_IN_MS : undefined);
      setPreviewingSignal(true);
      previewStopTimerRef.current = setTimeout(() => {
        if (request === previewRequestRef.current) void stopSignalPreview();
      }, recognitionSignalById(previewSignalId).durationMs + 800);
    } catch {
      if (request !== previewRequestRef.current) return;
      setPreviewingSignal(false);
      Alert.alert('Preview unavailable', 'The signal preview did not begin. Try again in a moment.');
    }
  }, [recognitionOnly, signalGainScale, signalId, stopSignalPreview]);

  useEffect(() => () => {
    previewRequestRef.current += 1;
    if (previewStopTimerRef.current) clearTimeout(previewStopTimerRef.current);
    void previewSessionRef.current.stop().catch(() => {});
  }, []);

  const chooseSignal = async (nextSignalId: RecognitionSignalId) => {
    const fullLevel = await getRecognitionSignalGainScale(nextSignalId);
    const savedLevel = recognitionOnly ? Math.min(fullLevel, RECOGNITION_ONLY_SIGNAL_GAIN_CAP) : fullLevel;
    if (recognitionOnly) fullJourneyGainRef.current = fullLevel;
    setSignalId(nextSignalId);
    setSignalGainScale(savedLevel);
    await setRecognitionSignalId(nextSignalId);
    void previewSignal(nextSignalId, savedLevel);
  };

  const finishSignalLevelChange = async (value: number) => {
    const nextLevel = roundedSignalLevel(value);
    setSignalGainScale(nextLevel);
    // A Recognition Only level is local to tonight; the saved full-journey level stays as the user set it.
    if (!recognitionOnly) await setRecognitionSignalGainScale(signalId, nextLevel);
    void previewSignal(signalId, nextLevel);
  };

  const toggleRecognitionOnly = () => {
    if (!recognitionOnly) {
      fullJourneyGainRef.current = signalGainScale;
      setSignalGainScale(Math.min(signalGainScale, RECOGNITION_ONLY_SIGNAL_GAIN_CAP));
    } else if (fullJourneyGainRef.current !== null) {
      setSignalGainScale(fullJourneyGainRef.current);
    }
    setRecognitionOnly(!recognitionOnly);
  };

  const loadNight = async (night: SavedNight) => {
    const s = night.settings;
    if (!s.recognitionOnly) {
      const access = await checkStartAccess({ kind: 'overnight_new', environment: s.environment });
      if (!access.allowed) {
        if (access.reason === 'membership_required') openPaywall(undefined, undefined, access.trigger);
        else Alert.alert('Membership not confirmed', 'Please try again.');
        return;
      }
    }
    const full = s.recognitionOnly ? await getRecognitionSignalGainScale(s.signalId) : null;
    await stopSignalPreview();
    if (!navigation.isFocused()) return;
    fullJourneyGainRef.current = full;
    setEnvironment(s.recognitionOnly ? 'ocean' : s.environment);
    setEnvironmentNotice(null);
    setFeel(s.feel);
    setDurationMinutes(s.durationMinutes);
    setSignalId(s.signalId);
    setSignalGainScale(s.recognitionOnly ? Math.min(s.signalGainScale, RECOGNITION_ONLY_SIGNAL_GAIN_CAP) : s.signalGainScale);
    setCuePlan(s.cuePlan);
    setQuietNight(s.quietNight);
    setRecognitionOnly(s.recognitionOnly);
    setVoiceGuidance(s.voiceGuidance);
    setAccelerated(false);
    setSavingNotice('');
    setSelectedId(night.id);
    setExpanded(false);
  };

  const saveNight = async (name: string, id?: string) => {
    const list = await writeNight(name, settings, id);
    setNights(list);
    setSelectedId(list[0].id);
    setSavingNotice(id ? 'Night updated' : 'Saved to Saved Nights');
  };

  const begin = async () => {
    try {
      const access = await checkStartAccess({ kind: 'overnight_new', environment: nightEnvironment });
      if (!access.allowed) {
        if (access.reason === 'membership_required') {
          openPaywall(undefined, undefined, access.trigger);
        } else {
          Alert.alert('Membership not confirmed', 'Inner could not confirm your Inner: Deeper membership just now. Check your connection and try again.');
        }
        return;
      }
      await stopSignalPreview();
      await setRecognitionSignalId(signalId);
      if (!recognitionOnly) await setRecognitionSignalGainScale(signalId, signalGainScale);
      const plannedAt = Date.now();
      const seed = createNightSeed();
      const recipe = createNightRecipeV2({
        durationMinutes,
        environment: nightEnvironment,
        mode: nightMode,
        feel,
        signalId,
        cuePlan,
        signalGainScale,
        recognitionIntention: recognitionIntentionForFocus(recognitionFocus),
        learningObjective: practiceState ? {
          id: practiceState.objective.id,
          title: practiceState.objective.title,
          rulesVersion: practiceState.rulesVersion,
          derivedAt: practiceState.derivedAt,
        } : undefined,
        seed,
        createdAt: plannedAt,
      });
      const protocol = createRecognitionOvernightProtocol({
        sleepDurationMinutes: recipe.durationMinutes,
        environment: recipe.environment,
        mode: nightMode,
        signalId: recipe.recognition.signalId,
        cuePlan: recipe.recognition.cuePlan,
        feel: recipe.feel,
        recognitionWindows: recipe.recognition.windows,
      });
      const compiledNight = compileOvernightProtocol(
        accelerated && INNER_LAB_BUILD ? createAcceleratedOvernightProtocol(protocol) : protocol,
        DEFAULT_PROCEDURAL_AUDIO_CONFIG,
      );
      const experiment = route.params?.experimentId
        ? await experimentContextForPractice(environment, plannedAt)
        : undefined;
      const selectedRecommendation = route.params?.recommendationId
        ? recommendationForPracticeContext(await loadSelectedRecommendation(), plannedAt)
        : undefined;
      const recommendation = selectedRecommendation?.id === route.params?.recommendationId
        ? selectedRecommendation
        : undefined;
      const source: NightPlanSource = experiment
        ? 'experiment'
        : adaptiveProposal
          ? 'adaptive_rule'
        : recommendation
          ? 'recommendation'
          : 'manual';
      const proposedConfiguration = {
        ...(adaptiveProposal?.proposedConfiguration ?? {}),
        ...(suggestedConfiguration ?? {}),
        ...(route.params?.suggestedEnvironment ? { environment: route.params.suggestedEnvironment as string } : {}),
        ...(route.params?.suggestedCuePlan ? { cuePlan: route.params.suggestedCuePlan as LucidSignalCuePlan } : {}),
      };
      // Chosen from what is already on the device, so a poor connection cannot cost the night and the sign is never requested.
      const voicePlan = voiceWillPlay ? await cachedVoicePlan(recipe.recognition.intention?.sign) : null;
      const planReason = experiment?.question ?? adaptiveProposal?.reason ?? recommendation?.reason;
      const planConfiguration: NightPlanConfiguration = {
        durationMinutes,
        environment: nightEnvironment,
        ...(recognitionOnly ? { mode: nightMode } : {}),
        feel,
        signalId,
        cuePlan,
        recognitionWindowCount: recognitionWindows,
        signalGainScale,
      };
      const plan = await createNightPlan({
        source,
        reason: planReason,
        proposedConfiguration: Object.keys(proposedConfiguration).length ? proposedConfiguration : undefined,
        configuration: planConfiguration,
        experiment,
        recommendation,
        adaptiveRule: adaptiveProposal ? {
          id: adaptiveProposal.id,
          rule: adaptiveProposal.rule,
          title: adaptiveProposal.title,
        } : undefined,
        // The notes record why each lever took its value; they do not affect what plays.
        recipe: {
          ...recipe,
          generation: buildGenerationNotes({
            configuration: planConfiguration,
            planSource: source,
            planReason,
            proposedConfiguration: Object.keys(proposedConfiguration).length ? proposedConfiguration : undefined,
            userChanged: changedFields(Object.keys(proposedConfiguration).length ? proposedConfiguration : undefined, planConfiguration),
            recognitionIntention: recipe.recognition.intention,
            voiceDelivery: voicePlan ? 'voice' : 'text',
            voiceDeclined: !voiceGuidance,
            voiceUnavailable: voiceWillPlay && !voicePlan,
            voiceLines: voicePlan?.slug,
          }),
        },
        quietNight,
      });
      // The frozen recipe's sign names the waking preparation only; sleep audio is unchanged.
      const preparedJourney = withPreparationFocus(
        overnightJourney(nightEnvironment, feel, compiledNight, accelerated && INNER_LAB_BUILD, seed),
        recipe.recognition.intention?.sign,
      );
      trackOvernightConfigured({
        durationMinutes,
        recognitionWindows,
        voiceGuidance: !!voicePlan,
        planSource: source,
        accelerated: accelerated && INNER_LAB_BUILD,
        mode: nightMode,
      });
      navigation.navigate('LucidJourneyPlayer', {
        journey: voicePlan
          ? withPreparationVoice(preparedJourney, voicePlan)
          : voiceWillPlay ? { ...preparedJourney, voiceSkipped: 'pack_not_on_device' } : preparedJourney,
        nightPlanId: plan.id,
        playbackKind: 'overnight_new',
      });
    } catch {
      Alert.alert('Night not started', 'Inner could not preserve tonight’s plan. Please try again.');
    }
  };

  const openMemoryInspector = async () => {
    const memory = await loadJourneyMemory();
    const latest = memory.sessions[0] ?? null;
    setLatestMemory(latest);
    const motion = latest ? (await loadBedsideMotion()).find(record => record.sessionId === latest.id) : undefined;
    if (!motion) {
      setLatestMotion('No bedside motion recorded for this journey');
    } else {
      const summary = summarizeBedsideMotion(motion);
      setLatestMotion(`${summary.minutesWithReadings} of ${summary.minutesRecorded} minutes had readings · average ${summary.meanOfMeans} mg · peak ${summary.peak} mg`);
    }
    setInspectorVisible(true);
  };

  const openMorningReturnTest = async () => {
    const createdAt = Date.now();
    const seed = createNightSeed();
    const recognitionIntention = recognitionIntentionForFocus(recognitionFocus) ?? {
      type: 'recurring_dream_sign' as const,
      sign: 'Water',
      selectedAt: createdAt,
      evidence: { appearances: 3, rememberedDreams: 5 },
    };
    const recipe = createNightRecipeV2({
      durationMinutes,
      environment,
      feel,
      signalId,
      cuePlan,
      signalGainScale,
      recognitionIntention,
      seed,
      createdAt,
    });
    const plan = await createNightPlan({
      source: 'manual',
      configuration: {
        durationMinutes,
        environment,
        feel,
        signalId,
        cuePlan,
        recognitionWindowCount: recipe.recognition.windows.length,
        signalGainScale,
      },
      recipe,
    });
    const session = await createMorningReturnTestSession({
      ...DEFAULT_PROCEDURAL_AUDIO_CONFIG,
      environment: 'forest',
      environmentGain: 0.12,
    });
    await attachNightPlanToJourneyMemory(session.id, plan.id);
    navigation.goBack();
  };

  const choiceGroup = <T extends string | number>(
    label: string,
    values: Array<{ id: T; label: string }>,
    selected: T,
    select: (value: T) => void,
  ) => (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices}>
        {values.map(value => {
          const active = value.id === selected;
          return (
            <Pressable key={String(value.id)} onPress={() => select(value.id)} style={[styles.choice, active && styles.choiceSelected]} accessibilityRole="button" accessibilityState={{ selected: active }}>
              <Text style={[styles.choiceText, active && styles.choiceTextSelected]}>{value.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  // The title block is two lines, about 82 tall, starting at 126 (plus the Android offset).
  const overnightTitleBottom = insets.top + 126 + 82 + (Platform.OS === 'android' ? 30 : 0);
  const overnightTop = overnightTitleBottom + TITLE_CONTENT_GAP;
  // The title band: starts just above the title, and the list is cut off at its bottom so scrolled items disappear
  // behind it instead of showing over the video above.
  const overnightTitleTop = insets.top + 126 + (Platform.OS === 'android' ? 30 : 0);
  const overnightBandBottom = overnightTitleBottom + 6;
  const overnightListClipTop = Math.min(overnightBandBottom, overnightTop);

  return (
    <View style={styles.root}>
      <VideoView player={background} contentFit="cover" style={StyleSheet.absoluteFill} nativeControls={false} allowsFullscreen={false} allowsPictureInPicture={false} />
      <View style={styles.veil} pointerEvents="none" />
      <View
        pointerEvents="none"
        style={[styles.fixedHeader, { top: insets.top + 126 }, Platform.OS === 'android' && styles.androidFixedHeader]}
      >
        <Text style={[Typography.display, styles.title]}>Overnight Journey</Text>
        <Text style={[Typography.body, styles.subtitle]}>Tell Inner where you’d like to go.</Text>
      </View>
      <ScrollView style={{ marginTop: overnightListClipTop, overflow: 'hidden' }} contentContainerStyle={[styles.content, { paddingTop: overnightTop - overnightListClipTop, paddingBottom: insets.bottom + 34 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.intention}>
          <Text style={styles.label}>WHAT ARE YOU SEEKING TONIGHT?</Text>
          <Text style={[Typography.display, styles.intentionValue]}>Become Lucid</Text>
        </View>

        {manual && readyToSave && nights.length > 0 && (
          <View style={styles.testMode}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
              onPress={() => setExpanded(!expanded)} style={{ paddingVertical: 10 }}>
              <Text style={styles.testModeTitle}>SAVED NIGHTS · {nights.length}  {expanded ? '⌃' : '⌄'}</Text>
              {!!selected && <Text style={styles.testModeCopy}>Loaded · {selected.title}</Text>}
            </Pressable>
            {expanded && nights.map(n => (
              <View key={n.id} style={{ width: '100%', flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}>
                <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={'Load ' + n.title}
                  onPress={() => void loadNight(n).catch(() => Alert.alert('Could not load night', 'Please try again.'))}>
                  <Text style={styles.readyLine}>{n.title}</Text>
                  <Text style={styles.testModeCopy}>
                    {n.settings.recognitionOnly ? 'Recognition Only' : environmentLabel(n.settings.environment)} · {durationLabel(n.settings.durationMinutes)} · {recognitionSignalById(n.settings.signalId).name}
                  </Text>
                </Pressable>
                <JourneyActions title={n.title}
                  onSave={async name => setNights(await writeNight(name, n.settings, n.id))}
                  onDuplicate={async name => setNights(await writeNight(name, n.settings))}
                  onRemove={async () => {
                    setNights(await removeNight(n.id));
                    if (selectedId === n.id) {
                      setSelectedId(undefined);
                      setSavingNotice('');
                    }
                  }} />
              </View>
            ))}
          </View>
        )}

        {recognitionFocus && (
          <View style={styles.recognitionFocusCard}>
            <Text style={styles.label}>TONIGHT'S RECOGNITION FOCUS</Text>
            <Text style={[Typography.display, styles.recognitionFocusTitle]}>{recognitionFocus.sign}</Text>
            <Text style={styles.recognitionFocusObservation}>{recurringSignalObservation(recognitionFocus)}</Text>
            <Text style={styles.recognitionFocusPrompt}>{recurringSignalPrompt(recognitionFocus.sign)}</Text>
            {recognitionFocus.completedPractice && (
              <Text style={styles.recognitionFocusPractice}>
                {recognitionFocus.completedPractice.signalId === signalId
                  ? `Practice completed with ${recognitionSignalById(signalId).name}`
                  : `Practiced with ${recognitionSignalById(recognitionFocus.completedPractice.signalId).name} · tonight uses ${recognitionSignalById(signalId).name}`}
              </Text>
            )}
            <Pressable
              onPress={() => setRecognitionFocus(null)}
              accessibilityRole="button"
              accessibilityLabel={`Do not use ${recognitionFocus.sign} as tonight's recognition focus`}
              style={styles.recognitionFocusRemove}
            >
              <Text style={styles.recognitionFocusRemoveText}>NOT TONIGHT</Text>
            </Pressable>
          </View>
        )}

        <Pressable
          onPress={toggleRecognitionOnly}
          style={[styles.testMode, recognitionOnly && styles.testModeSelected]}
          accessibilityRole="switch"
          accessibilityState={{ checked: recognitionOnly }}
        >
          <Text style={styles.testModeTitle}>RECOGNITION ONLY</Text>
          <Text style={styles.testModeCopy}>
            {recognitionOnly
              ? 'ON · No background sound. Only your signal, at the planned times'
              : 'OFF · Turn on to hear only your signal, with silence between'}
          </Text>
        </Pressable>

        {!recognitionOnly && choiceGroup(
          'WHERE WOULD YOU LIKE TO GO?',
          ENVIRONMENTS.map(item => ({
            id: item.id,
            label: isPremiumOvernightEnvironment(item.id) && membership !== 'member'
              ? `${item.label} · Inner: Deeper`
              : item.label,
          })),
          environment,
          selectEnvironment,
        )}
        {!recognitionOnly && environmentNotice ? <Text style={styles.environmentNotice}>{environmentNotice}</Text> : null}
        {choiceGroup('HOW LONG WILL YOU BE AWAY?', DURATIONS.map(id => ({ id, label: durationLabel(id) })), durationMinutes, setDurationMinutes)}
        {!recognitionOnly && choiceGroup('HOW SHOULD IT FEEL?', FEELS, feel, setFeel)}
        {choiceGroup('YOUR SIGNAL', RECOGNITION_SIGNALS.map(signal => ({ id: signal.id, label: signal.name })), signalId, value => { void chooseSignal(value); })}
        <View style={styles.signalLevelCard}>
          <View style={styles.signalLevelHeading}>
            <Text style={styles.label}>SIGNAL VOLUME</Text>
            <Text style={styles.signalLevelValue}>{signalLevelLabel(signalGainScale).toUpperCase()}</Text>
          </View>
          <Slider
            style={styles.signalLevelSlider}
            minimumValue={MIN_RECOGNITION_SIGNAL_GAIN_SCALE}
            maximumValue={MAX_RECOGNITION_SIGNAL_GAIN_SCALE}
            step={0.05}
            value={signalGainScale}
            onValueChange={value => setSignalGainScale(roundedSignalLevel(value))}
            onSlidingComplete={value => { void finishSignalLevelChange(value); }}
            minimumTrackTintColor="rgba(205,194,255,0.76)"
            maximumTrackTintColor="rgba(205,194,255,0.18)"
            thumbTintColor="#D8CDF8"
            accessibilityLabel="Signal volume"
          />
          <View style={styles.signalLevelRange}>
            <Text style={styles.signalLevelRangeText}>GENTLE</Text>
            <Text style={styles.signalLevelRangeText}>BALANCED</Text>
            <Text style={styles.signalLevelRangeText}>PRESENT</Text>
          </View>
          <Pressable
            onPress={() => { void previewSignal(); }}
            disabled={previewingSignal}
            accessibilityRole="button"
            accessibilityLabel="Preview recognition signal at selected volume"
            style={({ pressed }) => [styles.previewSignalButton, pressed && styles.previewSignalButtonPressed]}
          >
            <Text style={styles.previewSignalText}>{previewingSignal ? 'PLAYING SIGNAL…' : 'PREVIEW SIGNAL'}</Text>
          </Pressable>
          <Text style={styles.signalLevelNote}>Slide and release to hear this level. Your device media volume also affects what you hear.</Text>
          {suggestedSignalGainScale !== undefined && !recognitionOnly && (
            <Text style={styles.signalLevelSuggestion}>Inner suggested {signalLevelLabel(suggestedSignalGainScale).toLowerCase()} from your comparable nights.</Text>
          )}
        </View>

        <Pressable
          onPress={() => setQuietNight(value => !value)}
          style={[styles.testMode, quietNight && styles.testModeSelected]}
          accessibilityRole="switch"
          accessibilityState={{ checked: quietNight }}
        >
          <Text style={styles.testModeTitle}>QUIET NIGHT</Text>
          <Text style={styles.testModeCopy}>
            {quietNight
              ? 'ON · Playing low, so Inner will not learn signal levels from tonight'
              : 'OFF · Turn on if you are playing this quietly, such as beside someone sleeping'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            const next = !voiceGuidance;
            setVoiceGuidance(next);
            void setVoiceGuidanceEnabled(next);
          }}
          style={[styles.testMode, voiceWillPlay && styles.testModeSelected]}
          accessibilityRole="switch"
          accessibilityState={{ checked: voiceGuidance }}
        >
          <Text style={styles.testModeTitle}>VOICE GUIDANCE</Text>
          <Text style={styles.testModeCopy}>
            {voiceGuidance
              ? quietNight
                ? 'ON · Skipped tonight because this is a Quiet Night'
                : accelerated && INNER_LAB_BUILD
                  ? 'ON · Skipped for the accelerated test'
                  : `ON · ${voicePackStatusLine(voicePack)}`
              : 'OFF · The preparation is shown as text only'}
          </Text>
        </Pressable>

        <View style={styles.readyCard}>
          <Text style={styles.readyEyebrow}>YOUR NIGHT</Text>
          <Text style={styles.readySource}>{planExplanation.source}</Text>
          <Text style={[Typography.display, styles.readyTitle]}>{recognitionOnly ? 'Recognition Only' : `Recognition · ${environment.charAt(0).toUpperCase()}${environment.slice(1)}`}</Text>
          <Text style={styles.readyLine}>{durationLabel(durationMinutes)} · {recognitionWindows} later recognition windows</Text>
          <Text style={styles.readySchedule}>Signals near {nightRecipeCueSummary(previewRecipe)}</Text>
          <Text style={styles.readyLine}>{recognitionOnly ? recognitionSignalById(signalId).name : `${recognitionSignalById(signalId).name} · ${feel}`}</Text>
          {recognitionFocus && <Text style={styles.readyLine}>Recognition focus · {recognitionFocus.sign}</Text>}
          {recognitionFocus && <Text style={styles.readyLine}>Preparation names it · sleep audio unchanged</Text>}
          {practiceState && <Text style={styles.readyLine}>Learning objective · {practiceState.objective.title}</Text>}
          {quietNight && <Text style={styles.readyLine}>Quiet night · not used for signal-level learning</Text>}
          <Text style={styles.readyLine}>Signal volume · {signalLevelLabel(signalGainScale)}</Text>
          <Text style={styles.readyCopy}>
            {recognitionOnly
              ? 'Your journey begins with a seven-minute waking preparation, then stays silent through descent and sleep. Only your signal sounds, at the planned times.'
              : 'Your journey begins with a seven-minute waking preparation, then continues quietly through descent, protected sleep, recognition windows, and return.'}
          </Text>
          {!!planExplanation.reason && <Text style={styles.readyReason}>{planExplanation.reason}</Text>}
          <Text style={styles.readyReview}>You can change any setting. Inner records the plan you begin.</Text>
        </View>

        {INNER_LAB_BUILD ? (
          <View style={styles.developmentTools}>
            <LabEntitlementSwitch onChange={() => { void applyLabEntitlement(); }} />
            <Pressable
              onPress={() => setAccelerated(value => !value)}
              style={[styles.testMode, accelerated && styles.testModeSelected]}
              accessibilityRole="switch"
              accessibilityState={{ checked: accelerated }}
            >
              <Text style={styles.testModeTitle}>ACCELERATED NIGHT TEST</Text>
              <Text style={styles.testModeCopy}>
                {accelerated ? `ON · Full lifecycle in ${durationLabel(Math.ceil(compiled.totalDurationMs / 60_000))}` : 'OFF · Development builds only'}
              </Text>
            </Pressable>
            <Pressable onPress={() => { void openMemoryInspector(); }} style={styles.inspectMemory} accessibilityRole="button">
              <Text style={styles.inspectMemoryText}>INSPECT LATEST JOURNEY MEMORY</Text>
            </Pressable>
            <Pressable onPress={() => { void openMorningReturnTest(); }} style={styles.inspectMemory} accessibilityRole="button">
              <Text style={styles.inspectMemoryText}>TEST MORNING RETURN</Text>
            </Pressable>
          </View>
        ) : null}

        {manual && readyToSave && !accelerated && <>
          {selected && <Pressable style={styles.previewSignalButton} accessibilityRole="button"
            onPress={() => Alert.alert('Update saved night?', selected.title, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Update', onPress: () => void saveNight(selected.title, selected.id).catch(() => Alert.alert('Could not update night')) },
            ])}>
            <Text style={styles.previewSignalText}>Update {selected.title}</Text>
          </Pressable>}
          <JourneyActions onSave={name => saveNight(name)} />
          {!!savingNotice && <Text accessibilityLiveRegion="polite" style={styles.readyLine}>{savingNotice}</Text>}
        </>}
        <Pressable onPress={() => { void begin(); }} style={styles.begin} accessibilityRole="button">
          <Text style={styles.beginText}>BEGIN JOURNEY</Text>
        </Pressable>
        <Pressable onPress={() => navigation.goBack()} style={styles.returnButton} accessibilityRole="button">
          <Text style={styles.returnText}>RETURN</Text>
        </Pressable>
      </ScrollView>
      <ScreenTopFade from={overnightTitleTop - 28} feather={28} solid={overnightBandBottom} end={overnightTop + TOP_FADE_OVERLAP} />
      {INNER_LAB_BUILD ? (
        <Modal visible={inspectorVisible} transparent animationType="fade" onRequestClose={() => setInspectorVisible(false)}>
          <View style={styles.inspectorBackdrop}>
            <View style={[styles.inspectorSheet, { paddingBottom: insets.bottom + 18 }]}>
              <View style={styles.inspectorHeader}>
                <View>
                  <Text style={styles.inspectorEyebrow}>DEVELOPMENT ONLY</Text>
                  <Text style={[Typography.display, styles.inspectorTitle]}>Journey Memory</Text>
                </View>
                <Pressable onPress={() => setInspectorVisible(false)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close Journey Memory">
                  <Text style={styles.inspectorClose}>CLOSE</Text>
                </Pressable>
              </View>
              {latestMemory ? (
                <ScrollView style={styles.inspectorScroll} showsVerticalScrollIndicator={false}>
                  <Text style={styles.inspectorJourney}>{latestMemory.title}</Text>
                  <Text style={styles.inspectorId}>{latestMemory.journeyId}</Text>
                  <View style={styles.inspectorSummary}>
                    <View style={styles.inspectorMetric}>
                      <Text style={styles.inspectorMetricLabel}>OUTCOME</Text>
                      <Text style={styles.inspectorMetricValue}>{latestMemory.outcome ?? 'active'}</Text>
                    </View>
                    <View style={styles.inspectorMetric}>
                      <Text style={styles.inspectorMetricLabel}>PLANNED</Text>
                      <Text style={styles.inspectorMetricValue}>{clockLabel(latestMemory.plannedDurationMs)}</Text>
                    </View>
                    <View style={styles.inspectorMetric}>
                      <Text style={styles.inspectorMetricLabel}>LISTENED</Text>
                      <Text style={styles.inspectorMetricValue}>{clockLabel(latestMemory.elapsedWallTimeMs ?? (Date.now() - latestMemory.startedAt))}</Text>
                    </View>
                  </View>
                  {latestMotion ? <Text style={styles.inspectorPolicy}>BEDSIDE MOTION · {latestMotion}</Text> : null}
                  <Text style={styles.inspectorPolicy}>END · {latestMemory.endReason ?? latestMemory.endPolicy}</Text>
                  <Text style={styles.inspectorEligibility}>
                    {latestMemory.journeyId.startsWith('dev-test-')
                      ? 'EXCLUDED FROM PERSONALIZATION · TEST SESSION'
                      : latestMemory.outcome === 'failed'
                        ? 'EXCLUDED FROM PERSONALIZATION · DIAGNOSTIC'
                        : 'ELIGIBLE FOR PERSONALIZATION'}
                  </Text>
                  <Text style={styles.inspectorEventsTitle}>EVENT TIMELINE · {latestMemory.events.length}</Text>
                  {latestMemory.events.map((event, index) => (
                    <View key={`${event.at}-${event.type}-${index}`} style={styles.inspectorEvent}>
                      <Text style={styles.inspectorEventTime}>{clockLabel(event.positionMs)}</Text>
                      <Text style={styles.inspectorEventText}>{eventLabel(event)}</Text>
                    </View>
                  ))}
                </ScrollView>
              ) : (
                <Text style={styles.inspectorEmpty}>No Journey Memory has been recorded yet.</Text>
              )}
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  environmentNotice: { marginTop: 8, marginHorizontal: 20, fontSize: 13, lineHeight: 19, color: '#CFC5F2' },
  root: { flex: 1, backgroundColor: '#02040B' },
  veil: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.61)' },
  content: { paddingHorizontal: 24 },
  fixedHeader: { position: 'absolute', left: 24, right: 24, zIndex: 3, alignItems: 'center' },
  androidFixedHeader: { transform: [{ translateY: 30 }] },
  title: { color: '#F4F1FA', fontSize: 24, textAlign: 'center' },
  subtitle: { color: '#D7D1E0', fontFamily: 'Inter-ExtraLight', fontSize: 13, lineHeight: 19, textAlign: 'center', maxWidth: 280, alignSelf: 'center', marginTop: 8 },
  intention: { alignItems: 'center', marginTop: 10, marginBottom: 4 },
  intentionValue: { color: '#F2EDF9', fontSize: 19, marginTop: 8 },
  group: { marginTop: 22 },
  label: { color: '#AFA4D5', fontFamily: 'Inter-Medium', fontSize: 8, letterSpacing: 1.35, textAlign: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7, marginTop: 10 },
  choice: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(205,194,255,0.18)', backgroundColor: 'rgba(3,5,13,0.46)' },
  choiceSelected: { borderColor: 'rgba(205,194,255,0.62)', backgroundColor: 'rgba(105,83,171,0.36)' },
  choiceText: { color: '#AAA2B5', fontFamily: 'Inter-Medium', fontSize: 9 },
  choiceTextSelected: { color: '#F0EAFB' },
  signalLevelCard: { width: '100%', maxWidth: 330, alignSelf: 'center', alignItems: 'center', marginTop: 22, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 15, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(190,174,238,0.22)', backgroundColor: 'rgba(7,8,19,0.6)' },
  signalLevelHeading: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  signalLevelValue: { color: '#D8CDF8', fontFamily: 'Inter-Medium', fontSize: 8, letterSpacing: 1.15 },
  signalLevelSlider: { width: '100%', height: 34, marginTop: 6 },
  signalLevelRange: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 3 },
  signalLevelRangeText: { color: '#786F88', fontFamily: 'Inter-Medium', fontSize: 6, letterSpacing: 0.8 },
  previewSignalButton: { minHeight: 34, minWidth: 150, alignItems: 'center', justifyContent: 'center', marginTop: 13, paddingHorizontal: 16, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(205,194,255,0.4)', backgroundColor: 'rgba(105,83,171,0.24)' },
  previewSignalButtonPressed: { backgroundColor: 'rgba(126,98,190,0.4)' },
  previewSignalText: { color: '#E6DEFA', fontFamily: 'Inter-Medium', fontSize: 8, letterSpacing: 1.3 },
  signalLevelNote: { maxWidth: 275, color: '#92899F', fontFamily: 'Inter-ExtraLight', fontSize: 8, lineHeight: 13, textAlign: 'center', marginTop: 9 },
  signalLevelSuggestion: { maxWidth: 275, color: '#B8ACDE', fontFamily: 'Inter-Light', fontSize: 8, lineHeight: 13, textAlign: 'center', marginTop: 7 },
  recognitionFocusCard: { width: '100%', maxWidth: 330, alignSelf: 'center', alignItems: 'center', marginTop: 20, paddingHorizontal: 17, paddingVertical: 15, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(190,174,238,0.28)', backgroundColor: 'rgba(7,8,19,0.64)' },
  recognitionFocusTitle: { color: '#F0ECF7', fontSize: 18, marginTop: 7, textAlign: 'center' },
  recognitionFocusObservation: { color: '#C4BCCF', fontFamily: 'Inter-Light', fontSize: 9, lineHeight: 14, textAlign: 'center', marginTop: 7 },
  recognitionFocusPrompt: { color: '#9F96AE', fontFamily: 'Inter-ExtraLight', fontSize: 9, lineHeight: 14, textAlign: 'center', marginTop: 5 },
  recognitionFocusPractice: { color: '#B8ACDE', fontFamily: 'Inter-Medium', fontSize: 8, lineHeight: 13, textAlign: 'center', marginTop: 8 },
  recognitionFocusRemove: { minHeight: 30, justifyContent: 'center', marginTop: 8, paddingHorizontal: 12 },
  recognitionFocusRemoveText: { color: '#8F84A0', fontFamily: 'Inter-Medium', fontSize: 7, letterSpacing: 1.1 },
  readyCard: { maxWidth: 330, width: '100%', alignSelf: 'center', alignItems: 'center', marginTop: 30, paddingHorizontal: 18, paddingVertical: 18, borderRadius: 21, borderWidth: 1, borderColor: 'rgba(190,174,238,0.28)', backgroundColor: 'rgba(7,8,19,0.72)' },
  readyEyebrow: { color: '#AFA4D5', fontFamily: 'Inter-Medium', fontSize: 7, letterSpacing: 1.5 },
  readySource: { color: '#8F84B7', fontFamily: 'Inter-Medium', fontSize: 7, letterSpacing: 1.25, marginTop: 7 },
  readyTitle: { color: '#F0ECF7', fontSize: 17, marginTop: 7, textAlign: 'center' },
  readyLine: { color: '#C4BCCF', fontFamily: 'Inter-ExtraLight', fontSize: 9, marginTop: 7, textTransform: 'capitalize' },
  readySchedule: { color: '#9F96AE', fontFamily: 'Inter-ExtraLight', fontSize: 8, marginTop: 5, textAlign: 'center' },
  readyCopy: { color: '#9991A4', fontFamily: 'Inter-ExtraLight', fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 12 },
  readyReason: { color: '#B8B0C5', fontFamily: 'Inter-Light', fontSize: 9, lineHeight: 14, textAlign: 'center', marginTop: 10 },
  readyReview: { color: '#81798D', fontFamily: 'Inter-ExtraLight', fontSize: 8, lineHeight: 13, textAlign: 'center', marginTop: 9 },
  begin: { width: 214, minHeight: 47, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginTop: 22, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(218,207,255,0.65)', backgroundColor: 'rgba(95,73,157,0.44)' },
  beginText: { color: '#F3EEFF', fontFamily: 'Inter-Medium', fontSize: 10, letterSpacing: 1.65 },
  developmentTools: { width: 330, maxWidth: '100%', alignSelf: 'center', marginTop: 18 },
  testMode: { width: '100%', maxWidth: 330, alignSelf: 'center', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(190,174,238,0.22)', backgroundColor: 'rgba(7,8,19,0.6)' },
  testModeSelected: { borderColor: 'rgba(205,194,255,0.7)', backgroundColor: 'rgba(105,83,171,0.35)' },
  testModeTitle: { color: '#C8BDF1', fontFamily: 'Inter-Medium', fontSize: 8, letterSpacing: 1.35 },
  testModeCopy: { color: '#AAA2B5', fontFamily: 'Inter-ExtraLight', fontSize: 9, marginTop: 5 },
  inspectMemory: { alignItems: 'center', paddingVertical: 13 },
  inspectMemoryText: { color: '#AFA4D5', fontFamily: 'Inter-Medium', fontSize: 8, letterSpacing: 1.25 },
  inspectorBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.7)' },
  inspectorSheet: { maxHeight: '82%', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderBottomWidth: 0, borderColor: 'rgba(190,174,238,0.34)', backgroundColor: '#080A15', paddingTop: 22, paddingHorizontal: 22 },
  inspectorHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 16 },
  inspectorEyebrow: { color: '#9E8FD2', fontFamily: 'Inter-Medium', fontSize: 7, letterSpacing: 1.45 },
  inspectorTitle: { color: '#F2EEF9', fontSize: 21, marginTop: 5 },
  inspectorClose: { color: '#BEB5CA', fontFamily: 'Inter-Medium', fontSize: 8, letterSpacing: 1.3 },
  inspectorScroll: { flexGrow: 0 },
  inspectorJourney: { color: '#E9E3F3', fontFamily: 'Inter-Medium', fontSize: 13, marginTop: 3 },
  inspectorId: { color: '#777084', fontFamily: 'Inter-ExtraLight', fontSize: 8, marginTop: 5 },
  inspectorSummary: { flexDirection: 'row', gap: 8, marginTop: 16 },
  inspectorMetric: { flex: 1, minHeight: 55, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 13, backgroundColor: 'rgba(100,80,155,0.14)' },
  inspectorMetricLabel: { color: '#8F83B5', fontFamily: 'Inter-Medium', fontSize: 6, letterSpacing: 1.05 },
  inspectorMetricValue: { color: '#E4DEED', fontFamily: 'Inter-Medium', fontSize: 11, marginTop: 5, textTransform: 'capitalize' },
  inspectorPolicy: { color: '#ABA2B9', fontFamily: 'Inter-ExtraLight', fontSize: 9, marginTop: 14, textTransform: 'uppercase' },
  inspectorEligibility: { color: '#B9A9F0', fontFamily: 'Inter-Medium', fontSize: 7, letterSpacing: 1.05, marginTop: 7 },
  inspectorEventsTitle: { color: '#AFA4D5', fontFamily: 'Inter-Medium', fontSize: 8, letterSpacing: 1.2, marginTop: 23, marginBottom: 7 },
  inspectorEvent: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(190,174,238,0.13)' },
  inspectorEventTime: { width: 52, color: '#817792', fontFamily: 'Inter-Medium', fontSize: 8 },
  inspectorEventText: { flex: 1, color: '#CFC7D8', fontFamily: 'Inter-ExtraLight', fontSize: 10, lineHeight: 14 },
  inspectorEmpty: { color: '#AAA2B5', fontFamily: 'Inter-ExtraLight', fontSize: 12, textAlign: 'center', paddingVertical: 45 },
  returnButton: { alignSelf: 'center', paddingHorizontal: 25, paddingVertical: 16, marginTop: 12 },
  returnText: { color: '#C8C0D2', fontFamily: 'Inter-Medium', fontSize: 9, letterSpacing: 1.6 },
});
