import { describe, expect, it } from '@jest/globals';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_PROCEDURAL_AUDIO_CONFIG, normalizeProceduralAudioConfig } from '../config';
import { MIRROR_NIGHT, mirrorPatch, mirrorSleepStage } from '../mirrorNight';
import { overnightJourney } from '../overnightJourney';
import { compileOvernightProtocol, createRecognitionOvernightProtocol } from '../overnightProtocol';
import { compileAudioJourneyTimeline } from '../timeline';
import { WORLD_PROFILES } from '../worldProfiles';

const ROOT = path.resolve(__dirname, '../../..');
const dir = path.join(ROOT, 'modules/inner-audio/android/src/main/java/expo/modules/inneraudio');
const anchorKt = fs.readFileSync(path.join(dir, 'MirrorAnchor.kt'), 'utf8');
const engineKt = fs.readFileSync(path.join(dir, 'ProceduralAudioEngine.kt'), 'utf8');
const recordsKt = fs.readFileSync(path.join(dir, 'Records.kt'), 'utf8');
const swiftAll = fs.readFileSync(path.join(ROOT, 'modules/inner-audio/ios/InnerAudioModule.swift'), 'utf8');
const anchorSwift = swiftAll.slice(swiftAll.indexOf('final class MirrorAnchor'));

function night() {
  const protocol = compileOvernightProtocol(createRecognitionOvernightProtocol({
    environment: 'mirror', feel: 'gentle', sleepDurationMinutes: 480, cuePlan: 'standard', signalId: 'bell',
  }), DEFAULT_PROCEDURAL_AUDIO_CONFIG);
  const journey = overnightJourney('mirror', 'gentle', protocol, false, 6284);
  return { protocol, timeline: compileAudioJourneyTimeline(journey.timeline, DEFAULT_PROCEDURAL_AUDIO_CONFIG) };
}

describe("the Mirror as a night world", () => {
  it('leaves every other world untouched', () => {
    for (const world of ['ocean', 'abyssal', 'forest', 'temple', 'cosmic', 'fire', 'none', 'sanctum'] as const) {
      expect(mirrorPatch(world, 'earlySleep', 0.1)).toEqual({});
    }
  });

  it('keeps the glass present awake and in the first hour, eases it back, and leaves the bed owning late sleep', () => {
    const { awake, early, mid, late } = { awake: MIRROR_NIGHT.preparation, early: MIRROR_NIGHT.earlySleep, mid: MIRROR_NIGHT.midSleep, late: MIRROR_NIGHT.lateSleep };
    expect(early.glassLow).toBeGreaterThanOrEqual(0.7);
    expect(early.glassHigh).toBeGreaterThan(0);
    expect(mid.glassLow).toBeLessThan(early.glassLow);
    expect(mid.glassHigh).toBeLessThan(early.glassHigh);
    expect(late.glassHigh).toBe(0);
    expect(late.glassLow).toBeLessThan(0.2);
    expect(late.noiseLift).toBeGreaterThan(mid.noiseLift);
    expect(mid.noiseLift).toBeGreaterThan(early.noiseLift);
    // The bed warms and widens as sleep deepens.
    expect(late.noiseHighCutHz).toBeLessThan(mid.noiseHighCutHz);
    expect(mid.noiseHighCutHz).toBeLessThan(early.noiseHighCutHz);
    expect(early.noiseHighCutHz).toBeLessThan(awake.noiseHighCutHz);
    expect(late.noiseDriftSeconds).toBeGreaterThan(early.noiseDriftSeconds);
    // The bloom is the introduction's: never in a night.
    expect(mirrorPatch('mirror', 'lateSleep')).toMatchObject({ mirrorChord: 0, mirrorAir: 0 });
  });

  it('stages sleep by how long it has lasted', () => {
    expect(mirrorSleepStage(0)).toBe('earlySleep');
    expect(mirrorSleepStage(59.9)).toBe('earlySleep');
    expect(mirrorSleepStage(60)).toBe('midSleep');
    expect(mirrorSleepStage(239.9)).toBe('midSleep');
    expect(mirrorSleepStage(240)).toBe('lateSleep');
  });

  it('plays the walk every 40 to 120 s awake and in the first hour, every 3 to 5 minutes through the middle, and every 20 to 30 minutes late', () => {
    for (const stage of ['preparation', 'descent', 'earlySleep'] as const) {
      expect(MIRROR_NIGHT[stage].anchorMinS).toBeGreaterThanOrEqual(40);
      expect(MIRROR_NIGHT[stage].anchorMaxS).toBeLessThanOrEqual(120);
    }
    expect([MIRROR_NIGHT.midSleep.anchorMinS, MIRROR_NIGHT.midSleep.anchorMaxS]).toEqual([180, 300]);
    expect([MIRROR_NIGHT.lateSleep.anchorMinS, MIRROR_NIGHT.lateSleep.anchorMaxS]).toEqual([1_200, 1_800]);
  });

  it('has sleep-safe beats and is a stack world', () => {
    const { beatHz, stack } = WORLD_PROFILES.mirror.binaural;
    for (const beat of Object.values(beatHz)) expect(beat).toBeGreaterThanOrEqual(4.5);
    expect(beatHz.remSleep).toBeGreaterThanOrEqual(5);
    expect(stack).toBeDefined();
  });

  it('builds a night whose every stage carries the Mirror, changing at one hour and four hours of sleep', () => {
    const { timeline } = night();
    expect(timeline.stages[0].id).toBe('learn');
    let at = 0;
    const starts: Array<{ id: string; startMs: number; config: (typeof timeline.stages)[number]['config'] }> = [];
    for (const stage of timeline.stages) { starts.push({ id: stage.id, startMs: at, config: stage.config }); at += stage.durationMs; }
    // Return is silent, and its walk is off.
    expect(starts[starts.length - 1].config.mirrorAnchor ?? 0).toBe(0);
    for (const { config } of starts.slice(0, -1)) {
      expect(config.environment).toBe('mirror');
      expect(config.binauralStack).toBe(1);
      expect(config.mirrorGlassLow ?? 0).toBeGreaterThan(0);
      expect(config.mirrorAnchor ?? 0).toBeGreaterThan(0);
      expect(config.mirrorAnchorMinS ?? 0).toBeGreaterThan(0);
      expect(config.mirrorAnchorMaxS ?? 0).toBeGreaterThan(0);
      expect(config.mirrorChord ?? 0).toBe(0);
      expect(config.mirrorAir ?? 0).toBe(0);
      expect(config.binauralDeltaHz).toBeGreaterThanOrEqual(4.5);
    }
    const descent = starts.find(item => item.id === 'overnight-descent-1')!;
    const sleepBeginsMs = descent.startMs + 30 * 60_000;
    const sleepStages = starts.filter(item => item.startMs >= sleepBeginsMs && !item.id.startsWith('overnight-return'));
    for (const { startMs, config } of sleepStages) {
      const stage = mirrorSleepStage((startMs - sleepBeginsMs) / 60_000);
      const expected = MIRROR_NIGHT[stage];
      expect([startMs, config.mirrorAnchorMinS, config.mirrorAnchorMaxS]).toEqual([startMs, expected.anchorMinS, expected.anchorMaxS]);
      expect(config.mirrorGlassHigh ?? 0).toBe(expected.glassHigh);
      expect(config.noiseHighCutHz).toBe(expected.noiseHighCutHz);
    }
    // Every one of the three sleep stages is heard, and the cut falls exactly on the hour and the fourth hour.
    const kinds = new Set(sleepStages.map(item => item.config.mirrorAnchorMinS));
    expect(kinds).toEqual(new Set([40, 180, 1_200]));
    for (const minutes of [60, 240]) {
      expect(sleepStages.some(item => Math.abs(item.startMs - (sleepBeginsMs + minutes * 60_000)) < 1)).toBe(true);
    }
    // A recognition window is a cue window: it keeps the stage it falls in and the engine holds the walk back around the cue.
    expect(starts.filter(item => item.id.startsWith('overnight-recognition-window')).length).toBeGreaterThan(0);
  });

  it('leaves the walk out of the config when it is off, so no other world serialises differently', () => {
    const plain = normalizeProceduralAudioConfig({});
    expect(JSON.stringify(normalizeProceduralAudioConfig({ mirrorAnchor: 0, mirrorAnchorMinS: 0, mirrorAnchorMaxS: 0 }))).toBe(JSON.stringify(plain));
    expect(normalizeProceduralAudioConfig({ mirrorAnchor: 9, mirrorAnchorMinS: 99_999, mirrorAnchorMaxS: 99_999 })).toMatchObject({ mirrorAnchor: 1, mirrorAnchorMinS: 7_200, mirrorAnchorMaxS: 7_200 });
  });
});

