package expo.modules.inneraudio

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin

/**
 * The bright layer of the Mirror world, in three parts that the journey fades in and out with four levels:
 *
 * - Glass: slow bowed-glass swells, a new one every 6 to 8 seconds on a rising 3.2 s attack and a 0.42 per second
 *   decay, so about one is in view at a time, in just ratios (1, 1.25, 1.5, 2, 2.5) of two bases, 440 Hz (low) and 880
 *   Hz (high), with a soft second and third partial and a trace of slow shimmer. Notes are scheduled from the night's
 *   seed, so a journey sounds the same each time, and are placed anywhere between the ears.
 * - Rings: now and then, 7 to 16 seconds apart, a soft glass tone that swells in over 2 seconds and rings out (a "dinggg"), on one of the
 *   first three just ratios of whichever glass family is louder (so before the crossing it is on the low glass, never
 *   above it). They follow the louder of the two glass levels and are sent mostly to the room, so they are heard as
 *   something far off in the space. A ring waits until no bowed note is loud (so one note is in view at a time) and
 *   holds the next bowed note back a moment, so it has the room to itself. On a layer of its own, and only now and then (a 10% chance at each of its turns, every 5 to 9 seconds), a
 *   short "ding" two octaves under the low glass sounds as an undertone: quiet, almost wholly in the room, never in the foreground.
 * - Arrival swell: a five-partial chord (880, 1100, 1320, 1760, 2200 Hz, detuned a little between the ears) and a swell
 *   of high air (pink noise, high-passed at 2.2 kHz and low-passed at 7.5 kHz, uncorrelated between the ears).
 *
 * Each level is 0 to 1 and 1 is the sound the introduction was designed at. At 0 for all four, [render] does no work
 * and returns exactly 0, so every other world sounds exactly as before. The glass takes the binaural layer's slow
 * breath, so the two rise and fall together. [left] and [right] are the direct sound; [sendLeft] and [sendRight] are
 * what goes to the [MirrorRoom]. The Swift engine mirrors this file.
 */
