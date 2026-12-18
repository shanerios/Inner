import { describe, expect, it } from '@jest/globals';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_PROCEDURAL_AUDIO_CONFIG, normalizeProceduralAudioConfig } from '../config';

const ROOT = path.resolve(__dirname, '../../..');
const dir = path.join(ROOT, 'modules/inner-audio/android/src/main/java/expo/modules/inneraudio');
const stackKt = fs.readFileSync(path.join(dir, 'BinauralStack.kt'), 'utf8');
const engine = fs.readFileSync(path.join(dir, 'ProceduralAudioEngine.kt'), 'utf8');
const records = fs.readFileSync(path.join(dir, 'Records.kt'), 'utf8');
const swiftAll = fs.readFileSync(path.join(ROOT, 'modules/inner-audio/ios/InnerAudioModule.swift'), 'utf8');
const stackSwift = swiftAll.slice(swiftAll.indexOf('final class BinauralStack'));

const FIELDS = ['binauralStack', 'binauralArrivalCarrierHz', 'binauralArrivalDeltaHz', 'binauralArrivalMix'] as const;

describe('the binaural layer as a stack', () => {
  it('is off by default and absent from the config unless asked for, so every other world serialises as before', () => {
    for (const field of FIELDS) expect(DEFAULT_PROCEDURAL_AUDIO_CONFIG).not.toHaveProperty(field);
    const plain = normalizeProceduralAudioConfig({ environment: 'ocean' });
    for (const field of FIELDS) expect(plain).not.toHaveProperty(field);
    expect(JSON.stringify(normalizeProceduralAudioConfig({ ...plain, binauralStack: 0, binauralArrivalMix: 0 }))).toBe(JSON.stringify(plain));
  });

  it('keeps the fields within their limits, and a carrier of 0 means there is no second stack', () => {
    expect(normalizeProceduralAudioConfig({ binauralStack: 9, binauralArrivalMix: 9, binauralArrivalDeltaHz: 99, binauralArrivalCarrierHz: 9_000 }))
      .toMatchObject({ binauralStack: 1, binauralArrivalMix: 1, binauralArrivalDeltaHz: 40, binauralArrivalCarrierHz: 500 });
    expect(normalizeProceduralAudioConfig({ binauralArrivalCarrierHz: 20 })).toMatchObject({ binauralArrivalCarrierHz: 100 });
    expect(normalizeProceduralAudioConfig({ binauralArrivalCarrierHz: 0 })).not.toHaveProperty('binauralArrivalCarrierHz');
    expect(normalizeProceduralAudioConfig({ binauralStack: -1, binauralArrivalMix: Number.NaN })).not.toHaveProperty('binauralStack');
  });

  it('is carried through the native records, limits and stage blending in both engines', () => {
    for (const field of FIELDS) {
      expect(records).toContain(`@Field var ${field}: Double = 0.0`);
      expect(swiftAll).toContain(`@Field var ${field} = 0.0`);
    }
    expect(engine).toContain('binauralStack = clamp(raw.binauralStack, 0.0, 1.0),');
    expect(swiftAll).toContain('binauralStack: clamp(raw.binauralStack, 0, 1),');
    expect(engine).toContain('binauralArrivalMix = clamp(raw.binauralArrivalMix, 0.0, 1.0),');
    expect(swiftAll).toContain('binauralArrivalMix: clamp(raw.binauralArrivalMix, 0, 1),');
    expect(engine).toContain('binauralArrivalCarrierHz = if (raw.binauralArrivalCarrierHz <= 0.0) 0.0 else clamp(raw.binauralArrivalCarrierHz, 100.0, 500.0),');
    expect(swiftAll).toContain('binauralArrivalCarrierHz: raw.binauralArrivalCarrierHz <= 0 ? 0 : clamp(raw.binauralArrivalCarrierHz, 100, 500),');
    expect(engine).toContain('binauralArrivalDeltaHz = clamp(raw.binauralArrivalDeltaHz, 0.0, 40.0),');
    expect(swiftAll).toContain('binauralArrivalDeltaHz: clamp(raw.binauralArrivalDeltaHz, 0, 40),');
    expect(engine).toContain('output.binauralStack = lerp(from.binauralStack, to.binauralStack)');
    expect(swiftAll).toContain('binauralStack: lerp(from.binauralStack, to.binauralStack),');
    expect(engine).toContain('output.binauralArrivalMix = lerp(from.binauralArrivalMix, to.binauralArrivalMix)');
    expect(swiftAll).toContain('binauralArrivalMix: lerp(from.binauralArrivalMix, to.binauralArrivalMix),');
    // A carrier or beat of 0 is "not set": it must not glide up from 0 Hz between stages.
    for (const field of ['binauralArrivalCarrierHz', 'binauralArrivalDeltaHz']) {
      expect(engine).toContain(`output.${field} = if (from.${field} <= 0.0) to.${field} else if (to.${field} <= 0.0) from.${field} else lerp(from.${field}, to.${field})`);
      expect(swiftAll).toContain(`${field}: from.${field} <= 0 ? to.${field} : (to.${field} <= 0 ? from.${field} : lerp(from.${field}, to.${field})),`);
    }
  });

  it('uses the stack on every path the layer is heard by and resets it with every journey', () => {
    expect(engine).toContain('val speakerPulse = binauralStack.speaker * binauralLevel * spatialRoom');
    expect(swiftAll).toContain('let speakerPulse = binauralStack.speaker * binauralLevel * spatialRoom');
    expect(engine).toContain('binauralStack.reset()');
    expect(swiftAll).toContain('binauralStack.reset()');
    expect(engine.match(/binauralStack\.reset\(\)/g)).toHaveLength(2);
    expect(swiftAll.match(/binauralStack\.reset\(\)/g)).toHaveLength(2);
  });

  it('builds the same stack in both engines: constants, level, phases and the off switch', () => {
    const num = (source: string, re: RegExp) => Number(source.match(re)![1]);
    expect(num(stackKt, /const val RATIO_SECOND = ([\d.]+)/)).toBe(num(stackSwift, /static let ratioSecond = ([\d.]+)/));
    expect(num(stackKt, /const val RATIO_THIRD = ([\d.]+)/)).toBe(num(stackSwift, /static let ratioThird = ([\d.]+)/));
    expect(num(stackKt, /const val SLEW_SECONDS = ([\d.]+)/)).toBe(num(stackSwift, /static let slewSeconds = ([\d.]+)/));
    expect(num(stackKt, /const val ACTIVE_FLOOR = ([\d.]+)/)).toBe(num(stackSwift, /static let activeFloor = ([\d.]+)/));
    expect(num(stackKt, /const val PULSE_FLOOR = ([\d.]+)/)).toBe(num(stackSwift, /static let pulseFloor = ([\d.]+)/));
    expect(num(stackKt, /const val PULSE_DEPTH = ([\d.]+)/)).toBe(num(stackSwift, /static let pulseDepth = ([\d.]+)/));
    // The same pulse as the engine's own: 0.12 + 0.88 * raised cosine.
    expect(engine).toContain('val pulseEnvelope = 0.12 + 0.88 * (0.5 - 0.5 * cos(phases[6]))');
    expect(num(stackKt, /const val PULSE_FLOOR = ([\d.]+)/)).toBe(0.12);
    expect(num(stackKt, /const val PULSE_DEPTH = ([\d.]+)/)).toBe(0.88);
    for (const [kotlin, swiftLine] of [
      ['val norm = 1.0 / sqrt(1.0 + 2.0 * w * w)', 'let norm = 1.0 / (1.0 + 2.0 * w * w).squareRoot()'],
      ['val ampA = norm * (1.0 - mix)', 'let ampA = norm * (1.0 - mix)'],
      ['val ampB = norm * mix', 'let ampB = norm * mix'],
      ['left = ampA * (mainLeft + w * (sin(phases[0]) + sin(phases[2]))) +', 'left = ampA * (mainLeft + w * (sin(phases[0]) + sin(phases[2]))) +'],
      ['ampB * (sin(phases[4]) + w * (sin(phases[6]) + sin(phases[8])))', 'ampB * (sin(phases[4]) + w * (sin(phases[6]) + sin(phases[8])))'],
      ['right = ampA * (mainRight + w * (sin(phases[1]) + sin(phases[3]))) +', 'right = ampA * (mainRight + w * (sin(phases[1]) + sin(phases[3]))) +'],
      ['ampB * (sin(phases[5]) + w * (sin(phases[7]) + sin(phases[9])))', 'ampB * (sin(phases[5]) + w * (sin(phases[7]) + sin(phases[9])))'],
      ['speaker = ampA * pulse * (mainSpeaker + w * (sin(phases[10]) + sin(phases[11]))) +', 'speaker = ampA * pulse * (mainSpeaker + w * (sin(phases[10]) + sin(phases[11]))) +'],
      ['ampB * pulseB * (sin(phases[12]) + w * (sin(phases[13]) + sin(phases[14])))', 'ampB * pulseB * (sin(phases[12]) + w * (sin(phases[13]) + sin(phases[14])))'],
      ['advancePair(0, carrierHz * RATIO_SECOND, deltaHz, sampleRate)', 'advancePair(0, carrierHz * Self.ratioSecond, deltaHz, sampleRate)'],
      ['advancePair(2, carrierHz * RATIO_THIRD, deltaHz, sampleRate)', 'advancePair(2, carrierHz * Self.ratioThird, deltaHz, sampleRate)'],
      ['advancePair(4, arrivalCarrier, arrivalDelta, sampleRate)', 'advancePair(4, arrivalCarrier, arrivalDelta, sampleRate)'],
      ['advancePair(6, arrivalCarrier * RATIO_SECOND, arrivalDelta, sampleRate)', 'advancePair(6, arrivalCarrier * Self.ratioSecond, arrivalDelta, sampleRate)'],
      ['advancePair(8, arrivalCarrier * RATIO_THIRD, arrivalDelta, sampleRate)', 'advancePair(8, arrivalCarrier * Self.ratioThird, arrivalDelta, sampleRate)'],
      ['advance(15, arrivalDelta, sampleRate)', 'advance(15, arrivalDelta, sampleRate)'],
      ['advance(index, max(20.0, carrier - delta / 2), sampleRate)', 'advance(index, Swift.max(20, carrier - delta / 2), sampleRate)'],
      ['advance(index + 1, min(2_000.0, carrier + delta / 2), sampleRate)', 'advance(index + 1, Swift.min(2_000, carrier + delta / 2), sampleRate)'],
      ['if (amount <= ACTIVE_FLOOR && mix <= ACTIVE_FLOOR) {', 'if amount <= Self.activeFloor && mix <= Self.activeFloor {'],
      ['speaker = mainSpeaker * pulse', 'speaker = mainSpeaker * pulse'],
    ]) {
      expect(`${stackKt.includes(kotlin)}: ${kotlin}`).toBe(`true: ${kotlin}`);
      expect(`${stackSwift.includes(swiftLine)}: ${swiftLine}`).toBe(`true: ${swiftLine}`);
    }
  });

  it('does not allocate on the audio thread', () => {
    // The render path of the stack runs once per sample: no arrays, closures or local functions inside it.
    const render = stackKt.slice(stackKt.indexOf('val step = 1.0'), stackKt.indexOf('private fun advance('));
    expect(render).not.toMatch(/doubleArrayOf|arrayOf|listOf|fun \w+\(|\{ \w+ ->/);
  });
});
