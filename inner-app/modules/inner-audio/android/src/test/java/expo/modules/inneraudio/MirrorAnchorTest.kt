package expo.modules.inneraudio

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MirrorAnchorTest {
  private val sr = 1_000.0

  /** Runs [seconds] of frames and returns the second at which each walk began. */
  private fun run(
    seconds: Int, level: Double, min: Double, max: Double, seed: Long = 7L,
    suppressed: (Double) -> Boolean = { false },
  ): List<Double> {
    val anchor = MirrorAnchor(); val walk = MirrorWalk(); val salience = WorldSalienceScheduler()
    anchor.reset(seed); walk.reset(); salience.reset(sr)
    val starts = ArrayList<Double>()
    var wasActive = false
    for (i in 0 until (seconds * sr).toInt()) {
      val t = i / sr
      salience.beginFrame(suppressed(t))
      anchor.render(sr, level, min, max, salience, walk)
      walk.render(sr)
      if (walk.active && !wasActive) starts.add(t)
      wasActive = walk.active
      salience.advanceFrame()
    }
    return starts
  }

  private fun assertGaps(starts: List<Double>, min: Double, max: Double) {
    for (i in 1 until starts.size) {
      val gap = starts[i] - starts[i - 1]
      assertTrue("gap $gap outside $min..$max", gap >= min - 0.01 && gap <= max + 0.01)
    }
  }

  @Test fun doesNothingAtLevelZeroOrNoGap() {
    assertTrue(run(600, 0.0, 40.0, 120.0).isEmpty())
    assertTrue(run(600, 0.7, 0.0, 0.0).isEmpty())
  }

  @Test fun playsEveryFortyToOneTwentySecondsInTheFirstHour() {
    val starts = run(3_600, 0.7, 40.0, 120.0)
    assertTrue("walks: ${starts.size}", starts.size in 35..60)
    assertEquals(40.0, starts.first(), 0.01)
    assertGaps(starts, 40.0, 120.0)
  }

  @Test fun playsEveryThreeToFiveMinutesThroughTheMiddle() {
    val starts = run(3 * 3_600, 0.6, 180.0, 300.0)
    assertTrue("walks: ${starts.size}", starts.size in 36..60)
    assertGaps(starts, 180.0, 300.0)
  }

  @Test fun isRareInLateSleep() {
    val starts = run(4 * 3_600, 0.45, 1_200.0, 1_800.0)
    assertTrue("walks: $starts", starts.size in 8..12)
    assertGaps(starts, 1_200.0, 1_800.0)
  }

  @Test fun staysOutOfACueWindow() {
    // A cue holds the world's rare events from 100 s to 140 s: no walk may begin inside it or while the hold clears (2 s).
    val starts = run(400, 0.7, 20.0, 40.0) { t -> t in 100.0..140.0 }
    assertTrue(starts.isNotEmpty())
    for (s in starts) assertFalse("started at $s", s in 100.0..142.0)
  }

  @Test fun theSameSeedPlaysTheSameNight() {
    assertEquals(run(1_800, 0.7, 40.0, 120.0, 11L), run(1_800, 0.7, 40.0, 120.0, 11L))
    assertTrue(run(1_800, 0.7, 40.0, 120.0, 11L) != run(1_800, 0.7, 40.0, 120.0, 12L))
  }
}