internal class MirrorGlass {
  companion object {
    const val GLASS_LOW_HZ = 440.0
    const val GLASS_HIGH_HZ = 880.0
    val RATIOS = doubleArrayOf(1.0, 1.25, 1.5, 2.0, 2.5)
    const val GLASS_LOW_GAIN = 0.038
    const val GLASS_HIGH_GAIN = 0.057
    const val SLOTS = 4
    const val NOTE_MIN_SECONDS = 9.5
    const val NOTE_SPREAD_SECONDS = 2.5
    const val SPACING_MIN_SECONDS = 6.0
    const val SPACING_SPREAD_SECONDS = 2.0
    const val FIRST_NOTE_SECONDS = 0.4
    const val ATTACK_SECONDS = 3.2
    const val DECAY_PER_SECOND = 0.42
    const val RELEASE_SECONDS = 1.0
    const val SECOND_PARTIAL = 0.28
    /** Two equal copies add to the power of one. */
    const val HALF_POWER = 0.70710678118
    const val THIRD_PARTIAL = 0.10
    const val THIRD_PARTIAL_RATIO = 3.01
    const val SHIMMER_HZ = 0.23
    const val SHIMMER_DEPTH = 0.05
    const val MAX_PAN = 0.7
    /** How much of each part goes to the room as well as straight to the ears. */
    const val NOTE_SEND = 0.8
    const val CHORD_SEND = 0.8
    const val AIR_SEND = 0.3

    // Dings: struck glass with a long ring.
    const val PING_SLOTS = 4
    const val PING_GAIN = 0.032
    /**
     * The one rule of attacks: only the short undertone ding may begin quickly. Every other tone (the bowed notes, the long
     * rings, and the arrival swell, whose levels the journey ramps) has a long lead in and a long fall, so nothing in the
     * Mirror is ever struck.
     */
    const val SOFT_ATTACK_SECONDS = 0.008
    const val PING_LONG_ATTACK_SECONDS = 2.0
    const val PING_FIRST_DECAY = 2.2
    const val PING_LONG_DECAY = 0.55
    const val PING_SECOND_PARTIAL = 0.15
    const val PING_THIRD_PARTIAL = 0.06
    const val PING_FIRST_SECONDS = 5.0
    const val PING_SPACING_MIN_SECONDS = 7.0
    const val PING_SPACING_SPREAD_SECONDS = 9.0
    const val PING_MAX_PAN = 0.5
    /** A long ring takes one of the first three just ratios of the glass family sounding (the top two are too high to sit in the world). */
    const val PING_RATIO_COUNT = 3
    /** A long ring waits until every bowed note has faded below this (0 to 1), so only one is ever in view. */
    const val IN_VIEW_LEVEL = 0.35
    /** After a ring the next bowed note is held back at least this long, so the ring has the room to itself. */
    const val RING_HOLD_SECONDS = 4.5
    /** The short "ding" undertone: its own schedule, chance, pitch (two octaves under the low glass), level and place. */
    const val SOFT_CHANCE = 0.10
    const val SOFT_FIRST_SECONDS = 8.0
    const val SOFT_SPACING_MIN_SECONDS = 5.0
    const val SOFT_SPACING_SPREAD_SECONDS = 4.0
    const val SOFT_BASE_HZ = 110.0
    const val SOFT_GAIN_SCALE = 0.35
    const val SOFT_DRY = 0.25
    const val SOFT_MAX_PAN = 0.8
    const val PING_DRY = 0.6
    const val PING_SEND = 1.0
    const val PING_FLOOR = 0.0001
    /** Every third note of a run is a fifth higher again. */
    const val LIFT_EVERY = 3
    const val LIFT_RATIO = 1.5

    val CHORD_HZ = doubleArrayOf(880.0, 1100.0, 1320.0, 1760.0, 2200.0)
    val CHORD_WEIGHTS = doubleArrayOf(1.0, 0.8, 0.7, 0.35, 0.22)
    const val CHORD_DETUNE_HZ = 0.3
    const val CHORD_SECOND_HARMONIC = 0.2
    /** 0.016 in the prototype, x 0.45 into the bloom, x 0.6 for the chord's share. */
    const val CHORD_GAIN = 0.016 * 0.45 * 0.6

    const val AIR_HIGH_PASS_HZ = 2_200.0
    const val AIR_LOW_PASS_HZ = 7_500.0
    /** 0.034 x 1.5 into the bloom x 0.55 for the air's share, as an rms. */
    const val AIR_GAIN = 0.034 * 1.5 * 0.55
    /** Makes the filtered noise one unit of rms at 48 kHz (measured). */
    const val AIR_NORM = 3.312

    // Space: the night's wider, deeper placement. With the space level at 0 none of it runs, and nothing it needs is drawn
    // from the world's own random stream, so the introduction is unchanged.
    /** How far a note may sit to either side: the low glass stays nearer the middle so a phone speaker keeps it. */
    const val SPACE_PAN_LOW = 0.6
    const val SPACE_PAN_HIGH = 0.92
    /** How far a note slides from its place over a slow cycle of 22 to 45 seconds. */
    const val SPACE_DRIFT_PAN = 0.28
    const val SPACE_DRIFT_MIN_SECONDS = 22.0
    const val SPACE_DRIFT_SPREAD_SECONDS = 23.0
    /** A note is two copies a little apart in pitch (this many cents either way), leaning to either side of its place. */
    const val SPACE_DETUNE_CENTS = 0.7
    const val SPACE_WIDTH = 0.32
    /** The farthest notes are this much quieter in the direct sound, and send this much more to the room than the nearest. */
    const val SPACE_FAR_DRY = 0.5
    const val SPACE_SEND_FAR = 0.55
    const val SPACE_SEND_NEAR = 0.25
    /** A far note is softer on top: its low-pass falls from the first to the second. */
    const val SPACE_NEAR_LOW_PASS_HZ = 7_000.0
    const val SPACE_FAR_LOW_PASS_HZ = 2_200.0
    const val SPACE_PING_PAN = 0.9
    const val SPACE_PING_DRIFT_PAN = 0.25

    /** How fast any level may move, per second, so an abrupt patch cannot click. */
    const val SLEW_PER_SECOND = 4.0
    const val ACTIVE_FLOOR = 0.0001
  }

  var left = 0.0
    private set
  var right = 0.0
    private set
  /** What goes to the room as well. */
  var sendLeft = 0.0
    private set
  var sendRight = 0.0
    private set

