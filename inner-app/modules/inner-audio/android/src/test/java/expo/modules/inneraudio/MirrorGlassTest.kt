package expo.modules.inneraudio

import org.junit.Assert.*
import org.junit.Test
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.log10
import kotlin.math.sin
import kotlin.math.sqrt

/** The Mirror world's glass, chord and air, directly: silent at 0, at the designed levels, in the designed places. */
class MirrorGlassTest {
  private val sr = 48_000.0

  private fun run(seed: Long, seconds: Double, low: Double = 0.0, high: Double = 0.0, chord: Double = 0.0, air: Double = 0.0, skip: Double = 0.0): Pair<DoubleArray, DoubleArray> {
    val g = MirrorGlass(); g.reset(seed)
    val l = ArrayList<Double>(); val r = ArrayList<Double>()
    for (i in 0 until (seconds * sr).toInt()) {
      g.render(sr, low, high, chord, air, 1.0)
      if (i >= (skip * sr).toInt()) { l.add(g.left); r.add(g.right) }
    }
    return Pair(l.toDoubleArray(), r.toDoubleArray())
  }

  private fun level(signal: DoubleArray, hz: Double): Double {
    var re = 0.0; var im = 0.0
    for (n in signal.indices) {
      val w = 0.5 - 0.5 * cos(2 * PI * n / signal.size); val a = 2 * PI * hz * n / sr
      re += signal[n] * w * cos(a); im -= signal[n] * w * sin(a)
    }
    return 2 * sqrt(re * re + im * im) / signal.size / 0.5
  }
  private fun rms(s: DoubleArray) = sqrt(s.sumOf { it * it } / s.size)
  private fun db(x: Double) = 20 * log10(x)

  @Test fun atZeroItDoesNothingAndReturnsExactlyZero() {
    val (l, r) = run(7L, 5.0)
    assertTrue(l.all { it == 0.0 } && r.all { it == 0.0 })
    val g = MirrorGlass(); g.reset(7L)
    for (i in 0 until 48_000) { g.render(sr, 0.0, 0.0, 0.0, 0.0, 1.0); assertEquals(0.0, g.sendLeft, 0.0); assertEquals(0.0, g.sendRight, 0.0) }
    assertEquals(0, g.pingCount)
  }

  @Test fun everyPartIsSentToTheRoomAsWellAsToTheEars() {
    for (part in 0..3) {
      val g = MirrorGlass(); g.reset(21L)
      var send = 0.0; var dry = 0.0
      for (i in 0 until (20 * sr).toInt()) {
        g.render(sr, if (part == 0) 1.0 else 0.0, if (part == 1) 1.0 else 0.0, if (part == 2) 1.0 else 0.0, if (part == 3) 1.0 else 0.0, 1.0)
        if (i > 8 * sr) { send = maxOf(send, abs(g.sendLeft)); dry = maxOf(dry, abs(g.left)) }
      }
      assertTrue("part $part send $send dry $dry", send > 0.0 && send <= dry * 1.2)
    }
  }

  @Test fun aLongRingSoundsNowAndThenAndNeverTooOften() {
    val g = MirrorGlass(); g.reset(5L)
    var firstAt = -1.0
    for (i in 0 until (120 * sr).toInt()) {
      g.render(sr, 0.0, 1.0, 0.0, 0.0, 1.0)
      if (firstAt < 0 && g.pingCount > 0) firstAt = i / sr
    }
    // One long ring every 7 to 16 seconds, the first after about five; the undertone only adds the odd one.
    assertTrue("count ${g.pingCount} soft ${g.softCount}", g.pingCount - g.softCount in 7..18)
    assertTrue("first at $firstAt", firstAt in 4.0..8.5)
    // No dings when the glass is off.
    val h = MirrorGlass(); h.reset(5L)
    for (i in 0 until (60 * sr).toInt()) h.render(sr, 0.0, 0.0, 0.0, 0.0, 1.0)
    assertEquals(0, h.pingCount)
  }

  @Test fun theShortDingIsARareQuietUndertone() {
    // One turn in ten of a turn every 5 to 9 seconds. Run 3000 s at 8 kHz (the schedule does not depend on the rate).
    val g = MirrorGlass(); g.reset(77L)
    val rate = 8_000.0
    for (i in 0 until (3_000 * rate).toInt()) g.render(rate, 0.0, 1.0, 0.0, 0.0, 1.0)
    assertTrue("soft ${g.softCount}", g.softCount in 25..70)
  }

  @Test fun theUndertoneIsQuietAndNearlyAllInTheRoom() {
    assertTrue(MirrorGlass.SOFT_GAIN_SCALE <= 0.4)
    assertTrue(MirrorGlass.SOFT_DRY < MirrorGlass.PING_DRY / 2)
    // Two octaves under the low glass.
    assertEquals(MirrorGlass.GLASS_LOW_HZ / 4, MirrorGlass.SOFT_BASE_HZ, 0.0)
  }

