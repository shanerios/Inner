import { describe, expect, it } from '@jest/globals';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_PROCEDURAL_AUDIO_CONFIG, normalizeProceduralAudioConfig } from '../config';
import { MIRROR_NIGHT, mirrorPatch } from '../mirrorNight';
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

  it('keeps the glass present awake and in early sleep, and steps it back, with the bed forward, in later sleep', () => {
    const { early, late, awake } = { early: MIRROR_NIGHT.earlySleep, late: MIRROR_NIGHT.lateSleep, awake: MIRROR_NIGHT.preparation };
    expect(early.glassLow).toBeGreaterThanOrEqual(0.7);
    expect(early.glassHigh).toBeGreaterThan(0);
    expect(late.glassHigh).toBe(0);
    expect(late.glassLow).toBeLessThan(early.glassLow);
    expect(late.noiseLift).toBeGreaterThan(early.noiseLift);
    // The bed warms and widens as sleep deepens.
    expect(late.noiseHighCutHz).toBeLessThan(early.noiseHighCutHz);
    expect(early.noiseHighCutHz).toBeLessThan(awake.noiseHighCutHz);
    expect(late.noiseDriftSeconds).toBeGreaterThan(early.noiseDriftSeconds);
    // The bloom is the introduction's: never in a night.
    expect(mirrorPatch('mirror', 'lateSleep')).toMatchObject({ mirrorChord: 0, mirrorAir: 0 });
  });

  it('plays the walk about every 1 to 2 minutes awake and in early sleep, and every 20 to 30 minutes in later sleep', () => {
    for (const stage of ['preparation', 'descent', 'earlySleep'] as const) {
      const every = MIRROR_NIGHT[stage].anchorEveryS;
      expect(every * 0.8).toBeGreaterThanOrEqual(60);
      expect(every * 1.2).toBeLessThanOrEqual(120);
    }
    const late = MIRROR_NIGHT.lateSleep.anchorEveryS;
    expect(late * 0.8).toBeGreaterThanOrEqual(20 * 60);
    expect(late * 1.2).toBeLessThanOrEqual(30 * 60);
  });

  it('has sleep-safe beats and is a stack world', () => {
    const { beatHz, stack } = WORLD_PROFILES.mirror.binaural;
    for (const beat of Object.values(beatHz)) expect(beat).toBeGreaterThanOrEqual(4.5);
    expect(beatHz.remSleep).toBeGreaterThanOrEqual(5);
    expect(stack).toBeDefined();
  });

  it('builds a night whose every stage carries the Mirror, and stays inside the engine limits', () => {
    const { timeline } = night();
    const ids = timeline.stages.map(stage => stage.id);
    expect(ids[0]).toBe('learn');
    for (const stage of timeline.stages) {
      const config = stage.config;
      expect(config.environment).toBe('mirror');
      expect(config.binauralStack).toBe(1);
      expect(config.mirrorGlassLow ?? 0).toBeGreaterThan(0);
      expect(config.mirrorAnchor ?? 0).toBeGreaterThan(0);
      expect(config.mirrorAnchorEveryS ?? 0).toBeGreaterThan(0);
      expect(config.mirrorChord ?? 0).toBe(0);
      expect(config.mirrorAir ?? 0).toBe(0);
      expect(config.binauralDeltaHz).toBeGreaterThanOrEqual(4.5);
    }
    const sleep = timeline.stages.filter(stage => stage.id.startsWith('overnight-sleep-protection'));
    const first = sleep.filter(stage => stage.id.startsWith('overnight-sleep-protection-1-'));
    const later = sleep.filter(stage => !stage.id.startsWith('overnight-sleep-protection-1-'));
    expect(first.length).toBeGreaterThan(0);
    expect(later.length).toBeGreaterThan(1);
    for (const stage of first) {
      expect(stage.config.mirrorAnchorEveryS).toBe(MIRROR_NIGHT.earlySleep.anchorEveryS);
      expect(stage.config.mirrorGlassHigh ?? 0).toBeGreaterThan(0);
    }
    for (const stage of later) {
      expect(stage.config.mirrorAnchorEveryS).toBe(MIRROR_NIGHT.lateSleep.anchorEveryS);
      expect(stage.config.mirrorGlassHigh ?? 0).toBe(0);
      expect(stage.config.noiseHighCutHz).toBe(MIRROR_NIGHT.lateSleep.noiseHighCutHz);
    }
    // The walk fires as a signature, so a cue window inherits it and the engine holds it back around the cue.
    const windows = timeline.stages.filter(stage => stage.id.startsWith('overnight-recognition-window'));
    expect(windows.length).toBeGreaterThan(0);
  });

  it('leaves the walk out of the config when it is off, so no other world serialises differently', () => {
    const plain = normalizeProceduralAudioConfig({});
    expect(JSON.stringify(normalizeProceduralAudioConfig({ mirrorAnchor: 0, mirrorAnchorEveryS: 0 }))).toBe(JSON.stringify(plain));
    expect(normalizeProceduralAudioConfig({ mirrorAnchor: 9, mirrorAnchorEveryS: 99_999 })).toMatchObject({ mirrorAnchor: 1, mirrorAnchorEveryS: 3_600 });
  });
});

