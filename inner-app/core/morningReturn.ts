import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPendingLucidSignalReflection, type LucidSignalNight } from './lucidSignalLearning';
import { loadJourneyMemory, pendingOvernightReflection, type JourneyMemoryState } from './journeyMemory';
import { practiceLinkFromOvernightSession, type PracticeLinkSnapshot } from './practiceContext';
import { loadNightPlan } from './nightPlans';
import type { NightRecipeRecognitionIntention } from './nightRecipes';

export type PendingMorningReturn = LucidSignalNight & {
  journeySessionId?: string;
  nightPlanId?: string;
  preview?: boolean;
  testSession?: boolean;
  practiceLink?: PracticeLinkSnapshot;
  recognitionIntention?: NightRecipeRecognitionIntention;
};

export function selectPendingMorningReturn(
  journeyMemory: JourneyMemoryState,
  scheduledSignalReflection: LucidSignalNight | null,
  now = Date.now(),
): PendingMorningReturn | null {
  const overnight = pendingOvernightReflection(journeyMemory, now);
  if (overnight) {
    return {
      id: overnight.id,
      journeySessionId: overnight.id,
      nightPlanId: overnight.nightPlanId,
      scheduledAt: overnight.startedAt,
      sleepOnsetAt: overnight.startedAt,
      cueTimes: [],
      reviewAt: overnight.startedAt + overnight.plannedDurationMs,
      morningCaptureEntryId: overnight.morningCapture?.journalEntryId,
      testSession: overnight.testSession,
      practiceLink: practiceLinkFromOvernightSession(overnight),
    };
  }
  if (!scheduledSignalReflection) return null;
  return {
    ...scheduledSignalReflection,
    practiceLink: {
      sessionId: scheduledSignalReflection.id,
      type: 'recognition_signal',
      contentId: scheduledSignalReflection.cuePlan,
      contentTitle: 'Scheduled signal practice',
      startedAt: scheduledSignalReflection.sleepOnsetAt,
      endedAt: scheduledSignalReflection.reviewAt,
      linkReason: 'exact_signal_night',
      signalId: scheduledSignalReflection.signalId,
    },
  };
}

export async function loadPendingMorningReturn(now = Date.now()): Promise<PendingMorningReturn | null> {
  const [journeyMemory, scheduledSignalReflection] = await Promise.all([
    loadJourneyMemory(),
    getPendingLucidSignalReflection(undefined, () => now),
  ]);
  const pending = selectPendingMorningReturn(journeyMemory, scheduledSignalReflection, now);
  if (!pending?.nightPlanId) return pending;
  const plan = await loadNightPlan(pending.nightPlanId);
  const recognitionIntention = plan?.recipe?.recognition.intention;
  return recognitionIntention ? { ...pending, recognitionIntention } : pending;
}

const FIRST_OPEN_DAY = 'inner.morningReturn.firstOpenDay.v1';

// Record the opening even when no reflection is due yet. Manual review stays independent.
export async function loadFirstOpenMorningReturn(now = new Date()) {
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
  if (await AsyncStorage.getItem(FIRST_OPEN_DAY) === day) return null;
  await AsyncStorage.setItem(FIRST_OPEN_DAY, day);
  return loadPendingMorningReturn(now.getTime());
}

export const MORNING_RETURN_BLOCKED_ROUTES = new Set([
  'Splash',
  'Within',
  'Intro',
  'Intention',
  'EssenceScreen',
  'JourneyPlayer',
  'LucidJourneyPlayer',
  'GuardianPlayer',
  'LiveMix',
  'PointZero',
  'CleanSlate',
  'InnerFlame',
  'DailyRitual',
  'Paywall',
  'AccountCreate',
]);

export function canPresentMorningReturn(routeName?: string, homeEntryReady = true): boolean {
  return Boolean(
    routeName &&
    !MORNING_RETURN_BLOCKED_ROUTES.has(routeName) &&
    (routeName !== 'Home' || homeEntryReady)
  );
}

export function canShowMorningReturnContinuation(routeName?: string): boolean {
  return routeName === 'Home';
}
