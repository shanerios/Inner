/**
 * What the Guardian Hall offers today, and how each experience is presented.
 *
 * `in_production` is unfinished work: it is never playable and never routes to a paywall, because subscribing does not
 * unlock it. `premium` is reserved for completed Guardian content that membership will unlock; none exists yet, and it
 * stays unplayable here until it is wired to a RevenueCat entitlement check at the point of access.
 */

export type GuardianTrackStatus = 'free' | 'premium' | 'in_production';

export type GuardianTrack = {
  id: string;
  title: string;
  status: GuardianTrackStatus;
};

export const GUARDIANS = [
  { num: 1, roman: 'I',   name: 'RECOGNITION', title: 'Recognition', sigilPct: 0.50 },
  { num: 2, roman: 'II',  name: 'STABILITY',   title: 'Stability',   sigilPct: 0.23 },
  { num: 3, roman: 'III', name: 'DEPTH',       title: 'Depth',       sigilPct: 0.76 },
  { num: 4, roman: 'IV',  name: 'PROTECTOR',   title: 'Protector',   sigilPct: 0.01 },
  { num: 5, roman: 'V',   name: 'RETROACTIVE', title: 'Retroactive', sigilPct: 0.99 },
] as const;

export type GuardianNum = typeof GUARDIANS[number]['num'];

/** Guardian I's Cultivation is finished and free; every other path is still in production. */
export function getTracksForGuardian(num: GuardianNum): GuardianTrack[] {
  return [
    { id: `guardian_${num}_cultivation`, title: 'Cultivation', status: num === 1 ? 'free' : 'in_production' },
    { id: `guardian_${num}_calibration`, title: 'Calibration', status: 'in_production' },
    { id: `guardian_${num}_field`,       title: 'Field',       status: 'in_production' },
  ];
}

/** A Guardian is in production when none of its experiences can be played yet. */
export function isGuardianInProduction(num: GuardianNum): boolean {
  return getTracksForGuardian(num).every(track => track.status === 'in_production');
}

/** Free experiences play. In-production ones never do; premium ones wait for an entitlement check that is not built yet. */
export function canPlayGuardianTrack(track: GuardianTrack): boolean {
  return track.status === 'free';
}

/** Short label shown under the title. */
export function guardianTrackStatusLabel(track: GuardianTrack): string | null {
  switch (track.status) {
    case 'free': return 'Free';
    case 'in_production': return 'In production';
    case 'premium': return null;
  }
}

export function guardianTrackA11yLabel(track: GuardianTrack): string {
  switch (track.status) {
    case 'free': return `Play ${track.title}. Free.`;
    case 'in_production': return `${track.title}. In production, not yet available.`;
    case 'premium': return `${track.title}. Not yet available.`;
  }
}

export function guardianArchwayA11yLabel(num: GuardianNum): string {
  const guardian = GUARDIANS.find(g => g.num === num)!;
  const base = `Guardian ${guardian.roman}, ${guardian.title}`;
  return isGuardianInProduction(num) ? `${base}. In production.` : base;
}
