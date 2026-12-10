// hooks/useReviewScore.ts
import { useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const REVIEW_SCORE_KEY = 'review_score';
const REVIEW_PROMPT_DATE_KEY = 'last_review_prompt_date';
const REVIEW_PROMPT_COUNT_KEY = 'review_prompt_count';
const REVIEW_FIRST_SEEN_KEY = 'review_first_seen_at';

export const REVIEW_SCORE_THRESHOLD = 6;
/** One completed journey is worth half the threshold, so a single completion never prompts on its own. */
export const REVIEW_POINTS_JOURNEY_COMPLETED = 3;
const MAX_PROMPTS = 3;
const COOLDOWN_DAYS = 7;
/** Nobody is asked on their first day with Inner. */
const MIN_HOURS_SINCE_FIRST_SEEN = 24;
const DAY_MS = 1000 * 60 * 60 * 24;

// Standalone — safe to call from any component or effect
export async function addReviewScore(points: number): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(REVIEW_SCORE_KEY);
    const current = parseInt(raw ?? '0', 10) || 0;
    await AsyncStorage.setItem(REVIEW_SCORE_KEY, String(current + points));
  } catch {
    // non-fatal
  }
}

/** Evaluates all gate conditions. Returns true and records the show if eligible. */
export async function shouldShowReviewPrompt(now: number = Date.now()): Promise<boolean> {
  try {
    const firstSeenRaw = await AsyncStorage.getItem(REVIEW_FIRST_SEEN_KEY);
    const firstSeen = parseInt(firstSeenRaw ?? '', 10);
    if (!Number.isFinite(firstSeen)) {
      await AsyncStorage.setItem(REVIEW_FIRST_SEEN_KEY, String(now));
      return false;
    }
    if (now - firstSeen < MIN_HOURS_SINCE_FIRST_SEEN * 60 * 60 * 1000) return false;

    const countRaw = await AsyncStorage.getItem(REVIEW_PROMPT_COUNT_KEY);
    const count = parseInt(countRaw ?? '0', 10) || 0;
    if (count >= MAX_PROMPTS) return false;

    const lastDateRaw = await AsyncStorage.getItem(REVIEW_PROMPT_DATE_KEY);
    if (lastDateRaw) {
      const lastDate = parseInt(lastDateRaw, 10) || 0;
      if ((now - lastDate) / DAY_MS < COOLDOWN_DAYS) return false;
    }

    const scoreRaw = await AsyncStorage.getItem(REVIEW_SCORE_KEY);
    const score = parseInt(scoreRaw ?? '0', 10) || 0;
    if (score < REVIEW_SCORE_THRESHOLD) return false;

    // Record show: store date, bump count, reset score
    await AsyncStorage.multiSet([
      [REVIEW_PROMPT_DATE_KEY, String(now)],
      [REVIEW_PROMPT_COUNT_KEY, String(count + 1)],
      [REVIEW_SCORE_KEY, '0'],
    ]);

    return true;
  } catch {
    return false;
  }
}

export function useReviewScore() {
  const checkAndPrompt = useCallback(() => shouldShowReviewPrompt(), []);
  return { checkAndPrompt };
}