  private var rng = 1L
  /** A second stream for the space placement, so the first stays exactly as it was. */
  private var spaceRng = 1L
  private val tau = PI * 2
  private var levelSpace = 0.0
  /** How much of the space is in use now, slewed: the room follows it. */
  val spaceNow: Double get() = levelSpace

  private var levelLow = 0.0
  private var levelHigh = 0.0
  private var levelChord = 0.0
  private var levelAir = 0.0

  // Glass: two families of four note slots.
  private val noteActive = BooleanArray(SLOTS * 2)
  private val noteHz = DoubleArray(SLOTS * 2)
  private val noteAge = DoubleArray(SLOTS * 2)
  private val noteDuration = DoubleArray(SLOTS * 2)
  private val noteEnvelope = DoubleArray(SLOTS * 2)
  private val notePanLeft = DoubleArray(SLOTS * 2)
  private val notePanRight = DoubleArray(SLOTS * 2)
  private val notePhase1 = DoubleArray(SLOTS * 2)
  private val notePhase2 = DoubleArray(SLOTS * 2)
  private val notePhase3 = DoubleArray(SLOTS * 2)
  // Space, per note: how much of it, how far, where, the slow slide, the second copy, and the softening.
  private val noteSpace = DoubleArray(SLOTS * 2)
  private val noteDist = DoubleArray(SLOTS * 2)
  private val notePan = DoubleArray(SLOTS * 2)
  private val noteDriftPhase = DoubleArray(SLOTS * 2)
  private val noteDriftInc = DoubleArray(SLOTS * 2)
  private val noteRatioA = DoubleArray(SLOTS * 2)
  private val noteRatioB = DoubleArray(SLOTS * 2)
  private val notePhaseB1 = DoubleArray(SLOTS * 2)
  private val notePhaseB2 = DoubleArray(SLOTS * 2)
  private val notePhaseB3 = DoubleArray(SLOTS * 2)
  private val noteLpA = DoubleArray(SLOTS * 2)
  private val noteLpB = DoubleArray(SLOTS * 2)
  private val noteLpCoef = DoubleArray(SLOTS * 2)
  private val noteCountdown = doubleArrayOf(FIRST_NOTE_SECONDS, FIRST_NOTE_SECONDS)
  private val noteCounter = IntArray(2)
  private var shimmerPhase = 0.0
  private var sampleRateForPings = 48_000.0

  // Dings.
  private val pingActive = BooleanArray(PING_SLOTS)
  private val pingHz = DoubleArray(PING_SLOTS)
  private val pingAge = DoubleArray(PING_SLOTS)
  private val pingEnvelope = DoubleArray(PING_SLOTS)
  private val pingAttack = DoubleArray(PING_SLOTS)
  private val pingDecayStep = DoubleArray(PING_SLOTS)
  private val pingPanLeft = DoubleArray(PING_SLOTS)
  private val pingPanRight = DoubleArray(PING_SLOTS)
  private val pingPhase1 = DoubleArray(PING_SLOTS)
  private val pingPhase2 = DoubleArray(PING_SLOTS)
  private val pingPhase3 = DoubleArray(PING_SLOTS)
  private val pingSpace = DoubleArray(PING_SLOTS)
  private val pingDist = DoubleArray(PING_SLOTS)
  private val pingPan = DoubleArray(PING_SLOTS)
  private val pingDriftPhase = DoubleArray(PING_SLOTS)
  private val pingDriftInc = DoubleArray(PING_SLOTS)
  /** How many glass notes have started since the last reset: for tests. */
  internal var noteCount = 0
    private set
  /** How many dings have sounded since the last reset: for tests. */
  internal var pingCount = 0
    private set
  private var pingCountdown = PING_FIRST_SECONDS
  private val pingGainScale = DoubleArray(PING_SLOTS)
  private val pingDry = DoubleArray(PING_SLOTS)
  private var softCountdown = SOFT_FIRST_SECONDS
  /** How many short undertone dings have sounded since the last reset: for tests. */
  internal var softCount = 0
    private set

  // Chord: five partials, one phase per ear.
  private val chordPhaseLeft = DoubleArray(5)
  private val chordPhaseRight = DoubleArray(5)