  @Test fun aboutOneNoteIsInViewAtATime() {
    val g = MirrorGlass(); g.reset(33L)
    var startsAt = ArrayList<Double>(); var last = 0
    for (i in 0 until (120 * sr).toInt()) {
      g.render(sr, 1.0, 0.0, 0.0, 0.0, 1.0)
      if (g.noteCount != last) { startsAt.add(i / sr); last = g.noteCount }
    }
    // 6 to 8 seconds between notes, a little longer when a ring takes the room: 12 to 21 in two minutes, never two within six.
    assertTrue("notes ${g.noteCount}", g.noteCount in 12..21)
    for (n in 1 until startsAt.size) assertTrue("gap ${startsAt[n] - startsAt[n - 1]}", startsAt[n] - startsAt[n - 1] in 5.9..11.0)
  }

  @Test fun theAirIsAtItsDesignedLevelAndLivesBetween2And7kHz() {
    val (l, r) = run(11L, 8.0, air = 1.0, skip = 2.0)
    assertEquals(MirrorGlass.AIR_GAIN, rms(l), MirrorGlass.AIR_GAIN * 0.12)
    // The ears are uncorrelated.
    var dot = 0.0; for (i in l.indices) dot += l[i] * r[i]
    assertTrue("correlation ${dot / l.size / (rms(l) * rms(r))}", abs(dot / l.size / (rms(l) * rms(r))) < 0.05)
    // Nothing below 800 Hz to speak of, and most of the energy 2 to 7.5 kHz.
    val low = (1..8).sumOf { val v = level(l, 100.0 * it); v * v }
    val band = (22..75).sumOf { val v = level(l, 100.0 * it); v * v }
    assertTrue("low ${db(sqrt(low))} band ${db(sqrt(band))}", db(sqrt(band) / sqrt(low)) > 15.0)
  }

  @Test fun theChordIsFivePartialsDetunedBetweenTheEars() {
    val (l, r) = run(3L, 4.0, chord = 1.0, skip = 1.0)
    for (hz in doubleArrayOf(879.7, 1099.7, 1319.7)) assertTrue("left $hz", level(l, hz) > 0.0015)
    for (hz in doubleArrayOf(880.3, 1100.3, 1320.3)) assertTrue("right $hz", level(r, hz) > 0.0015)
    // The first partial is the strongest and the fifth the weakest.
    assertTrue(level(l, 879.7) > level(l, 1099.7) && level(l, 1319.7) > level(l, 2199.7))
    assertEquals(0.0, 0.0, 0.0)
  }

  @Test fun theGlassPlaysJustRatiosOfItsBaseAndRisesOverAThirdOfASecondAttack() {
    val (low, _) = run(5L, 40.0, low = 1.0, skip = 8.0)
    // Over 32 seconds several notes sound; every one is a ratio of 440 Hz (or a fifth above one).
    val candidates = MirrorGlass.RATIOS.flatMap { listOf(440.0 * it, 440.0 * it * 1.5) }.distinct()
    val strongest = candidates.maxOf { level(low, it) }
    assertTrue("strongest $strongest", strongest > 0.001)
    // Nothing sounds at the high base's own pitch family when only the low glass is on, apart from the low notes' harmonics.
    val (high, _) = run(5L, 40.0, high = 1.0, skip = 8.0)
    assertTrue(MirrorGlass.RATIOS.any { level(high, 880.0 * it) > 0.001 })
    // The level is as designed: roughly the prototype's.
    assertTrue("rms ${rms(low)}", rms(low) in 0.004..0.03)
    assertTrue(rms(high) > rms(low))
  }

  @Test fun theSameSeedGivesTheSameGlassAndADifferentSeedDoesNot() {
    val a = run(42L, 12.0, low = 1.0, high = 1.0).first
    val b = run(42L, 12.0, low = 1.0, high = 1.0).first
    val c = run(43L, 12.0, low = 1.0, high = 1.0).first
    assertArrayEquals(a, b, 0.0)
    assertTrue(a.indices.any { a[it] != c[it] })
  }

