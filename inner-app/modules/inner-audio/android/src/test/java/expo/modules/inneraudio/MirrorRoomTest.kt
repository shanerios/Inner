package expo.modules.inneraudio

import org.junit.Assert.*
import org.junit.Test
import kotlin.math.abs
import kotlin.math.log10
import kotlin.math.sqrt

/** The Mirror world's own room: silent when idle, a bright tail of about four seconds, wide, and it finishes. */
class MirrorRoomTest {
  private val sr = 48_000.0
  private fun db(x: Double) = 20 * log10(x)

  private fun impulse(seconds: Double): Pair<DoubleArray, DoubleArray> {
    val room = MirrorRoom()
    val n = (seconds * sr).toInt()
    val l = DoubleArray(n); val r = DoubleArray(n)
    for (i in 0 until n) { room.render(sr, if (i == 0) 1.0 else 0.0, if (i == 0) 1.0 else 0.0); l[i] = room.left; r[i] = room.right }
    return Pair(l, r)
  }

  private fun window(x: DoubleArray, from: Double, to: Double): Double {
    var s = 0.0; val a = (from * sr).toInt(); val b = (to * sr).toInt()
    for (i in a until b) s += x[i] * x[i]
    return sqrt(s / (b - a))
  }

  @Test fun withNothingSentItReturnsExactlyZero() {
    val room = MirrorRoom()
    for (i in 0 until 48_000) { room.render(sr, 0.0, 0.0); assertEquals(0.0, room.left, 0.0); assertEquals(0.0, room.right, 0.0) }
  }

  @Test fun theTailFadesSixtyDecibelsInAboutFourSeconds() {
    val (l, _) = impulse(12.0)
    val early = window(l, 0.2, 0.5)
    // The fall per second over the tail, from the energy in windows, gives the RT60.
    val a = window(l, 1.0, 1.25); val b = window(l, 3.0, 3.25)
    val perSecond = db(a / b) / 2.0
    val rt60 = 60.0 / perSecond
    assertTrue("rt60 $rt60", rt60 in 3.0..5.5)
    assertTrue("early ${db(early)}", early > 1e-5)
    // It does not ring on forever.
    assertTrue(window(l, 10.0, 11.0) < early * 1e-3)
  }

  @Test fun theEarsAreDecorrelatedSoTheRoomIsWide() {
    val (l, r) = impulse(6.0)
    var dot = 0.0; var ll = 0.0; var rr = 0.0
    for (i in (0.3 * sr).toInt() until (5.0 * sr).toInt()) { dot += l[i] * r[i]; ll += l[i] * l[i]; rr += r[i] * r[i] }
    assertTrue("correlation ${dot / sqrt(ll * rr)}", abs(dot / sqrt(ll * rr)) < 0.5)
  }

  @Test fun itStopsRunningOnceTheTailIsGoneAndStaysFinite() {
    val room = MirrorRoom()
    var lastNonZero = -1
    for (i in 0 until (40 * sr).toInt()) {
      room.render(sr, if (i == 0) 1.0 else 0.0, if (i == 0) 0.5 else 0.0)
      assertTrue(room.left.isFinite() && room.right.isFinite())
      if (room.left != 0.0 || room.right != 0.0) lastNonZero = i
    }
    assertTrue("stopped at ${lastNonZero / sr} s", lastNonZero / sr in 5.0..39.0)
  }

  @Test fun theTailIsBrighterThanAnEqualRoomThatDampsMore() {
    // With less damping in the loop the high end survives: compare the 2 s tail's high-frequency share with its low.
    val (l, _) = impulse(4.0)
    fun band(x: DoubleArray, hz: Double): Double {
      val a = (1.5 * sr).toInt(); val b = (3.0 * sr).toInt(); var re = 0.0; var im = 0.0
      for (i in a until b) { val ang = 2 * Math.PI * hz * i / sr; re += x[i] * Math.cos(ang); im -= x[i] * Math.sin(ang) }
      return sqrt(re * re + im * im)
    }
    val high = (1..8).sumOf { band(l, 3000.0 + 250 * it).let { v -> v * v } }
    val low = (1..8).sumOf { band(l, 300.0 + 250 * it).let { v -> v * v } }
    assertTrue("high/low ${db(sqrt(high / low))} dB", db(sqrt(high / low)) > -12.0)
  }

  @Test fun theWideRoomRingsLongerStaysFiniteAndEndsInSilence() {
    fun tail(space: Double): DoubleArray {
      val room = MirrorRoom()
      val n = (20.0 * sr).toInt(); val out = DoubleArray(n)
      for (i in 0 until n) { room.render(sr, if (i == 0) 1.0 else 0.0, if (i == 0) 1.0 else 0.0, space); out[i] = room.left; assertTrue(room.left.isFinite()) }
      return out
    }
    val near = tail(0.0); val wide = tail(1.0)
    val nearFall = db(window(near, 1.0, 1.25) / window(near, 3.0, 3.25)) / 2.0
    val wideFall = db(window(wide, 1.0, 1.25) / window(wide, 3.0, 3.25)) / 2.0
    println("[room] fall dB/s near=$nearFall wide=$wideFall")
    assertTrue("wide falls slower: $nearFall vs $wideFall", wideFall < nearFall * 0.8)
    assertTrue("and still ends", window(wide, 18.0, 19.0) < window(wide, 1.0, 1.25) * 0.01)
  }
}