  // Air: pink noise per ear, then two one-pole high-passes and two one-pole low-passes.
  private val pinkLeft = DoubleArray(3)
  private val pinkRight = DoubleArray(3)
  private val airHighLeft = DoubleArray(2)
  private val airHighRight = DoubleArray(2)
  private val airLowLeft = DoubleArray(2)
  private val airLowRight = DoubleArray(2)

  fun reset(seed: Long) {
    rng = if (seed == 0L) 0x2545F4914F6CDD1DL else seed xor 0x2545F4914F6CDD1DL
    spaceRng = if (seed == 0L) 0x1D8E4E27C47D124FL else seed xor 0x1D8E4E27C47D124FL
    levelSpace = 0.0
    noteSpace.fill(0.0); pingSpace.fill(0.0)
    levelLow = 0.0; levelHigh = 0.0; levelChord = 0.0; levelAir = 0.0
    noteActive.fill(false); noteAge.fill(0.0); noteEnvelope.fill(0.0)
    noteCountdown[0] = FIRST_NOTE_SECONDS; noteCountdown[1] = FIRST_NOTE_SECONDS
    noteCounter.fill(0)
    shimmerPhase = 0.0
    pingActive.fill(false); pingAge.fill(0.0); pingEnvelope.fill(0.0)
    pingCountdown = PING_FIRST_SECONDS
    softCountdown = SOFT_FIRST_SECONDS
    pingCount = 0
    softCount = 0
    noteCount = 0
    for (index in 0 until 5) {
      chordPhaseLeft[index] = nextUnit() * tau
      chordPhaseRight[index] = nextUnit() * tau
    }
    pinkLeft.fill(0.0); pinkRight.fill(0.0)
    airHighLeft.fill(0.0); airHighRight.fill(0.0); airLowLeft.fill(0.0); airLowRight.fill(0.0)
    left = 0.0; right = 0.0; sendLeft = 0.0; sendRight = 0.0
  }

  /** A uniform number from 0 up to 1, from the xorshift stream of the night. */
  private fun nextUnit(): Double {
    rng = rng xor (rng shl 13)
    rng = rng xor (rng ushr 7)
    rng = rng xor (rng shl 17)
    return ((rng ushr 11).toDouble()) / 9007199254740992.0
  }

  private fun nextSpaceUnit(): Double {
    spaceRng = spaceRng xor (spaceRng shl 13)
    spaceRng = spaceRng xor (spaceRng ushr 7)
    spaceRng = spaceRng xor (spaceRng shl 17)
    return ((spaceRng ushr 11).toDouble()) / 9007199254740992.0
  }

  private fun slew(current: Double, target: Double, step: Double) = current + (target - current).coerceIn(-step, step)