describe('the night walk in both engines', () => {
  const constants: Array<[string, string, string]> = [
    ['SWELL_SECONDS = 4.0', 'swellSeconds = 4.0', 'swell'],
    ['RESERVE_SECONDS = 12.5', 'reserveSeconds = 12.5', 'reserve'],
    ['RECOVERY_SECONDS = 6.0', 'recoverySeconds = 6.0', 'recovery'],
    ['SALIENCE = 0.5', 'salience = 0.5', 'salience'],
    ['doubleArrayOf(220.0, 275.0, 330.0)', '[220.0, 275.0, 330.0]', 'pitches'],
  ];
  it.each(constants)('shares %s', (kotlin, swift) => {
    expect(anchorKt).toContain(kotlin);
    expect(anchorSwift).toContain(swift);
  });

  it('is wired the same way in both engines, ahead of the walk', () => {
    expect(engineKt).toContain('mirrorAnchor.render(sampleRate, target.mirrorAnchor, target.mirrorAnchorMinS, target.mirrorAnchorMaxS, worldSalience, mirrorWalk)');
    expect(swiftAll).toContain('mirrorAnchor.render(sampleRate: sampleRate, level: target.mirrorAnchor, minSeconds: target.mirrorAnchorMinS, maxSeconds: target.mirrorAnchorMaxS, salience: worldSalience, walk: mirrorWalk)');
    expect(engineKt.indexOf('mirrorAnchor.render(')).toBeLessThan(engineKt.indexOf('mirrorWalk.render(sampleRate)'));
    expect(swiftAll.indexOf('mirrorAnchor.render(')).toBeLessThan(swiftAll.indexOf('mirrorWalk.render(sampleRate: sampleRate)'));
    for (const field of ['mirrorAnchor', 'mirrorAnchorMinS', 'mirrorAnchorMaxS']) {
      expect(recordsKt).toContain(`var ${field}: Double = 0.0`);
      expect(swiftAll).toContain(`@Field var ${field} = 0.0`);
      expect(swiftAll).toContain(`${field}: clamp(raw.${field}`);
    }
  });

  it('does nothing at level 0, waits for the salience scheduler, and uses the small shape', () => {
    expect(anchorKt).toContain('if (level <= 0.0 || minSeconds <= 0.0)');
    expect(anchorSwift).toContain('if level <= 0 || minSeconds <= 0');
    expect(anchorKt).toContain('salience.reserve(');
    expect(anchorSwift).toContain('salience.reserve(');
    expect(anchorKt).toContain('MirrorWalk.KIND_SMALL');
    expect(anchorSwift).toContain('MirrorWalk.kindSmall');
  });
});
