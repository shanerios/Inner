package expo.modules.inneraudio

/**
 * The Mirror's signature through a night: the quiet walk through the glass, started by the engine on its own
 * irregular schedule instead of a scripted event. [level] (0 = off, otherwise the walk's gain scale) and the shortest and longest gap in seconds come from the stage,
 * so the night asks for it often while awake and early in sleep and rarely later. The first comes after the shortest gap,
 * and each gap after it is drawn evenly between the two. The pitch is one of the low stack's own tones (220, 275 or
 * 330 Hz), so it always sits inside the world. It waits for [WorldSalienceScheduler] to be clear, which keeps it out of
 * recognition cues, and never starts over a walk still sounding. With the level 0 it does nothing at all, so every other
 * world and the introduction are unchanged. The Swift engine mirrors this file.
 */
internal class MirrorAnchor {
  companion object {
    const val SWELL_SECONDS = 4.0
    /** The small walk's swell, its bounces and its tail, with a little room. */
    const val RESERVE_SECONDS = 12.5
    const val RECOVERY_SECONDS = 6.0
    const val SALIENCE = 0.5
    val PITCHES = doubleArrayOf(220.0, 275.0, 330.0)
  }

  private var rng = 1L
  private var framesLeft = 0.0
  private var armed = false

  fun reset(seed: Long) {
    rng = if (seed == 0L) 0x2545F4914F6CDD1DL else seed xor 0x2545F4914F6CDD1DL
    framesLeft = 0.0
    armed = false
  }

  private fun nextUnit(): Double {
    rng = rng xor (rng shl 13)
    rng = rng xor (rng ushr 7)
    rng = rng xor (rng shl 17)
    return ((rng ushr 11).toDouble()) / 9007199254740992.0
  }

  fun render(sampleRate: Double, level: Double, minSeconds: Double, maxSeconds: Double, salience: WorldSalienceScheduler, walk: MirrorWalk) {
    if (level <= 0.0 || minSeconds <= 0.0) {
      armed = false
      return
    }
    if (!armed) {
      armed = true
      framesLeft = minSeconds * sampleRate
    }
    if (framesLeft > 0.0) {
      framesLeft -= 1.0
      return
    }
    if (walk.active || !salience.reserve(SALIENCE, RESERVE_SECONDS, RECOVERY_SECONDS)) return
    val pitch = PITCHES[(nextUnit() * PITCHES.size).toInt().coerceIn(0, PITCHES.size - 1)]
    walk.trigger(MirrorWalk.KIND_SMALL, pitch, level, SWELL_SECONDS)
    framesLeft = (minSeconds + maxOf(0.0, maxSeconds - minSeconds) * nextUnit()) * sampleRate
  }
}