  fun render(sampleRate: Double, glassLow: Double, glassHigh: Double, chord: Double, air: Double, breath: Double, space: Double = 0.0) {
    sampleRateForPings = sampleRate
    val step = SLEW_PER_SECOND / sampleRate
    levelLow = slew(levelLow, glassLow, step)
    levelHigh = slew(levelHigh, glassHigh, step)
    levelChord = slew(levelChord, chord, step)
    levelAir = slew(levelAir, air, step)
    levelSpace = slew(levelSpace, space, step)
    var outLeft = 0.0
    var outRight = 0.0
    var wetLeft = 0.0
    var wetRight = 0.0
    val dt = 1.0 / sampleRate
    val decayStep = exp(-DECAY_PER_SECOND * dt)

    if (levelLow > ACTIVE_FLOOR || levelHigh > ACTIVE_FLOOR || hasActiveNotes() || hasActivePings()) {
      shimmerPhase = (shimmerPhase + tau * SHIMMER_HZ * dt) % tau
      val shimmer = 1.0 + SHIMMER_DEPTH * sin(shimmerPhase)
      for (family in 0..1) {
        val level = if (family == 0) levelLow else levelHigh
        if (level > ACTIVE_FLOOR) {
          noteCountdown[family] -= dt
          if (noteCountdown[family] <= 0.0) {
            startNote(family)
            noteCountdown[family] = SPACING_MIN_SECONDS + nextUnit() * SPACING_SPREAD_SECONDS
          }
        } else if (!familyHasActiveNotes(family)) {
          noteCountdown[family] = FIRST_NOTE_SECONDS
        }
        val gain = (if (family == 0) GLASS_LOW_GAIN else GLASS_HIGH_GAIN) * level * breath * shimmer
        for (slot in family * SLOTS until (family + 1) * SLOTS) {
          if (!noteActive[slot]) continue
          val age = noteAge[slot]
          val remaining = noteDuration[slot] - age
          if (remaining <= 0.0) { noteActive[slot] = false; continue }
          noteEnvelope[slot] = if (age < ATTACK_SECONDS) age / ATTACK_SECONDS else noteEnvelope[slot] * decayStep
          val fade = if (remaining < RELEASE_SECONDS) remaining / RELEASE_SECONDS else 1.0
          val space = noteSpace[slot]
          if (space <= 0.0) {
            val value = (sin(notePhase1[slot]) + SECOND_PARTIAL * sin(notePhase2[slot] + 1.0) + THIRD_PARTIAL * sin(notePhase3[slot])) * noteEnvelope[slot] * fade * gain
            outLeft += value * notePanLeft[slot]
            outRight += value * notePanRight[slot]
            wetLeft += value * notePanLeft[slot] * NOTE_SEND
            wetRight += value * notePanRight[slot] * NOTE_SEND
            val w = tau * noteHz[slot] * dt
            notePhase1[slot] = (notePhase1[slot] + w) % tau
            notePhase2[slot] = (notePhase2[slot] + 2.0 * w) % tau
            notePhase3[slot] = (notePhase3[slot] + THIRD_PARTIAL_RATIO * w) % tau
          } else {
            // Two copies a hair apart in pitch, leaning either side of a place that slides slowly, softer and wetter the farther away.
            val level = noteEnvelope[slot] * fade * gain * HALF_POWER
            val copyA = (sin(notePhase1[slot]) + SECOND_PARTIAL * sin(notePhase2[slot] + 1.0) + THIRD_PARTIAL * sin(notePhase3[slot])) * level
            val copyB = (sin(notePhaseB1[slot]) + SECOND_PARTIAL * sin(notePhaseB2[slot] + 1.0) + THIRD_PARTIAL * sin(notePhaseB3[slot])) * level
            noteLpA[slot] += noteLpCoef[slot] * (copyA - noteLpA[slot])
            noteLpB[slot] += noteLpCoef[slot] * (copyB - noteLpB[slot])
            val limit = if (family == 0) SPACE_PAN_LOW else SPACE_PAN_HIGH
            val place = (notePan[slot] + SPACE_DRIFT_PAN * space * sin(noteDriftPhase[slot])).coerceIn(-limit, limit)
            val spread = SPACE_WIDTH * space
            val angleA = (max(-1.0, place - spread) + 1.0) * PI / 4.0
            val angleB = (min(1.0, place + spread) + 1.0) * PI / 4.0
            val dry = 1.0 - SPACE_FAR_DRY * space * noteDist[slot]
            val send = NOTE_SEND * (1.0 + space * (SPACE_SEND_FAR * noteDist[slot] - SPACE_SEND_NEAR))
            val heardLeft = noteLpA[slot] * cos(angleA) + noteLpB[slot] * cos(angleB)
            val heardRight = noteLpA[slot] * sin(angleA) + noteLpB[slot] * sin(angleB)
            outLeft += heardLeft * dry
            outRight += heardRight * dry
            wetLeft += heardLeft * send
            wetRight += heardRight * send
            val w = tau * noteHz[slot] * dt
            val wA = w * noteRatioA[slot]
            val wB = w * noteRatioB[slot]
            notePhase1[slot] = (notePhase1[slot] + wA) % tau
            notePhase2[slot] = (notePhase2[slot] + 2.0 * wA) % tau
            notePhase3[slot] = (notePhase3[slot] + THIRD_PARTIAL_RATIO * wA) % tau
            notePhaseB1[slot] = (notePhaseB1[slot] + wB) % tau
            notePhaseB2[slot] = (notePhaseB2[slot] + 2.0 * wB) % tau
            notePhaseB3[slot] = (notePhaseB3[slot] + THIRD_PARTIAL_RATIO * wB) % tau
            noteDriftPhase[slot] = (noteDriftPhase[slot] + noteDriftInc[slot]) % tau
          }
          noteAge[slot] = age + dt
        }
      }
      val pingLevel = max(levelLow, levelHigh)
      if (pingLevel > ACTIVE_FLOOR) {
        pingCountdown -= dt
        if (pingCountdown <= 0.0 && !noteInView()) {
          startPingEvent()
          pingCountdown = PING_SPACING_MIN_SECONDS + nextUnit() * PING_SPACING_SPREAD_SECONDS
          for (family in 0..1) noteCountdown[family] = max(noteCountdown[family], RING_HOLD_SECONDS)
        }
        softCountdown -= dt
        if (softCountdown <= 0.0) {
          softCountdown = SOFT_SPACING_MIN_SECONDS + nextUnit() * SOFT_SPACING_SPREAD_SECONDS
          if (nextUnit() < SOFT_CHANCE) startSoftPing()
        }
      } else if (!hasActivePings()) {
        pingCountdown = PING_FIRST_SECONDS
        softCountdown = SOFT_FIRST_SECONDS
      }
      for (slot in 0 until PING_SLOTS) {
        if (!pingActive[slot]) continue
        val age = pingAge[slot]
        val attack = pingAttack[slot]
        pingEnvelope[slot] = if (age < attack) 0.5 - 0.5 * cos(PI * age / attack) else pingEnvelope[slot] * pingDecayStep[slot]
        if (age >= attack && pingEnvelope[slot] < PING_FLOOR) { pingActive[slot] = false; continue }
        val value = (sin(pingPhase1[slot]) + PING_SECOND_PARTIAL * sin(pingPhase2[slot]) + PING_THIRD_PARTIAL * sin(pingPhase3[slot])) * pingEnvelope[slot] * PING_GAIN * pingGainScale[slot] * pingLevel
        val pingSpaceLevel = pingSpace[slot]
        if (pingSpaceLevel <= 0.0) {
          outLeft += value * pingPanLeft[slot] * pingDry[slot]
          outRight += value * pingPanRight[slot] * pingDry[slot]
          wetLeft += value * pingPanLeft[slot] * PING_SEND
          wetRight += value * pingPanRight[slot] * PING_SEND
        } else {
          val place = (pingPan[slot] + SPACE_PING_DRIFT_PAN * pingSpaceLevel * sin(pingDriftPhase[slot])).coerceIn(-0.95, 0.95)
          val angle = (place + 1.0) * PI / 4.0
          val dry = pingDry[slot] * (1.0 - SPACE_FAR_DRY * pingSpaceLevel * pingDist[slot])
          val send = PING_SEND * (1.0 + pingSpaceLevel * (SPACE_SEND_FAR * pingDist[slot] - SPACE_SEND_NEAR))
          outLeft += value * cos(angle) * dry
          outRight += value * sin(angle) * dry
          wetLeft += value * cos(angle) * send
          wetRight += value * sin(angle) * send
          pingDriftPhase[slot] = (pingDriftPhase[slot] + pingDriftInc[slot]) % tau
        }
        val w = tau * pingHz[slot] * dt
        pingPhase1[slot] = (pingPhase1[slot] + w) % tau
        pingPhase2[slot] = (pingPhase2[slot] + 2.0 * w) % tau
        pingPhase3[slot] = (pingPhase3[slot] + 3.0 * w) % tau
        pingAge[slot] = age + dt
      }
    }

    if (levelChord > ACTIVE_FLOOR) {
      var chordLeft = 0.0
      var chordRight = 0.0
      for (index in 0 until 5) {
        val weight = CHORD_WEIGHTS[index]
        val pl = chordPhaseLeft[index]
        val pr = chordPhaseRight[index]
        chordLeft += weight * (sin(pl) + CHORD_SECOND_HARMONIC * sin(2.0 * pl))
        chordRight += weight * (sin(pr) + CHORD_SECOND_HARMONIC * sin(2.0 * pr))
        chordPhaseLeft[index] = (pl + tau * (CHORD_HZ[index] - CHORD_DETUNE_HZ) * dt) % tau
        chordPhaseRight[index] = (pr + tau * (CHORD_HZ[index] + CHORD_DETUNE_HZ) * dt) % tau
      }
      outLeft += chordLeft * CHORD_GAIN * levelChord
      outRight += chordRight * CHORD_GAIN * levelChord
      wetLeft += chordLeft * CHORD_GAIN * levelChord * CHORD_SEND
      wetRight += chordRight * CHORD_GAIN * levelChord * CHORD_SEND
    }

    if (levelAir > ACTIVE_FLOOR) {
      val highCoefficient = tau * AIR_HIGH_PASS_HZ / (sampleRate + tau * AIR_HIGH_PASS_HZ)
      val lowCoefficient = tau * AIR_LOW_PASS_HZ / (sampleRate + tau * AIR_LOW_PASS_HZ)
      val airLeft = airSample(pinkLeft, airHighLeft, airLowLeft, highCoefficient, lowCoefficient) * AIR_GAIN * AIR_NORM * levelAir
      val airRight = airSample(pinkRight, airHighRight, airLowRight, highCoefficient, lowCoefficient) * AIR_GAIN * AIR_NORM * levelAir
      outLeft += airLeft
      outRight += airRight
      wetLeft += airLeft * AIR_SEND
      wetRight += airRight * AIR_SEND
    }

    left = outLeft
    right = outRight
    sendLeft = wetLeft
    sendRight = wetRight
  }

