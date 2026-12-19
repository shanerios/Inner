import AsyncStorage from '@react-native-async-storage/async-storage';
import { ONBOARDING_FLOW_KEY, track } from './analytics';

const FIRST_PRACTICE_KEY = 'inner.analytics.firstPracticeCompleted';
const ONBOARDING_STARTED_KEY = 'inner.analytics.onboardingStartedAt';

/** What counted. The 48-second introduction and the Induction are onboarding, so they never count here. */
export type PracticeKind = 'chamber' | 'daily_ritual' | 'guardian' | 'lucid_journey' | 'overnight_journey';

/**
 * Activation: the first time someone finishes a real practice, once per install. `since_start_s` is the time since
 * onboarding began (absent for installs that began before it was recorded). Failure-safe like every analytics call.
 */
export async function trackFirstPractice(kind: PracticeKind): Promise<void> {
  try {
    if (await AsyncStorage.getItem(FIRST_PRACTICE_KEY)) return;
    await AsyncStorage.setItem(FIRST_PRACTICE_KEY, '1');
    const startedAt = parseInt((await AsyncStorage.getItem(ONBOARDING_STARTED_KEY)) ?? '', 10);
    track('first_practice_completed', {
      kind,
      onboarding_flow_version: (await AsyncStorage.getItem(ONBOARDING_FLOW_KEY)) ?? undefined,
      since_start_s: Number.isFinite(startedAt) ? Math.max(0, Math.round((Date.now() - startedAt) / 1000)) : undefined,
    });
  } catch {}
}
