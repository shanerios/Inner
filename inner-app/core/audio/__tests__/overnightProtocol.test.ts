import { overnightJourney } from '../overnightJourney';
import { toneGainForEnvironment } from '../config';
import { compileAudioJourneyTimeline } from '../timeline';
import { describe, expect, it } from '@jest/globals';
import { DEFAULT_PROCEDURAL_AUDIO_CONFIG } from '../config';
import { compileOvernightProtocol, createAcceleratedOvernightProtocol, createRecognitionOvernightProtocol } from '../overnightProtocol';

describe('overnight protocol', () => {
  it('builds an eight-hour recognition night with explicit phases and signal events', () => {
    const source = createRecognitionOvernightProtocol({
      sleepDurationMinutes: 8 * 60,
      environment: 'ocean',
      signalId: 'chimes',
      cuePlan: 'standard',
      feel: 'gentle',
    });
    const result = compileOvernightProtocol(source, DEFAULT_PROCEDURAL_AUDIO_CONFIG);

    expect(result.title).toBe('Lucid Journey · Recognition');
    expect(result.totalDurationMs).toBe((8 * 60 + 7) * 60_000);
    expect(result.phases.map(phase => phase.kind)).toEqual(expect.arrayContaining([
      'preparation', 'descent', 'sleepProtection', 'recognitionWindow', 'return',
    ]));
    expect(result.events.filter(event => event.actions.some(action => action.kind === 'playRecognitionSignal'))).toHaveLength(3);
    expect(result.schemaVersion).toBe(2);
    expect(result.phases.find(phase => phase.kind === 'descent')?.audioConfig.thresholdShift).toBe(1);
    expect(result.phases.find(phase => phase.kind === 'sleepProtection')?.audioConfig.thresholdShift).toBe(1);
    expect(result.phases.at(-1)?.audioConfig.thresholdShift).toBe(0);
    expect(result.phases[0].audioConfig.harmonicTranslation).toBeGreaterThan(0);
  });

  it('keeps a gentle plan to two later recognition windows', () => {
    const result = compileOvernightProtocol(createRecognitionOvernightProtocol({
      sleepDurationMinutes: 8 * 60,
      environment: 'forest',
      signalId: 'droplets',
      cuePlan: 'gentle',
    }), DEFAULT_PROCEDURAL_AUDIO_CONFIG);
    expect(result.events.filter(event => event.id.startsWith('signal-'))).toHaveLength(2);
  });

  it('moves every standard signal inside a seven-hour night instead of dropping the late window', () => {
    const result = compileOvernightProtocol(createRecognitionOvernightProtocol({
      sleepDurationMinutes: 7 * 60,
      environment: 'forest',
      signalId: 'guardian',
      cuePlan: 'standard',
    }), DEFAULT_PROCEDURAL_AUDIO_CONFIG);
    const signals = result.events.filter(event => event.id.startsWith('signal-'));
    expect(signals).toHaveLength(3);
    // Preparation is seven minutes; recipe cue times are measured after it.
    expect(signals.map(event => event.atMs)).toEqual([257, 342, 392].map(minutes => minutes * 60_000));
  });

  it('uses every authored recognition-window value as playback input', () => {
    const result = compileOvernightProtocol(createRecognitionOvernightProtocol({
      sleepDurationMinutes: 7 * 60,
      environment: 'forest',
      signalId: 'guardian',
      cuePlan: 'standard',
      recognitionWindows: [{
        id: 'custom-window', cueAtMinute: 250, signalGainScale: 0.7,
        presentations: 2, backgroundDuckGain: 0.4, recoverySeconds: 50,
      }],
    }), DEFAULT_PROCEDURAL_AUDIO_CONFIG);
    const window = result.phases.find(phase => phase.kind === 'recognitionWindow')!;
    const signals = result.events.filter(event => event.actions.some(action => action.kind === 'playRecognitionSignal'));
    expect(window.durationMs).toBe(71_000);
    expect(signals).toHaveLength(2);
    expect(signals.map(event => event.atMs - window.startsAtMs)).toEqual([15_000, 21_000]);
    expect(signals[0].actions).toContainEqual({ kind: 'playRecognitionSignal', gainScale: 0.7, recoverySeconds: 50 });
    expect(result.events.find(event => event.id === 'duck-1')?.actions)
      .toContainEqual({ kind: 'duckAudio', gain: 0.4, rampMs: 5_000 });
  });

  describe('the bed under each world', () => {
    const expectNoise = (actual: Array<number | undefined>, expected: number[]) => {
      expect(actual).toHaveLength(expected.length);
      expected.forEach((value, index) => expect(actual[index]).toBeCloseTo(value, 10));
    };

    const bedOf = (environment: 'ocean' | 'abyssal' | 'forest' | 'temple' | 'cosmic' | 'fire') => {
      const phases = compileOvernightProtocol(createRecognitionOvernightProtocol({
        sleepDurationMinutes: 8 * 60,
        environment,
        signalId: 'chimes',
        cuePlan: 'standard',
        feel: 'gentle',
      }), DEFAULT_PROCEDURAL_AUDIO_CONFIG).phases;
      const at = (kind: string, which: 'first' | 'last' = 'first') => {
        const matching = phases.filter(phase => phase.kind === kind);
        return (which === 'first' ? matching[0] : matching[matching.length - 1]).audioConfig;
      };
      return {
        color: at('preparation').noiseColor,
        cut: at('preparation').noiseHighCutHz,
        motion: [at('preparation').noiseWidth, at('preparation').noiseDriftDb, at('preparation').noiseDriftSeconds],
        motionInSleep: [at('sleepProtection', 'last').noiseWidth, at('sleepProtection', 'last').noiseDriftDb, at('sleepProtection', 'last').noiseDriftSeconds],
        cutInSleep: at('sleepProtection', 'last').noiseHighCutHz,
        noise: [at('preparation').noiseGain, at('descent').noiseGain, at('sleepProtection', 'first').noiseGain, at('sleepProtection', 'last').noiseGain],
        binaural: [at('descent').binauralGain, at('sleepProtection', 'first').binauralGain, at('sleepProtection', 'last').binauralGain],
        carrier: [at('descent').binauralCarrierHz, at('sleepProtection', 'first').binauralCarrierHz, at('sleepProtection', 'last').binauralCarrierHz],
        beat: [at('descent').binauralDeltaHz, at('sleepProtection', 'first').binauralDeltaHz, at('sleepProtection', 'last').binauralDeltaHz],
        breath: [at('preparation').binauralBreathDb, at('descent').binauralBreathDb, at('sleepProtection', 'first').binauralBreathDb, at('sleepProtection', 'last').binauralBreathDb],
        breathShape: [at('sleepProtection', 'last').binauralBreathInSeconds, at('sleepProtection', 'last').binauralBreathOutSeconds, at('sleepProtection', 'last').binauralBreathVariation],
      };
    };

    // Each world's own bed: [noise color, share of the shared noise level, share of the standard binaural level].
    // [world, noise color, share of the shared noise level, share of the standard binaural level, bed high cut in Hz,
    //  noise width, drift in dB, drift swell length in seconds].
    const beds: Array<[Parameters<typeof bedOf>[0], string, number, number, number, number, number, number]> = [
      ['ocean', 'brown', 0.5, 1, 20_000, 1, 5, 6],
      ['abyssal', 'brown', 0.75, 0.6, 20_000, 1, 4.5, 12],
      ['forest', 'brown', 0.5, 1, 20_000, 1, 4, 7],
      ['fire', 'brown', 0.5, 1, 20_000, 1, 3, 8],
      ['temple', 'pink', 0.63, 1, 1_800, 1, 2, 20],
      ['cosmic', 'pink', 0.5, 1, 4_000, 1, 3, 16],
    ];
    // Each world's binaural field: [world, carrier Hz, level trim dB, beat in the descent, in early sleep, in the REM-rich hours].
    const fields: Array<[Parameters<typeof bedOf>[0], number, number, number, number, number]> = [
      ['ocean', 250, -1.5, 5.8, 6, 7],
      ['abyssal', 220, -0.5, 4.8, 5.5, 6.5],
      ['forest', 300, -3, 7.5, 8, 8.6],
      ['fire', 240, -1, 6, 6.3, 7],
      ['temple', 241.3, -1.2, 6.68, 6.68, 6.68],
      ['cosmic', 400, -5, 6.5, 7, 8],
    ];
    it.each(fields)('gives %s its own binaural field: %s Hz, trimmed %s dB, beat %s then %s then %s Hz', (environment, carrier, trim, descent, early, rem) => {
      const bed = bedOf(environment);
      expect(bed.carrier).toEqual([carrier, carrier, carrier]);
      expect(bed.beat).toEqual([descent, early, rem]);
      // Every designed world's binaural layer breathes: the swing eases as sleep deepens, 4 s in and 8 s out, each breath a little different.
      expect(bed.breath).toEqual([10, 10, 6, 3]);
      expect(bed.breathShape).toEqual([4, 8, 0.15]);
      // The pitch trim and the 10 dB the whole layer sits under the level the app began with, on top of the world's own binaural level.
      const scale = (environment === 'abyssal' ? 0.6 : 1) * 10 ** ((trim - 10) / 20);
      expectNoise(bed.binaural, [0.18, 0.08, 0.05].map(level => level * scale));
    });

    it.each(beds)('gives %s its own bed: %s noise at %s of the shared level, binaural at %s, cut at %s Hz, width %s, drift %s dB / %s s', (environment, color, noiseScale, binauralScale, cut, width, drift, swell) => {
      const bed = bedOf(environment);
      expect(bed.color).toBe(color);
      expect(bed.cut).toBe(cut);
      expect(bed.cutInSleep).toBe(cut);
      expect(bed.motion).toEqual([width, drift, swell]);
      expect(bed.motionInSleep).toEqual([width, drift, swell]);
      expectNoise(bed.noise, [0.12, 0.13, 0.1, 0.08 * 0.67].map(level => level * noiseScale));
    });
  });

  it('thins the bed by about a third once the REM-rich hours begin, and not before', () => {
    const phases = compileOvernightProtocol(createRecognitionOvernightProtocol({
      sleepDurationMinutes: 8 * 60, environment: 'ocean', signalId: 'chimes', cuePlan: 'standard', feel: 'gentle',
    }), DEFAULT_PROCEDURAL_AUDIO_CONFIG).phases.filter(phase => phase.kind === 'sleepProtection');
    expect(phases.length).toBeGreaterThan(2);
    const ocean = 0.5;   // the ocean's noise runs at half the shared level
    expect(phases[0].audioConfig.noiseGain).toBeCloseTo(0.1 * ocean, 10);
    for (const phase of phases.slice(1, -1)) expect(phase.audioConfig.noiseGain).toBeCloseTo(0.1 * ocean * 0.67, 10);
    expect(phases[phases.length - 1].audioConfig.noiseGain).toBeCloseTo(0.08 * ocean * 0.67, 10);
  });

  it('limits harmonic translation to environments that benefit from implied depth', () => {
    const compile = (environment: 'ocean' | 'cosmic' | 'abyssal' | 'temple') => compileOvernightProtocol(
      createRecognitionOvernightProtocol({
        sleepDurationMinutes: 8 * 60,
        environment,
        signalId: 'chimes',
        cuePlan: 'gentle',
      }),
      DEFAULT_PROCEDURAL_AUDIO_CONFIG,
    );
    expect(compile('ocean').phases[0].audioConfig.harmonicTranslation).toBe(0.72);
    expect(compile('cosmic').phases[0].audioConfig.harmonicTranslation).toBe(0.72);
    expect(compile('abyssal').phases[0].audioConfig.harmonicTranslation).toBe(0.6);
    expect(compile('temple').phases[0].audioConfig.harmonicTranslation).toBe(0);
  });

  it.each(['temple', 'ocean', 'abyssal', 'forest', 'cosmic', 'fire'] as const)(
    'plays no 528 Hz carrier under the %s environment',
    environment => {
      const result = compileOvernightProtocol(createRecognitionOvernightProtocol({
        sleepDurationMinutes: 8 * 60,
        environment,
        signalId: 'chimes',
        cuePlan: 'gentle',
      }), DEFAULT_PROCEDURAL_AUDIO_CONFIG);
      for (const phase of result.phases) expect(phase.audioConfig.toneGain ?? 0).toBe(0);
    },
  );

  it('compresses a complete standard night below ten minutes without losing signal events', () => {
    const source = createRecognitionOvernightProtocol({
      sleepDurationMinutes: 8 * 60,
      environment: 'ocean',
      signalId: 'chimes',
      cuePlan: 'standard',
    });
    const result = compileOvernightProtocol(
      createAcceleratedOvernightProtocol(source),
      DEFAULT_PROCEDURAL_AUDIO_CONFIG,
    );

    expect(result.id).toBe('dev-test-overnight-recognition-ocean-standard');
    expect(result.totalDurationMs).toBeLessThan(10 * 60_000);
    expect(result.events.filter(event => event.actions.some(action => action.kind === 'playRecognitionSignal'))).toHaveLength(3);
    expect(result.phases.map(phase => phase.kind)).toEqual(expect.arrayContaining([
      'preparation', 'descent', 'sleepProtection', 'recognitionWindow', 'return',
    ]));
  });

  it('supports conditions without hard-wiring future events to timestamps', () => {
    const source = createRecognitionOvernightProtocol({
      sleepDurationMinutes: 8 * 60,
      environment: 'cosmic',
      signalId: 'bell',
      cuePlan: 'standard',
    });
    source.phases[0].events?.push({
      id: 'cosmic-only',
      trigger: { kind: 'phaseStart' },
      conditions: [{ kind: 'environmentIs', environment: 'cosmic' }],
      actions: [{ kind: 'markEvent', name: 'cosmic_selected' }],
    });
    source.phases[0].events?.push({
      id: 'ocean-only',
      trigger: { kind: 'phaseStart' },
      conditions: [{ kind: 'environmentIs', environment: 'ocean' }],
      actions: [{ kind: 'markEvent', name: 'ocean_selected' }],
    });
    const result = compileOvernightProtocol(source, DEFAULT_PROCEDURAL_AUDIO_CONFIG);
    expect(result.events.some(event => event.id === 'cosmic-only')).toBe(true);
    expect(result.events.some(event => event.id === 'ocean-only')).toBe(false);
  });

  it('rejects invalid triggers and duplicate phase ids', () => {
    const source = createRecognitionOvernightProtocol({
      sleepDurationMinutes: 8 * 60,
      environment: 'fire',
      signalId: 'ascending',
      cuePlan: 'standard',
    });
    source.phases[0].events = [{
      id: 'late', trigger: { kind: 'elapsed', atMs: source.phases[0].durationMs + 1 }, actions: [{ kind: 'playRecognitionSignal' }],
    }];
    expect(() => compileOvernightProtocol(source, DEFAULT_PROCEDURAL_AUDIO_CONFIG)).toThrow('invalid trigger');
    source.phases[0].events = [];
    source.phases[1].id = source.phases[0].id;
    expect(() => compileOvernightProtocol(source, DEFAULT_PROCEDURAL_AUDIO_CONFIG)).toThrow('unique');
  });
});

it('keeps no carrier in any stage of an environment night, and leaves the tone to Live Mix and Quiet', () => {
  for (const environment of ['temple', 'ocean', 'abyssal', 'forest', 'cosmic', 'fire', 'mirror'] as const) {
    const protocol = compileOvernightProtocol(createRecognitionOvernightProtocol({
      sleepDurationMinutes: 480, environment, signalId: 'bell', cuePlan: 'standard',
    }), DEFAULT_PROCEDURAL_AUDIO_CONFIG);
    const timeline = compileAudioJourneyTimeline(overnightJourney(environment, 'gentle', protocol, false, 1).timeline, DEFAULT_PROCEDURAL_AUDIO_CONFIG);
    for (const stage of timeline.stages) expect(stage.config.toneGain).toBe(0);
    expect(toneGainForEnvironment(0.3, environment)).toBe(0);
  }
  // With no environment the tone is the sound itself, so it is left as set.
  expect(toneGainForEnvironment(0.3, 'none')).toBe(0.3);
});
