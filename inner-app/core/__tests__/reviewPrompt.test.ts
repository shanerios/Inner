import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { addReviewScore, REVIEW_POINTS_JOURNEY_COMPLETED, REVIEW_SCORE_THRESHOLD, shouldShowReviewPrompt } from '../../hooks/useReviewScore';
import { beginJourneyMemorySession, finishJourneyMemorySession } from '../journeyMemory';
import { DEFAULT_PROCEDURAL_AUDIO_CONFIG } from '../audio';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const score = async () => parseInt((await AsyncStorage.getItem('review_score')) ?? '0', 10);

describe('rating prompt', () => {
  beforeEach(async () => { await AsyncStorage.clear(); });

  it('never prompts for a single completed journey', () => {
    expect(REVIEW_POINTS_JOURNEY_COMPLETED).toBeLessThan(REVIEW_SCORE_THRESHOLD);
    expect(REVIEW_POINTS_JOURNEY_COMPLETED * 2).toBeGreaterThanOrEqual(REVIEW_SCORE_THRESHOLD);
  });

  it('waits a day after the first check, even with enough points', async () => {
    await addReviewScore(REVIEW_SCORE_THRESHOLD);
    const start = 1_000 * DAY;
    expect(await shouldShowReviewPrompt(start)).toBe(false);
    expect(await shouldShowReviewPrompt(start + 23 * HOUR)).toBe(false);
    expect(await shouldShowReviewPrompt(start + 25 * HOUR)).toBe(true);
    expect(await score()).toBe(0);
  });

  it('keeps the cooldown and the lifetime limit', async () => {
    const start = 1_000 * DAY;
    await shouldShowReviewPrompt(start);
    let shown = 0;
    for (let i = 1; i <= 6; i += 1) {
      await addReviewScore(REVIEW_SCORE_THRESHOLD);
      if (await shouldShowReviewPrompt(start + i * 8 * DAY)) shown += 1;
      expect(await shouldShowReviewPrompt(start + i * 8 * DAY + DAY)).toBe(false);
    }
    expect(shown).toBe(3);
  });
});

describe('journey completions count toward the rating prompt', () => {
  beforeEach(async () => { await AsyncStorage.clear(); });

  const timeline = {
    id: 'test-timeline', title: 'Test Journey', seed: 42, loop: false, fadeInMs: 4_000,
    endPolicy: 'fadeAndStop' as const, protocolVersion: 1, totalDurationMs: 60_000,
    stages: [{
      id: 'arrival', label: 'Arrival', durationMs: 60_000, transitionMs: 4_000,
      config: DEFAULT_PROCEDURAL_AUDIO_CONFIG, spatialEvents: [],
    }],
  };

  it('awards points for a completed journey and nothing for one ended early', async () => {
    const done = await beginJourneyMemorySession('induction', timeline as any, DEFAULT_PROCEDURAL_AUDIO_CONFIG);
    await finishJourneyMemorySession(done.id, 'completed', 60_000);
    const stopped = await beginJourneyMemorySession('lucid-return', timeline as any, DEFAULT_PROCEDURAL_AUDIO_CONFIG);
    await finishJourneyMemorySession(stopped.id, 'user_stopped', 10_000);
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(await score()).toBe(REVIEW_POINTS_JOURNEY_COMPLETED);
  });
});
