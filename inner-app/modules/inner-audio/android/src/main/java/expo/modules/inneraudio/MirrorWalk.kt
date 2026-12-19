package expo.modules.inneraudio

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.tanh

/**
 * The Mirror world's signature: one voice walking through a mirror. It is called by a scripted `walk` event, exactly
 * where the journey places it, and plays once:
 *
 * 1. Swell (the approach). A tone swells in on a sine-squared curve over the event's duration (8 s at the introduction's
 *    crossing), leaning to one side. While it swells it is warped: two detuned copies (+11 and -13 cents), a slow wobble in
 *    pitch (35 cents at 1.1 Hz and 20 cents at 2.7 Hz) and a little saturation, all of which resolve to a clean tone and
 *    a centred pan by the end of the swell, the moment of crossing.
 * 2. Bounces. The tone then bounces around the stereo field, each bounce a soft raised-cosine hump (a hard cut read as a
 *    click), the gaps shrinking like a dropped ball: 0.85 s, each 0.9 times the last, down to 0.14 s.
 *
 * Two shapes: [KIND_CROSS] is the large gesture of the introduction's arrival (the bounces are lifted about 5 times,
 * ramped in over 1.5 s, so they stay audible under the arrival's bloom), and [KIND_SMALL] is the quiet anchor for
 * longer listening (a short clean swell, no lift). Everything swells in and falls slowly: nothing is struck.
 *
 * The voice is a fundamental with two soft partials (1, 0.05, 0.012 at 1x, 2x and 3.01x), low-passed at 1.4 kHz. What
 * is sent to the [MirrorRoom] is low-passed at 1.8 kHz. With no gesture sounding [render] returns exactly 0, so every
 * other world sounds exactly as before. The Swift engine mirrors this file.
 */
internal class MirrorWalk {
  companion object {
    const val KIND_CROSS = 0
    const val KIND_SMALL = 1
    const val DEFAULT_HZ = 330.0

    /** The level of a gesture at a gain scale of 1. */
    const val WALK_GAIN = 0.034
    const val PARTIAL_SECOND = 0.05
    const val PARTIAL_THIRD = 0.012
    const val PARTIAL_THIRD_RATIO = 3.01
    const val VOICE_LOW_PASS_HZ = 1_400.0
    const val SEND_LOW_PASS_HZ = 1_800.0
    val DETUNE_CENTS = doubleArrayOf(0.0, 11.0, -13.0)
    const val DETUNE_WEIGHT = 0.6
    const val WOBBLE_CENTS_SLOW = 35.0
    const val WOBBLE_HZ_SLOW = 1.1
    const val WOBBLE_CENTS_FAST = 20.0
    const val WOBBLE_HZ_FAST = 2.7
    const val DRIVE = 0.8
    const val DRIVE_REFERENCE = 1.5
    const val SWELL_PAN = 0.55
    const val FIRST_GAP_SECONDS = 0.85
    const val GAP_RATIO = 0.9
    const val MIN_GAP_SECONDS = 0.14
    const val TAIL_SECONDS = 1.2
    const val BOUNCE_PAN = 0.75
    const val BOUNCE_PITCH_CENTS = 25.0
    const val BOUNCE_PITCH_DECAY = 0.8
    const val BOUNCE_PAN_DECAY = 0.3
    const val PAN_SETTLE_SECONDS = 0.6
    const val MAX_BOUNCES = 40

    // Per shape: [cross, small].
    val SIDE = doubleArrayOf(-1.0, 1.0)
    val CLEAN = booleanArrayOf(false, true)
    val FLOOR = doubleArrayOf(0.2, 0.35)
    val DECAY = doubleArrayOf(0.22, 0.3)
    val BOOST = doubleArrayOf(5.0, 1.0)
    const val BOOST_RAMP_SECONDS = 1.5
    val DRY_SWELL = doubleArrayOf(0.7, 0.45)
    val DRY_BOUNCE = doubleArrayOf(1.0, 0.7)
    val WET_SWELL = doubleArrayOf(1.0, 1.0)
    val WET_BOUNCE = doubleArrayOf(0.6, 1.0)
  }

  var left = 0.0
    private set
  var right = 0.0
    private set
  /** What goes to the room. */
  var sendLeft = 0.0
    private set
  var sendRight = 0.0
    private set
  var active = false
    private set

  private val tau = PI * 2
  private var kind = KIND_CROSS
  private var hz = DEFAULT_HZ
  private var gain = 0.0
  private var swell = 8.0
  private var age = 0.0
  private var bounceIndex = 0
  private val bounceTimes = DoubleArray(MAX_BOUNCES)
  private var bounceCount = 0
  private val phases = DoubleArray(9)
  private val voiceLow = DoubleArray(2)
  private val sendLowLeft = DoubleArray(2)
  private val sendLowRight = DoubleArray(2)

  fun reset() {
    active = false
    age = 0.0
    bounceIndex = 0
    phases.fill(0.0); voiceLow.fill(0.0); sendLowLeft.fill(0.0); sendLowRight.fill(0.0)
    left = 0.0; right = 0.0; sendLeft = 0.0; sendRight = 0.0
  }

