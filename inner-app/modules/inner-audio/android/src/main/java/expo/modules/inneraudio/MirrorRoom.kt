package expo.modules.inneraudio

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.pow

/**
 * The Mirror world's room: a large, open space for its glass, chord and signature to sound in. It is a small stereo
 * reverb of its own (a short pre-delay, four damped feedback combs and two diffusers per ear), so the Mirror does not
 * borrow the Temple's hall and its stone resonance, chant and footsteps. Compared with the Sanctum it is more
 * absorbent (a shorter tail, about 4 seconds to fade 60 dB) and its loop is damped less, so the tail stays bright.
 *
 * [render] takes what the world sends to the room and returns only the room's own sound, already at its return level.
 * With nothing sent and the tail faded out it does no work and returns exactly 0, so every other world sounds exactly
 * as before. The Swift engine mirrors this file.
 */
internal class MirrorRoom {
  companion object {
    val COMB_SECONDS_LEFT = doubleArrayOf(0.0713, 0.0897, 0.1109, 0.1301)
    val COMB_SECONDS_RIGHT = doubleArrayOf(0.0737, 0.0929, 0.1151, 0.1349)
    val ALLPASS_SECONDS_LEFT = doubleArrayOf(0.0050, 0.0017)
    val ALLPASS_SECONDS_RIGHT = doubleArrayOf(0.0053, 0.0019)
    const val ALLPASS_GAIN = 0.5
    /** Seconds for the tail to fade 60 dB. */
    const val RT60_SECONDS = 4.2
    /** How much each trip round a comb darkens the tail: 0 = none. The Sanctum's is 0.6. */
    const val DAMPING = 0.22
    const val PREDELAY_SECONDS = 0.022
    /** The room's level in the mix, after the four combs are averaged. */
    const val RETURN_LEVEL = 0.7
    const val COMB_CAPACITY = 24_000
    const val PREDELAY_CAPACITY = 4_096
    const val ALLPASS_CAPACITY = 1_024
    /** Below this the tail is inaudible and the room stops running. */
    const val IDLE_FLOOR = 1e-9
  }

  var left = 0.0
    private set
  var right = 0.0
    private set

  private val combLeft = Array(4) { DoubleArray(COMB_CAPACITY) }
  private val combRight = Array(4) { DoubleArray(COMB_CAPACITY) }
  private val dampLeft = DoubleArray(4)
  private val dampRight = DoubleArray(4)
  private val feedbackLeft = DoubleArray(4)
  private val feedbackRight = DoubleArray(4)
  private val delayLeft = IntArray(4)
  private val delayRight = IntArray(4)
  private val allpassLeft = Array(2) { DoubleArray(ALLPASS_CAPACITY) }
  private val allpassRight = Array(2) { DoubleArray(ALLPASS_CAPACITY) }
  private val allpassDelayLeft = IntArray(2)
  private val allpassDelayRight = IntArray(2)
  private val predelayLeft = DoubleArray(PREDELAY_CAPACITY)
  private val predelayRight = DoubleArray(PREDELAY_CAPACITY)
  private var predelayFrames = 1
  private var combIndex = 0
  private var allpassIndex = 0
  private var predelayIndex = 0
  private var energy = 0.0
  private var configuredRate = 0.0

  fun reset() {
    for (comb in combLeft) comb.fill(0.0)
    for (comb in combRight) comb.fill(0.0)
    for (line in allpassLeft) line.fill(0.0)
    for (line in allpassRight) line.fill(0.0)
    predelayLeft.fill(0.0); predelayRight.fill(0.0)
    dampLeft.fill(0.0); dampRight.fill(0.0)
    combIndex = 0; allpassIndex = 0; predelayIndex = 0
    energy = 0.0
    configuredRate = 0.0
    left = 0.0; right = 0.0
  }

