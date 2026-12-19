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

import { INDUCTION_STATE_KEY } from '../inductionState';
import { advanceIntroStatus, EMPTY_INTRO_STATE, getIntroState, INTRO_STATE_KEY, introOffered, recordIntroEntry } from '../introState';

describe('the introduction on the device', () => {
  beforeEach(() => mockStore.clear());

  it('keeps its own key, apart from the Induction', () => {
    expect(INTRO_STATE_KEY).toBe('inner.intro.v1');
    expect(INTRO_STATE_KEY).not.toBe(INDUCTION_STATE_KEY);
  });

  it('starts empty, and survives damaged storage', async () => {
    expect(await getIntroState()).toEqual(EMPTY_INTRO_STATE);
    mockStore.set(INTRO_STATE_KEY, '{nope');
    expect(await getIntroState()).toEqual(EMPTY_INTRO_STATE);
    mockStore.set(INTRO_STATE_KEY, JSON.stringify({ status: 'bogus', entry: 'sideways' }));
    expect(await getIntroState()).toEqual(EMPTY_INTRO_STATE);
  });

  it('only moves forward, and keeps how it was first offered', async () => {
    await recordIntroEntry('new');
    await recordIntroEntry('returning');
    expect((await getIntroState()).entry).toBe('new');
    await advanceIntroStatus('completed');
    expect((await advanceIntroStatus('started')).status).toBe('completed');
    expect((await advanceIntroStatus('skipped')).status).toBe('completed');
  });

  it('is offered only until it is answered', async () => {
    expect(introOffered(EMPTY_INTRO_STATE)).toBe(true);
    for (const status of ['skipped', 'started', 'completed'] as const) expect(introOffered({ status, entry: null })).toBe(false);
  });

  it('stores nothing but a status and an entry', async () => {
    await recordIntroEntry('returning');
    await advanceIntroStatus('started');
    expect(Object.keys(JSON.parse(mockStore.get(INTRO_STATE_KEY)!)).sort()).toEqual(['entry', 'status']);
  });
});

describe('the introduction in the player and its analytics', () => {
  const root = path.resolve(__dirname, '../..');
  const player = fs.readFileSync(path.join(root, 'screens/LucidJourneyPlayerScreen.tsx'), 'utf8');
  const analytics = fs.readFileSync(path.join(root, 'core/introAnalytics.ts'), 'utf8');

  it('loads its voice, begins on confirmed audio and ends with only a status and how far they got', () => {
    expect(player).toContain('journey.id === MIRROR_INTRO_JOURNEY_ID');
    expect(player).toContain('resolveMirrorIntroVoiceClips()');
    expect(player).toContain("advanceIntroStatus('started')");
    expect(player).toContain("advanceIntroStatus('completed')");
    expect(player).toContain('trackIntroLeftEarly(state.entry');
  });

  it('sends named events with no free text', () => {
    for (const name of ['intro_offered', 'intro_listen_pressed', 'intro_skipped', 'intro_started', 'intro_completed', 'intro_left_early']) {
      expect(analytics).toContain(`'${name}'`);
    }
    expect(analytics.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/prompt|caption|clipId|transcript/i);
  });
});