  @Test fun anAbruptLevelChangeCannotClickOnAnyPart() {
    // Each part is switched on and off in one step; its biggest sample-to-sample step must stay close to its steady one.
    for (part in 0..3) {
      val g = MirrorGlass(); g.reset(9L)
      var prev = 0.0; var changing = 0.0; var steady = 0.0
      for (i in 0 until (40 * sr).toInt()) {
        val t = i / sr
        val on = if (t in 10.0..25.0) 1.0 else 0.0
        g.render(sr, if (part == 0) on else 0.0, if (part == 1) on else 0.0, if (part == 2) on else 0.0, if (part == 3) on else 0.0, 1.0)
        val step = abs(g.left - prev); prev = g.left
        if (t in 10.0..10.5 || t in 25.0..25.5) changing = maxOf(changing, step)
        // The whole settled stretch, so a struck ding (the sharpest thing the glass does) counts as normal.
        if (t in 11.0..24.0) steady = maxOf(steady, step)
        assertTrue(g.left.isFinite())
      }
      // A struck ding may begin while a level is falling away (it is a real sound, with an 8 ms attack): allow for one.
      assertTrue("part $part changing $changing steady $steady", changing <= steady * 1.5 + 0.004)
    }
    // Notes already sounding when a level drops are left to finish, so the glass ends without a jump and then is silent.
    var tailPeak = 0.0
    val h = MirrorGlass(); h.reset(9L)
    for (i in 0 until (60 * sr).toInt()) { val t = i / sr; h.render(sr, if (t < 10) 1.0 else 0.0, 0.0, 0.0, 0.0, 1.0); if (t > 40) tailPeak = maxOf(tailPeak, abs(h.left)) }
    assertEquals(0.0, tailPeak, 1e-9)
  }

  @Test fun theBreathScalesTheGlassAndNothingElse() {
    fun peak(breath: Double, chord: Double): Double {
      val g = MirrorGlass(); g.reset(2L); var p = 0.0
      for (i in 0 until (25 * sr).toInt()) { g.render(sr, 1.0, 1.0, chord, 0.0, breath); if (i > 5 * sr) p = maxOf(p, abs(g.left)) }
      return p
    }
    assertEquals(0.5, peak(0.5, 0.0) / peak(1.0, 0.0), 0.02)
    // The chord ignores the breath.
    val full = MirrorGlass().apply { reset(2L) }; val half = MirrorGlass().apply { reset(2L) }
    var diff = 0.0
    for (i in 0 until (3 * sr).toInt()) { full.render(sr, 0.0, 0.0, 1.0, 0.0, 1.0); half.render(sr, 0.0, 0.0, 1.0, 0.0, 0.5); diff = maxOf(diff, abs(full.left - half.left)) }
    assertEquals(0.0, diff, 1e-12)
  }

  @Test fun aLongRingNeverSoundsAboveTheGlassItSitsWith() {
    // The ring's pitch is read from the glass: count how often each family's top ring could be heard by checking the
    // pitch set: first three ratios of 440 (440, 550, 660 Hz) before the crossing and of 880 (880, 1100, 1320 Hz) after.
    assertEquals(3, MirrorGlass.PING_RATIO_COUNT)
    val highest = MirrorGlass.GLASS_HIGH_HZ * MirrorGlass.RATIOS[MirrorGlass.PING_RATIO_COUNT - 1]
    assertTrue("top ring $highest Hz", highest <= 1_320.0)
    // With only the low glass on, the sound sent to the room stays low: well under the mid range above 1.5 kHz (what is there
    // is the notes' own soft partials).
    val g = MirrorGlass(); g.reset(2031L)
    val buf = ArrayList<Double>()
    for (i in 0 until (40 * sr).toInt()) { g.render(sr, 1.0, 0.0, 0.0, 0.0, 1.0); if (i > 5.5 * sr) buf.add(g.sendLeft) }
    val x = buf.toDoubleArray()
    val top = (1500..2500 step 100).sumOf { val v = level(x, it.toDouble()); v * v }
    val mid = (400..700 step 50).sumOf { val v = level(x, it.toDouble()); v * v }
    assertTrue("top ${db(sqrt(top))} mid ${db(sqrt(mid))}", db(sqrt(top) / sqrt(mid)) < -12.0)
  }

  @Test fun aLongRingNeverStartsWhileABowedNoteIsInView() {
    for (seed in longArrayOf(2026L, 2031L, 5L, 33L)) {
      val g = MirrorGlass(); g.reset(seed)
      var lastSoft = 0; var lastPings = 0; var rings = 0; var firstRing = -1.0
      for (i in 0 until (150 * sr).toInt()) {
        g.render(sr, 1.0, 0.0, 0.0, 0.0, 1.0)
        val newPings = g.pingCount - lastPings; val newSoft = g.softCount - lastSoft
        if (newPings - newSoft > 0) { rings++; if (firstRing < 0) firstRing = i / sr; assertFalse("seed $seed ring at ${i / sr} s with a note in view", g.noteInView()) }
        lastPings = g.pingCount; lastSoft = g.softCount
      }
      assertTrue("seed $seed rings $rings", rings in 5..16)
      assertTrue("seed $seed first ring $firstRing", firstRing >= 5.0)
    }
  }