  private fun airSample(pink: DoubleArray, high: DoubleArray, low: DoubleArray, highCoefficient: Double, lowCoefficient: Double): Double {
    val white = nextUnit() * 2.0 - 1.0
    pink[0] = 0.99765 * pink[0] + white * 0.0990460
    pink[1] = 0.96300 * pink[1] + white * 0.2965164
    pink[2] = 0.57000 * pink[2] + white * 1.0526913
    var x = pink[0] + pink[1] + pink[2] + white * 0.1848
    for (stage in 0..1) {
      high[stage] += highCoefficient * (x - high[stage])
      x -= high[stage]
    }
    for (stage in 0..1) {
      low[stage] += lowCoefficient * (x - low[stage])
      x = low[stage]
    }
    return x
  }

  private fun hasActiveNotes(): Boolean {
    for (slot in noteActive.indices) if (noteActive[slot]) return true
    return false
  }

  /** True while a bowed note is loud enough to be heard as the note in view. */
  internal fun noteInView(): Boolean {
    for (slot in noteActive.indices) {
      if (!noteActive[slot]) continue
      val remaining = noteDuration[slot] - noteAge[slot]
      val fade = if (remaining < RELEASE_SECONDS) max(0.0, remaining / RELEASE_SECONDS) else 1.0
      val envelope = if (noteAge[slot] < ATTACK_SECONDS) noteAge[slot] / ATTACK_SECONDS else noteEnvelope[slot]
      if (envelope * fade > IN_VIEW_LEVEL) return true
    }
    return false
  }

