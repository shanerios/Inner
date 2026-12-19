import { WORLD_PROFILES } from './worldProfiles';
import { MIRROR_INTRO_VOICE_CLIP_IDS } from './mirrorIntroVoiceIds';
import type { FactoryAudioJourney } from './factoryJourneys';
import type { AudioJourneyStage, ProceduralAudioPatch } from './types';

/**
 * The introduction: a free, 48-second first moment with Inner, set in the Mirror. Like The Induction it is deliberately
 * not part of FACTORY_AUDIO_JOURNEYS, so no list, mixer or recommendation offers it; it is started by name.
 *
 * Three lines are spoken in a low stack of tones and a wash of air, a mirror is crossed at 24 s (the stack steps up an
 * octave and the glass brightens), then the name, a bell, a descriptor and an invitation. Nothing is struck except
 * the bell, which is the same sound the Induction teaches. The sound's own shape over time is below as breakpoints
 * (seconds, level), so every number can be read and tested.
 */
export const MIRROR_INTRO_JOURNEY_ID = 'the-mirror-introduction';

/** The sound the introduction ends on: the shared Inner bell. Fixed, so it is always the one learned in the Induction. */
export const MIRROR_INTRO_SIGNAL_ID = 'bell';

const MIRROR = WORLD_PROFILES.mirror;
const STACK = MIRROR.binaural.stack;
const SECOND = 1_000;

/** The introduction's own slow beat. The night uses the world's sleep-safe beats instead. */
const INTRO_BEAT_HZ = 3.5;

/** The crossing, in seconds. */
export const MIRROR_CROSSING_SECONDS = 24;
export const MIRROR_INTRO_SECONDS = 48;

type Curve = ReadonlyArray<readonly [number, number]>;

/** The four levels of the Mirror's own sound, over the introduction. Piecewise linear. */
export const MIRROR_INTRO_CURVES = {
  /** Bowed glass an octave and a half under the arrival: on from 4 s, ducked to 12% before the crossing, gone by 38 s. */
  glassLow: [[0, 0], [4, 1], [19.5, 1], [21.5, 0.12], [33, 0.12], [38, 0]],
  /** The glass that returns after the crossing, brighter, filling to full by 39 s. */
  glassHigh: [[0, 0], [23, 0], [26.4, 0.12], [33, 0.12], [39, 1], [45, 1], [48, 0]],
  /** The arrival chord, swelling into the crossing and settling. */
  chord: [[0, 0], [14.5, 0], [24, 1], [25, 0.42], [26.4, 0.1], [30, 0.05], [48, 0.02]],
  /** The arrival air, rising from 16 s and falling away slowly. */
  air: [[0, 0], [16, 0], [24, 1], [25, 0.85], [28, 0.58], [33, 0.34], [37, 0.16], [45, 0.08], [48, 0.04]],
  /** Extra 3 dB under the third line, on top of the engine's own 3 dB, for the bed (noise and stack). Back to 1 once the line has gone. */
  bedDuck: [[0, 1], [19.5, 1], [21.5, 0.708], [24, 0.708], [25, 1], [48, 1]],
  /** How much the second (arrival) stack has replaced the first, stepping up over 6 s from the crossing. */
  arrival: [[0, 0], [24, 0], [30, 1], [48, 1]],
  /** The whole bed's fade-out at the end. */
  bedOut: [[0, 1], [45, 1], [48, 0]],
} satisfies Record<string, Curve>;

export function curveAt(curve: Curve, seconds: number): number {
  if (seconds <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i += 1) {
    if (seconds <= curve[i][0]) {
      const [t0, v0] = curve[i - 1];
      const [t1, v1] = curve[i];
      return v0 + ((v1 - v0) * (seconds - t0)) / (t1 - t0);
    }
  }
  return curve[curve.length - 1][1];
}

/**
 * Where each stage ends, in seconds. A stage ramps linearly from the last one's levels to its own over its whole length, so
 * the curves above are met exactly at every one of their corners and are straight lines between these.
 */
const BOUNDARIES = [4, 14.5, 16, 19.5, 21.5, 23, 24, 25, 26.4, 28, 30, 33, 37, 38, 39, 45, 48] as const;

