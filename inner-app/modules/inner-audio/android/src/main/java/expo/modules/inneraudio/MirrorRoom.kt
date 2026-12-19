package expo.modules.inneraudio

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.PI
import kotlin.math.floor
import kotlin.math.pow
import kotlin.math.sin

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
    /**
     * A larger, living room, which the night asks for with a space level (the introduction does not, and stays as it was):
     * a longer tail, early reflections off distant walls, and delay lines that breathe slowly so the tail does not ring.
     */
    const val WIDE_RT60_SECONDS = 7.0
    const val EARLY_LEVEL = 0.16
    const val WIDE_RETURN_TRIM = 0.4
    val EARLY_SECONDS_LEFT = doubleArrayOf(0.0113, 0.0271, 0.0437, 0.0583)
    val EARLY_SECONDS_RIGHT = doubleArrayOf(0.0151, 0.0229, 0.0359, 0.0521)
    val EARLY_GAINS = doubleArrayOf(0.5, 0.33, 0.22, 0.15)
    /** How far each loop's length breathes (in seconds) and how fast (Hz, per loop). */
    const val MODULATION_DEPTH_SECONDS = 0.0004
    val MODULATION_HZ = doubleArrayOf(0.11, 0.137, 0.163, 0.19)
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
  private val wideFeedbackLeft = DoubleArray(4)
  private val wideFeedbackRight = DoubleArray(4)
  private val earlyFramesLeft = IntArray(4)
  private val earlyFramesRight = IntArray(4)
  private val modulationPhase = DoubleArray(4)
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
    modulationPhase.fill(0.0)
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
      wideFeedbackLeft[index] = 10.0.pow(-3.0 * COMB_SECONDS_LEFT[index] / WIDE_RT60_SECONDS)
      wideFeedbackRight[index] = 10.0.pow(-3.0 * COMB_SECONDS_RIGHT[index] / WIDE_RT60_SECONDS)
      earlyFramesLeft[index] = (EARLY_SECONDS_LEFT[index] * sampleRate).toInt().coerceIn(1, PREDELAY_CAPACITY - 1)
      earlyFramesRight[index] = (EARLY_SECONDS_RIGHT[index] * sampleRate).toInt().coerceIn(1, PREDELAY_CAPACITY - 1)
    }
    for (index in 0 until 2) {
      allpassDelayLeft[index] = (ALLPASS_SECONDS_LEFT[index] * sampleRate).toInt().coerceIn(1, ALLPASS_CAPACITY - 1)
      allpassDelayRight[index] = (ALLPASS_SECONDS_RIGHT[index] * sampleRate).toInt().coerceIn(1, ALLPASS_CAPACITY - 1)
    }
    predelayFrames = (PREDELAY_SECONDS * sampleRate).toInt().coerceIn(1, PREDELAY_CAPACITY - 1)
    configuredRate = sampleRate
  }

  fun render(sampleRate: Double, inLeft: Double, inRight: Double, space: Double = 0.0) {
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
    val wide = space > 0.0
    for (index in 0 until 4) {
      val bufferLeft = combLeft[index]
      val bufferRight = combRight[index]
      val outLeft: Double
      val outRight: Double
      val fbLeft: Double
      val fbRight: Double
      if (wide) {
        modulationPhase[index] = (modulationPhase[index] + 2.0 * PI * MODULATION_HZ[index] / sampleRate) % (2.0 * PI)
        val swing = sin(modulationPhase[index]) * MODULATION_DEPTH_SECONDS * sampleRate * space
        outLeft = readFractional(bufferLeft, delayLeft[index] + swing)
        outRight = readFractional(bufferRight, delayRight[index] - swing)
        fbLeft = feedbackLeft[index] + (wideFeedbackLeft[index] - feedbackLeft[index]) * space
        fbRight = feedbackRight[index] + (wideFeedbackRight[index] - feedbackRight[index]) * space
      } else {
        outLeft = bufferLeft[(combIndex - delayLeft[index] + COMB_CAPACITY) % COMB_CAPACITY]
        outRight = bufferRight[(combIndex - delayRight[index] + COMB_CAPACITY) % COMB_CAPACITY]
        fbLeft = feedbackLeft[index]
        fbRight = feedbackRight[index]
      }
      dampLeft[index] = outLeft * (1.0 - DAMPING) + dampLeft[index] * DAMPING
      bufferLeft[combIndex] = feedLeft + dampLeft[index] * fbLeft
      sumLeft += outLeft
      dampRight[index] = outRight * (1.0 - DAMPING) + dampRight[index] * DAMPING
      bufferRight[combIndex] = feedRight + dampRight[index] * fbRight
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

    // A longer tail holds more energy, so the larger room returns a little less, and sounds as loud as the smaller one did.
    val returnLevel = RETURN_LEVEL * (1.0 - WIDE_RETURN_TRIM * space)
    left = diffusedLeft * returnLevel
    right = diffusedRight * returnLevel
    if (wide) {
      // Early reflections: taps of what was sent, each ear taking the other's input on alternate taps, so the walls sit all around.
      var earlyLeft = 0.0
      var earlyRight = 0.0
      for (tap in 0 until 4) {
        val fromLeft = predelayLeft
        val fromRight = predelayRight
        val sourceL = if (tap % 2 == 0) fromLeft else fromRight
        val sourceR = if (tap % 2 == 0) fromRight else fromLeft
        earlyLeft += sourceL[(predelayIndex - 1 - earlyFramesLeft[tap] + 2 * PREDELAY_CAPACITY) % PREDELAY_CAPACITY] * EARLY_GAINS[tap]
        earlyRight += sourceR[(predelayIndex - 1 - earlyFramesRight[tap] + 2 * PREDELAY_CAPACITY) % PREDELAY_CAPACITY] * EARLY_GAINS[tap]
      }
      left += earlyLeft * EARLY_LEVEL * space
      right += earlyRight * EARLY_LEVEL * space
    }
    energy = max(energy, max(abs(left), abs(right)))
  }

  /** The comb's sound [frames] behind the write position, which may fall between two samples. */
  private fun readFractional(buffer: DoubleArray, frames: Double): Double {
    val position = combIndex - frames
    val base = floor(position)
    val fraction = position - base
    val first = ((base.toInt() % COMB_CAPACITY) + COMB_CAPACITY) % COMB_CAPACITY
    val second = (first + 1) % COMB_CAPACITY
    return buffer[first] * (1.0 - fraction) + buffer[second] * fraction
  }
}
