import { describe, expect, it } from '@jest/globals';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_PROCEDURAL_AUDIO_CONFIG, normalizeProceduralAudioConfig } from '../config';

const ROOT = path.resolve(__dirname, '../../..');
const dir = path.join(ROOT, 'modules/inner-audio/android/src/main/java/expo/modules/inneraudio');
const glassKt = fs.readFileSync(path.join(dir, 'MirrorGlass.kt'), 'utf8');
const engine = fs.readFileSync(path.join(dir, 'ProceduralAudioEngine.kt'), 'utf8');
const records = fs.readFileSync(path.join(dir, 'Records.kt'), 'utf8');
const swiftAll = fs.readFileSync(path.join(ROOT, 'modules/inner-audio/ios/InnerAudioModule.swift'), 'utf8');
const glassSwift = swiftAll.slice(swiftAll.indexOf('final class MirrorGlass'));

const FIELDS = ['mirrorGlassLow', 'mirrorGlassHigh', 'mirrorChord', 'mirrorAir'] as const;

describe("the Mirror world's glass, chord and air", () => {
  it('are off by default and absent from the config unless asked for, and kept within 0 to 1', () => {
    for (const field of FIELDS) expect(DEFAULT_PROCEDURAL_AUDIO_CONFIG).not.toHaveProperty(field);
    const plain = normalizeProceduralAudioConfig({ environment: 'ocean' });
    for (const field of FIELDS) expect(plain).not.toHaveProperty(field);
    expect(JSON.stringify(normalizeProceduralAudioConfig({ ...plain, mirrorChord: 0, mirrorAir: -3 }))).toBe(JSON.stringify(plain));
    expect(normalizeProceduralAudioConfig({ mirrorGlassLow: 9, mirrorGlassHigh: 0.4, mirrorChord: 1, mirrorAir: 0.2 }))
      .toMatchObject({ mirrorGlassLow: 1, mirrorGlassHigh: 0.4, mirrorChord: 1, mirrorAir: 0.2 });
  });

  it('are carried through the native records, limits and stage blending in both engines', () => {
    for (const field of FIELDS) {
      expect(records).toContain(`@Field var ${field}: Double = 0.0`);
      expect(swiftAll).toContain(`@Field var ${field} = 0.0`);
      expect(engine).toContain(`${field} = clamp(raw.${field}, 0.0, 1.0),`);
      expect(swiftAll).toContain(`${field}: clamp(raw.${field}, 0, 1),`);
      expect(engine).toContain(`output.${field} = lerp(from.${field}, to.${field})`);
      expect(swiftAll).toContain(`${field}: lerp(from.${field}, to.${field}),`);
    }
  });

  it('are mixed into the bed of both engines, reset with every journey, and breathe with the binaural layer', () => {
    expect(engine).toContain('mirrorGlass.render(sampleRate, target.mirrorGlassLow, target.mirrorGlassHigh, target.mirrorChord, target.mirrorAir, binauralBreath.gain, target.mirrorSpace)');
    expect(swiftAll).toContain('mirrorGlass.render(sampleRate: sampleRate, glassLow: target.mirrorGlassLow, glassHigh: target.mirrorGlassHigh, chord: target.mirrorChord, air: target.mirrorAir, breath: binauralBreath.gain, space: target.mirrorSpace)');
    for (const source of [engine, swiftAll]) {
      expect(source).toContain('shapedEnvironmentLeft + mirrorGlass.left + mirrorWalk.left + mirrorRoom.left) * voiceBedGain');
      expect(source).toContain('shapedEnvironmentRight + mirrorGlass.right + mirrorWalk.right + mirrorRoom.right) * voiceBedGain');
    }
    expect(engine).toContain('mirrorGlass.reset(activeTimeline.seed)');
    expect(swiftAll).toContain('mirrorGlass.reset(seed: activeTimeline.seed)');
    expect(engine.match(/mirrorRoom\.reset\(\)/g)).toHaveLength(2);
    expect(swiftAll.match(/mirrorRoom\.reset\(\)/g)).toHaveLength(2);
    expect(engine.match(/mirrorGlass\.reset\(/g)).toHaveLength(2);
    expect(swiftAll.match(/mirrorGlass\.reset\(/g)).toHaveLength(2);
  });

  it('use the same numbers in both engines', () => {
    const num = (source: string, re: RegExp) => Number(source.match(re)![1]);
    const constants: Array<[string, string]> = [
      ['GLASS_LOW_HZ', 'glassLowHz'], ['GLASS_HIGH_HZ', 'glassHighHz'], ['GLASS_LOW_GAIN', 'glassLowGain'], ['GLASS_HIGH_GAIN', 'glassHighGain'],
      ['SLOTS', 'slots'], ['NOTE_MIN_SECONDS', 'noteMinSeconds'], ['NOTE_SPREAD_SECONDS', 'noteSpreadSeconds'],
      ['SPACING_MIN_SECONDS', 'spacingMinSeconds'], ['SPACING_SPREAD_SECONDS', 'spacingSpreadSeconds'], ['FIRST_NOTE_SECONDS', 'firstNoteSeconds'],
      ['ATTACK_SECONDS', 'attackSeconds'], ['DECAY_PER_SECOND', 'decayPerSecond'], ['RELEASE_SECONDS', 'releaseSeconds'],
      ['SECOND_PARTIAL', 'secondPartial'], ['THIRD_PARTIAL', 'thirdPartial'], ['THIRD_PARTIAL_RATIO', 'thirdPartialRatio'],
      ['SHIMMER_HZ', 'shimmerHz'], ['SHIMMER_DEPTH', 'shimmerDepth'], ['MAX_PAN', 'maxPan'], ['LIFT_EVERY', 'liftEvery'], ['LIFT_RATIO', 'liftRatio'],
      ['CHORD_DETUNE_HZ', 'chordDetuneHz'], ['CHORD_SECOND_HARMONIC', 'chordSecondHarmonic'],
      ['AIR_HIGH_PASS_HZ', 'airHighPassHz'], ['AIR_LOW_PASS_HZ', 'airLowPassHz'], ['AIR_NORM', 'airNorm'],
      ['SLEW_PER_SECOND', 'slewPerSecond'], ['ACTIVE_FLOOR', 'activeFloor'],
      ['NOTE_SEND', 'noteSend'], ['CHORD_SEND', 'chordSend'], ['AIR_SEND', 'airSend'], ['PING_SLOTS', 'pingSlots'], ['PING_GAIN', 'pingGain'],
      ['SOFT_ATTACK_SECONDS', 'softAttackSeconds'], ['PING_LONG_ATTACK_SECONDS', 'pingLongAttackSeconds'], ['PING_FIRST_DECAY', 'pingFirstDecay'], ['PING_LONG_DECAY', 'pingLongDecay'],
      ['PING_SECOND_PARTIAL', 'pingSecondPartial'], ['PING_THIRD_PARTIAL', 'pingThirdPartial'], ['PING_FIRST_SECONDS', 'pingFirstSeconds'],
      ['PING_SPACING_MIN_SECONDS', 'pingSpacingMinSeconds'], ['PING_SPACING_SPREAD_SECONDS', 'pingSpacingSpreadSeconds'],
      ['PING_MAX_PAN', 'pingMaxPan'], ['PING_RATIO_COUNT', 'pingRatioCount'], ['IN_VIEW_LEVEL', 'inViewLevel'], ['RING_HOLD_SECONDS', 'ringHoldSeconds'], ['SOFT_CHANCE', 'softChance'], ['SOFT_FIRST_SECONDS', 'softFirstSeconds'],
      ['SOFT_SPACING_MIN_SECONDS', 'softSpacingMinSeconds'], ['SOFT_SPACING_SPREAD_SECONDS', 'softSpacingSpreadSeconds'],
      ['SOFT_BASE_HZ', 'softBaseHz'], ['SOFT_GAIN_SCALE', 'softGainScale'], ['SOFT_DRY', 'softDry'], ['SOFT_MAX_PAN', 'softMaxPan'], ['PING_DRY', 'pingDry'], ['PING_SEND', 'pingSend'], ['PING_FLOOR', 'pingFloor'],
    ];
    for (const [kotlin, swift] of constants) {
      const k = glassKt.match(new RegExp(`const val ${kotlin} = ([\\d._]+)`));
      const s = glassSwift.match(new RegExp(`static let ${swift} = ([\\d._]+)`));
      expect(`${kotlin}: ${k?.[1]}`).not.toContain('undefined');
      expect(`${swift}: ${s?.[1]}`).not.toContain('undefined');
      expect(Number(k![1].replace(/_/g, ''))).toBe(Number(s![1].replace(/_/g, '')));
    }
    expect(num(glassKt, /const val CHORD_GAIN = ([\d.]+) \* ([\d.]+) \* ([\d.]+)/)).toBe(num(glassSwift, /static let chordGain = ([\d.]+) \* ([\d.]+) \* ([\d.]+)/));
    expect(glassKt).toContain('const val CHORD_GAIN = 0.016 * 0.45 * 0.6');
    expect(glassSwift).toContain('static let chordGain = 0.016 * 0.45 * 0.6');
    expect(glassKt).toContain('const val AIR_GAIN = 0.034 * 1.5 * 0.55');
    expect(glassSwift).toContain('static let airGain = 0.034 * 1.5 * 0.55');
    for (const [kotlin, swift] of [
      ['val RATIOS = doubleArrayOf(1.0, 1.25, 1.5, 2.0, 2.5)', 'static let ratios: [Double] = [1.0, 1.25, 1.5, 2.0, 2.5]'],
      ['val CHORD_HZ = doubleArrayOf(880.0, 1100.0, 1320.0, 1760.0, 2200.0)', 'static let chordHz: [Double] = [880.0, 1100.0, 1320.0, 1760.0, 2200.0]'],
      ['val CHORD_WEIGHTS = doubleArrayOf(1.0, 0.8, 0.7, 0.35, 0.22)', 'static let chordWeights: [Double] = [1.0, 0.8, 0.7, 0.35, 0.22]'],
    ]) {
      expect(glassKt).toContain(kotlin);
      expect(glassSwift).toContain(swift);
    }
  });

  it('build each sound the same way in both engines', () => {
    for (const [kotlin, swift] of [
      ['val value = (sin(notePhase1[slot]) + SECOND_PARTIAL * sin(notePhase2[slot] + 1.0) + THIRD_PARTIAL * sin(notePhase3[slot])) * noteEnvelope[slot] * fade * gain',
       'let value = (sin(notePhase1[slot]) + Self.secondPartial * sin(notePhase2[slot] + 1.0) + Self.thirdPartial * sin(notePhase3[slot])) * noteEnvelope[slot] * fade * Self.__gain'],
      ['pink[0] = 0.99765 * pink[0] + white * 0.0990460', 'pink[0] = 0.99765 * pink[0] + white * 0.0990460'],
      ['pink[1] = 0.96300 * pink[1] + white * 0.2965164', 'pink[1] = 0.96300 * pink[1] + white * 0.2965164'],
      ['pink[2] = 0.57000 * pink[2] + white * 1.0526913', 'pink[2] = 0.57000 * pink[2] + white * 1.0526913'],
      ['var x = pink[0] + pink[1] + pink[2] + white * 0.1848', 'var x = pink[0] + pink[1] + pink[2] + white * 0.1848'],
      ['val angle = (pan + 1.0) * PI / 4.0', 'let angle = (pan + 1.0) * Double.pi / 4.0'],
      ['rng = if (seed == 0L) 0x2545F4914F6CDD1DL else seed xor 0x2545F4914F6CDD1DL', 'rng = seed == 0 ? 0x2545F4914F6CDD1D : seed ^ 0x2545F4914F6CDD1D'],
    ]) {
      if (swift.includes('__gain')) {
        expect(glassKt).toContain(kotlin);
        expect(glassSwift).toContain('(sin(notePhase1[slot]) + Self.secondPartial * sin(notePhase2[slot] + 1.0) + Self.thirdPartial * sin(notePhase3[slot])) * noteEnvelope[slot] * fade * gain');
        continue;
      }
      expect(glassKt).toContain(kotlin);
      expect(glassSwift).toContain(swift);
    }
  });

  it('does no work and allocates nothing per sample while every level is 0', () => {
    expect(glassKt).toContain('if (levelLow > ACTIVE_FLOOR || levelHigh > ACTIVE_FLOOR || hasActiveNotes() || hasActivePings())');
    expect(glassKt).toContain('if (levelChord > ACTIVE_FLOOR) {');
    expect(glassKt).toContain('if (levelAir > ACTIVE_FLOOR) {');
    const render = glassKt.slice(glassKt.indexOf('fun render('), glassKt.indexOf('private fun airSample('));
    expect(render).not.toMatch(/doubleArrayOf|arrayOf|listOf|mutableListOf|\{ \w+ ->/);
  });

  it('keeps about one note in view, with a ding now and then', () => {
    // 6 to 8 s between notes of a 9.5 to 12 s length; dings 7 to 16 s apart.
    expect(glassKt).toContain('const val SPACING_MIN_SECONDS = 6.0');
    expect(glassKt).toContain('const val NOTE_MIN_SECONDS = 9.5');
    expect(glassKt).toContain('const val PING_SPACING_MIN_SECONDS = 7.0');
    expect(glassKt).toContain('val pingLevel = max(levelLow, levelHigh)');
    // The short ding is a rare, quiet undertone on its own schedule, and nothing is paired with the long ring.
    // The rule of attacks: only the short undertone ding is quick; the long ring and the bowed notes swell in.
    expect(glassKt).toContain('pingEnvelope[slot] = if (age < attack) 0.5 - 0.5 * cos(PI * age / attack) else');
    expect(glassSwift).toContain('pingEnvelope[slot] = age < attack ? 0.5 - 0.5 * cos(Double.pi * age / attack) :');
    expect(glassKt).toContain('PING_LONG_ATTACK_SECONDS)');
    expect(glassKt).toContain('SOFT_ATTACK_SECONDS)) softCount++');
    expect(glassSwift).toContain('Self.pingLongAttackSeconds)');
    expect(glassSwift).toContain('Self.softAttackSeconds) { softCount += 1 }');
    // A long ring waits for the note in view to fade, and holds the next one back.
    expect(glassKt).toContain('if (pingCountdown <= 0.0 && !noteInView()) {');
    expect(glassSwift).toContain('if pingCountdown <= 0 && !noteInView() {');
    expect(glassKt).toContain('for (family in 0..1) noteCountdown[family] = max(noteCountdown[family], RING_HOLD_SECONDS)');
    expect(glassSwift).toContain('for family in 0...1 { noteCountdown[family] = Swift.max(noteCountdown[family], Self.ringHoldSeconds) }');
    expect(glassKt).toContain('const val SOFT_CHANCE = 0.10');
    expect(glassKt).toContain('val base = if (levelLow >= levelHigh) GLASS_LOW_HZ else GLASS_HIGH_HZ');
    expect(glassSwift).toContain('let base = levelLow >= levelHigh ? Self.glassLowHz : Self.glassHighHz');
    expect(glassSwift).toContain('static let softChance = 0.10');
    expect(glassKt).toContain('if (nextUnit() < SOFT_CHANCE) startSoftPing()');
    expect(glassSwift).toContain('if nextUnit() < Self.softChance { startSoftPing() }');
    expect(glassKt).not.toMatch(/pingSecondDelay|pingSecondHz|PING_PAIR|PING_FIFTH/);
    expect(glassSwift).not.toMatch(/pingSecondDelay|pingSecondHz|pingPairChance|pingFifthChance/);
    expect(glassSwift).toContain('let pingLevel = Swift.max(levelLow, levelHigh)');
  });
});

describe("the Mirror world's room", () => {
  const roomKt = fs.readFileSync(path.join(dir, 'MirrorRoom.kt'), 'utf8');
  const roomSwift = swiftAll.slice(swiftAll.indexOf('final class MirrorRoom'));

  it('uses the same numbers in both engines', () => {
    const constants: Array<[string, string]> = [
      ['ALLPASS_GAIN', 'allpassGain'], ['RT60_SECONDS', 'rt60Seconds'], ['DAMPING', 'damping'], ['PREDELAY_SECONDS', 'predelaySeconds'],
      ['RETURN_LEVEL', 'returnLevel'], ['COMB_CAPACITY', 'combCapacity'], ['PREDELAY_CAPACITY', 'predelayCapacity'],
      ['ALLPASS_CAPACITY', 'allpassCapacity'], ['IDLE_FLOOR', 'idleFloor'],
    ];
    for (const [kotlin, swift] of constants) {
      const k = roomKt.match(new RegExp(`const val ${kotlin} = ([\\d._e-]+)`));
      const sw = roomSwift.match(new RegExp(`static let ${swift} = ([\\d._e-]+)`));
      expect(k).not.toBeNull();
      expect(sw).not.toBeNull();
      expect(Number(k![1].replace(/_/g, ''))).toBe(Number(sw![1].replace(/_/g, '')));
    }
    for (const [kotlin, swift] of [
      ['val COMB_SECONDS_LEFT = doubleArrayOf(0.0713, 0.0897, 0.1109, 0.1301)', 'static let combSecondsLeft: [Double] = [0.0713, 0.0897, 0.1109, 0.1301]'],
      ['val COMB_SECONDS_RIGHT = doubleArrayOf(0.0737, 0.0929, 0.1151, 0.1349)', 'static let combSecondsRight: [Double] = [0.0737, 0.0929, 0.1151, 0.1349]'],
      ['val ALLPASS_SECONDS_LEFT = doubleArrayOf(0.0050, 0.0017)', 'static let allpassSecondsLeft: [Double] = [0.0050, 0.0017]'],
      ['val ALLPASS_SECONDS_RIGHT = doubleArrayOf(0.0053, 0.0019)', 'static let allpassSecondsRight: [Double] = [0.0053, 0.0019]'],
      ['energy = max(max(abs(inLeft), abs(inRight)), energy * 0.99998)', 'energy = Swift.max(Swift.max(abs(inLeft), abs(inRight)), energy * 0.99998)'],
      ['dampLeft[index] = outLeft * (1.0 - DAMPING) + dampLeft[index] * DAMPING', 'dampLeft[index] = outLeft * (1.0 - Self.damping) + dampLeft[index] * Self.damping'],
      ['lineLeft[allpassIndex] = diffusedLeft + heardLeft * ALLPASS_GAIN', 'allpassLeft[index][allpassIndex] = diffusedLeft + heardLeft * Self.allpassGain'],
      ['diffusedLeft = heardLeft - diffusedLeft', 'diffusedLeft = heardLeft - diffusedLeft'],
      ['left = diffusedLeft * returnLevel', 'left = diffusedLeft * returnLevel'],
    ]) {
      expect(roomKt).toContain(kotlin);
      expect(roomSwift).toContain(swift);
    }
  });

  it('does nothing and allocates nothing per sample', () => {
    expect(roomKt).toContain('if (energy < IDLE_FLOOR) {');
    const render = roomKt.slice(roomKt.indexOf('fun render('));
    expect(render).not.toMatch(/doubleArrayOf|arrayOf|listOf|mutableListOf|\{ \w+ ->/);
  });

  it('is its own room, not the Temple hall', () => {
    expect(roomKt).not.toMatch(/templeSpace|hallScale|sanctumEnvelope/);
  });
});

describe("the Mirror's walk through the glass", () => {
  const walkKt = fs.readFileSync(path.join(dir, 'MirrorWalk.kt'), 'utf8');
  const walkSwift = swiftAll.slice(swiftAll.indexOf('final class MirrorWalk'));
  const camel = (name: string) => name.toLowerCase().replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  const numbers = (text: string) => (text.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

  it('has the same constants and shape tables in both engines', () => {
    const scalars = ['WALK_GAIN', 'PARTIAL_SECOND', 'PARTIAL_THIRD', 'PARTIAL_THIRD_RATIO', 'VOICE_LOW_PASS_HZ', 'SEND_LOW_PASS_HZ', 'DETUNE_WEIGHT',
      'WOBBLE_CENTS_SLOW', 'WOBBLE_HZ_SLOW', 'WOBBLE_CENTS_FAST', 'WOBBLE_HZ_FAST', 'DRIVE', 'DRIVE_REFERENCE', 'SWELL_PAN', 'FIRST_GAP_SECONDS', 'GAP_RATIO',
      'MIN_GAP_SECONDS', 'TAIL_SECONDS', 'BOUNCE_PAN', 'BOUNCE_PITCH_CENTS', 'BOUNCE_PITCH_DECAY', 'BOUNCE_PAN_DECAY', 'PAN_SETTLE_SECONDS', 'MAX_BOUNCES',
      'BOOST_RAMP_SECONDS', 'DEFAULT_HZ', 'KIND_CROSS', 'KIND_SMALL'];
    for (const name of scalars) {
      const kt = walkKt.match(new RegExp(`const val ${name} = ([-\\d.]+)`));
      const sw = walkSwift.match(new RegExp(`static let ${camel(name)} = ([-\\d.]+)`));
      expect(kt?.[1]).toBeDefined();
      expect(sw?.[1]).toBe(kt?.[1].replace(/_/g, '') ?? '');
    }
    const tables: Array<[string, string]> = [['DETUNE_CENTS', 'detuneCents'], ['SIDE', 'side'], ['FLOOR', 'floorLevel'], ['DECAY', 'decay'], ['BOOST', 'boost'],
      ['DRY_SWELL', 'drySwell'], ['DRY_BOUNCE', 'dryBounce'], ['WET_SWELL', 'wetSwell'], ['WET_BOUNCE', 'wetBounce']];
    for (const [kt, sw] of tables) {
      const a = walkKt.match(new RegExp(`val ${kt} = doubleArrayOf\\(([^)]*)\\)`));
      const b = walkSwift.match(new RegExp(`static let ${sw}: \\[Double\\] = \\[([^\\]]*)\\]`));
      expect(a).not.toBeNull();
      expect(numbers(b![1])).toEqual(numbers(a![1]));
    }
  });

  it('is fired by a walk event, reset with every journey, and mixed through the Mirror room in both engines', () => {
    expect(engine).toContain('mirrorWalk.trigger(walkFire.second.shape, walkFire.second.pitchHz, walkFire.second.gainScale, walkFire.second.swellSeconds)');
    expect(swiftAll).toContain('mirrorWalk.trigger(shape: walkFire.shape, pitchHz: walkFire.pitchHz, gainScale: walkFire.gainScale, swellSeconds: walkFire.swellSeconds)');
    expect(engine.match(/mirrorWalk\.reset\(\)/g)?.length).toBe(2);
    expect(swiftAll.match(/mirrorWalk\.reset\(\)/g)?.length).toBe(2);
    expect(engine).toContain('mirrorRoom.render(sampleRate, mirrorGlass.sendLeft + mirrorWalk.sendLeft, mirrorGlass.sendRight + mirrorWalk.sendRight, mirrorGlass.spaceNow)');
    expect(swiftAll).toContain('mirrorRoom.render(sampleRate: sampleRate, inLeft: mirrorGlass.sendLeft + mirrorWalk.sendLeft, inRight: mirrorGlass.sendRight + mirrorWalk.sendRight, space: mirrorGlass.spaceNow)');
    expect(engine).toContain('mirrorGlass.left + mirrorWalk.left + mirrorRoom.left)');
    expect(swiftAll).toContain('mirrorGlass.right + mirrorWalk.right + mirrorRoom.right)');
    expect(records).toContain('@Field var pitchHz: Double = 0.0');
    expect(swiftAll).toContain('@Field var pitchHz = 0.0');
  });

  it('does no per-sample allocation', () => {
    const body = walkKt.slice(walkKt.indexOf('fun render(sampleRate'));
    expect(body).not.toMatch(/DoubleArray\(|ArrayList|mutableListOf|listOf\(/);
  });
});

describe('the Mirror space level', () => {
  const glassKt = fs.readFileSync(path.join(dir, 'MirrorGlass.kt'), 'utf8');
  const roomKt = fs.readFileSync(path.join(dir, 'MirrorRoom.kt'), 'utf8');
  const swift = swiftAll;

  it('uses the same numbers in both engines', () => {
    for (const [kotlin, swiftLine] of [
      ['const val SPACE_PAN_LOW = 0.6', 'static let spacePanLow = 0.6'],
      ['const val SPACE_PAN_HIGH = 0.92', 'static let spacePanHigh = 0.92'],
      ['const val SPACE_DRIFT_PAN = 0.28', 'static let spaceDriftPan = 0.28'],
      ['const val SPACE_DETUNE_CENTS = 0.7', 'static let spaceDetuneCents = 0.7'],
      ['const val SPACE_WIDTH = 0.32', 'static let spaceWidth = 0.32'],
      ['const val SPACE_FAR_DRY = 0.5', 'static let spaceFarDry = 0.5'],
      ['const val SPACE_SEND_FAR = 0.55', 'static let spaceSendFar = 0.55'],
      ['const val SPACE_SEND_NEAR = 0.25', 'static let spaceSendNear = 0.25'],
      ['const val WIDE_RT60_SECONDS = 7.0', 'static let wideRt60Seconds = 7.0'],
      ['const val EARLY_LEVEL = 0.16', 'static let earlyLevel = 0.16'],
      ['const val WIDE_RETURN_TRIM = 0.4', 'static let wideReturnTrim = 0.4'],
      ['const val MODULATION_DEPTH_SECONDS = 0.0004', 'static let modulationDepthSeconds = 0.0004'],
    ]) {
      expect(`${glassKt}\n${roomKt}`).toContain(kotlin);
      expect(swift).toContain(swiftLine);
    }
  });

  it('draws the space placement from its own stream, so the world without space is unchanged', () => {
    expect(glassKt).toContain('private fun nextSpaceUnit()');
    expect(swift).toContain('private func nextSpaceUnit()');
  });
});

describe('the shared world space layer', () => {
  const kt = fs.readFileSync(path.join(dir, 'WorldSpace.kt'), 'utf8');

  it('uses the same numbers in both engines and sits on the environment sound of both', () => {
    for (const [kotlin, swiftLine] of [
      ['const val LOW_HZ = 250.0', 'static let lowHz = 250.0'],
      ['const val HIGH_HZ = 2_200.0', 'static let highHz = 2_200.0'],
      ['const val MID_LEAN = 0.22', 'static let midLean = 0.22'],
      ['const val HIGH_LEAN = 0.34', 'static let highLean = 0.34'],
      ['const val MID_WIDTH = 0.30', 'static let midWidth = 0.30'],
      ['const val HIGH_WIDTH = 0.45', 'static let highWidth = 0.45'],
      ['const val ROOM_SEND = 0.30', 'static let roomSend = 0.30'],
      ['const val ROOM_SPACE = 0.6', 'static let roomSpace = 0.6'],
      ['doubleArrayOf(0.70, -0.60, 0.50, -0.35)', '[0.70, -0.60, 0.50, -0.35]'],
    ]) {
      expect(kt).toContain(kotlin);
      expect(swiftAll).toContain(swiftLine);
    }
    expect(engine).toContain('worldSpace.render(sampleRate, (environmentMid + environmentSide) * recognitionGain');
    expect(swiftAll).toContain('worldSpace.render(sampleRate: sampleRate, inLeft: (environmentMid + environmentSide) * recognitionGain');
  });
});