const NOISE_GAIN = 0.14 * MIRROR.bed.noiseGainScale;
const BINAURAL_GAIN = 0.2 * 10 ** ((MIRROR.binaural.trimDb + MIRROR.binaural.levelDb) / 20);
const BREATH = MIRROR.binaural.breath;

const sound = (seconds: number): ProceduralAudioPatch => {
  const bed = curveAt(MIRROR_INTRO_CURVES.bedOut, seconds) * curveAt(MIRROR_INTRO_CURVES.bedDuck, seconds);
  const level = (value: number) => Math.round(value * 1_000_000) / 1_000_000;
  return {
    environment: 'mirror',
    environmentGain: 0,
    environmentIntensity: 0.4,
    identityPresence: 0,
    identityDensity: 0,
    identityVariety: 0,
    toneGain: 0,
    templeGain: 0,
    masterGain: 0.7,
    noiseColor: MIRROR.bed.noiseColor,
    noiseGain: level(NOISE_GAIN * bed),
    noiseHighCutHz: MIRROR.bed.noiseHighCutHz,
    noiseWidth: MIRROR.bed.noiseWidth,
    noiseDriftDb: MIRROR.bed.noiseDriftDb,
    noiseDriftSeconds: MIRROR.bed.noiseDriftSeconds,
    binauralCarrierHz: MIRROR.binaural.carrierHz,
    binauralDeltaHz: INTRO_BEAT_HZ,
    binauralGain: level(BINAURAL_GAIN * bed),
    binauralBreathDb: BREATH.depthDb.preparation,
    binauralBreathInSeconds: BREATH.inhaleSeconds,
    binauralBreathOutSeconds: BREATH.exhaleSeconds,
    binauralBreathVariation: BREATH.variation,
    binauralStack: 1,
    binauralArrivalCarrierHz: STACK!.arrivalCarrierHz,
    binauralArrivalDeltaHz: STACK!.arrivalBeatHz,
    binauralArrivalMix: level(curveAt(MIRROR_INTRO_CURVES.arrival, seconds)),
    mirrorGlassLow: level(curveAt(MIRROR_INTRO_CURVES.glassLow, seconds)),
    mirrorGlassHigh: level(curveAt(MIRROR_INTRO_CURVES.glassHigh, seconds)),
    mirrorChord: level(curveAt(MIRROR_INTRO_CURVES.chord, seconds)),
    mirrorAir: level(curveAt(MIRROR_INTRO_CURVES.air, seconds)),
    spatialMode: 'still',
    spatialDepth: 0,
  } as ProceduralAudioPatch;
};

type Placed = { id: string; atSeconds: number } & (
  | { type: 'voice'; clipId: string }
  | { type: 'walk'; direction: 'cross'; durationMs: number; signalGainScale: number }
  | { type: 'cue'; signalGainScale: number }
);

/**
 * Clips begin about 0.4 s after their event, so each is placed 0.4 s early; the times in the comments are when the first
 * word is heard.
 */
const VOICE_LEAD = 0.4;
/** The bell is much lower than in a night, as in the Induction: a sound to notice. To be set by ear on a device. */
const BELL_GAIN_SCALE = 0.3;

