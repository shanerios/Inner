import type { NoiseColor, ProceduralAudioConfig } from './types';

// Environment-led journeys carry no 528 Hz carrier: it was a leftover of the original trainer, a steady narrow tone under
// every world for the first half hour that none of them was designed around. Live Mix remains unscaled so its tone
// control stays literal and user-directed.
export const ENVIRONMENT_TONE_GAIN_SCALE = 0;

export function toneGainForEnvironment(
  toneGain: number,
  environment: ProceduralAudioConfig['environment'],
): number {
  if (environment === 'none') return toneGain;
  const worldScale = environment === 'abyssal' ? 0.4 : 1;
  return toneGain * ENVIRONMENT_TONE_GAIN_SCALE * worldScale;
}

export const PROCEDURAL_AUDIO_LIMITS = {
  carrierHz: { min: 20, max: 2000 },
  binauralCarrierHz: { min: 100, max: 500 },
  binauralDeltaHz: { min: 0.5, max: 40 },
  gain: { min: 0, max: 1 },
  rampMs: { min: 20, max: 5000 },
  spatialDepth: { min: 0, max: 0.8 },
  spatialRate: { min: 0.1, max: 3 },
  identityPresence: { min: 0, max: 12 },
  identityDensity: { min: 0.2, max: 1 },
  identityVariety: { min: 0, max: 1 },
  noiseHighCutHz: { min: 300, max: 20_000 },
  noiseWidth: { min: 0, max: 1 },
  noiseDriftDb: { min: 0, max: 8 },
  noiseDriftSeconds: { min: 3, max: 40 },
  binauralBreathDb: { min: 0, max: 20 },
  binauralBreathInSeconds: { min: 1, max: 12 },
  binauralBreathOutSeconds: { min: 2, max: 20 },
  binauralBreathVariation: { min: 0, max: 0.4 },
  binauralStack: { min: 0, max: 1 },
  binauralArrivalCarrierHz: { min: 0, max: 500 },
  binauralArrivalDeltaHz: { min: 0, max: 40 },
  binauralArrivalMix: { min: 0, max: 1 },
  mirrorGlassLow: { min: 0, max: 1 },
  mirrorGlassHigh: { min: 0, max: 1 },
  mirrorChord: { min: 0, max: 1 },
  mirrorAir: { min: 0, max: 1 },
  mirrorAnchor: { min: 0, max: 1 },
  mirrorSpace: { min: 0, max: 1 },
  worldSpace: { min: 0, max: 1 },
  mirrorAnchorMinS: { min: 0, max: 7_200 },
  mirrorAnchorMaxS: { min: 0, max: 7_200 },
} as const;

