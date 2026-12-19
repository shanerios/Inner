package expo.modules.inneraudio

import org.junit.Assert.*
import org.junit.Test
import kotlin.math.abs
import kotlin.math.log10
import kotlin.math.sin
import kotlin.math.sqrt

/** The shared spatial layer: exactly transparent at 0, wider and roomier at 1, level-matched, mono-safe and finite. */
class WorldSpaceTest {
  private val sr = 48_000.0

  /** A steady, partly correlated stereo bed with a few events: soft noise plus a slow tone and clicks. */
  private fun source(n: Int): Pair<DoubleArray, DoubleArray> {
    var s = 12345L
    fun u(): Double { s = s xor (s shl 13); s = s xor (s ushr 7); s = s xor (s shl 17); return ((s ushr 11).toDouble() / 9007199254740992.0) * 2 - 1 }
    val l = DoubleArray(n); val r = DoubleArray(n)
    var lp = 0.0
    for (i in 0 until n) {
      val common = u(); lp += 0.2 * (common - lp)
      val tone = 0.1 * sin(2 * Math.PI * 660 * i / sr)
      l[i] = 0.3 * (0.7 * lp + 0.3 * u()) + tone
      r[i] = 0.3 * (0.7 * lp + 0.3 * u()) + tone * 0.6
      if (i % 72_000 == 5) { l[i] += 0.4; r[i] += 0.4 }
    }
    return Pair(l, r)
  }

  private fun run(space: Double, seconds: Double): Triple<DoubleArray, DoubleArray, WorldSpace> {
    val n = (seconds * sr).toInt()
    val (il, ir) = source(n)
    val w = WorldSpace(); w.reset()
    val ol = DoubleArray(n); val or = DoubleArray(n)
    for (i in 0 until n) { w.render(sr, il[i], ir[i], space); ol[i] = w.left; or[i] = w.right; assertTrue(ol[i].isFinite() && or[i].isFinite()) }
    return Triple(ol, or, w)
  }

  private fun rms(x: DoubleArray, from: Int = 0) = sqrt((from until x.size).sumOf { x[it] * x[it] } / (x.size - from))
  private fun corr(a: DoubleArray, b: DoubleArray, from: Int): Double {
    var ab = 0.0; var aa = 0.0; var bb = 0.0
    for (i in from until a.size) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i] }
    return ab / sqrt(aa * bb)
  }

  @Test fun atZeroItIsExactlyTheInput() {
    val n = (5 * sr).toInt(); val (il, ir) = source(n)
    val (ol, or, _) = run(0.0, 5.0)
    for (i in 0 until n) { assertEquals(il[i], ol[i], 0.0); assertEquals(ir[i], or[i], 0.0) }
  }

  @Test fun atOneItIsWiderRoomierAndAsLoud() {
    val seconds = 40.0; val from = (10 * sr).toInt(); val n = (seconds * sr).toInt()
    val (il, ir) = source(n)
    val (ol, or, _) = run(1.0, seconds)
    val before = corr(il, ir, from); val after = corr(ol, or, from)
    val dbChange = 20 * log10((rms(ol, from) + rms(or, from)) / (rms(il, from) + rms(ir, from)))
    println("[world-space] correlation $before -> $after, level change $dbChange dB")
    assertTrue("wider: $before -> $after", after < before - 0.15)
    assertTrue("level matched within 2 dB: $dbChange", abs(dbChange) < 2.0)
  }

  @Test fun theMonoSumKeepsTheLowBandAndStaysClose() {
    val seconds = 30.0; val from = (10 * sr).toInt(); val n = (seconds * sr).toInt()
    val (il, ir) = source(n)
    val (ol, or, _) = run(1.0, seconds)
    val monoIn = DoubleArray(n) { (il[it] + ir[it]) / 2 }; val monoOut = DoubleArray(n) { (ol[it] + or[it]) / 2 }
    val change = 20 * log10(rms(monoOut, from) / rms(monoIn, from))
    println("[world-space] mono level change $change dB")
    assertTrue("mono within 3 dB: $change", abs(change) < 3.0)
  }

  @Test fun theRoomFinishesAfterTheLevelFallsToZero() {
    val w = WorldSpace(); w.reset()
    val (il, ir) = source((20 * sr).toInt())
    for (i in il.indices) w.render(sr, il[i], ir[i], 1.0)
    var last = 0.0
    for (i in 0 until (40 * sr).toInt()) { w.render(sr, 0.0, 0.0, 0.0); last = maxOf(abs(w.left), abs(w.right)) }
    assertEquals(0.0, last, 1e-9)
  }
}
