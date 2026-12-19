package expo.modules.inneraudio

import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.min

/**
 * Renders the Mirror introduction through the real Android engine, offline, exactly as the app plays it: the timeline is the
 * checked-in fixture written from core/audio/mirrorIntroJourney.ts (`node scripts/export-mirror-fixture.js`), the
 * Bell is the real signal file at its real gain, and the voice is the six recordings the app ships. It checks the
 * render is finite, audible, not clipped, that both Bells fire, and that all five voice clips are loaded and play.
 * Set MIRROR_WAV to a path and it also writes the render as a 16-bit stereo WAV to listen to; set MIRROR_VOICE=0
 * to render without the voice, to compare levels.
 */
class MirrorIntroRenderTest {
  private val bufferFrames = 960

  @After fun cleanup() {
    ProceduralAudioEngine.wallClockMs = { System.currentTimeMillis() }
    ProceduralAudioEngine.onSleepTimerElapsed = null
    ProceduralAudioEngine.checkpointSessionId = null
    ProceduralAudioEngine.reset()
  }

  private fun fixture(): JSONObject {
    val stream = javaClass.classLoader!!.getResourceAsStream("mirror-fixture.json")
    assertNotNull("mirror-fixture.json is missing; run node scripts/export-mirror-fixture.js", stream)
    return JSONObject(stream!!.bufferedReader().readText())
  }

  private fun configFrom(json: JSONObject): AudioConfigRecord = AudioConfigRecord().apply {
    carrierHz = json.getDouble("carrierHz")
    binauralCarrierHz = json.getDouble("binauralCarrierHz")
    binauralDeltaHz = json.getDouble("binauralDeltaHz")
    toneGain = json.getDouble("toneGain")
    harmonicWarmth = json.getDouble("harmonicWarmth")
    binauralGain = json.getDouble("binauralGain")
    noiseColor = if (json.isNull("noiseColor")) null else json.getString("noiseColor")
    noiseGain = json.getDouble("noiseGain")
    environment = json.getString("environment")
    environmentGain = json.getDouble("environmentGain")
    environmentIntensity = json.getDouble("environmentIntensity")
    thresholdShift = json.getDouble("thresholdShift")
    identityPresence = json.getDouble("identityPresence")
    identityDensity = json.getDouble("identityDensity")
    identityVariety = json.getDouble("identityVariety")
    noiseHighCutHz = json.getDouble("noiseHighCutHz")
    noiseWidth = json.getDouble("noiseWidth")
    noiseDriftDb = json.getDouble("noiseDriftDb")
    noiseDriftSeconds = json.getDouble("noiseDriftSeconds")
    binauralBreathDb = json.getDouble("binauralBreathDb")
    binauralBreathInSeconds = json.getDouble("binauralBreathInSeconds")
    binauralBreathOutSeconds = json.getDouble("binauralBreathOutSeconds")
    binauralBreathVariation = json.getDouble("binauralBreathVariation")
    harmonicTranslation = json.getDouble("harmonicTranslation")
    templeGain = json.getDouble("templeGain")
    templeIntensity = json.getDouble("templeIntensity")
    masterGain = json.getDouble("masterGain")
    rampMs = json.getDouble("rampMs")
    spatialMode = json.getString("spatialMode")
    spatialTarget = json.getString("spatialTarget")
    spatialDepth = json.getDouble("spatialDepth")
    spatialRate = json.getDouble("spatialRate")
    binauralStack = json.optDouble("binauralStack", 0.0)
    binauralArrivalCarrierHz = json.optDouble("binauralArrivalCarrierHz", 0.0)
    binauralArrivalDeltaHz = json.optDouble("binauralArrivalDeltaHz", 0.0)
    binauralArrivalMix = json.optDouble("binauralArrivalMix", 0.0)
    mirrorGlassLow = json.optDouble("mirrorGlassLow", 0.0)
    mirrorGlassHigh = json.optDouble("mirrorGlassHigh", 0.0)
    mirrorChord = json.optDouble("mirrorChord", 0.0)
    mirrorAir = json.optDouble("mirrorAir", 0.0)
  }

  private fun timelineFrom(fixture: JSONObject): AudioTimelineRecord = AudioTimelineRecord().apply {
    id = "the-mirror-introduction"
    title = fixture.getString("title")
    seed = fixture.getDouble("seed")
    fadeInMs = fixture.getDouble("fadeInMs")
    totalDurationMs = fixture.getDouble("totalDurationMs")
    val stagesJson: JSONArray = fixture.getJSONArray("stages")
    stages = (0 until stagesJson.length()).map { i ->
      val stageJson = stagesJson.getJSONObject(i)
      TimelineStageRecord().apply {
        id = stageJson.getString("id")
        label = stageJson.getString("label")
        durationMs = stageJson.getDouble("durationMs")
        transitionMs = stageJson.getDouble("transitionMs")
        config = configFrom(stageJson.getJSONObject("config"))
        val eventsJson = stageJson.getJSONArray("spatialEvents")
        spatialEvents = (0 until eventsJson.length()).map { j ->
          val e = eventsJson.getJSONObject(j)
          SpatialEventRecord().apply {
            id = e.getString("id")
            atMs = e.getDouble("atMs")
            type = e.getString("type")
            direction = e.optString("direction", "right")
            signalGainScale = e.optDouble("signalGainScale", 1.0)
            clipId = e.optString("clipId", "")
            durationMs = e.optDouble("durationMs", 1_200.0)
            pitchHz = e.optDouble("pitchHz", 0.0)
          }
        }
      }
    }
  }

  private fun assetUri(relative: String): String {
    var directory: File? = File("").absoluteFile
    while (directory != null) {
      val candidate = File(directory, relative)
      if (candidate.exists()) return candidate.toURI().toString()
      directory = directory.parentFile
    }
    fail("$relative not found above ${File("").absolutePath}")
    return ""
  }

