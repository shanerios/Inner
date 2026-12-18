package expo.modules.inneraudio

import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.log10
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * The binaural layer as a stack, through the real Android engine: the carriers are where they should be in each ear,
 * the stack is as loud as the single pair, the second stack replaces the first, the speaker plays one mono signal, an
 * abrupt change cannot click, and with the stack off the layer is exactly the single pair.
 */
class BinauralStackTest {
  private val bufferFrames = 960

  @After fun cleanup() {
    ProceduralAudioEngine.wallClockMs = { System.currentTimeMillis() }
    ProceduralAudioEngine.reset()
  }

  private fun config(block: AudioConfigRecord.() -> Unit) = AudioConfigRecord().apply {
    environment = "none"; toneGain = 0.0; noiseGain = 0.0; binauralGain = 0.3; masterGain = 0.8
    binauralCarrierHz = 220.0; binauralDeltaHz = 3.5
    block()
  }

  private class Render(val left: DoubleArray, val right: DoubleArray)

  /**
   * Renders [seconds], discarding the first [skip] seconds. The engine crossfades between headphones and speaker over
   * 5 seconds and the stack slews over 1, so the default waits for both before it measures.
   */
  private fun render(config: AudioConfigRecord, headphones: Boolean, seconds: Double, skip: Double = 6.5, midway: ((Double) -> AudioConfigRecord?)? = null): Render {
    ProceduralAudioEngine.reset()
    var frames = 0L
    val sampleRate = ProceduralAudioEngine.sampleRate
    ProceduralAudioEngine.wallClockMs = { (frames * 1_000.0 / sampleRate).toLong() }
    ProceduralAudioEngine.setPrivateOutput(headphones)
    ProceduralAudioEngine.configure(config)
    val left = ArrayList<Double>()
    val right = ArrayList<Double>()
    val buffer = FloatArray(bufferFrames * 2)
    while (frames < ((skip + seconds) * sampleRate).toLong()) {
      midway?.invoke(frames / sampleRate)?.let { ProceduralAudioEngine.configure(it) }
      java.util.Arrays.fill(buffer, 0f)
      ProceduralAudioEngine.render(buffer, bufferFrames)
      for (i in 0 until bufferFrames) {
        if (frames + i >= (skip * sampleRate).toLong()) {
          left.add(buffer[i * 2].toDouble())
          right.add(buffer[i * 2 + 1].toDouble())
        }
      }
      frames += bufferFrames
    }
    return Render(left.toDoubleArray(), right.toDoubleArray())
  }

  /** Amplitude of a single frequency in a signal (a one-bin Fourier sum), as a fraction of a unit sine. */
  private fun level(signal: DoubleArray, hz: Double): Double {
    val sampleRate = ProceduralAudioEngine.sampleRate
    var re = 0.0
    var im = 0.0
    for (n in signal.indices) {
      val window = 0.5 - 0.5 * cos(2 * PI * n / signal.size)
      val angle = 2 * PI * hz * n / sampleRate
      re += signal[n] * window * cos(angle)
      im -= signal[n] * window * sin(angle)
    }
    return 2 * sqrt(re * re + im * im) / signal.size / 0.5
  }

  private fun rms(signal: DoubleArray) = sqrt(signal.sumOf { it * it } / signal.size)
  private fun db(ratio: Double) = 20 * log10(ratio)

  @Test fun withTheStackOffTheLayerIsExactlyTheSinglePair() {
    val stack = BinauralStack()
    var worst = 0.0
    for (n in 0 until 20_000) {
      val l = sin(n * 0.031); val r = sin(n * 0.033); val s = sin(n * 0.029); val pulse = 0.12 + 0.88 * (0.5 - 0.5 * cos(n * 0.0004))
      stack.render(48_000.0, 0.0, 0.0, 0.0, 0.0, 220.0, 3.5, l, r, s, pulse)
      assertEquals(l, stack.left, 0.0)
      assertEquals(r, stack.right, 0.0)
      assertEquals(s * pulse, stack.speaker, 0.0)
      worst = maxOf(worst, abs(stack.left - l))
    }
    assertEquals(0.0, worst, 0.0)
    // An arrival mix with no second carrier is still off.
    stack.render(48_000.0, 0.0, 1.0, 0.0, 0.0, 220.0, 3.5, 0.5, 0.25, 0.1, 0.5)
    assertEquals(0.5, stack.left, 0.0)
  }

  @Test fun theStackPlaysThreeCarriersInEachEarOneBeatApart() {
    val stacked = render(config { binauralStack = 1.0 }, headphones = true, seconds = 2.0)
    val pair = render(config {}, headphones = true, seconds = 2.0)
    for (hz in doubleArrayOf(218.25, 273.25, 328.25)) assertTrue("left $hz", level(stacked.left, hz) > 0.02)
    for (hz in doubleArrayOf(221.75, 276.75, 331.75)) assertTrue("right $hz", level(stacked.right, hz) > 0.02)
    // Not the other ear's tone, and nothing at an unrelated frequency.
    assertTrue(level(stacked.left, 221.75) < 0.002)
    assertTrue(level(stacked.right, 218.25) < 0.002)
    assertTrue(level(stacked.left, 250.0) < 0.002)
    // The single pair has only the first carrier.
    assertTrue(level(pair.left, 218.25) > 0.02)
    assertTrue(level(pair.left, 273.25) < 0.002)
    // The three carriers are equally strong.
    val a = level(stacked.left, 218.25); val b = level(stacked.left, 273.25); val c = level(stacked.left, 328.25)
    assertTrue("$a $b $c", abs(db(b / a)) < 0.5 && abs(db(c / a)) < 0.5)
  }