  /** Starts a gesture: its shape, pitch, level (1 = the designed level) and the length of its swell in seconds. */
  fun trigger(shape: Int, pitchHz: Double, gainScale: Double, swellSeconds: Double) {
    kind = if (shape == KIND_SMALL) KIND_SMALL else KIND_CROSS
    hz = pitchHz.coerceIn(110.0, 880.0)
    gain = WALK_GAIN * gainScale.coerceIn(0.0, 2.0)
    swell = swellSeconds.coerceIn(1.0, 12.0)
    bounceTimes[0] = swell
    bounceCount = 1
    var gap = FIRST_GAP_SECONDS
    while (gap > MIN_GAP_SECONDS && bounceCount < MAX_BOUNCES) {
      bounceTimes[bounceCount] = bounceTimes[bounceCount - 1] + gap
      bounceCount++
      gap *= GAP_RATIO
    }
    age = 0.0
    bounceIndex = 0
    phases.fill(0.0); voiceLow.fill(0.0); sendLowLeft.fill(0.0); sendLowRight.fill(0.0)
    active = true
  }

  private fun smooth(x: Double) = if (x <= 0.0) 0.0 else if (x >= 1.0) 1.0 else x * x * (3.0 - 2.0 * x)

  fun render(sampleRate: Double) {
    if (!active) {
      left = 0.0; right = 0.0; sendLeft = 0.0; sendRight = 0.0
      return
    }
    val dt = 1.0 / sampleRate
    val t = age
    val tEnd = bounceTimes[bounceCount - 1]
    if (t >= tEnd + TAIL_SECONDS) {
      active = false
      left = 0.0; right = 0.0; sendLeft = 0.0; sendRight = 0.0
      return
    }
    val k = kind
    val amplitude: Double
    val warp: Double
    val cents: Double
    val pan: Double
    if (t < swell) {
      val u = t / swell
      val s = sin(PI / 2.0 * u)
      amplitude = s * s
      warp = if (CLEAN[k]) 0.0 else 1.0 - smooth((u - 0.5) / 0.5)
      cents = warp * (WOBBLE_CENTS_SLOW * sin(tau * WOBBLE_HZ_SLOW * t) + WOBBLE_CENTS_FAST * sin(tau * WOBBLE_HZ_FAST * t))
      pan = SIDE[k] * SWELL_PAN * (1.0 - smooth(u))
    } else {
      val since = t - swell
      while (bounceIndex < bounceCount - 2 && t >= bounceTimes[bounceIndex + 1]) bounceIndex++
      val span = (bounceTimes[minOf(bounceIndex + 1, bounceCount - 1)] - bounceTimes[bounceIndex]).let { if (it == 0.0) 1.0 else it }
      val u = minOf(1.0, (t - bounceTimes[bounceIndex]) / span)
      val hump = 0.5 + 0.5 * cos(tau * u)
      val taper = if (t > tEnd) maxOf(0.0, 1.0 - (t - tEnd) / TAIL_SECONDS) else 1.0
      amplitude = exp(-since * DECAY[k]) * (FLOOR[k] + (1.0 - FLOOR[k]) * hump) * taper
      warp = 0.0
      cents = BOUNCE_PITCH_CENTS * exp(-since * BOUNCE_PITCH_DECAY) * (hump - 0.5)
      pan = -SIDE[k] * BOUNCE_PAN * cos(PI * (bounceIndex + u)) * (0.4 + 0.6 * exp(-since * BOUNCE_PAN_DECAY)) * smooth(since / PAN_SETTLE_SECONDS)
    }

    var voice = 0.0
    for (copy in 0 until 3) {
      val weight = if (copy == 0) 1.0 else DETUNE_WEIGHT * warp
      if (weight <= 0.0) continue
      val shifted = hz * 2.0.pow((cents + DETUNE_CENTS[copy]) / 1200.0)
      val base = copy * 3
      phases[base] = (phases[base] + tau * shifted * dt) % tau
      phases[base + 1] = (phases[base + 1] + tau * shifted * 2.0 * dt) % tau
      phases[base + 2] = (phases[base + 2] + tau * shifted * PARTIAL_THIRD_RATIO * dt) % tau
      voice += weight * (sin(phases[base]) + PARTIAL_SECOND * sin(phases[base + 1]) + PARTIAL_THIRD * sin(phases[base + 2]))
    }
    if (warp > 0.0) voice = tanh(voice * (1.0 + DRIVE * warp)) / (1.0 + 0.6 * warp * (DRIVE / DRIVE_REFERENCE))
    val voiceCoefficient = 1.0 - exp(-tau * VOICE_LOW_PASS_HZ * dt)
    voiceLow[0] += voiceCoefficient * (voice - voiceLow[0])
    voiceLow[1] += voiceCoefficient * (voiceLow[0] - voiceLow[1])
    voice = voiceLow[1]

    val lift = if (t < swell) 1.0 else 1.0 + (BOOST[k] - 1.0) * smooth((t - swell) / BOOST_RAMP_SECONDS)
    voice *= amplitude * gain * lift
    val angle = (pan + 1.0) * PI / 4.0
    val dry = if (t < swell) DRY_SWELL[k] else DRY_BOUNCE[k]
    val wet = if (t < swell) WET_SWELL[k] else WET_BOUNCE[k]
    left = voice * dry * cos(angle)
    right = voice * dry * sin(angle)
    val sendCoefficient = 1.0 - exp(-tau * SEND_LOW_PASS_HZ * dt)
    var wl = voice * wet * cos(angle)
    var wr = voice * wet * sin(angle)
    for (stage in 0..1) {
      sendLowLeft[stage] += sendCoefficient * (wl - sendLowLeft[stage]); wl = sendLowLeft[stage]
      sendLowRight[stage] += sendCoefficient * (wr - sendLowRight[stage]); wr = sendLowRight[stage]
    }
    sendLeft = wl
    sendRight = wr
    age = t + dt
  }
}