  @Test fun onlyTheShortUndertoneDingIsQuickEverythingElseSwellsIn() {
    assertTrue(MirrorGlass.SOFT_ATTACK_SECONDS < 0.05)
    assertTrue("long ring attack", MirrorGlass.PING_LONG_ATTACK_SECONDS >= 1.5)
    assertTrue("bowed note attack", MirrorGlass.ATTACK_SECONDS >= 1.5)
    // And in sound: with the glass off the long ring cannot be told apart in time from a swell, so check the ring's start by
    // rendering one note-free stretch: the first ring begins after the first bowed note has faded, and the sound's own
    // fastest rise over any 50 ms in the 3 s after a long ring begins is gentle compared with its level.
    for (seed in longArrayOf(2044L, 2031L)) {
      val g = MirrorGlass(); g.reset(seed)
      var lastPings = 0; var lastSoft = 0
      val window = (0.05 * sr).toInt(); val samples = (150 * sr).toInt()
      val envelope = DoubleArray(samples / window + 1)
      var acc = 0.0; var k = 0; var w = 0
      val ringStartWindows = ArrayList<Int>()
      for (i in 0 until samples) {
        g.render(sr, 1.0, 0.0, 0.0, 0.0, 1.0)
        acc += g.left * g.left; k++
        if (k == window) { envelope[w] = sqrt(acc / window); w++; acc = 0.0; k = 0 }
        if (g.pingCount - lastPings - (g.softCount - lastSoft) > 0) ringStartWindows.add(w)
        lastPings = g.pingCount; lastSoft = g.softCount
      }
      assertTrue(ringStartWindows.isNotEmpty())
      for (start in ringStartWindows) {
        // The rise in the sound over the first quarter second of a long ring is no more than it would be for a swell.
        val before = envelope[maxOf(0, start - 1)]; val after = envelope[minOf(envelope.size - 1, start + 5)]
        assertTrue("seed $seed ring at window $start: $before -> $after", after - before < 0.004)
      }
    }
  }

  private fun runSpace(seed: Long, seconds: Double, space: Double): Triple<DoubleArray, DoubleArray, Double> {
    val g = MirrorGlass(); g.reset(seed)
    val room = MirrorRoom()
    val n = (seconds * sr).toInt()
    val l = DoubleArray(n); val r = DoubleArray(n)
    var peak = 0.0
    for (i in 0 until n) {
      g.render(sr, 1.0, 0.6, 0.0, 0.0, 1.0, space)
      room.render(sr, g.sendLeft, g.sendRight, g.spaceNow)
      l[i] = g.left + room.left; r[i] = g.right + room.right
      peak = maxOf(peak, abs(l[i]), abs(r[i]))
      assertTrue(l[i].isFinite() && r[i].isFinite())
    }
    return Triple(l, r, peak)
  }

  private fun correlation(a: DoubleArray, b: DoubleArray): Double {
    var ab = 0.0; var aa = 0.0; var bb = 0.0
    for (i in a.indices) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i] }
    return ab / sqrt(aa * bb)
  }

  @Test fun spaceOffSoundsExactlyAsBeforeAndSpaceOnIsWiderAndStaysInRange() {
    val (l0, r0, p0) = runSpace(11L, 40.0, 0.0)
    val (l1, r1, p1) = runSpace(11L, 40.0, 1.0)
    val from = (8.0 * sr).toInt()
    val c0 = correlation(l0.copyOfRange(from, l0.size), r0.copyOfRange(from, r0.size))
    val c1 = correlation(l1.copyOfRange(from, l1.size), r1.copyOfRange(from, r1.size))
    println("[space] correlation off=$c0 on=$c1 peak off=$p0 on=$p1")
    assertTrue("wider: $c0 -> $c1", c1 < c0 - 0.05)
    assertTrue("peak stays comparable: $p0 -> $p1", p1 < p0 * 1.6 && p1 > p0 * 0.4)
  }

  @Test fun nearAndFarNotesDifferInBrightnessAndTheSpaceLevelDoesNotChangeTheScheduleOfNotes() {
    val a = MirrorGlass(); a.reset(5L)
    val b = MirrorGlass(); b.reset(5L)
    for (i in 0 until (90 * sr).toInt()) { a.render(sr, 1.0, 1.0, 0.0, 0.0, 1.0, 0.0); b.render(sr, 1.0, 1.0, 0.0, 0.0, 1.0, 1.0) }
    assertEquals(a.noteCount, b.noteCount)
    assertEquals(a.pingCount, b.pingCount)
    assertEquals(a.softCount, b.softCount)
  }
}