describe('the night walk in both engines', () => {
  const constants: Array<[string, string, string]> = [
    ['SWELL_SECONDS = 4.0', 'swellSeconds = 4.0', 'swell'],
    ['RESERVE_SECONDS = 12.5', 'reserveSeconds = 12.5', 'reserve'],
    ['RECOVERY_SECONDS = 6.0', 'recoverySeconds = 6.0', 'recovery'],
    ['SALIENCE = 0.5', 'salience = 0.5', 'salience'],
    ['GAP_MIN_SCALE = 0.8', 'gapMinScale = 0.8', 'gap min'],
    ['GAP_SPREAD_SCALE = 0.4', 'gapSpreadScale = 0.4', 'gap spread'],
    ['FIRST_GAP_SCALE = 0.35', 'firstGapScale = 0.35', 'first gap'],
    ['doubleArrayOf(220.0, 275.0, 330.0)', '[220.0, 275.0, 330.0]', 'pitches'],
  ];
  it.each(constants)('shares %s', (kotlin, swift) => {
    expect(anchorKt).toContain(kotlin);
    expect(anchorSwift).toContain(swift);
  });

  it('is wired the same way in both engines, ahead of the walk', () => {
    expect(engineKt).toContain('mirrorAnchor.render(sampleRate, target.mirrorAnchor, target.mirrorAnchorEveryS, worldSalience, mirrorWalk)');
    expect(swiftAll).toContain('mirrorAnchor.render(sampleRate: sampleRate, level: target.mirrorAnchor, everySeconds: target.mirrorAnchorEveryS, salience: worldSalience, walk: mirrorWalk)');
    expect(engineKt.indexOf('mirrorAnchor.render(')).toBeLessThan(engineKt.indexOf('mirrorWalk.render(sampleRate)'));
    expect(swiftAll.indexOf('mirrorAnchor.render(')).toBeLessThan(swiftAll.indexOf('mirrorWalk.render(sampleRate: sampleRate)'));
    for (const field of ['mirrorAnchor', 'mirrorAnchorEveryS']) {
      expect(recordsKt).toContain(`var ${field}: Double = 0.0`);
      expect(swiftAll).toContain(`@Field var ${field} = 0.0`);
      expect(swiftAll).toContain(`${field}: clamp(raw.${field}`);
    }
  });

  it('does nothing at level 0, waits for the salience scheduler, and uses the small shape', () => {
    expect(anchorKt).toContain('if (level <= 0.0 || everySeconds <= 0.0)');
    expect(anchorSwift).toContain('if level <= 0 || everySeconds <= 0');
    expect(anchorKt).toContain('salience.reserve(');
    expect(anchorSwift).toContain('salience.reserve(');
    expect(anchorKt).toContain('MirrorWalk.KIND_SMALL');
    expect(anchorSwift).toContain('MirrorWalk.kindSmall');
  });
});