  private fun configure(sampleRate: Double) {
    for (index in 0 until 4) {
      delayLeft[index] = (COMB_SECONDS_LEFT[index] * sampleRate).toInt().coerceIn(1, COMB_CAPACITY - 1)
      delayRight[index] = (COMB_SECONDS_RIGHT[index] * sampleRate).toInt().coerceIn(1, COMB_CAPACITY - 1)
      feedbackLeft[index] = 10.0.pow(-3.0 * COMB_SECONDS_LEFT[index] / RT60_SECONDS)
      feedbackRight[index] = 10.0.pow(-3.0 * COMB_SECONDS_RIGHT[index] / RT60_SECONDS)
    }
    for (index in 0 until 2) {
      allpassDelayLeft[index] = (ALLPASS_SECONDS_LEFT[index] * sampleRate).toInt().coerceIn(1, ALLPASS_CAPACITY - 1)
      allpassDelayRight[index] = (ALLPASS_SECONDS_RIGHT[index] * sampleRate).toInt().coerceIn(1, ALLPASS_CAPACITY - 1)
    }
    predelayFrames = (PREDELAY_SECONDS * sampleRate).toInt().coerceIn(1, PREDELAY_CAPACITY - 1)
    configuredRate = sampleRate
  }

  fun render(sampleRate: Double, inLeft: Double, inRight: Double) {
    // What was sent keeps the room awake while it travels through the pre-delay and the combs.
    energy = max(max(abs(inLeft), abs(inRight)), energy * 0.99998)
    if (energy < IDLE_FLOOR) {
      left = 0.0; right = 0.0
      return
    }
    if (sampleRate != configuredRate) configure(sampleRate)

    predelayLeft[predelayIndex] = inLeft
    predelayRight[predelayIndex] = inRight
    val readIndex = (predelayIndex - predelayFrames + PREDELAY_CAPACITY) % PREDELAY_CAPACITY
    val feedLeft = predelayLeft[readIndex]
    val feedRight = predelayRight[readIndex]
    predelayIndex = (predelayIndex + 1) % PREDELAY_CAPACITY

    var sumLeft = 0.0
    var sumRight = 0.0
    for (index in 0 until 4) {
      val bufferLeft = combLeft[index]
      val outLeft = bufferLeft[(combIndex - delayLeft[index] + COMB_CAPACITY) % COMB_CAPACITY]
      dampLeft[index] = outLeft * (1.0 - DAMPING) + dampLeft[index] * DAMPING
      bufferLeft[combIndex] = feedLeft + dampLeft[index] * feedbackLeft[index]
      sumLeft += outLeft
      val bufferRight = combRight[index]
      val outRight = bufferRight[(combIndex - delayRight[index] + COMB_CAPACITY) % COMB_CAPACITY]
      dampRight[index] = outRight * (1.0 - DAMPING) + dampRight[index] * DAMPING
      bufferRight[combIndex] = feedRight + dampRight[index] * feedbackRight[index]
      sumRight += outRight
    }
    combIndex = (combIndex + 1) % COMB_CAPACITY

    var diffusedLeft = sumLeft * 0.25
    var diffusedRight = sumRight * 0.25
    for (index in 0 until 2) {
      val lineLeft = allpassLeft[index]
      val heardLeft = lineLeft[(allpassIndex - allpassDelayLeft[index] + ALLPASS_CAPACITY) % ALLPASS_CAPACITY]
      lineLeft[allpassIndex] = diffusedLeft + heardLeft * ALLPASS_GAIN
      diffusedLeft = heardLeft - diffusedLeft
      val lineRight = allpassRight[index]
      val heardRight = lineRight[(allpassIndex - allpassDelayRight[index] + ALLPASS_CAPACITY) % ALLPASS_CAPACITY]
      lineRight[allpassIndex] = diffusedRight + heardRight * ALLPASS_GAIN
      diffusedRight = heardRight - diffusedRight
    }
    allpassIndex = (allpassIndex + 1) % ALLPASS_CAPACITY

    left = diffusedLeft * RETURN_LEVEL
    right = diffusedRight * RETURN_LEVEL
    energy = max(energy, max(abs(left), abs(right)))
  }
}
