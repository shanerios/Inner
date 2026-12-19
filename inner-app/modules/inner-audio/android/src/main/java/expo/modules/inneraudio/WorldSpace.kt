package expo.modules.inneraudio

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * A shared spatial layer for a world's environment sound (its waves, leaves, flames and the rest), asked for with a space level
 * from 0 to 1. It makes the field wide and alive without touching the world's own models:
 *
 *  - three bands (under 250 Hz, up to 2.2 kHz, above), where the lowest stays in the middle and the other two each lean slowly
 *    to one side and the other on their own cycles, so sounds of different pitch sit, and slide, in different places;
 *  - the two upper bands are widened by a decorrelated copy of their middle, added to one ear and taken from the other, so it
 *    sums to the same in mono;
 *  - a large soft room (a [MirrorRoom] of its own) fed from the upper bands, so every sound has a little air and distance round it.
 *
 * At 0, with the room's tail gone, [left] and [right] are exactly the input. The Swift engine mirrors this file.
 */
internal class WorldSpace {
  companion object {
    const val LOW_HZ = 250.0
    const val HIGH_HZ = 2_200.0
    /** Each upper band's slow lean (how far, and one full cycle in seconds), and its width. */
    const val MID_LEAN = 0.22
    const val HIGH_LEAN = 0.34
    const val MID_LEAN_SECONDS = 41.0
    const val HIGH_LEAN_SECONDS = 27.0
    const val MID_WIDTH = 0.30
    const val HIGH_WIDTH = 0.45
    val ALLPASS = doubleArrayOf(0.70, -0.60, 0.50, -0.35)
    /** How much of the upper bands goes to the room, and how large the room is (0 to 1 of the Mirror's larger room). */
    const val ROOM_SEND = 0.30
    const val ROOM_SPACE = 0.6
    /** The level moves this fast (per second), so the layer fades in and out without a step. */
    const val SLEW_PER_SECOND = 0.5
    const val ACTIVE_FLOOR = 0.0001
    const val ROOT_HALF = 0.7071067811865476
  }

  var left = 0.0
    private set
  var right = 0.0
    private set

  private val room = MirrorRoom()
  private var level = 0.0
  private var leanMid = 0.0
  private var leanHigh = 0.0
  private val lowLeft = DoubleArray(2)
  private val lowRight = DoubleArray(2)
  private val allpassMid = DoubleArray(4)
  private val allpassHigh = DoubleArray(4)
  private val allpassMidIn = DoubleArray(4)
  private val allpassHighIn = DoubleArray(4)

  fun reset() {
    room.reset()
    level = 0.0; leanMid = 0.0; leanHigh = 0.0
    lowLeft.fill(0.0); lowRight.fill(0.0)
    allpassMid.fill(0.0); allpassHigh.fill(0.0); allpassMidIn.fill(0.0); allpassHighIn.fill(0.0)
    left = 0.0; right = 0.0
  }

  /** A first-order allpass chain, one stage per coefficient; [x1] holds each stage's last input and [y1] its last output. */
  private fun allpass(input: Double, y1: DoubleArray, x1: DoubleArray): Double {
    var value = input
    for (stage in ALLPASS.indices) {
      val out = -ALLPASS[stage] * value + x1[stage] + ALLPASS[stage] * y1[stage]
      x1[stage] = value
      y1[stage] = out
      value = out
    }
    return value
  }

  fun render(sampleRate: Double, inLeft: Double, inRight: Double, space: Double) {
    level += (space - level).coerceIn(-SLEW_PER_SECOND / sampleRate, SLEW_PER_SECOND / sampleRate)
    if (level <= ACTIVE_FLOOR && space <= 0.0) {
      // Fully off: the room is fed nothing, so it finishes its tail and then does no work.
      room.render(sampleRate, 0.0, 0.0, ROOM_SPACE)
      left = inLeft + room.left
      right = inRight + room.right
      return
    }
    val lowCoefficient = 1.0 - kotlin.math.exp(-2.0 * PI * LOW_HZ / sampleRate)
    val highCoefficient = 1.0 - kotlin.math.exp(-2.0 * PI * HIGH_HZ / sampleRate)
    // Two cascaded one-poles give each split a steeper edge; the bands are made by subtraction, so they sum back exactly.
    lowLeft[0] += lowCoefficient * (inLeft - lowLeft[0])
    lowRight[0] += lowCoefficient * (inRight - lowRight[0])
    val bassLeft = lowLeft[0]
    val bassRight = lowRight[0]
    val restLeft = inLeft - bassLeft
    val restRight = inRight - bassRight
    lowLeft[1] += highCoefficient * (restLeft - lowLeft[1])
    lowRight[1] += highCoefficient * (restRight - lowRight[1])
    val midLeft = lowLeft[1]
    val midRight = lowRight[1]
    val topLeft = restLeft - midLeft
    val topRight = restRight - midRight

    leanMid = (leanMid + 2.0 * PI / (MID_LEAN_SECONDS * sampleRate)) % (2.0 * PI)
    leanHigh = (leanHigh + 2.0 * PI / (HIGH_LEAN_SECONDS * sampleRate)) % (2.0 * PI)
    val midAngle = (MID_LEAN * level * sin(leanMid) + 1.0) * PI / 4.0
    val highAngle = (HIGH_LEAN * level * sin(leanHigh) + 1.0) * PI / 4.0
    val midGainLeft = cos(midAngle) * Math.sqrt(2.0)
    val midGainRight = sin(midAngle) * Math.sqrt(2.0)
    val highGainLeft = cos(highAngle) * Math.sqrt(2.0)
    val highGainRight = sin(highAngle) * Math.sqrt(2.0)

    val midCentre = (midLeft + midRight) * 0.5
    val topCentre = (topLeft + topRight) * 0.5
    val midSpread = allpass(midCentre, allpassMid, allpassMidIn) * MID_WIDTH * level
    val topSpread = allpass(topCentre, allpassHigh, allpassHighIn) * HIGH_WIDTH * level

    val shapedMidLeft = midLeft * midGainLeft + midSpread
    val shapedMidRight = midRight * midGainRight - midSpread
    val shapedTopLeft = topLeft * highGainLeft + topSpread
    val shapedTopRight = topRight * highGainRight - topSpread

    room.render(sampleRate, (shapedMidLeft + shapedTopLeft) * ROOM_SEND * level, (shapedMidRight + shapedTopRight) * ROOM_SEND * level, ROOM_SPACE)
    left = bassLeft + shapedMidLeft + shapedTopLeft + room.left
    right = bassRight + shapedMidRight + shapedTopRight + room.right
  }
}
