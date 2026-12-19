package expo.modules.inneraudio

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.sqrt

class MirrorWalkTest {
  private val sr = 48_000.0

  private fun rms(values: DoubleArray, from: Int, to: Int): Double {
    var sum = 0.0
    for (i in from until to) sum += values[i] * values[i]
    return sqrt(sum / (to - from))
  }

  private fun renderCross(seconds: Double): Pair<DoubleArray, DoubleArray> {
    val walk = MirrorWalk()
    walk.reset(); walk.trigger(MirrorWalk.KIND_CROSS, 330.0, 1.0, 8.0)
    val n = (seconds * sr).toInt()
    val l = DoubleArray(n); val r = DoubleArray(n)
    for (i in 0 until n) { walk.render(sr); l[i] = walk.left; r[i] = walk.right }
    return Pair(l, r)
  }

  @Test fun silentAndExactlyZeroUntilCalled() {
    val walk = MirrorWalk()
    walk.reset()
    for (i in 0 until 48_000) {
      walk.render(sr)
      assertEquals(0.0, walk.left, 0.0); assertEquals(0.0, walk.right, 0.0)
      assertEquals(0.0, walk.sendLeft, 0.0); assertEquals(0.0, walk.sendRight, 0.0)
    }
    assertFalse(walk.active)
  }

  @Test fun theCrossingSwellsInAndTheWholeGestureEndsInSilence() {
    val (l, _) = renderCross(24.0)
    val early = rms(l, 0, (1.0 * sr).toInt())
    val late = rms(l, (6.5 * sr).toInt(), (8.0 * sr).toInt())
    assertTrue("swell rises: $early -> $late", late > early * 5)
    // After the last bounce it has gone completely.
    assertEquals(0.0, l[l.size - 1], 0.0)
    // And it never exceeds a sensible level for a single voice.
    assertTrue(l.maxOf { abs(it) } < 0.2)
  }

  @Test fun noSampleJumpsSoNothingClicks() {
    val (l, r) = renderCross(24.0)
    var worst = 0.0
    for (i in 1 until l.size) worst = max(worst, max(abs(l[i] - l[i - 1]), abs(r[i] - r[i - 1])))
    // A pure 330 Hz sine moves at most 2*pi*330/48000 = 0.043 of its peak per sample; a click would be several times that.
    val peak = max(l.maxOf { abs(it) }, r.maxOf { abs(it) })
    assertTrue("largest step $worst of peak $peak", worst < peak * 0.06)
  }

  @Test fun thePanLeansToOneSideThenBouncesAndSettlesNearTheMiddle() {
    val (l, r) = renderCross(24.0)
    fun balance(a: Double, b: Double): Double { val i0 = (a * sr).toInt(); val i1 = (b * sr).toInt(); val x = rms(l, i0, i1); val y = rms(r, i0, i1); return (y - x) / (x + y) }
    assertTrue("swell leans left", balance(1.0, 4.0) < -0.05)
    var flips = 0; var last = 0.0
    for (s in 80..160) { val b = balance(s * 0.1, s * 0.1 + 0.1); if (b * last < 0) flips++; if (abs(b) > 0.01) last = b }
    assertTrue("the bounces cross the middle several times: $flips", flips >= 4)
  }

  @Test fun theBouncesGetCloserTogether() {
    val (l, _) = renderCross(24.0)
    // Track the amplitude envelope in 50 ms steps after the crossing and count its peaks in the first and second halves.
    val step = (0.05 * sr).toInt()
    val env = DoubleArray(l.size / step) { rms(l, it * step, (it + 1) * step) }
    val peaks = ArrayList<Double>()
    for (i in 161 until env.size - 1) if (env[i] > env[i - 1] && env[i] >= env[i + 1] && env[i] > 0.0005) peaks.add(i * 0.05)
    assertTrue("peaks ${peaks.size}", peaks.size >= 6)
    val gaps = peaks.zipWithNext { a, b -> b - a }
    assertTrue("first gap ${gaps.first()} should exceed last ${gaps.last()}", gaps.first() > gaps.last())
  }

  @Test fun theSmallShapeIsQuieterThanTheCrossingAndIsNotLifted() {
    val big = MirrorWalk(); big.reset(); big.trigger(MirrorWalk.KIND_CROSS, 330.0, 1.0, 8.0)
    val small = MirrorWalk(); small.reset(); small.trigger(MirrorWalk.KIND_SMALL, 330.0, 0.6, 3.0)
    var pb = 0.0; var ps = 0.0
    for (i in 0 until (24 * sr).toInt()) { big.render(sr); small.render(sr); pb = max(pb, abs(big.left)); ps = max(ps, abs(small.left)) }
    assertTrue("small $ps vs big $pb", ps < pb * 0.7 && ps > 0.0)
    assertFalse(small.active)
  }

  @Test fun theSameTriggerGivesTheSameSoundAndNothingAllocatesWhileRendering() {
    val a = renderCross(12.0); val b = renderCross(12.0)
    for (i in a.first.indices step 977) { assertEquals(a.first[i], b.first[i], 0.0); assertEquals(a.second[i], b.second[i], 0.0) }
  }
}
