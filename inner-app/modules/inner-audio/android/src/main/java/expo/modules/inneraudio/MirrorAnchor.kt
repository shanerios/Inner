package expo.modules.inneraudio

/**
 * The Mirror's signature through a night: the quiet walk through the glass, started by the engine on its own
 * irregular schedule instead of a scripted event. [level] (0 = off, otherwise the walk's gain scale) and [everySeconds]
 * (the average gap) come from the stage, so the night asks for it often while awake and in early sleep and rarely in
 * later sleep. Each gap is the average times 0.8 to 1.2. The pitch is one of the low stack's own tones (220, 275 or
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
    const val GAP_MIN_SCALE = 0.8
    const val GAP_SPREAD_SCALE = 0.4
    const val FIRST_GAP_SCALE = 0.35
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

  fun render(sampleRate: Double, level: Double, everySeconds: Double, salience: WorldSalienceScheduler, walk: MirrorWalk) {
    if (level <= 0.0 || everySeconds <= 0.0) {
      armed = false
      return
    }
    if (!armed) {
      armed = true
      framesLeft = everySeconds * FIRST_GAP_SCALE * sampleRate
    }
    if (framesLeft > 0.0) {
      framesLeft -= 1.0
      return
    }
    if (walk.active || !salience.reserve(SALIENCE, RESERVE_SECONDS, RECOVERY_SECONDS)) return
    val pitch = PITCHES[(nextUnit() * PITCHES.size).toInt().coerceIn(0, PITCHES.size - 1)]
    walk.trigger(MirrorWalk.KIND_SMALL, pitch, level, SWELL_SECONDS)
    framesLeft = everySeconds * (GAP_MIN_SCALE + GAP_SPREAD_SCALE * nextUnit()) * sampleRate
  }
}
