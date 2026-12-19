import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as fs from 'fs';
import * as path from 'path';

const mockStore = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => (mockStore.has(key) ? mockStore.get(key)! : null)),
    setItem: jest.fn(async (key: string, value: string) => { mockStore.set(key, value); }),
    removeItem: jest.fn(async (key: string) => { mockStore.delete(key); }),
  },
}));

import { resetAnalyticsForTests, setAnalyticsClient } from '../analytics';
import { trackFirstPractice } from '../activationAnalytics';
import { trackIntroAnswered, trackIntroLeftEarly } from '../introAnalytics';
import { trackTourEnded, trackTourStarted } from '../tourAnalytics';

const captured: Array<{ event: string; props?: Record<string, any> }> = [];

beforeEach(() => {
  mockStore.clear();
  captured.length = 0;
  resetAnalyticsForTests();
  setAnalyticsClient({ capture: (event, props) => { captured.push({ event, props }); } });
});

describe('introduction, tour and first practice events', () => {
  it('reports leaving the introduction early with how far and how long', () => {
    trackIntroLeftEarly('new', 41.6, 19.7);
    expect(captured).toEqual([{ event: 'intro_left_early', props: { entry: 'new', progress_pct: 42, elapsed_s: 20 } }]);
  });

  it('answers the introduction with one unified event', () => {
    trackIntroAnswered('new', 'left_early', 19.7, 41.6);
    trackIntroAnswered('new', 'skipped', 0, 0);
    expect(captured).toEqual([
      { event: 'intro_answered', props: { entry: 'new', outcome: 'left_early', elapsed_s: 20, progress_pct: 42 } },
      { event: 'intro_answered', props: { entry: 'new', outcome: 'skipped', elapsed_s: 0, progress_pct: 0 } },
    ]);
  });

  it('ends the tour with a unified event and the detailed ones, all carrying the source', () => {
    trackTourStarted('auto');
    trackTourEnded('skipped', 'replay', 2);
    trackTourEnded('completed', 'auto', 7);
    expect(captured.map(c => c.event)).toEqual(['tour_started', 'tour_finished', 'tour_skipped', 'tour_finished', 'tour_completed']);
    expect(captured[1].props).toEqual({ outcome: 'skipped', source: 'replay', steps: 8, step: 3, step_id: 'guardian_hall' });
    expect(captured[2].props).toEqual({ source: 'replay', steps: 8, step: 3, step_id: 'guardian_hall' });
    expect(captured[3].props).toMatchObject({ outcome: 'completed', source: 'auto', step: 8, step_id: 'archive' });
    expect(captured[4].props).toEqual({ source: 'auto', steps: 8 });
  });

  it('reports the first practice once per install, with time since onboarding began', async () => {
    mockStore.set('inner.analytics.onboardingStartedAt', String(Date.now() - 90_000));
    mockStore.set('inner.analytics.onboardingFlowVersion', 'intro_v1');
    await trackFirstPractice('chamber');
    await trackFirstPractice('daily_ritual');
    expect(captured).toHaveLength(1);
    expect(captured[0].event).toBe('first_practice_completed');
    expect(captured[0].props?.kind).toBe('chamber');
    expect(captured[0].props?.onboarding_flow_version).toBe('intro_v1');
    expect(captured[0].props?.since_start_s).toBeGreaterThanOrEqual(90);
  });

  it('leaves the flow version off for installs that began before it existed', async () => {
    await trackFirstPractice('guardian');
    expect(captured[0].props?.onboarding_flow_version).toBeUndefined();
    expect(captured[0].props?.since_start_s).toBeUndefined();
  });

  it('never counts the introduction or the Induction as a practice', () => {
    const player = fs.readFileSync(path.resolve(__dirname, '../../screens/LucidJourneyPlayerScreen.tsx'), 'utf8');
    expect(player).toContain("journey.id !== MIRROR_INTRO_JOURNEY_ID && journey.id !== INDUCTION_JOURNEY_ID");
  });
});
