import { track } from './analytics';
import type { IntroEntry } from './introState';

/**
 * The introduction funnel. Events carry only how it was offered and how far someone got, never anything they said or
 * experienced. (The shared helper also drops any free text.)
 */
const props = (entry: IntroEntry | null) => ({ entry: entry ?? 'unknown' });

export const trackIntroOffered = (entry: IntroEntry) => track('intro_offered', props(entry));
export const trackIntroListenPressed = (entry: IntroEntry | null) => track('intro_listen_pressed', props(entry));
export const trackIntroSkipped = (entry: IntroEntry | null) => track('intro_skipped', props(entry));
export const trackIntroStarted = (entry: IntroEntry | null) => track('intro_started', props(entry));
export const trackIntroCompleted = (entry: IntroEntry | null, durationS: number) =>
  track('intro_completed', { ...props(entry), duration_s: Math.max(0, Math.round(durationS)) });
export const trackIntroLeftEarly = (entry: IntroEntry | null, progressPct: number) =>
  track('intro_left_early', { ...props(entry), progress_pct: Math.min(100, Math.max(0, Math.round(progressPct))) });
