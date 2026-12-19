import { track } from './analytics';

/** Stable ids for the Home walkthrough steps, in order. Renaming a step's wording never changes its id. */
export const HOME_TOUR_STEP_IDS = [
  'orb',
  'guardians',
  'guardian_hall',
  'garden',
  'chambers',
  'dream_journal',
  'aeris',
  'archive',
] as const;

export type TourSource = 'auto' | 'replay';

/** The Home walkthrough. Only which step they reached; nothing they said or did inside the app. */
export const trackTourStarted = (source: TourSource) => track('tour_started', { source });

/**
 * One call per ending: the unified `tour_finished` plus the detailed `tour_completed` / `tour_skipped`, all with the
 * same `source` so replays never mix into first-run analysis. `stepIndex` is the 0-based step they were on.
 */
export function trackTourEnded(outcome: 'completed' | 'skipped', source: TourSource, stepIndex: number) {
  const index = Math.min(HOME_TOUR_STEP_IDS.length - 1, Math.max(0, Math.round(stepIndex)));
  const detail = { source, steps: HOME_TOUR_STEP_IDS.length };
  const where = { step: index + 1, step_id: HOME_TOUR_STEP_IDS[index] };
  track('tour_finished', { outcome, ...detail, ...where });
  if (outcome === 'completed') track('tour_completed', detail);
  else track('tour_skipped', { ...detail, ...where });
}
