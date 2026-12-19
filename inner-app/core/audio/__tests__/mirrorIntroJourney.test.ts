import { describe, expect, it, jest } from '@jest/globals';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_PROCEDURAL_AUDIO_CONFIG } from '../config';
import { FACTORY_AUDIO_JOURNEYS } from '../factoryJourneys';
import {
  curveAt, MIRROR_CROSSING_SECONDS, MIRROR_INTRO_CURVES, MIRROR_INTRO_JOURNEY, MIRROR_INTRO_JOURNEY_ID, MIRROR_INTRO_SECONDS, MIRROR_INTRO_SIGNAL_ID,
} from '../mirrorIntroJourney';
import { MIRROR_INTRO_VOICE_CLIP_IDS } from '../mirrorIntroVoiceIds';
import { compileAudioJourneyTimeline } from '../timeline';
import { resolvePlaybackStart } from '../../../src/core/subscriptions/playbackOrigin';
import { decideStart, environmentsOfTimeline, isPremiumOvernightEnvironment, playerStartFromRoute } from '../../../src/core/subscriptions/playbackPolicy';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('react-native-purchases', () => ({ __esModule: true, default: { getCustomerInfo: jest.fn() } }));

const ROOT = path.resolve(__dirname, '../../..');
const { timeline } = MIRROR_INTRO_JOURNEY;
const compiled = compileAudioJourneyTimeline(timeline, DEFAULT_PROCEDURAL_AUDIO_CONFIG);

/** Every event with its position in the whole journey, in seconds. */
function placed() {
  let offset = 0;
  const events: Array<{ id: string; type: string; at: number; clipId?: string; direction?: string; durationMs?: number }> = [];
  for (const item of timeline.stages) {
    for (const event of item.spatialEvents ?? []) events.push({ ...(event as any), at: (offset + event.atMs) / 1_000 });
    offset += item.durationMs;
  }
  return events;
}