  private fun bellUri(): String = assetUri("assets/sounds/signal_bell.wav")

  private fun voiceClips(gainValue: Double): List<VoiceClipRecord> = listOf("mirror-intro-1", "mirror-intro-2", "mirror-intro-3", "mirror-intro-inner", "mirror-intro-descriptor", "mirror-intro-see").map { name ->
    VoiceClipRecord().apply {
      id = name
      uri = assetUri("assets/voice/$name.wav")
      gain = if (name == "mirror-intro-3") gainValue * Math.pow(10.0, 2.0 / 20.0) else gainValue
    }
  }

  private fun wav(samples: FloatArray, sampleRate: Int): ByteArray {
    val data = ByteBuffer.allocate(samples.size * 2).order(ByteOrder.LITTLE_ENDIAN)
    for (sample in samples) data.putShort((min(1f, maxOf(-1f, sample)) * 32767f).toInt().toShort())
    val header = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
    header.put("RIFF".toByteArray()).putInt(36 + data.capacity()).put("WAVE".toByteArray())
    header.put("fmt ".toByteArray()).putInt(16).putShort(1).putShort(2).putInt(sampleRate).putInt(sampleRate * 4).putShort(4).putShort(16)
    header.put("data".toByteArray()).putInt(data.capacity())
    return ByteArrayOutputStream().apply { write(header.array()); write(data.array()) }.toByteArray()
  }

  @Test fun theIntroductionRendersCleanlyTheBellFiresOnceAndTheVoiceSpeaksSixTimes() {
    val fixture = fixture()
    val timeline = timelineFrom(fixture)
    val totalMs = fixture.getDouble("totalDurationMs")
    val bellGain = fixture.getDouble("bellGain")

    ProceduralAudioEngine.reset()
    ProceduralAudioEngine.onSleepTimerElapsed = null
    ProceduralAudioEngine.checkpointSessionId = null
    val sampleRate = ProceduralAudioEngine.sampleRate
    var cumulativeFrames = 0L
    ProceduralAudioEngine.wallClockMs = { (cumulativeFrames * 1_000.0 / sampleRate).toLong() }
    ProceduralAudioEngine.configure(configFrom(fixture.getJSONObject("initialConfig")))
    ProceduralAudioEngine.setTimeline(timeline)
    ProceduralAudioEngine.setRecognitionSignal("bell", bellUri(), bellGain)
    val withVoice = System.getenv("MIRROR_VOICE") != "0"
    if (withVoice) ProceduralAudioEngine.setVoiceClips(voiceClips(fixture.getDouble("voiceGain")))
    ProceduralAudioEngine.checkpointSessionId = "mirror-render"
    ProceduralAudioEngine.setSleepTimer(totalMs)

    val captured = ArrayList<FloatArray>()
    val buffer = FloatArray(bufferFrames * 2)
    var cues = 0
    val voiceStartsSeconds = ArrayList<Double>()
    var voiceMissing = 0
    var voicesLoaded = ""
    var nonFinite = 0
    var peak = 0f
    var audibleFrames = 0L
    val targetFrames = (totalMs / 1_000.0 * sampleRate).toLong()
    while (cumulativeFrames < targetFrames) {
      java.util.Arrays.fill(buffer, 0f)
      ProceduralAudioEngine.render(buffer, bufferFrames)
      cumulativeFrames += bufferFrames
      for (sample in buffer) {
        if (sample.isNaN() || sample.isInfinite()) nonFinite++
        peak = maxOf(peak, abs(sample))
      }
      if (buffer.any { abs(it) > 1e-4f }) audibleFrames += bufferFrames
      for (event in ProceduralAudioEngine.drainDiagnosticEvents()) {
        when (event["type"]) {
          "recognition_signal_fired" -> cues++
          "voice_clip_started" -> voiceStartsSeconds.add(cumulativeFrames.toDouble() / sampleRate)
          "voice_clip_missing" -> voiceMissing++
          "voice_clips_loaded" -> voicesLoaded = event["detail"].toString()
        }
      }
      captured.add(buffer.copyOf())
    }

    assertEquals("no non-finite samples", 0, nonFinite)
    assertEquals("the Bell fires once", 1, cues)
    assertTrue("peak $peak stays under full scale", peak < 1.0f)
    assertTrue("audible for most of the journey", audibleFrames > targetFrames * 0.9)
    if (withVoice) {
      assertEquals("all six recordings are accepted by the engine", "loaded=6 requested=6", voicesLoaded)
      assertEquals("no clip is missing or overlapped", 0, voiceMissing)
      assertEquals("the voice speaks six times", 6, voiceStartsSeconds.size)
      // Each clip is called 0.4 s before its first word is heard.
      listOf(3.5, 10.0, 20.34, 35.29, 37.04, 41.35).forEachIndexed { index, expected ->
        assertEquals("voice ${index + 1} starts on time", expected, voiceStartsSeconds[index], 0.1)
      }
    }

    var sumSquares = 0.0; var count = 0L
    for (chunk in captured) for (x in chunk) { sumSquares += x * x; count++ }
    println("MIRROR_RENDER peak=$peak rmsDb=${"%.1f".format(10 * Math.log10(sumSquares / count))} voices=${voiceStartsSeconds.map { "%.2f".format(it) }}")
    System.getenv("MIRROR_WAV")?.takeIf { it.isNotBlank() }?.let { path ->
      val all = FloatArray(captured.sumOf { it.size })
      var offset = 0
      for (chunk in captured) { System.arraycopy(chunk, 0, all, offset, chunk.size); offset += chunk.size }
      File(path).writeBytes(wav(all, sampleRate.toInt()))
    }
  }
}
