package expo.modules.inneraudio

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MirrorAnchorTest {
  private val sr = 1_000.0

  /** Runs [seconds] of frames and returns the second at which each walk began. */
  private fun run(
    seconds: Int, level: Double, every: Double, seed: Long = 7L,
    suppressed: (Double) -> Boolean = { false },
  ): List<Double> {
    val anchor = MirrorAnchor(); val walk = MirrorWalk(); val salience = WorldSalienceScheduler()
    anchor.reset(seed); walk.reset(); salience.reset(sr)
    val starts = ArrayList<Double>()
    var wasActive = false
    for (i in 0 until (seconds * sr).toInt()) {
      val t = i / sr
      salience.beginFrame(suppressed(t))
      anchor.render(sr, level, every, salience, walk)
      walk.render(sr)
      if (walk.active && !wasActive) starts.add(t)
      wasActive = walk.active
      salience.advanceFrame()
    }
    return starts
  }

  @Test fun doesNothingAtLevelZeroOrNoGap() {
    assertTrue(run(600, 0.0, 90.0).isEmpty())
    assertTrue(run(600, 0.7, 0.0).isEmpty())
  }

  @Test fun playsAtItsOwnPaceWithinTheSpread() {
    val starts = run(3_600, 0.7, 90.0)
    assertTrue("walks should come every minute or two: $starts", starts.size in 25..45)
    // The first comes early, then the gaps sit inside 0.8 to 1.2 of the average, plus the walk's own length it waits through.
    assertTrue(starts.first() < 90.0 * 0.4)
    for (i in 1 until starts.size) {
      val gap = starts[i] - starts[i - 1]
      assertTrue("gap $gap", gap >= 90.0 * 0.8 - 0.01 && gap <= 90.0 * 1.2 + 1.0)
    }
  }

  @Test fun isRareInLaterSleep() {
    val starts = run(3 * 3_600, 0.5, 1_500.0)
    assertTrue("walks: $starts", starts.size in 3..8)
    for (i in 1 until starts.size) {
      val gap = starts[i] - starts[i - 1]
      assertTrue("gap $gap", gap >= 20 * 60 - 1 && gap <= 30 * 60 + 1)
    }
  }

  @Test fun staysOutOfACueWindow() {
    // A cue holds the world's rare events from 100 s to 140 s: no walk may begin inside it or while the hold clears (2 s).
    val starts = run(400, 0.7, 30.0) { t -> t in 100.0..140.0 }
    assertTrue(starts.isNotEmpty())
    for (s in starts) assertFalse("started at $s", s in 100.0..142.0)
  }

  @Test fun theSameSeedPlaysTheSameNight() {
    assertEquals(run(1_800, 0.7, 90.0, 11L), run(1_800, 0.7, 90.0, 11L))
    assertTrue(run(1_800, 0.7, 90.0, 11L) != run(1_800, 0.7, 90.0, 12L))
  }
}
