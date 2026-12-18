import { describe, expect, it } from '@jest/globals';
import { binauralForWorld, noiseForWorld, OVERNIGHT_WORLD_PROFILES, WORLD_PROFILES } from '../worldProfiles';

const WORLD_IDS = ['ocean', 'abyssal', 'wind', 'fire', 'cosmic', 'forest', 'temple', 'sanctum', 'mirror'] as const;

describe('procedural world profiles', () => {
  it('defines one complete profile for every procedural world', () => {
    expect(Object.keys(WORLD_PROFILES).sort()).toEqual([...WORLD_IDS].sort());
    for (const id of WORLD_IDS) {
      const world = WORLD_PROFILES[id];
      expect(world.id).toBe(id);
      expect(world.foundation.length).toBeGreaterThan(0);
      expect(world.signatures.length).toBeGreaterThan(0);
      expect(world.recognitionRecoverySeconds).toBeGreaterThanOrEqual(2);
      for (const value of [world.acoustics.absorption, world.acoustics.diffusion, world.acoustics.width]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it('keeps the sanctum out of the overnight worlds and on its own carrier', () => {
    // It belongs to the Induction alone: a night is never offered it, and it shares no carrier with any other world.
    expect(OVERNIGHT_WORLD_PROFILES.map((world) => world.id)).not.toContain('sanctum');
    const others = Object.values(WORLD_PROFILES).filter((world) => world.id !== 'sanctum').map((world) => world.binaural.carrierHz);
    expect(others).not.toContain(WORLD_PROFILES.sanctum.binaural.carrierHz);
    // It renders through the Temple's hall, so it keeps the Temple's foundation.
    expect(WORLD_PROFILES.sanctum.foundation).toEqual(WORLD_PROFILES.temple.foundation);
  });

  it('keeps rare event identities unique and salience bounded', () => {
    const ids = Object.values(WORLD_PROFILES).flatMap((world) => world.events.map((event) => event.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const world of Object.values(WORLD_PROFILES)) {
      for (const event of world.events) {
        expect(event.salience).toBeGreaterThanOrEqual(0);
        expect(event.salience).toBeLessThanOrEqual(1);
        expect(event.recoverySeconds).toBeGreaterThan(0);
      }
    }
  });

  it('gives every world a bed with a stated goal, atmosphere and basis', () => {
    for (const world of Object.values(WORLD_PROFILES)) {
      expect(['white', 'pink', 'brown', 'grey']).toContain(world.bed.noiseColor);
      expect(world.bed.noiseGainScale).toBeGreaterThanOrEqual(0.25);
      expect(world.bed.noiseGainScale).toBeLessThanOrEqual(1.5);
      expect(world.bed.noiseWidth).toBeGreaterThanOrEqual(0);
      expect(world.bed.noiseWidth).toBeLessThanOrEqual(1);
      expect(world.bed.noiseDriftDb).toBeGreaterThanOrEqual(0);
      expect(world.bed.noiseDriftDb).toBeLessThanOrEqual(8);
      expect(world.bed.noiseDriftSeconds).toBeGreaterThanOrEqual(3);
      expect(world.bed.noiseDriftSeconds).toBeLessThanOrEqual(40);
      expect(world.bed.noiseHighCutHz).toBeGreaterThanOrEqual(300);
      expect(world.bed.noiseHighCutHz).toBeLessThanOrEqual(20_000);
      expect(world.bed.remNoiseTaper).toBeGreaterThanOrEqual(0.4);
      expect(world.bed.remNoiseTaper).toBeLessThanOrEqual(1);
      expect(world.bed.binauralGainScale).toBeGreaterThanOrEqual(0);
      expect(world.bed.binauralGainScale).toBeLessThanOrEqual(1.5);
      for (const text of Object.values(world.bed.rationale)) expect(text.trim().length).toBeGreaterThan(20);
    }
  });

  it('names a bed that departs from the shared one only where its basis is stated', () => {
    // A world whose bed is not the shared pink one must say what it rests on.
    for (const world of Object.values(WORLD_PROFILES)) {
      if (world.bed.noiseColor !== 'pink' || world.bed.noiseGainScale !== 1) {
        expect(world.bed.rationale.basis).toMatch(/theory|research|measur|stud/i);
      }
    }
  });

  it('leaves the noise of a preparation stage alone for a world on the shared bed, and gives the others their own', () => {
    const designed = { noiseColor: 'pink' as const, noiseGain: 0.14 };
    expect(noiseForWorld('wind', designed)).toBe(designed);
    expect(noiseForWorld('ocean', designed)).toEqual({ noiseColor: 'brown', noiseGain: 0.14 * 0.5, noiseHighCutHz: 20_000, noiseWidth: 1, noiseDriftDb: 5, noiseDriftSeconds: 6 });
    expect(noiseForWorld('abyssal', designed)).toEqual({ noiseColor: 'brown', noiseGain: 0.14 * 0.75, noiseHighCutHz: 20_000, noiseWidth: 1, noiseDriftDb: 4.5, noiseDriftSeconds: 12 });
    expect(noiseForWorld('fire', designed)).toEqual({ noiseColor: 'brown', noiseGain: 0.14 * 0.5, noiseHighCutHz: 20_000, noiseWidth: 1, noiseDriftDb: 3, noiseDriftSeconds: 8 });
    expect(noiseForWorld('temple', designed)).toEqual({ noiseColor: 'pink', noiseGain: 0.14 * 0.63, noiseHighCutHz: 1_800, noiseWidth: 1, noiseDriftDb: 2, noiseDriftSeconds: 20 });
    expect(noiseForWorld('cosmic', designed)).toEqual({ noiseColor: 'pink', noiseGain: 0.14 * 0.5, noiseHighCutHz: 4_000, noiseWidth: 1, noiseDriftDb: 3, noiseDriftSeconds: 16 });
    // A stage designed brown (the end of preparation) takes the world's own color.
    expect(noiseForWorld('forest', { noiseColor: 'brown', noiseGain: 0.14 }).noiseColor).toBe('brown');
    expect(noiseForWorld('temple', { noiseColor: 'brown', noiseGain: 0.14 }).noiseColor).toBe('pink');
  });

  it('gives every world a binaural field that stays out of delta and admits it is theory', () => {
    for (const world of Object.values(WORLD_PROFILES)) {
      const { carrierHz, beatHz, trimDb, rationale } = world.binaural;
      expect(carrierHz).toBeGreaterThanOrEqual(200);
      expect(carrierHz).toBeLessThanOrEqual(500);
      expect(world.binaural.levelDb).toBeLessThanOrEqual(0);
      expect(world.binaural.levelDb).toBeGreaterThanOrEqual(-24);
      expect(trimDb).toBeLessThanOrEqual(0);
      expect(trimDb).toBeGreaterThanOrEqual(-8);
      // The wind keeps the app's original field, whose preparation ends at 4 Hz; every designed world stays out of delta.
      // The mirror is heard awake for under a minute and never through a night, so its 3.5 Hz beat is exempt from the sleep rules.
      for (const beat of Object.values(beatHz)) {
        if (world.id !== 'wind' && world.id !== 'mirror') expect(beat).toBeGreaterThanOrEqual(4.5);
        expect(beat).toBeLessThanOrEqual(9.5);
      }
      // Through the REM-rich hours the beat is not held in slow territory.
      if (world.id !== 'mirror') expect(beatHz.remSleep).toBeGreaterThanOrEqual(5);
      expect(beatHz.earlySleep).toBeGreaterThanOrEqual(beatHz.descent);
      expect(rationale).toMatch(/theory|research|stud|measur/i);
    }
    // Only the wind keeps the field the app began with.
    expect(WORLD_PROFILES.wind.binaural).toEqual({ carrierHz: 208, beatHz: { entry: 8, prepEnd: 4, descent: 5, earlySleep: 5, remSleep: 5 }, trimDb: 0, levelDb: 0, breath: expect.any(Object), rationale: expect.any(String) });
    // The wind is not made to breathe; every designed world's layer does, and settles as sleep deepens.
    expect(Object.values(WORLD_PROFILES.wind.binaural.breath.depthDb)).toEqual([0, 0, 0, 0]);
    for (const id of ['ocean', 'abyssal', 'forest', 'fire', 'temple', 'cosmic'] as const) {
      const { depthDb, inhaleSeconds, exhaleSeconds, variation } = WORLD_PROFILES[id].binaural.breath;
      expect(depthDb.preparation).toBeLessThanOrEqual(12);
      expect(depthDb.descent).toBeLessThanOrEqual(depthDb.preparation);
      expect(depthDb.earlySleep).toBeLessThan(depthDb.descent);
      expect(depthDb.remSleep).toBeLessThan(depthDb.earlySleep);
      expect(depthDb.remSleep).toBeGreaterThan(0);
      // A longer exhale than inhale, at a slow pace, never a metronome.
      expect(exhaleSeconds).toBeGreaterThan(inhaleSeconds);
      expect(inhaleSeconds + exhaleSeconds).toBeGreaterThanOrEqual(10);
      expect(variation).toBeGreaterThan(0);
      expect(variation).toBeLessThanOrEqual(0.3);
    }
    // Every designed world's binaural layer sits 10 dB under the level the app began with.
    for (const id of ['ocean', 'abyssal', 'forest', 'fire', 'temple', 'cosmic'] as const) expect(WORLD_PROFILES[id].binaural.levelDb).toBe(-10);
    for (const id of ['ocean', 'abyssal', 'forest', 'fire', 'temple', 'cosmic'] as const) expect(WORLD_PROFILES[id].binaural.carrierHz).not.toBe(208);
    // The carriers are distinct enough to be told apart, and the temple's is its bowl.
    expect(new Set(['ocean', 'abyssal', 'forest', 'fire', 'temple', 'cosmic'].map(id => WORLD_PROFILES[id as 'ocean'].binaural.carrierHz)).size).toBe(6);
    expect(WORLD_PROFILES.temple.binaural.beatHz.remSleep).toBe(6.68);
    // The temple's carrier is the octave beneath its bowl's 482.61 Hz.
    expect(WORLD_PROFILES.temple.binaural.carrierHz).toBeCloseTo(482.61 / 2, 0);
  });

  it('keeps the shape of the preparation on the world\'s own carrier and beat, and leaves the wind exactly as designed', () => {
    const designed = { learn: [218, 8, 0.2], rehearse: [212, 7, 0.24], drift: [202, 5.5, 0.2], release: [194, 4, 0.14] } as const;
    for (const [stage, [carrier, beat, gain]] of Object.entries(designed)) {
      // The wind is the app as it was: nothing to override.
      expect(binauralForWorld('wind', stage, { binauralCarrierHz: carrier, binauralDeltaHz: beat, binauralGain: gain })).toEqual({});
    }
    const learn = binauralForWorld('temple', 'learn', { binauralCarrierHz: 218, binauralDeltaHz: 8, binauralGain: 0.2 });
    expect(learn.binauralDeltaHz).toBeCloseTo(6.68, 10);
    expect(learn.binauralCarrierHz).toBeCloseTo(218 * 241.3 / 208, 10);
    expect(learn.binauralGain).toBeCloseTo(0.2 * 10 ** ((-1.2 - 10) / 20), 10);
    // The preparation breathes at the world's full depth.
    expect(learn).toMatchObject({ binauralBreathDb: 10, binauralBreathInSeconds: 4, binauralBreathOutSeconds: 8, binauralBreathVariation: 0.15 });
    // The abyssal's own reduction now reaches the preparation as well as the descent.
    expect(binauralForWorld('abyssal', 'learn', { binauralGain: 0.2 }).binauralGain).toBeCloseTo(0.2 * 0.6 * 10 ** ((-0.5 - 10) / 20), 10);
    // The carrier still falls a little toward sleep, and the beat runs from the entry beat to the end-of-preparation beat.
    const stages = ['learn', 'rehearse', 'drift', 'release'].map(stage => binauralForWorld('ocean', stage, { binauralCarrierHz: designed[stage as 'learn'][0], binauralDeltaHz: designed[stage as 'learn'][1] }));
    expect(stages.map(stage => stage.binauralDeltaHz)).toEqual([7, 7 + (6.2 - 7) * 0.25, 7 + (6.2 - 7) * 0.625, 6.2]);
    for (let i = 1; i < stages.length; i++) expect(stages[i].binauralCarrierHz!).toBeLessThan(stages[i - 1].binauralCarrierHz!);
    // Fields the stage did not have are not invented.
    const onlyTheBreath = { binauralBreathDb: 10, binauralBreathInSeconds: 4, binauralBreathOutSeconds: 8, binauralBreathVariation: 0.15 };
    expect(binauralForWorld('ocean', 'learn', {})).toEqual(onlyTheBreath);
    expect(binauralForWorld('ocean', 'not-a-stage', { binauralDeltaHz: 8 })).toEqual(onlyTheBreath);
  });

  it('gives the mirror a stack, which no overnight world has, and keeps it out of every night', () => {
    expect(WORLD_PROFILES.mirror.binaural.stack).toEqual({ arrivalCarrierHz: 440, arrivalBeatHz: 8 });
    expect(binauralForWorld('mirror', 'learn', { binauralCarrierHz: 208 })).toMatchObject({
      binauralStack: 1, binauralArrivalCarrierHz: 440, binauralArrivalDeltaHz: 8, binauralCarrierHz: 220,
    });
    for (const world of Object.values(WORLD_PROFILES)) if (world.id !== 'mirror') expect(world.binaural.stack).toBeUndefined();
    for (const id of ['ocean', 'abyssal', 'forest', 'temple', 'cosmic', 'fire', 'sanctum'] as const) {
      expect(binauralForWorld(id, 'learn', { binauralCarrierHz: 208 })).not.toHaveProperty('binauralStack');
    }
    expect(OVERNIGHT_WORLD_PROFILES.map((world) => world.id)).not.toContain('mirror');
  });

  it('drives the overnight picker from the same world catalog', () => {
    expect(OVERNIGHT_WORLD_PROFILES.map((world) => world.id)).toEqual([
      'ocean', 'abyssal', 'forest', 'temple', 'cosmic', 'fire',
    ]);
  });
});
