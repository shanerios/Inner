package expo.modules.inneraudio

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * The binaural layer as a stack of pairs. Every world but Mirror plays one pair; Mirror plays three at 1, 1.25 and 1.5
 * times the carrier (4:5:6), all with the same beat, and steps from one such stack to a second, higher one at its
 * arrival. [render] takes the single pair the engine already computed (its left and right sine, the speaker carrier
 * and the speaker pulse) and returns the stacked sound, so with the stack and the arrival both at 0 it returns those
 * values untouched and every other world sounds exactly as before.
 *
 * Level: the stack is scaled by 1 / sqrt(1 + 2 w^2), so its power equals that of the single pair and changing the stack
 * changes the colour of the layer and not its loudness. The two stacks crossfade linearly.
 *
 * Speaker: with no headphones the engine plays one carrier pulsed at the beat; the stack pulses every carrier of the
 * stack the same way, and the second stack pulses at its own beat. The Swift engine mirrors this file.
 */
internal class BinauralStack {
  companion object {
    /** The upper two carriers of a stack, as multiples of its first. */
    const val RATIO_SECOND = 1.25
    const val RATIO_THIRD = 1.5
    /** How fast the stack amount and the crossfade may move however they are set, so an abrupt patch cannot click. */
    const val SLEW_SECONDS = 1.0
    const val ACTIVE_FLOOR = 0.0001
    const val PULSE_FLOOR = 0.12
    const val PULSE_DEPTH = 0.88
  }

  /** The stacked layer for this sample, before the layer's level: the two ears, and the speaker. */
  var left = 0.0
    private set
  var right = 0.0
    private set
  var speaker = 0.0
    private set

  // First stack: upper pairs (left, right) for 1.25 and 1.5 = 0..3. Second stack: three pairs = 4..9.
  // Speaker carriers: first stack's upper two = 10, 11; second stack's three = 12..14; the second stack's pulse = 15.
  private val phases = DoubleArray(16)
  private var amount = 0.0
  private var mix = 0.0

  fun reset() {
    phases.fill(0.0)
    amount = 0.0
    mix = 0.0
    left = 0.0
    right = 0.0
    speaker = 0.0
  }

  private fun clamp(value: Double, low: Double, high: Double) = min(high, max(low, value))

  /**
   * @param stack 0 = the single pair; 1 = three pairs.
   * @param arrivalMix 0 = only the first stack, 1 = only the second.
   * @param arrivalCarrierHz the second stack's carrier; 0 = there is no second stack.
   * @param arrivalDeltaHz the second stack's beat; 0 = the same beat as the first.
   * @param mainLeft the single pair's left and right sine, [mainSpeaker] its speaker carrier, [pulse] its speaker pulse.
   */
  fun render(
    sampleRate: Double,
    stack: Double,
    arrivalMix: Double,
    arrivalCarrierHz: Double,
    arrivalDeltaHz: Double,
    carrierHz: Double,
    deltaHz: Double,
    mainLeft: Double,
    mainRight: Double,
    mainSpeaker: Double,
    pulse: Double,
  ) {
    val step = 1.0 / (sampleRate * SLEW_SECONDS)
    amount += clamp(stack - amount, -step, step)
    mix += clamp((if (arrivalCarrierHz > 0.0) arrivalMix else 0.0) - mix, -step, step)
    if (amount <= ACTIVE_FLOOR && mix <= ACTIVE_FLOOR) {
      left = mainLeft
      right = mainRight
      speaker = mainSpeaker * pulse
      return
    }
    val w = amount
    val norm = 1.0 / sqrt(1.0 + 2.0 * w * w)
    val ampA = norm * (1.0 - mix)
    val ampB = norm * mix
    val pulseB = PULSE_FLOOR + PULSE_DEPTH * (0.5 - 0.5 * cos(phases[15]))
    left = ampA * (mainLeft + w * (sin(phases[0]) + sin(phases[2]))) +
      ampB * (sin(phases[4]) + w * (sin(phases[6]) + sin(phases[8])))
    right = ampA * (mainRight + w * (sin(phases[1]) + sin(phases[3]))) +
      ampB * (sin(phases[5]) + w * (sin(phases[7]) + sin(phases[9])))
    speaker = ampA * pulse * (mainSpeaker + w * (sin(phases[10]) + sin(phases[11]))) +
      ampB * pulseB * (sin(phases[12]) + w * (sin(phases[13]) + sin(phases[14])))

    val arrivalCarrier = if (arrivalCarrierHz > 0.0) arrivalCarrierHz else carrierHz
    val arrivalDelta = if (arrivalDeltaHz > 0.0) arrivalDeltaHz else deltaHz
    // No arrays or closures here: this runs once per sample on the audio thread and must not allocate.
    advancePair(0, carrierHz * RATIO_SECOND, deltaHz, sampleRate)
    advancePair(2, carrierHz * RATIO_THIRD, deltaHz, sampleRate)
    advance(10, carrierHz * RATIO_SECOND, sampleRate)
    advance(11, carrierHz * RATIO_THIRD, sampleRate)
    advancePair(4, arrivalCarrier, arrivalDelta, sampleRate)
    advancePair(6, arrivalCarrier * RATIO_SECOND, arrivalDelta, sampleRate)
    advancePair(8, arrivalCarrier * RATIO_THIRD, arrivalDelta, sampleRate)
    advance(12, arrivalCarrier, sampleRate)
    advance(13, arrivalCarrier * RATIO_SECOND, sampleRate)
    advance(14, arrivalCarrier * RATIO_THIRD, sampleRate)
    advance(15, arrivalDelta, sampleRate)
  }

  private fun advance(index: Int, hz: Double, sampleRate: Double) {
    val tau = PI * 2
    phases[index] = (phases[index] + tau * hz / sampleRate) % tau
  }

  /** One carrier of a stack as a pair: the left ear a half beat under it, the right a half beat over. */
  private fun advancePair(index: Int, carrier: Double, delta: Double, sampleRate: Double) {
    advance(index, max(20.0, carrier - delta / 2), sampleRate)
    advance(index + 1, min(2_000.0, carrier + delta / 2), sampleRate)
  }
}