export const DEFAULT_PROCEDURAL_AUDIO_CONFIG: ProceduralAudioConfig = {
  carrierHz: 528,
  binauralCarrierHz: 200,
  binauralDeltaHz: 4,
  toneGain: 0.22,
  harmonicWarmth: 0,
  binauralGain: 0,
  noiseColor: null,
  noiseGain: 0,
  environment: 'none',
  environmentGain: 0,
  environmentIntensity: 0.5,
  thresholdShift: 0,
  identityPresence: 1,
  identityDensity: 1,
  identityVariety: 0,
  noiseHighCutHz: 20_000,
  noiseWidth: 0,
  noiseDriftDb: 0,
  noiseDriftSeconds: 12,
  binauralBreathDb: 0,
  binauralBreathInSeconds: 4,
  binauralBreathOutSeconds: 8,
  binauralBreathVariation: 0,
  harmonicTranslation: 0,
  templeGain: 0,
  templeIntensity: 0.5,
  masterGain: 0.8,
  rampMs: 80,
  spatialMode: 'still',
  spatialTarget: 'noise',
  spatialDepth: 0,
  spatialRate: 0.3,
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

/** The second stack's carrier is either off (0) or inside the same range as the first. */
const arrivalCarrier = (value: number) =>
  value <= 0 ? 0 : clamp(value, PROCEDURAL_AUDIO_LIMITS.binauralCarrierHz.min, PROCEDURAL_AUDIO_LIMITS.binauralCarrierHz.max);

/** One of the Mirror world's bright levels, kept within its limits and left out when 0. */
function bright<K extends 'mirrorGlassLow' | 'mirrorGlassHigh' | 'mirrorChord' | 'mirrorAir' | 'mirrorAnchor' | 'mirrorSpace' | 'worldSpace' | 'mirrorAnchorMinS' | 'mirrorAnchorMaxS'>(key: K, raw: number | undefined): Partial<Record<K, number>> {
  const level = clamp(raw ?? 0, PROCEDURAL_AUDIO_LIMITS[key].min, PROCEDURAL_AUDIO_LIMITS[key].max);
  return level > 0 ? ({ [key]: level } as Record<K, number>) : {};
}

/** The stack and bright fields, only the ones that are on, so a world that never asks for a stack serialises exactly as it always did. */
function stackFields(value: Partial<ProceduralAudioConfig>): Pick<ProceduralAudioConfig, 'binauralStack' | 'binauralArrivalCarrierHz' | 'binauralArrivalDeltaHz' | 'binauralArrivalMix' | 'mirrorGlassLow' | 'mirrorGlassHigh' | 'mirrorChord' | 'mirrorAir' | 'mirrorAnchor' | 'mirrorSpace' | 'worldSpace' | 'mirrorAnchorMinS' | 'mirrorAnchorMaxS'> {
  const limits = PROCEDURAL_AUDIO_LIMITS;
  const stack = clamp(value.binauralStack ?? 0, limits.binauralStack.min, limits.binauralStack.max);
  const carrier = arrivalCarrier(value.binauralArrivalCarrierHz ?? 0);
  const delta = clamp(value.binauralArrivalDeltaHz ?? 0, limits.binauralArrivalDeltaHz.min, limits.binauralArrivalDeltaHz.max);
  const mix = clamp(value.binauralArrivalMix ?? 0, limits.binauralArrivalMix.min, limits.binauralArrivalMix.max);
  return {
    ...(stack > 0 ? { binauralStack: stack } : {}),
    ...(carrier > 0 ? { binauralArrivalCarrierHz: carrier } : {}),
    ...(delta > 0 ? { binauralArrivalDeltaHz: delta } : {}),
    ...(mix > 0 ? { binauralArrivalMix: mix } : {}),
    ...bright('mirrorGlassLow', value.mirrorGlassLow),
    ...bright('mirrorGlassHigh', value.mirrorGlassHigh),
    ...bright('mirrorChord', value.mirrorChord),
    ...bright('mirrorAir', value.mirrorAir),
    ...bright('mirrorAnchor', value.mirrorAnchor),
    ...bright('mirrorSpace', value.mirrorSpace),
    ...bright('worldSpace', value.worldSpace),
    ...bright('mirrorAnchorMinS', value.mirrorAnchorMinS),
    ...bright('mirrorAnchorMaxS', value.mirrorAnchorMaxS),
  };
}

const isNoiseColor = (value: unknown): value is NoiseColor =>
  value === 'white' || value === 'pink' || value === 'brown' || value === 'grey';

export function normalizeProceduralAudioConfig(
  value: Partial<ProceduralAudioConfig> = {},
): ProceduralAudioConfig {
  const gain = PROCEDURAL_AUDIO_LIMITS.gain;
  // Cave shipped briefly during development. Preserve those saved mixes by
  // moving the retired selection into its replacement instead of turning it off.
  const requestedEnvironment = value.environment as unknown;
  const environment = requestedEnvironment === 'cave' ? 'cosmic' : requestedEnvironment;
  return {
    carrierHz: clamp(
      value.carrierHz ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.carrierHz,
      PROCEDURAL_AUDIO_LIMITS.carrierHz.min,
      PROCEDURAL_AUDIO_LIMITS.carrierHz.max,
    ),
    binauralCarrierHz: clamp(
      value.binauralCarrierHz ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.binauralCarrierHz,
      PROCEDURAL_AUDIO_LIMITS.binauralCarrierHz.min,
      PROCEDURAL_AUDIO_LIMITS.binauralCarrierHz.max,
    ),
    binauralDeltaHz: clamp(
      value.binauralDeltaHz ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.binauralDeltaHz,
      PROCEDURAL_AUDIO_LIMITS.binauralDeltaHz.min,
      PROCEDURAL_AUDIO_LIMITS.binauralDeltaHz.max,
    ),
    toneGain: clamp(value.toneGain ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.toneGain, gain.min, gain.max),
    harmonicWarmth: clamp(value.harmonicWarmth ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.harmonicWarmth, gain.min, gain.max),
    binauralGain: clamp(value.binauralGain ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.binauralGain, gain.min, gain.max),
    noiseColor: value.noiseColor === null || isNoiseColor(value.noiseColor) ? value.noiseColor : null,
    noiseGain: clamp(value.noiseGain ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.noiseGain, gain.min, gain.max),
    environment: environment === 'ocean' || environment === 'wind' || environment === 'fire' || environment === 'cosmic' || environment === 'forest' || environment === 'temple' || environment === 'abyssal' || environment === 'sanctum' || environment === 'mirror' ? environment : 'none',
    environmentGain: clamp(value.environmentGain ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.environmentGain, gain.min, gain.max),
    environmentIntensity: clamp(value.environmentIntensity ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.environmentIntensity, gain.min, gain.max),
    thresholdShift: clamp(value.thresholdShift ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.thresholdShift, gain.min, gain.max),
    identityPresence: clamp(
      value.identityPresence ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.identityPresence,
      PROCEDURAL_AUDIO_LIMITS.identityPresence.min,
      PROCEDURAL_AUDIO_LIMITS.identityPresence.max,
    ),
    identityDensity: clamp(
      value.identityDensity ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.identityDensity,
      PROCEDURAL_AUDIO_LIMITS.identityDensity.min,
      PROCEDURAL_AUDIO_LIMITS.identityDensity.max,
    ),
    identityVariety: clamp(
      value.identityVariety ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.identityVariety,
      PROCEDURAL_AUDIO_LIMITS.identityVariety.min,
      PROCEDURAL_AUDIO_LIMITS.identityVariety.max,
    ),
    noiseHighCutHz: clamp(
      value.noiseHighCutHz ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.noiseHighCutHz,
      PROCEDURAL_AUDIO_LIMITS.noiseHighCutHz.min,
      PROCEDURAL_AUDIO_LIMITS.noiseHighCutHz.max,
    ),
    noiseWidth: clamp(
      value.noiseWidth ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.noiseWidth,
      PROCEDURAL_AUDIO_LIMITS.noiseWidth.min,
      PROCEDURAL_AUDIO_LIMITS.noiseWidth.max,
    ),
    noiseDriftDb: clamp(
      value.noiseDriftDb ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.noiseDriftDb,
      PROCEDURAL_AUDIO_LIMITS.noiseDriftDb.min,
      PROCEDURAL_AUDIO_LIMITS.noiseDriftDb.max,
    ),
    noiseDriftSeconds: clamp(
      value.noiseDriftSeconds ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.noiseDriftSeconds,
      PROCEDURAL_AUDIO_LIMITS.noiseDriftSeconds.min,
      PROCEDURAL_AUDIO_LIMITS.noiseDriftSeconds.max,
    ),
    binauralBreathDb: clamp(
      value.binauralBreathDb ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.binauralBreathDb,
      PROCEDURAL_AUDIO_LIMITS.binauralBreathDb.min,
      PROCEDURAL_AUDIO_LIMITS.binauralBreathDb.max,
    ),
    binauralBreathInSeconds: clamp(
      value.binauralBreathInSeconds ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.binauralBreathInSeconds,
      PROCEDURAL_AUDIO_LIMITS.binauralBreathInSeconds.min,
      PROCEDURAL_AUDIO_LIMITS.binauralBreathInSeconds.max,
    ),
    binauralBreathOutSeconds: clamp(
      value.binauralBreathOutSeconds ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.binauralBreathOutSeconds,
      PROCEDURAL_AUDIO_LIMITS.binauralBreathOutSeconds.min,
      PROCEDURAL_AUDIO_LIMITS.binauralBreathOutSeconds.max,
    ),
    binauralBreathVariation: clamp(
      value.binauralBreathVariation ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.binauralBreathVariation,
      PROCEDURAL_AUDIO_LIMITS.binauralBreathVariation.min,
      PROCEDURAL_AUDIO_LIMITS.binauralBreathVariation.max,
    ),
    ...stackFields(value),
    harmonicTranslation: clamp(value.harmonicTranslation ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.harmonicTranslation, gain.min, gain.max),
    templeGain: clamp(value.templeGain ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.templeGain, gain.min, gain.max),
    templeIntensity: clamp(value.templeIntensity ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.templeIntensity, gain.min, gain.max),
    masterGain: clamp(value.masterGain ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.masterGain, gain.min, gain.max),
    rampMs: clamp(
      value.rampMs ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.rampMs,
      PROCEDURAL_AUDIO_LIMITS.rampMs.min,
      PROCEDURAL_AUDIO_LIMITS.rampMs.max,
    ),
    spatialMode: value.spatialMode === 'drift' || value.spatialMode === 'pendulum' || value.spatialMode === 'swoosh' || value.spatialMode === 'rain' || value.spatialMode === 'orbit' || value.spatialMode === 'vortex' || value.spatialMode === 'overhead' || value.spatialMode === 'channelTest' ? value.spatialMode : 'still',
    spatialTarget: value.spatialTarget === 'tone' || value.spatialTarget === 'both' ? value.spatialTarget : 'noise',
    spatialDepth: clamp(value.spatialDepth ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.spatialDepth, PROCEDURAL_AUDIO_LIMITS.spatialDepth.min, PROCEDURAL_AUDIO_LIMITS.spatialDepth.max),
    spatialRate: clamp(value.spatialRate ?? DEFAULT_PROCEDURAL_AUDIO_CONFIG.spatialRate, PROCEDURAL_AUDIO_LIMITS.spatialRate.min, PROCEDURAL_AUDIO_LIMITS.spatialRate.max),
  };
}