  @Test fun theStackIsAsLoudAsTheSinglePair() {
    val stacked = render(config { binauralStack = 1.0 }, headphones = true, seconds = 2.0)
    val pair = render(config {}, headphones = true, seconds = 2.0)
    assertEquals(0.0, db(rms(stacked.left) / rms(pair.left)), 0.6)
    assertEquals(0.0, db(rms(stacked.right) / rms(pair.right)), 0.6)
    val half = render(config { binauralStack = 0.5 }, headphones = true, seconds = 2.0)
    assertEquals(0.0, db(rms(half.left) / rms(pair.left)), 0.6)
  }

  @Test fun theSecondStackReplacesTheFirstAtItsOwnBeat() {
    val arrived = render(config { binauralStack = 1.0; binauralArrivalCarrierHz = 440.0; binauralArrivalDeltaHz = 8.0; binauralArrivalMix = 1.0 }, headphones = true, seconds = 2.0)
    for (hz in doubleArrayOf(436.0, 546.0, 656.0)) assertTrue("left $hz", level(arrived.left, hz) > 0.02)
    for (hz in doubleArrayOf(444.0, 554.0, 664.0)) assertTrue("right $hz", level(arrived.right, hz) > 0.02)
    assertTrue(level(arrived.left, 218.25) < 0.002)
    assertTrue(level(arrived.left, 273.25) < 0.002)
    val pair = render(config {}, headphones = true, seconds = 2.0)
    assertEquals(0.0, db(rms(arrived.left) / rms(pair.left)), 0.6)
    // Halfway, both stacks sound at half amplitude.
    val half = render(config { binauralStack = 1.0; binauralArrivalCarrierHz = 440.0; binauralArrivalDeltaHz = 8.0; binauralArrivalMix = 0.5 }, headphones = true, seconds = 2.0)
    assertTrue(level(half.left, 218.25) > 0.01 && level(half.left, 436.0) > 0.01)
    // A mix with no second carrier changes nothing.
    val none = render(config { binauralStack = 1.0; binauralArrivalMix = 1.0 }, headphones = true, seconds = 2.0)
    assertTrue(level(none.left, 218.25) > 0.02)
  }

  @Test fun onASpeakerTheStackPlaysTheSameSignalInBothChannelsPulsedAtTheBeat() {
    val speaker = render(config { binauralStack = 1.0 }, headphones = false, seconds = 2.0)
    for (i in speaker.left.indices step 97) assertEquals(speaker.left[i], speaker.right[i], 1e-9)
    // The carriers are the unshifted 220, 275 and 330 Hz, with the pulse's sidebands around them.
    for (hz in doubleArrayOf(220.0, 275.0, 330.0)) assertTrue("speaker $hz", level(speaker.left, hz) > 0.01)
    // Its level swells and falls at the beat: 3.5 Hz is 0.2857 s a cycle, so quarter-cycle windows differ clearly.
    val sampleRate = ProceduralAudioEngine.sampleRate.toInt()
    val window = (sampleRate * 0.04).toInt()
    var low = Double.MAX_VALUE; var high = 0.0
    var n = 0
    while (n + window < speaker.left.size) { val v = rms(speaker.left.copyOfRange(n, n + window)); low = minOf(low, v); high = maxOf(high, v); n += window }
    assertTrue("pulse depth ${db(high / low)} dB", db(high / low) > 6.0)
    // The arrival stack pulses at its own faster beat.
    val arrived = render(config { binauralStack = 1.0; binauralArrivalCarrierHz = 440.0; binauralArrivalDeltaHz = 8.0; binauralArrivalMix = 1.0 }, headphones = false, seconds = 2.0)
    for (hz in doubleArrayOf(440.0, 550.0, 660.0)) assertTrue("arrival speaker $hz", level(arrived.left, hz) > 0.01)
    assertTrue(level(arrived.left, 220.0) < 0.002)
  }

  @Test fun anAbruptChangeOfTheStackCannotClick() {
    val arrival = { mix: Double -> config { binauralStack = 1.0; binauralArrivalCarrierHz = 440.0; binauralArrivalDeltaHz = 8.0; binauralArrivalMix = mix } }
    // The second stack is switched on in one step at 8 s, part-way through the measured window.
    val changing = render(arrival(0.0), headphones = true, seconds = 4.0) { t -> if (t in 8.0..8.05) arrival(1.0) else null }
    val steady = render(arrival(1.0), headphones = true, seconds = 2.0)
    fun biggestStep(signal: DoubleArray): Double { var worst = 0.0; for (i in 1 until signal.size) worst = maxOf(worst, abs(signal[i] - signal[i - 1])); return worst }
    // A click would be a jump far bigger than anything in the finished sound; the one-second slew keeps the change within it.
    assertTrue("changing ${biggestStep(changing.left)} vs steady ${biggestStep(steady.left)}", biggestStep(changing.left) < biggestStep(steady.left) * 1.5)
    assertTrue(changing.left.all { it.isFinite() })
    // And it did arrive: by the end the second stack is sounding and the first is gone.
    assertTrue(level(changing.left.copyOfRange(changing.left.size - 96_000, changing.left.size), 436.0) > 0.02)
    assertTrue(level(changing.left.copyOfRange(changing.left.size - 96_000, changing.left.size), 218.25) < 0.003)
  }
}
