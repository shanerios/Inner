package expo.modules.inneraudio

import org.junit.After
import org.junit.Test
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.security.MessageDigest

/**
 * Proves a change to the binaural layer leaves every existing world sounding exactly as before: it renders a few
 * seconds of several worlds, with headphones and without, through the real engine and writes a SHA-256 of each render's
 * samples. Run it before and after the change; the hashes must match bit for bit. It uses only fields that exist on
 * every version of the engine. Set STACK_HASH_OUT to a path to write the hashes there.
 */
class StackRegressionHashTest {
  @After fun cleanup() {
    ProceduralAudioEngine.wallClockMs = { System.currentTimeMillis() }
    ProceduralAudioEngine.reset()
  }

  private fun config(block: AudioConfigRecord.() -> Unit) = AudioConfigRecord().apply {
    toneGain = 0.0; noiseGain = 0.0; binauralGain = 0.3; masterGain = 0.8; binauralCarrierHz = 200.0; binauralDeltaHz = 4.0
    block()
  }

  private fun hash(config: AudioConfigRecord, headphones: Boolean, seconds: Double): String {
    ProceduralAudioEngine.reset()
    var frames = 0L
    val sampleRate = ProceduralAudioEngine.sampleRate
    ProceduralAudioEngine.wallClockMs = { (frames * 1_000.0 / sampleRate).toLong() }
    ProceduralAudioEngine.setPrivateOutput(headphones)
    ProceduralAudioEngine.configure(config)
    val digest = MessageDigest.getInstance("SHA-256")
    val buffer = FloatArray(960 * 2)
    val bytes = ByteBuffer.allocate(buffer.size * 4).order(ByteOrder.LITTLE_ENDIAN)
    while (frames < (seconds * sampleRate).toLong()) {
      java.util.Arrays.fill(buffer, 0f)
      ProceduralAudioEngine.render(buffer, 960)
      frames += 960
      bytes.clear()
      for (sample in buffer) bytes.putFloat(sample)
      digest.update(bytes.array(), 0, bytes.position())
    }
    return digest.digest().joinToString("") { "%02x".format(it) }
  }

  @Test fun everyExistingWorldRendersTheSameWithAndWithoutTheStackCode() {
    val cases = linkedMapOf(
      "ocean_headphones" to Pair(config { environment = "ocean"; environmentGain = 0.4; noiseColor = "pink"; noiseGain = 0.14 }, true),
      "ocean_speaker" to Pair(config { environment = "ocean"; environmentGain = 0.4; noiseColor = "pink"; noiseGain = 0.14 }, false),
      "temple_headphones" to Pair(config { environment = "temple"; environmentGain = 0.4; templeGain = 0.4; binauralCarrierHz = 275.0; binauralDeltaHz = 6.5 }, true),
      "sanctum_speaker" to Pair(config { environment = "sanctum"; environmentGain = 0.5; noiseColor = "brown"; noiseGain = 0.07; binauralCarrierHz = 275.0; binauralDeltaHz = 8.0 }, false),
      "tone_and_binaural" to Pair(config { toneGain = 0.22; harmonicWarmth = 0.5 }, true),
      "breathing_binaural" to Pair(config { binauralBreathDb = 4.0; binauralBreathVariation = 0.1 }, true),
    )
    val lines = cases.map { (name, case) -> "$name=${hash(case.first, case.second, 6.0)}" }
    val out = System.getenv("STACK_HASH_OUT")
    if (out != null) File(out).writeText(lines.joinToString("\n") + "\n")
    println(lines.joinToString("\n"))
  }
}