  private fun hasActivePings(): Boolean {
    for (slot in 0 until PING_SLOTS) if (pingActive[slot]) return true
    return false
  }

  /** One event: a long "dinggg" on a low pitch of whichever glass family is louder, so it never leaps above the glass around it. */
  private fun startPingEvent() {
    val base = if (levelLow >= levelHigh) GLASS_LOW_HZ else GLASS_HIGH_HZ
    val hz = base * RATIOS[(nextUnit() * PING_RATIO_COUNT).toInt().coerceAtMost(PING_RATIO_COUNT - 1)]
    startPing(hz, PING_LONG_DECAY, (nextUnit() * 2.0 - 1.0) * PING_MAX_PAN, 1.0, PING_DRY, PING_LONG_ATTACK_SECONDS)
  }

  /** The undertone: a short, quiet "ding" two octaves under the low glass, almost wholly in the room. */
  private fun startSoftPing() {
    val hz = SOFT_BASE_HZ * RATIOS[(nextUnit() * RATIOS.size).toInt().coerceAtMost(RATIOS.size - 1)]
    if (startPing(hz, PING_FIRST_DECAY, (nextUnit() * 2.0 - 1.0) * SOFT_MAX_PAN, SOFT_GAIN_SCALE, SOFT_DRY, SOFT_ATTACK_SECONDS)) softCount++
  }