export const MIRROR_INTRO_EVENTS: readonly Placed[] = [
  // 3.9 s: "You spend a third of your life unaware."
  { id: 'mirror-line-1', atSeconds: 3.9 - VOICE_LEAD, type: 'voice', clipId: MIRROR_INTRO_VOICE_CLIP_IDS.line1 },
  // 10.4 s: "Most people think sleep is where the day ends."
  { id: 'mirror-line-2', atSeconds: 10.4 - VOICE_LEAD, type: 'voice', clipId: MIRROR_INTRO_VOICE_CLIP_IDS.line2 },
  // 16 s: the warp begins and swells for 8 s, lean left, to resolve at the crossing.
  { id: 'mirror-walk', atSeconds: MIRROR_CROSSING_SECONDS - 8, type: 'walk', direction: 'cross', durationMs: 8 * SECOND, signalGainScale: 1 },
  // 20.74 s: "Tonight, wake up inside it." The crossing follows at 24 s.
  { id: 'mirror-line-3', atSeconds: 20.74 - VOICE_LEAD, type: 'voice', clipId: MIRROR_INTRO_VOICE_CLIP_IDS.line3 },
  // 35.69 s: "Inner." and the shared bell at 36.25 s.
  { id: 'mirror-name', atSeconds: 35.69 - VOICE_LEAD, type: 'voice', clipId: MIRROR_INTRO_VOICE_CLIP_IDS.inner },
  { id: 'mirror-bell', atSeconds: 36.25, type: 'cue', signalGainScale: BELL_GAIN_SCALE },
  // 37.44 s: "Your overnight companion for the edge of consciousness."
  { id: 'mirror-descriptor', atSeconds: 37.44 - VOICE_LEAD, type: 'voice', clipId: MIRROR_INTRO_VOICE_CLIP_IDS.descriptor },
  // 41.75 s: "See what's waiting."
  { id: 'mirror-see', atSeconds: 41.75 - VOICE_LEAD, type: 'voice', clipId: MIRROR_INTRO_VOICE_CLIP_IDS.see },
];

const eventsIn = (startSeconds: number, endSeconds: number): AudioJourneyStage['spatialEvents'] =>
  MIRROR_INTRO_EVENTS.filter(event => event.atSeconds >= startSeconds && event.atSeconds < endSeconds).map(event => {
    const atMs = Math.round((event.atSeconds - startSeconds) * SECOND);
    if (event.type === 'voice') return { id: event.id, atMs, type: 'voice' as const, clipId: event.clipId };
    if (event.type === 'walk') return { id: event.id, atMs, type: 'walk' as const, direction: event.direction, durationMs: event.durationMs, signalGainScale: event.signalGainScale };
    return { id: event.id, atMs, type: 'cue' as const, signalGainScale: event.signalGainScale };
  });

const stages = (): AudioJourneyStage[] => {
  // A moment of true silence first, so nothing of the engine's default start state is ever heard.
  const silent: ProceduralAudioPatch = { ...sound(0), noiseGain: 0, binauralGain: 0, mirrorGlassLow: 0 };
  const list: AudioJourneyStage[] = [
    { id: 'hush', label: 'Hush', durationMs: SECOND, transitionMs: 0, target: silent, spatialEvents: [] },
  ];
  let start = 1;
  BOUNDARIES.forEach((end, index) => {
    const events = eventsIn(start, end);
    list.push({
      id: `mirror-${index + 1}`,
      label: 'Mirror',
      durationMs: Math.round((end - start) * SECOND),
      transitionMs: Math.round((end - start) * SECOND),
      target: sound(end),
      spatialEvents: events,
    });
    start = end;
  });
  return list;
};

export const MIRROR_INTRO_JOURNEY: FactoryAudioJourney = {
  id: MIRROR_INTRO_JOURNEY_ID,
  title: 'Introduction',
  subtitle: 'A first moment with Inner',
  durationLabel: '48 sec · Introduction',
  summary: 'Forty-eight seconds, through a mirror. For a longer, more immersive introduction, begin The Induction. Best with headphones.',
  fixedRecognitionSignalId: MIRROR_INTRO_SIGNAL_ID,
  timeline: {
    id: MIRROR_INTRO_JOURNEY_ID,
    title: 'Inner',
    seed: 2_044,
    fadeInMs: 500,
    protocolVersion: 3,
    stages: stages(),
    guidance: [
      { id: 'mirror-1', atMs: 3_900, heading: 'Inner', prompt: 'You spend a third of your life unaware.' },
      { id: 'mirror-2', atMs: 10_400, heading: 'Inner', prompt: 'Most people think sleep is where the day ends.' },
      { id: 'mirror-3', atMs: 20_740, heading: 'Inner', prompt: 'Tonight, wake up inside it.' },
      { id: 'mirror-4', atMs: 35_690, heading: 'Inner', prompt: 'Inner.' },
      { id: 'mirror-5', atMs: 37_440, heading: 'Inner', prompt: 'Your overnight companion for the edge of consciousness.' },
      { id: 'mirror-6', atMs: 41_750, heading: 'Inner', prompt: 'See what’s waiting.' },
    ],
  },
};