describe('The Mirror introduction', () => {
  it('compiles and runs 48 seconds', () => {
    expect(compiled.totalDurationMs).toBe(MIRROR_INTRO_SECONDS * 1_000);
    expect(new Set(compiled.stages.map(item => item.id)).size).toBe(compiled.stages.length);
  });

  it('is free for everyone, though the Mirror is a premium night world', async () => {
    expect(environmentsOfTimeline(timeline)).toEqual(['mirror']);
    expect(isPremiumOvernightEnvironment('mirror')).toBe(true);
    // The real record is recognised as a shipped journey, so it starts without a membership check.
    const resolved = await resolvePlaybackStart({ playbackKind: 'factory' }, MIRROR_INTRO_JOURNEY as never, {} as never);
    expect(resolved).toMatchObject({ status: 'resolved', start: { kind: 'factory' } });
    if (resolved.status !== 'resolved') throw new Error('unreachable');
    for (const status of ['member', 'not_member', 'unknown'] as const) expect(decideStart(resolved.start, status)).toEqual({ allowed: true });
    // Anything else on the Mirror, even carrying the same id and a factory label, is a night and needs a membership.
    const altered = { ...MIRROR_INTRO_JOURNEY, timeline: { ...MIRROR_INTRO_JOURNEY.timeline, seed: 1 } };
    const other = await resolvePlaybackStart({ playbackKind: 'factory' }, altered as never, {} as never);
    if (other.status !== 'resolved') throw new Error('unreachable');
    expect(other.start.kind).toBe('overnight_new');
    expect(decideStart(other.start, 'not_member')).toMatchObject({ allowed: false });
    expect(FACTORY_AUDIO_JOURNEYS.map(item => item.id)).not.toContain(MIRROR_INTRO_JOURNEY_ID);
    expect(MIRROR_INTRO_JOURNEY.overnight).toBeUndefined();
  });

  it('starts in true silence and ends in it', () => {
    const first = compiled.stages[0].config;
    expect(first.noiseGain).toBe(0);
    expect(first.binauralGain).toBe(0);
    expect(first.mirrorGlassLow ?? 0).toBe(0);
    const last = compiled.stages[compiled.stages.length - 1].config;
    expect(last.noiseGain).toBe(0);
    expect(last.binauralGain).toBe(0);
    expect(last.mirrorGlassHigh ?? 0).toBe(0);
  });

  it('meets every corner of its curves at a stage boundary, so the sound is exactly what is written', () => {
    let seconds = 0;
    const boundaries: number[] = [];
    for (const item of timeline.stages) { seconds += item.durationMs / 1_000; boundaries.push(seconds); }
    for (const curve of [MIRROR_INTRO_CURVES.glassLow, MIRROR_INTRO_CURVES.glassHigh, MIRROR_INTRO_CURVES.chord, MIRROR_INTRO_CURVES.air, MIRROR_INTRO_CURVES.arrival, MIRROR_INTRO_CURVES.bedDuck]) {
      for (const [t] of curve) {
        if (t === 0 || t >= MIRROR_INTRO_SECONDS + 0.001) continue;
        expect(boundaries.some(b => Math.abs(b - t) < 1e-9)).toBe(true);
      }
    }
    // And the stage targets are the curves at those boundaries.
    const config = (end: number) => compiled.stages[boundaries.findIndex(b => Math.abs(b - end) < 1e-9)].config;
    expect(config(4).mirrorGlassLow).toBe(1);
    expect(config(21.5).mirrorGlassLow).toBeCloseTo(0.12, 6);
    expect(config(24).mirrorChord).toBe(1);
    expect(config(30).binauralArrivalMix).toBe(1);
    expect(config(39).mirrorGlassHigh).toBe(1);
  });

  it('puts the low glass under the voice and the crossing at 24 s, with the stack stepping up after it', () => {
    expect(MIRROR_CROSSING_SECONDS).toBe(24);
    expect(curveAt(MIRROR_INTRO_CURVES.glassLow, 20)).toBeLessThan(1);
    expect(curveAt(MIRROR_INTRO_CURVES.glassLow, 22)).toBeCloseTo(0.12, 2);
    expect(curveAt(MIRROR_INTRO_CURVES.arrival, 23.9)).toBe(0);
    expect(curveAt(MIRROR_INTRO_CURVES.arrival, 27)).toBeCloseTo(0.5, 6);
    expect(compiled.stages.every(item => item.config.binauralStack === 1 && item.config.binauralArrivalCarrierHz === 440 && item.config.binauralArrivalDeltaHz === 8)).toBe(true);
    // A bed that is 3 dB under during line 3, on top of the engine's own 3 dB.
    expect(curveAt(MIRROR_INTRO_CURVES.bedDuck, 22.5)).toBeCloseTo(10 ** (-3 / 20), 2);
  });

  it('speaks six lines, rings the shared bell once after the name, and walks through the glass ending at the crossing', () => {
    const events = placed();
    const voices = events.filter(event => event.type === 'voice');
    expect(voices.map(event => event.clipId)).toEqual(Object.values(MIRROR_INTRO_VOICE_CLIP_IDS));
    expect(MIRROR_INTRO_JOURNEY.fixedRecognitionSignalId).toBe(MIRROR_INTRO_SIGNAL_ID);
    const bells = events.filter(event => event.type === 'cue');
    expect(bells).toHaveLength(1);
    const name = voices.find(event => event.clipId === MIRROR_INTRO_VOICE_CLIP_IDS.inner)!;
    expect(bells[0].at).toBeGreaterThan(name.at);
    expect(bells[0].at - name.at).toBeLessThan(1.5);
    const walk = events.filter(event => event.type === 'walk');
    expect(walk).toHaveLength(1);
    expect(walk[0].at + (walk[0].durationMs ?? 0) / 1_000).toBeCloseTo(MIRROR_CROSSING_SECONDS, 6);
  });

  it('lets each line finish before the next begins, and never speaks over the walk’s resolution', () => {
    const voices = placed().filter(event => event.type === 'voice');
    const lengths: Record<string, number> = {};
    for (const id of Object.values(MIRROR_INTRO_VOICE_CLIP_IDS)) lengths[id] = wavSeconds(path.join(ROOT, `assets/voice/${id}.wav`));
    for (let i = 0; i < voices.length - 1; i += 1) {
      expect(voices[i].at + 0.4 + lengths[voices[i].clipId!]).toBeLessThan(voices[i + 1].at + 0.4 + 0.05);
    }
    const last = voices[voices.length - 1];
    expect(last.at + 0.4 + lengths[last.clipId!]).toBeLessThan(MIRROR_INTRO_SECONDS - 1);
  });

  it('ships a mono 16-bit recording for each line, and nothing else under its name', () => {
    const ids = Object.values(MIRROR_INTRO_VOICE_CLIP_IDS);
    const shipped = fs.readdirSync(path.join(ROOT, 'assets/voice')).filter(name => name.startsWith('mirror-intro-')).map(name => name.replace(/\.wav$/, ''));
    expect([...shipped].sort()).toEqual([...ids].sort());
    for (const id of ids) {
      const buffer = fs.readFileSync(path.join(ROOT, `assets/voice/${id}.wav`));
      expect(buffer.readUInt16LE(20)).toBe(1);
      expect(buffer.readUInt16LE(22)).toBe(1);
      expect(buffer.readUInt16LE(34)).toBe(16);
      expect(wavSeconds(path.join(ROOT, `assets/voice/${id}.wav`))).toBeLessThanOrEqual(20);
    }
  });

  it('carries captions for the same words at the same moments', () => {
    expect(MIRROR_INTRO_JOURNEY.timeline.guidance!.map(cue => cue.atMs)).toEqual([3_900, 10_400, 20_740, 35_690, 37_440, 41_750]);
    expect(MIRROR_INTRO_JOURNEY.timeline.guidance![4].prompt).toBe('Your overnight companion for the edge of consciousness.');
  });
});

function wavSeconds(file: string): number {
  const buffer = fs.readFileSync(file);
  let offset = 12;
  let rate = 0; let channels = 1; let bits = 16; let bytes = 0;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    if (id === 'fmt ') { channels = buffer.readUInt16LE(offset + 10); rate = buffer.readUInt32LE(offset + 12); bits = buffer.readUInt16LE(offset + 22); }
    if (id === 'data') { bytes = size; break; }
    offset += 8 + size + (size % 2);
  }
  return bytes / (rate * channels * (bits / 8));
}