  private fun startPing(hz: Double, decayPerSecond: Double, pan: Double, gainScale: Double, dry: Double, attackSeconds: Double): Boolean {
    var chosen = -1
    for (slot in 0 until PING_SLOTS) if (!pingActive[slot]) { chosen = slot; break }
    if (chosen < 0) return false
    pingGainScale[chosen] = gainScale
    pingAttack[chosen] = attackSeconds
    pingDry[chosen] = dry
    val angle = (pan + 1.0) * PI / 4.0
    pingHz[chosen] = hz
    pingDecayStep[chosen] = exp(-decayPerSecond / sampleRateForPings)
    pingPanLeft[chosen] = cos(angle)
    pingPanRight[chosen] = sin(angle)
    val space = levelSpace
    if (space > ACTIVE_FLOOR) {
      pingSpace[chosen] = space
      pingDist[chosen] = nextSpaceUnit()
      pingPan[chosen] = (nextSpaceUnit() * 2.0 - 1.0) * SPACE_PING_PAN * 0.8
      pingDriftPhase[chosen] = nextSpaceUnit() * tau
      pingDriftInc[chosen] = tau / (SPACE_DRIFT_MIN_SECONDS + SPACE_DRIFT_SPREAD_SECONDS * nextSpaceUnit()) / sampleRateForPings
    } else {
      pingSpace[chosen] = 0.0
    }
    pingAge[chosen] = 0.0
    pingEnvelope[chosen] = 0.0
    pingPhase1[chosen] = 0.0
    pingPhase2[chosen] = 0.0
    pingPhase3[chosen] = 0.0
    pingActive[chosen] = true
    pingCount++
    return true
  }

  private fun familyHasActiveNotes(family: Int): Boolean {
    for (slot in family * SLOTS until (family + 1) * SLOTS) if (noteActive[slot]) return true
    return false
  }

  private fun startNote(family: Int) {
    var chosen = -1
    for (slot in family * SLOTS until (family + 1) * SLOTS) if (!noteActive[slot]) { chosen = slot; break }
    if (chosen < 0) return
    val count = noteCounter[family]++
    noteCount++
    val base = if (family == 0) GLASS_LOW_HZ else GLASS_HIGH_HZ
    noteHz[chosen] = base * RATIOS[count % RATIOS.size] * (if (count % LIFT_EVERY == LIFT_EVERY - 1) LIFT_RATIO else 1.0)
    noteDuration[chosen] = NOTE_MIN_SECONDS + nextUnit() * NOTE_SPREAD_SECONDS
    val pan = (nextUnit() * 2.0 - 1.0) * MAX_PAN
    val angle = (pan + 1.0) * PI / 4.0
    notePanLeft[chosen] = cos(angle)
    notePanRight[chosen] = sin(angle)
    val space = levelSpace
    if (space > ACTIVE_FLOOR) {
      noteSpace[chosen] = space
      noteDist[chosen] = nextSpaceUnit()
      val limit = if (family == 0) SPACE_PAN_LOW else SPACE_PAN_HIGH
      notePan[chosen] = (nextSpaceUnit() * 2.0 - 1.0) * limit * 0.8
      noteDriftPhase[chosen] = nextSpaceUnit() * tau
      noteDriftInc[chosen] = tau / (SPACE_DRIFT_MIN_SECONDS + SPACE_DRIFT_SPREAD_SECONDS * nextSpaceUnit()) / sampleRateForPings
      val cents = SPACE_DETUNE_CENTS * space
      noteRatioA[chosen] = 2.0.pow(-cents / 1200.0)
      noteRatioB[chosen] = 2.0.pow(cents / 1200.0)
      notePhaseB1[chosen] = 0.0; notePhaseB2[chosen] = 0.0; notePhaseB3[chosen] = 0.0
      noteLpA[chosen] = 0.0; noteLpB[chosen] = 0.0
      val cutoff = SPACE_NEAR_LOW_PASS_HZ + (SPACE_FAR_LOW_PASS_HZ - SPACE_NEAR_LOW_PASS_HZ) * noteDist[chosen] * space
      noteLpCoef[chosen] = 1.0 - exp(-tau * cutoff / sampleRateForPings)
    } else {
      noteSpace[chosen] = 0.0
    }
    noteAge[chosen] = 0.0
    noteEnvelope[chosen] = 0.0
    notePhase1[chosen] = 0.0
    notePhase2[chosen] = 0.0
    notePhase3[chosen] = 0.0
    noteActive[chosen] = true
  }
}
