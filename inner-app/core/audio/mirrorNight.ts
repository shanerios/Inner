import type { ProceduralAudioPatch, ProceduralEnvironment } from './types';

/** The parts of a night the Mirror treats differently. Later sleep is the sleep-protection stages after the first. */
export type MirrorNightStage = 'preparation' | 'descent' | 'earlySleep' | 'lateSleep';

/**
 * How the Mirror sounds through a night. Awake and in early sleep the glass is present and its long notes ring; in later
 * sleep the glass steps back to one quiet low voice and the bed comes forward, warmer and slower. The walk through the
 * glass is the world's signature: the engine plays it at its own irregular pace (the average gap in seconds), often
 * while awake and in early sleep, rarely in later sleep. The engine holds it back around a recognition cue.
 * Levels are first settings, to be tuned by ear on a phone at sleeping volume.
 */
export const MIRROR_NIGHT: Record<MirrorNightStage, {
  glassLow: number;
  glassHigh: number;
  anchor: number;
  anchorEveryS: number;
  noiseHighCutHz: number;
  noiseDriftDb: number;
  noiseDriftSeconds: number;
  /** Multiplies the night's noise level, so the bed comes forward as the glass steps back. */
  noiseLift: number;
}> = {
  preparation: { glassLow: 1, glassHigh: 0.6, anchor: 0.8, anchorEveryS: 75, noiseHighCutHz: 1_800, noiseDriftDb: 2, noiseDriftSeconds: 16, noiseLift: 1 },
  descent: { glassLow: 0.9, glassHigh: 0.4, anchor: 0.75, anchorEveryS: 90, noiseHighCutHz: 1_500, noiseDriftDb: 2.5, noiseDriftSeconds: 18, noiseLift: 1 },
  earlySleep: { glassLow: 0.8, glassHigh: 0.45, anchor: 0.7, anchorEveryS: 90, noiseHighCutHz: 1_200, noiseDriftDb: 3, noiseDriftSeconds: 20, noiseLift: 1 },
  lateSleep: { glassLow: 0.3, glassHigh: 0, anchor: 0.5, anchorEveryS: 1_500, noiseHighCutHz: 900, noiseDriftDb: 3.5, noiseDriftSeconds: 26, noiseLift: 1.4 },
};

/**
 * The Mirror's audio for one stage of a night, to lay over the shared overnight stage. Other worlds get an empty patch,
 * so their audio stays exactly as it was. `noiseGain` is the level the stage would have had; left out, the stage keeps none.
 */
export function mirrorPatch(
  environment: ProceduralEnvironment,
  stage: MirrorNightStage,
  noiseGain?: number,
): ProceduralAudioPatch {
  if (environment !== 'mirror') return {};
  const night = MIRROR_NIGHT[stage];
  return {
    environmentGain: 0,
    identityPresence: 0,
    identityDensity: 0,
    identityVariety: 0,
    ...(noiseGain === undefined ? {} : { noiseGain: Math.round(noiseGain * night.noiseLift * 1_000_000) / 1_000_000 }),
    noiseHighCutHz: night.noiseHighCutHz,
    noiseDriftDb: night.noiseDriftDb,
    noiseDriftSeconds: night.noiseDriftSeconds,
    binauralStack: 1,
    mirrorGlassLow: night.glassLow,
    mirrorGlassHigh: night.glassHigh,
    mirrorChord: 0,
    mirrorAir: 0,
    mirrorAnchor: night.anchor,
    mirrorAnchorEveryS: night.anchorEveryS,
  };
}

/**
 * A normalised config leaves a Mirror level out when it is 0, and a stage that leaves a level out keeps the one before it.
 * So a night stage that must turn a level off carries it explicitly.
 */
export function mirrorLevelsSaid(config: ProceduralAudioPatch): ProceduralAudioPatch {
  return {
    mirrorGlassLow: config.mirrorGlassLow ?? 0,
    mirrorGlassHigh: config.mirrorGlassHigh ?? 0,
    mirrorChord: config.mirrorChord ?? 0,
    mirrorAir: config.mirrorAir ?? 0,
    mirrorAnchor: config.mirrorAnchor ?? 0,
  };
}
