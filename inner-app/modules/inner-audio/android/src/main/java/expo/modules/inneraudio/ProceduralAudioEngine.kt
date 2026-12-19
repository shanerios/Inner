package expo.modules.inneraudio

import java.io.File
import java.net.URI
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.tanh

/**
 * Behavioral port of modules/inner-audio/ios/InnerAudioModule.swift's
 * ProceduralAudioEngine. Keep this in lockstep with the Swift renderer —
 * do not "improve" the DSP here without mirroring the change on iOS.
 */
internal data class AudioParameters(
  var carrierHz: Double = 528.0,
  var binauralCarrierHz: Double = 200.0,
  var deltaHz: Double = 4.0,
  var toneGain: Double = 0.22,
  var harmonicWarmth: Double = 0.0,
  var binauralGain: Double = 0.0,
  var noiseColor: String? = null,
  var noiseGain: Double = 0.0,
  var environment: String = "none",
  var environmentGain: Double = 0.0,
  var environmentIntensity: Double = 0.5,
  var thresholdShift: Double = 0.0,
  var harmonicTranslation: Double = 0.0,
  var templeGain: Double = 0.0,
  var templeIntensity: Double = 0.5,
  var masterGain: Double = 0.8,
  var rampSeconds: Double = 0.08,
  var spatialMode: String = "still",
  var spatialTarget: String = "noise",
  var spatialDepth: Double = 0.0,
  var spatialRate: Double = 0.3,
  /** Level of a world's signature sounds (Aum, whale call, Cosmic voice) without touching its bed. 1 = unchanged. */
  var identityPresence: Double = 1.0,
  /** How often those signature sounds appear, 1 = as designed, lower = sparser. */
  var identityDensity: Double = 1.0,
  /** How much each appearance of an identity sound differs from the last: 0 = identical every time, 1 = fullest. */
  var identityVariety: Double = 0.0,
  /** Rolls the noise bed off above this frequency. 20 kHz leaves it untouched. */
  var noiseHighCutHz: Double = 20_000.0,
  /** How different the noise is in the two ears (0 = the same noise in both, 1 = independent noise in each). */
  var noiseWidth: Double = 0.0,
  /** How far each ear's bed swells either side of its average, in dB, on its own irregular schedule. 0 = still. */
  var noiseDriftDb: Double = 0.0,
  var noiseDriftSeconds: Double = 12.0,
  /** How far the binaural layer's level falls from the top of a slow breath to the bottom of it, in dB. 0 = it holds still. */
  var binauralBreathDb: Double = 0.0,
  var binauralBreathInSeconds: Double = 4.0,
  var binauralBreathOutSeconds: Double = 8.0,
  var binauralBreathVariation: Double = 0.0,
  /** 0 = the single binaural pair; 1 = a stack of three (4:5:6). See BinauralStack. */
  var binauralStack: Double = 0.0,
  /** A second stack that fades in as the first fades out: its carrier (0 = none), its beat (0 = the first's) and the crossfade. */
  var binauralArrivalCarrierHz: Double = 0.0,
  var binauralArrivalDeltaHz: Double = 0.0,
  var binauralArrivalMix: Double = 0.0,
  /** The Mirror world's bright layer, each 0 to 1: the low and high glass, the arrival chord and the arrival air. See MirrorGlass. */
  var mirrorGlassLow: Double = 0.0,
  var mirrorGlassHigh: Double = 0.0,
  var mirrorChord: Double = 0.0,
  var mirrorAir: Double = 0.0,
  var mirrorSpace: Double = 0.0,
  var worldSpace: Double = 0.0,
  var mirrorAnchor: Double = 0.0,
  var mirrorAnchorMinS: Double = 0.0,
  var mirrorAnchorMaxS: Double = 0.0,
  var sleepEndMs: Double? = null,
) {
  fun setFrom(other: AudioParameters) {
    carrierHz = other.carrierHz
    binauralCarrierHz = other.binauralCarrierHz
    deltaHz = other.deltaHz
    toneGain = other.toneGain
    harmonicWarmth = other.harmonicWarmth
    binauralGain = other.binauralGain
    noiseColor = other.noiseColor
    noiseGain = other.noiseGain
    environment = other.environment
    environmentGain = other.environmentGain
    environmentIntensity = other.environmentIntensity
    thresholdShift = other.thresholdShift
    harmonicTranslation = other.harmonicTranslation
    templeGain = other.templeGain
    templeIntensity = other.templeIntensity
    masterGain = other.masterGain
    rampSeconds = other.rampSeconds
    spatialMode = other.spatialMode
    spatialTarget = other.spatialTarget
    spatialDepth = other.spatialDepth
    spatialRate = other.spatialRate
    identityPresence = other.identityPresence
    identityDensity = other.identityDensity
    identityVariety = other.identityVariety
    noiseHighCutHz = other.noiseHighCutHz
    noiseWidth = other.noiseWidth
    noiseDriftDb = other.noiseDriftDb
    noiseDriftSeconds = other.noiseDriftSeconds
    binauralBreathDb = other.binauralBreathDb
    binauralBreathInSeconds = other.binauralBreathInSeconds
    binauralBreathOutSeconds = other.binauralBreathOutSeconds
    binauralBreathVariation = other.binauralBreathVariation
    binauralStack = other.binauralStack
    binauralArrivalCarrierHz = other.binauralArrivalCarrierHz
    binauralArrivalDeltaHz = other.binauralArrivalDeltaHz
    binauralArrivalMix = other.binauralArrivalMix
    mirrorGlassLow = other.mirrorGlassLow
    mirrorGlassHigh = other.mirrorGlassHigh
    mirrorChord = other.mirrorChord
    mirrorAir = other.mirrorAir
    mirrorSpace = other.mirrorSpace
    worldSpace = other.worldSpace
    mirrorAnchor = other.mirrorAnchor
    mirrorAnchorMinS = other.mirrorAnchorMinS
    mirrorAnchorMaxS = other.mirrorAnchorMaxS
    sleepEndMs = other.sleepEndMs
  }
}

private data class TimelineStageState(
  val id: String,
  val durationMs: Double,
  val transitionMs: Double,
  val parameters: AudioParameters,
  val spatialEvents: List<SpatialEventState>,
  val cueEvents: List<CueEventState>,
  val voiceEvents: List<VoiceEventState>,
  val footstepsEvents: List<FootstepsEventState>,
  val aumEvents: List<AumEventState>,
  val walkEvents: List<WalkEventState>,
)

private data class SpatialEventState(
  val atMs: Double,
  val durationMs: Double,
  val direction: String,
  val depth: Double,
)

private data class CueEventState(
  val id: String,
  val atMs: Double,
  val recognitionSpace: Boolean,
  val signalGainScale: Double,
  val recoverySeconds: Double,
  /** Raised-cosine fade-in over the start of the signal; 0 leaves the signal's own attack untouched. */
  val cueFadeInMs: Double,
)

private data class VoiceEventState(
  val atMs: Double,
  val clipId: String,
)

/** One appearance of the Aum the journey calls at this point in a stage. */
private data class AumEventState(
  val atMs: Double,
  val kind: Int,
)

/** One walk through the Mirror's glass the journey calls at this point in a stage. */
private data class WalkEventState(
  val atMs: Double,
  val shape: Int,
  val pitchHz: Double,
  val gainScale: Double,
  val swellSeconds: Double,
)

/** A passage of footsteps the journey calls at this point in a stage. */
private data class FootstepsEventState(
  val atMs: Double,
  val approach: Boolean,
)

private class VoiceClip(val samples: FloatArray, val sampleRate: Double, val gain: Double)

private class DecodedWav(val left: FloatArray, val right: FloatArray, val sampleRate: Double)

private data class AudioTimelineState(
  val seed: Long,
  val loop: Boolean,
  val fadeInMs: Double,
  val totalDurationMs: Double,
  val stages: List<TimelineStageState>,
)

// Each generator owns one result; primitives stay unboxed on the render thread.
private class StereoSample {
  var first = 0.0
  var second = 0.0
  fun set(left: Double, right: Double): StereoSample {
    first = left
    second = right
    return this
  }
}

private class RainPocket(var random: Long) {
  var pan = 0.0
  var targetPan = 0.0
  var level = 0.0
  var targetLevel = 0.0
  var framesRemaining = 0.0
  var filter = 0.0
}

// A short feedback comb filter — one tap of a Schroeder-style reverb tank.
private class CombFilter(delaySamples: Int, private val feedback: Double) {
  private val buffer = DoubleArray(max(1, delaySamples))
  private var index = 0
  fun process(x: Double): Double {
    val y = buffer[index]
    buffer[index] = x + y * feedback
    index = (index + 1) % buffer.size
    return y
  }
}

private class AllpassFilter(delaySamples: Int, private val gain: Double = 0.7) {
  private val buffer = DoubleArray(max(1, delaySamples))
  private var index = 0
  fun process(x: Double): Double {
    val buffered = buffer[index]
    val y = -gain * x + buffered
    buffer[index] = x + buffered * gain
    index = (index + 1) % buffer.size
    return y
  }
}

private fun clamp(value: Double, low: Double, high: Double) = min(high, max(low, value))

// 0x9e3779b97f4a7c15 (golden-ratio xorshift seed) sets bit 63, which exceeds Kotlin's Long hex
// literal range — parse it as an unsigned value to get the identical bit pattern instead.
private val XORSHIFT_SEED: Long = java.lang.Long.parseUnsignedLong("9e3779b97f4a7c15", 16)

/** The bed's high cut counts as off at or above this, and moves to a new setting over this long. */
private const val NOISE_CUT_OFF_HZ = 19_990.0
private const val NOISE_CUT_SMOOTH_SECONDS = 3.0
/** One color of noise blends into another over this long. */
private const val NOISE_CROSSFADE_SECONDS = 4.5
/** How much of the world's quieting the noise bed follows around a recognition cue: about 6 dB at the center of the quiet field. */
private const val RECOGNITION_NOISE_THINNING = 1.2
/** How much of the Temple footsteps reach the shared room, versus everything else in the space at full strength. */
private const val TEMPLE_FOOTSTEPS_ROOM_SEND = 0.55
/** How loud a called Aum stands over the Sanctum's chorus, against the Temple's own level of 1. */
private const val SANCTUM_AUM_LEVEL = 0.8
/** The Sanctum's footsteps, against the Temple's own level of 1: about -8 dB. */
private const val SANCTUM_FOOTSTEPS_LEVEL = 0.4
/** How much of the Temple's reverb send the Sanctum's footsteps keep: they sit mostly dry, like a nearby real sound. */
private const val SANCTUM_FOOTSTEPS_ROOM_RATIO = 0.25
/** How long the overhead body takes to cross from one side to the other. */
private const val OVERHEAD_PASS_SECONDS = 4.5
/** How much quieter the passing body is, at depth 1, when it is far off at the side: down to a fifth. */
private const val OVERHEAD_FAR_DROP = 0.8
/** The extra level as the body crosses directly overhead, against full: +3 dB, for the weight of it. */
private const val OVERHEAD_PEAK_GAIN = 1.41
/** How much of the hall's air and breath remains in the Sanctum: a faint stone hush under the drone. */
private const val SANCTUM_AIR_LEVEL = 0.12
/** A called Aum is never quieter than this presence, so it still sounds when the chorus has fallen away. */
private const val SANCTUM_AUM_MIN_PRESENCE = 1.0

// The lucidity cue: a fixed, non-seeded ascending three-note motif (the same
// 400/600/800 Hz contour used in published targeted-lucidity-reactivation
// research) with a slow harmonic swell and a wide reverb tail. Unlike every
// other generator in this file, nothing here may vary between plays — the
// whole point is that a listener trained on this exact sound recognizes the
// exact same sound again later, so it must render identically every time.
private val CUE_NOTE_HZ = doubleArrayOf(400.0, 600.0, 800.0)
private val CUE_NOTE_STARTS = doubleArrayOf(0.0, 0.93, 1.86)
/**
 * After playback resumes from any pause (interruption, route loss, user), an overnight
 * recognition cue that comes due inside this window waits until it ends: the sleeper may
 * just have been woken. Waking-practice cues are never held. A cue is never held longer
 * than the cap past its scheduled time, and a late cue also waits for any cue still
 * sounding, so held cues cannot stack on top of each other.
 */
private const val CUE_SETTLE_MS = 90_000.0
private const val CUE_MAX_HOLD_MS = 300_000.0
private const val CUE_LATE_MS = 1_000.0
/**
 * Recorded voice guidance in the waking preparation. Played at file level times the same factor as
 * recognition signals, with a per-clip trim from JavaScript. The bed eases down a little underneath
 * so the words are not masked, and returns afterward.
 */
private const val VOICE_PLAYBACK_FACTOR = 1.45
/** The voice begins this long after its scheduled time, so the bed has eased down before the first word. */
private const val VOICE_LEAD_IN_SECONDS = 0.4
private const val VOICE_FADE_IN_SECONDS = 0.04
private const val VOICE_FADE_OUT_SECONDS = 0.08
private const val VOICE_BED_DUCK = 0.708
private const val VOICE_DUCK_ATTACK_SECONDS = 0.4
private const val VOICE_DUCK_RELEASE_SECONDS = 1.5
private const val MAX_VOICE_CLIPS = 40
private const val MAX_VOICE_SECONDS = 20.0
private const val CUE_NOTE_SECONDS = 0.75
private const val CUE_ATTACK_SECONDS = 0.24
private const val CUE_RELEASE_SECONDS = 0.32
private val CUE_HARMONIC_RATIOS = doubleArrayOf(1.0, 2.0, 3.0, 4.0)
private val CUE_HARMONIC_WEIGHTS = doubleArrayOf(1.00, 0.35, 0.15, 0.06)
private val CUE_HARMONIC_WEIGHT_SUM = CUE_HARMONIC_WEIGHTS.sum()
private const val CUE_TOTAL_SECONDS = 7.76
private const val CUE_REVERB_RT60 = 3.6
private const val CUE_DRY_GAIN = 0.48
private const val CUE_WET_GAIN = 1.15
private const val CUE_STEREO_WIDTH = 1.7
private const val CUE_OUTPUT_GAIN = 0.2925
private val CUE_LEFT_COMB_MS = doubleArrayOf(27.5, 33.9, 39.4, 46.1, 52.3)
private val CUE_RIGHT_COMB_MS = doubleArrayOf(30.9, 36.7, 43.8, 48.6, 55.9)
private val CUE_LEFT_ALLPASS_MS = doubleArrayOf(5.0, 1.7)
private val CUE_RIGHT_ALLPASS_MS = doubleArrayOf(5.6, 2.1)

private fun combFeedbackForRt60(delaySamples: Int, rt60: Double, sampleRate: Double): Double =
  10.0.pow(-3.0 * delaySamples / (rt60 * sampleRate))

object ProceduralAudioEngine {
  private val lock = ReentrantLock()
  private val diagnosticLock = ReentrantLock()
  private val diagnosticEvents = mutableListOf<Map<String, Any>>()
  private val firedSignalLock = ReentrantLock()
  private val firedSignalIds = mutableListOf<String>()
  private val firedCueIds = linkedSetOf<String>()
  /** Set by JS right after a journeyMemory session begins; read back by the
   * playback service to persist a durable checkpoint under this session id. */
  @Volatile var checkpointSessionId: String? = null
  private var parameters = AudioParameters()
  // Render-only scratch state. Never publish these to configuration/timeline state.
  private val renderBaseTarget = AudioParameters()
  private val timelineTarget = AudioParameters()
  private val spatialCrossing = SpatialCrossing()
  private val recognitionSpaceMix = RecognitionSpaceMix()
  private val rainNoiseSample = StereoSample()
  private val oceanSample = StereoSample()
  private val abyssalSample = StereoSample()
  private val windSample = StereoSample()
  private val fireSample = StereoSample()
  private val cosmicSample = StereoSample()
  private val forestSample = StereoSample()
  private val forestModel = ForestModel()
  private val cricketModel = CricketModel()
  private val templeSpaceSample = StereoSample()
  private val cueSample = StereoSample()
  private val templeSample = StereoSample()

  private var timeline: AudioTimelineState? = null
  private var timelineElapsedFrames = 0.0
  private var timelineGeneration = 0L
  private var renderedTimelineGeneration = Long.MIN_VALUE

  @Volatile var sampleRate = 48_000.0

  /** Mirrors iOS's `nowPlayingTitle`: persists independently of whether playback is running. */
  @Volatile var nowPlayingTitle: String = "Inner"

  /**
   * Wall-clock source for the sleep-timer deadline and checkpoint timestamps.
   * Real by default; a test may inject another. Never read inside per-sample
   * DSP math -- only at the once-per-buffer sleep-timer check and at
   * pause/resume/checkpoint time. Mirrors iOS's `InnerAudioWallClock.nowMs`.
   */
  @Volatile var wallClockMs: () -> Long = { System.currentTimeMillis() }

  // Render-thread-only state (never touched off the audio thread).
  // carrier, binaural L/R, carrier harmonics, speaker carrier + pulse envelope
  private val phases = DoubleArray(7)
  private val gains = DoubleArray(4)
  private val thresholdShepardPhases = DoubleArray(4)
  private val harmonicTranslationPhases = DoubleArray(2)
  private var thresholdEnvironmentLowLeft = 0.0
  private var thresholdEnvironmentLowRight = 0.0
  private var thresholdNoiseLowLeft = 0.0
  private var thresholdNoiseLowRight = 0.0
  private val thresholdDelayLeft = DoubleArray(4_096)
  private val thresholdDelayRight = DoubleArray(4_096)
  private var thresholdDelayIndex = 0
  private var renderedTimelineStageIndex = 0
  private var renderedTimelineStageLocalMs = 0.0
  private val thresholdState = ThresholdState()
  /** 1 = private stereo output (binaural), 0 = speaker-safe rhythmic pulse. */
  @Volatile private var privateOutputTarget = 0.0
  private var privateOutputMix = 0.0
  private var random: Long = XORSHIFT_SEED
  private val pink = DoubleArray(7)
  private var brown = 0.0
  private var greyLow = 0.0
  private var rainPockets = buildRainPockets()
  private var noiseEnvelope = 0.0
  private var renderedNoiseColor: String? = null
  private var pendingNoiseColor: String? = null
  private var isChangingNoiseColor = false
  /** While one noise color blends into another: the color being left, and how far the blend has gone (0 to 1). */
  private var fadingFromNoiseColor: String? = null
  private var noiseCrossfade = 0.0
  private var noiseCutSmoothed = 20_000.0
  private var noiseCutOne = 0.0
  private var noiseCutTwo = 0.0
  private var rainMix = 0.0
  private var oceanEnvelope = 0.0
  private val oceanModel = OceanModel()
  private val oceanGulls = OceanGulls()
  private var abyssalEnvelope = 0.0
  private val abyssalModel = AbyssalModel()
  private var windEnvelope = 0.0
  private var windRandom = XORSHIFT_SEED xor 0x7f4a7c15L
  private var windBody = 0.0
  private var windAirLeft = 0.0
  private var windAirRight = 0.0
  private var fireEnvelope = 0.0
  private val fireModel = FireModel()
  private val bedSide = BedSideNoise()
  private val bedDrift = BedDrift()
  private val binauralBreath = BinauralBreath()
  private val binauralStack = BinauralStack()
  private val mirrorGlass = MirrorGlass()
  private val mirrorRoom = MirrorRoom()
  private val worldSpace = WorldSpace()
  private val mirrorWalk = MirrorWalk()
  private val mirrorAnchor = MirrorAnchor()
  private var cosmicEnvelope = 0.0
  private val cosmicModel = CosmicModel()
  private val worldSalience = WorldSalienceScheduler()
  private val silentStereo = StereoSample()
  private var forestEnvelope = 0.0
  private var forestRandom = XORSHIFT_SEED xor 0xc2b2ae35L
  private var forestBirdActive = false
  private var forestBirdFramesRemaining = 0.0
  private var forestBirdDurationFrames = 0.0
  private var forestBirdPhase = 0.0
  private var forestBirdFreqStart = 0.0
  private var forestBirdFreqRange = 0.0
  private var forestBirdAmp = 0.0
  private var forestBirdPan = 0.0
  private var templeSpaceEnvelope = 0.0
  private var sanctumEnvelope = 0.0
  private val aumChant = AumChant()
  private val sanctumChorus = SanctumChorus()
  private var templeSpaceRandom = XORSHIFT_SEED xor 0x6a09e667L
  private var templeSpaceAirLeft = 0.0
  private var templeSpaceAirRight = 0.0
  private var templeSpaceBreathLowLeft = 0.0
  private var templeSpaceBreathLowRight = 0.0
  private var templeSpaceBreathMidLeft = 0.0
  private var templeSpaceBreathMidRight = 0.0
  private val templeSpacePhases = DoubleArray(3)
  private val templeSpaceFreqs = doubleArrayOf(73.42, 110.0, 164.81)
  private val templeSpaceWeights = doubleArrayOf(0.46, 0.25, 0.13)
  private var templeSpaceDropFramesRemaining = 0.0
  private var templeSpaceDropAgeFrames = 0.0
  private var templeSpaceDropDurationFrames = 0.0
  private var templeSpaceDropPhase = 0.0
  private var templeSpaceDropFrequency = 0.0
  private var templeSpaceDropAmplitude = 0.0
  private var templeSpaceDropPan = 0.0
  private var templeSpaceNextDropFrames = 0.0
  private val templeSpaceDropEcho = DoubleArray(48_000)
  private var templeSpaceDropEchoIndex = 0
  private val templeSpaceDelay = DoubleArray(48_000)
  private val templeAccents = TempleAccents()
  private val templeFootsteps = TempleFootsteps()
  private var templeSpaceDelayIndex = 0
  private var templeEnvelope = 0.0
  private var templeRandom = XORSHIFT_SEED xor 0x9c2f5a31L
  private val templePhases = DoubleArray(4)
  private val templeAmps = DoubleArray(4)
  private val templeFreqs = DoubleArray(4)
  @Volatile private var cuePending = false
  @Volatile private var cuePendingFadeInMs = 0.0
  private var cueActive = false
  private var cueTimelineThresholdMs = -1.0
  @Volatile private var voiceBank: Map<String, VoiceClip> = emptyMap()
  private var voiceTimelineThresholdMs = -1.0
  private var footstepsTimelineThresholdMs = -1.0
  private var aumTimelineThresholdMs = -1.0
  private var walkTimelineThresholdMs = -1.0
  private var voiceActive = false
  private var voiceSamples = FloatArray(0)
  private var voiceRate = 0.0
  private var voiceGain = 1.0
  private var voiceElapsedFrames = 0.0
  private var voiceTotalFrames = 0.0
  private var voiceBedGain = 1.0
  // Written under [lock] by the pause/resume hooks; the hold itself is render-thread only.
  private var cueDisturbed = false
  private var cueSettlePending = false
  private var cueHoldUntilMs = -1.0
  private var heldCueId: String? = null
  private var cueElapsedFrames = 0.0
  private var cueTotalFrames = 0.0
  private var cueLeftCombs: Array<CombFilter> = emptyArray()
  private var cueRightCombs: Array<CombFilter> = emptyArray()
  private var cueLeftAllpasses: Array<AllpassFilter> = emptyArray()
  private var cueRightAllpasses: Array<AllpassFilter> = emptyArray()
  /** A mono signal duplicates its one channel into both; a stereo signal keeps its own left and right. */
  private var recognitionSignalSamplesLeft = FloatArray(0)
  private var recognitionSignalSamplesRight = FloatArray(0)
  private var recognitionSignalSampleRate = 0.0
  private var recognitionSignalId: String? = null
  /** Linear level trim for the selected signal, set from JS (see recognitionSignals.ts). */
  private var recognitionSignalGain = 1.0
  private var activeCueSamplesLeft = FloatArray(0)
  private var activeCueSamplesRight = FloatArray(0)
  private var activeCueGain = 1.0
  private var activeCueFadeFrames = 0.0
  private var activeCueSampleRate = 0.0
  private var orbitMix = 0.0
  private var orbitNoiseFilter = 0.0
  private var renderedPan = 0.0
  private var renderedSpatialRoom = 1.0
  private var renderedSpatialDistance = 1.0
  private var renderElapsedFrames = 0.0
  @Volatile private var sleepStopScheduled = false
  /** Frames the render callback has produced since the last reset; read by [debugState] only. */
  @Volatile private var totalRenderedFrames = 0L
  /**
   * Wall-clock time the render callback last actually completed a buffer,
   * via [wallClockMs] -- distinct from a checkpoint's own write time, which
   * comes from a separate thread/timer and keeps ticking even if rendering
   * itself has stalled. Read by [debugState] only; nothing here acts on it.
   */
  @Volatile private var lastRenderHeartbeatAtMs = 0L
  private var pausedSleepRemainingMs: Double? = null
  @Volatile var lastTimerCompletionAtMs: Double? = null
    private set

  /** Set by the playback service; invoked (off the lock) once the sleep timer fade completes. */
  @Volatile var onSleepTimerElapsed: (() -> Unit)? = null

  private fun buildRainPockets(seed: Long = XORSHIFT_SEED) =
    Array(5) { index -> RainPocket(seed + (index + 1).toLong() * 0x100000001b3L) }

  fun recordDiagnostic(type: String, reason: String? = null, route: String? = null, extras: Map<String, Any> = emptyMap()) {
    val event = mutableMapOf<String, Any>("type" to type, "atMs" to System.currentTimeMillis().toDouble())
    reason?.let { event["reason"] = it }
    route?.let { event["route"] = it }
    event.putAll(extras)
    diagnosticLock.withLock {
      diagnosticEvents.add(event)
      while (diagnosticEvents.size > 100) diagnosticEvents.removeAt(0)
    }
  }

  fun drainDiagnosticEvents(): List<Map<String, Any>> = diagnosticLock.withLock {
    diagnosticEvents.toList().also { diagnosticEvents.clear() }
  }

  /**
   * Non-destructive read of whatever hasn't been drained by JS yet. JS drains
   * (and durably records) this buffer roughly once a second during normal
   * playback, so this is normally empty or near-empty -- it exists so the
   * periodic checkpoint write can carry along the handful of events that
   * would otherwise be lost if the process dies in that window.
   */
  fun peekDiagnosticEvents(): List<Map<String, Any>> = diagnosticLock.withLock {
    diagnosticEvents.toList()
  }

  fun setRecognitionSignal(signalId: String?, uri: String?, gain: Double = 1.0) {
    // Bounded so a bad value can never turn a cue into something jarring: at most +6 dB.
    val signalGain = if (gain.isFinite()) clamp(gain, 0.0, 2.0) else 1.0
    if (uri.isNullOrEmpty()) {
      lock.withLock {
        recognitionSignalSamplesLeft = FloatArray(0)
        recognitionSignalSamplesRight = FloatArray(0)
        recognitionSignalSampleRate = 0.0
        recognitionSignalId = signalId
        recognitionSignalGain = signalGain
      }
      return
    }
    val wav = parseWav(File(URI(uri)).readBytes(), "Recognition signal")
    val left = wav.left
    val right = wav.right
    val sourceRate = wav.sampleRate.toInt()
    lock.withLock {
      recognitionSignalSamplesLeft = left
      recognitionSignalSamplesRight = right
      recognitionSignalSampleRate = sourceRate.toDouble()
      recognitionSignalId = signalId
      recognitionSignalGain = signalGain
    }
  }

  /** Reads a 16-bit mono or stereo PCM WAV. [label] names the file kind in error messages. */
  private fun parseWav(bytes: ByteArray, label: String): DecodedWav {
    require(bytes.size >= 44 && String(bytes, 0, 4, Charsets.US_ASCII) == "RIFF" && String(bytes, 8, 4, Charsets.US_ASCII) == "WAVE") {
      "$label is not a valid WAV file"
    }
    val buffer = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
    var format = 0
    var channels = 0
    var sourceRate = 0
    var bits = 0
    var dataOffset = -1
    var dataSize = 0
    var offset = 12
    while (offset + 8 <= bytes.size) {
      val chunkId = String(bytes, offset, 4, Charsets.US_ASCII)
      val chunkSize = buffer.getInt(offset + 4)
      val body = offset + 8
      if (chunkSize < 0 || body + chunkSize > bytes.size) break
      if (chunkId == "fmt " && chunkSize >= 16) {
        format = buffer.getShort(body).toInt() and 0xffff
        channels = buffer.getShort(body + 2).toInt() and 0xffff
        sourceRate = buffer.getInt(body + 4)
        bits = buffer.getShort(body + 14).toInt() and 0xffff
      } else if (chunkId == "data") {
        dataOffset = body
        dataSize = chunkSize
      }
      offset = body + chunkSize + (chunkSize and 1)
    }
    require(format == 1 && (channels == 1 || channels == 2) && bits == 16 && sourceRate > 0 && dataOffset >= 0) {
      "$label must be 16-bit mono or stereo PCM WAV"
    }
    val frameCount = dataSize / 2 / channels
    val left = FloatArray(frameCount) { index -> buffer.getShort(dataOffset + index * channels * 2) / 32768f }
    val right = if (channels == 2) {
      FloatArray(frameCount) { index -> buffer.getShort(dataOffset + (index * channels + 1) * 2) / 32768f }
    } else {
      left
    }
    return DecodedWav(left, right, sourceRate.toDouble())
  }

  /**
   * Replaces the recorded voice clips tonight's timeline refers to. A clip that cannot be read, is too
   * long, or exceeds the bank limit is skipped and reported, and never stops the others or the night.
   */
  fun setVoiceClips(clips: List<VoiceClipRecord>) {
    val bank = HashMap<String, VoiceClip>()
    for (clip in clips.take(MAX_VOICE_CLIPS)) {
      if (clip.id.isEmpty() || clip.uri.isEmpty()) continue
      try {
        val wav = parseWav(File(URI(clip.uri)).readBytes(), "Voice clip")
        require(wav.left.size / wav.sampleRate <= MAX_VOICE_SECONDS) { "Voice clip is longer than $MAX_VOICE_SECONDS seconds" }
        // Mono mix: a recorded voice is centered, and a stereo file keeps its image only if it was meant to.
        val mono = if (wav.right === wav.left) wav.left else FloatArray(wav.left.size) { (wav.left[it] + wav.right[it]) * 0.5f }
        bank[clip.id] = VoiceClip(mono, wav.sampleRate, clamp(if (clip.gain.isFinite()) clip.gain else 1.0, 0.0, 2.0))
      } catch (_: Exception) {
        recordDiagnostic("voice_clip_missing", reason = "invalid_clip", extras = mapOf("cueId" to clip.id))
      }
    }
    voiceBank = bank
    recordDiagnostic("voice_clips_loaded", extras = mapOf("detail" to "loaded=${bank.size} requested=${clips.size}"))
  }

  fun configure(raw: AudioConfigRecord) {
    lock.withLock {
      parameters = normalizedParameters(raw, parameters.sleepEndMs)
      timeline = null
      timelineElapsedFrames = 0.0
      timelineGeneration++
    }
  }

  fun setTimeline(raw: AudioTimelineRecord?) {
    lock.withLock {
      if (raw == null || raw.stages.isEmpty()) {
        timeline = null
        timelineElapsedFrames = 0.0
        timelineGeneration++
        return@withLock
      }
      val stages = raw.stages.take(32).map { stage ->
        val durationMs = clamp(stage.durationMs, 1_000.0, 14_400_000.0)
        TimelineStageState(
          id = stage.id,
          durationMs = durationMs,
          transitionMs = clamp(stage.transitionMs, 0.0, durationMs),
          parameters = normalizedParameters(stage.config, null),
          spatialEvents = stage.spatialEvents.take(16).mapNotNull { event ->
            if (event.type != "swoosh" || event.atMs < 0 || event.durationMs < 500) return@mapNotNull null
            SpatialEventState(
              atMs = event.atMs,
              durationMs = min(5_000.0, event.durationMs),
              direction = if (event.direction == "left") "left" else "right",
              depth = clamp(event.depth, 0.0, 0.8),
            )
          },
          cueEvents = stage.spatialEvents.take(16).mapNotNull { event ->
            if (event.type != "cue" || event.atMs < 0) return@mapNotNull null
            CueEventState(
              id = "${stage.id}/${event.id}",
              atMs = event.atMs,
              recognitionSpace = event.recognitionSpace,
              signalGainScale = clamp(event.signalGainScale, 0.1, 2.0),
              recoverySeconds = clamp(event.recoverySeconds, 10.0, 120.0),
              cueFadeInMs = clamp(event.cueFadeInMs, 0.0, 500.0),
            )
          },
          voiceEvents = stage.spatialEvents.take(16).mapNotNull { event ->
            if (event.type != "voice" || event.atMs < 0 || event.clipId.isEmpty()) return@mapNotNull null
            VoiceEventState(atMs = event.atMs, clipId = event.clipId)
          },
          footstepsEvents = stage.spatialEvents.take(16).mapNotNull { event ->
            if (event.type != "footsteps" || event.atMs < 0) return@mapNotNull null
            FootstepsEventState(atMs = event.atMs, approach = event.direction == "approach")
          },
          aumEvents = stage.spatialEvents.take(16).mapNotNull { event ->
            if (event.type != "aum" || event.atMs < 0) return@mapNotNull null
            // The event's direction names its shape: still (the designed chant), approach, or retreat.
            AumEventState(
              atMs = event.atMs,
              kind = when (event.direction) {
                "approach" -> AumGesture.KIND_APPROACH
                "retreat" -> AumGesture.KIND_RETREAT
                else -> AumGesture.KIND_PLAIN
              },
            )
          },
          walkEvents = stage.spatialEvents.take(16).mapNotNull { event ->
            if (event.type != "walk" || event.atMs < 0) return@mapNotNull null
            // The event's direction names its shape: cross (the introduction's arrival) or small (the quiet anchor).
            WalkEventState(
              atMs = event.atMs,
              shape = if (event.direction == "small") MirrorWalk.KIND_SMALL else MirrorWalk.KIND_CROSS,
              pitchHz = if (event.pitchHz > 0.0) event.pitchHz else MirrorWalk.DEFAULT_HZ,
              gainScale = clamp(event.signalGainScale, 0.0, 2.0),
              swellSeconds = clamp(event.durationMs / 1_000.0, 1.0, 12.0),
            )
          },
        )
      }
      val total = stages.sumOf { it.durationMs }
      timeline = AudioTimelineState(
        seed = max(1L, raw.seed.toLong()),
        loop = raw.loop,
        fadeInMs = clamp(raw.fadeInMs, 0.0, 10_000.0),
        totalDurationMs = total,
        stages = stages,
      )
      timelineElapsedFrames = 0.0
      timelineGeneration++
    }
  }

  fun seekTimeline(positionMs: Double) {
    lock.withLock {
      val activeTimeline = timeline ?: return@withLock
      val boundedMs = if (activeTimeline.loop) {
        max(0.0, positionMs) % activeTimeline.totalDurationMs
      } else {
        clamp(positionMs, 0.0, activeTimeline.totalDurationMs)
      }
      timelineElapsedFrames = boundedMs * sampleRate / 1_000.0
      timelineGeneration++
    }
  }

  fun setSleepTimer(endAtMs: Double?) {
    lock.withLock {
      parameters.sleepEndMs = endAtMs
      pausedSleepRemainingMs = null
      sleepStopScheduled = false
      lastTimerCompletionAtMs = null
    }
  }

  fun pauseSleepTimer() {
    lock.withLock {
      cueDisturbed = true
      parameters.sleepEndMs?.let { endAtMs ->
        pausedSleepRemainingMs = max(0.0, endAtMs - wallClockMs())
        parameters.sleepEndMs = null
      }
    }
  }

  fun resumeSleepTimer() {
    lock.withLock {
      if (cueDisturbed) {
        cueDisturbed = false
        cueSettlePending = true
      }
      pausedSleepRemainingMs?.let { remainingMs ->
        parameters.sleepEndMs = wallClockMs() + remainingMs
        pausedSleepRemainingMs = null
      }
    }
  }

  fun getTimelinePositionMs(): Double? = lock.withLock {
    timeline?.let { timelineElapsedFrames * 1_000.0 / sampleRate }
  }

  /**
   * A point-in-time snapshot for the playback service to persist to disk.
   * Null when there's no active checkpoint session to attach it to -- the
   * service should treat that as "nothing to persist" rather than an error.
   */
  fun checkpointSnapshot(): Map<String, Any?>? {
    val sessionId = checkpointSessionId ?: return null
    val timelineSnapshot = lock.withLock {
      val activeTimeline = timeline ?: return null
      val positionMs = timelineElapsedFrames * 1_000.0 / sampleRate
      var cursorMs = 0.0
      val stage = activeTimeline.stages.firstOrNull { candidate ->
        val containsPosition = positionMs < cursorMs + candidate.durationMs
        if (!containsPosition) cursorMs += candidate.durationMs
        containsPosition
      } ?: activeTimeline.stages.lastOrNull()
      Triple(positionMs, stage?.id, activeTimeline.stages.sumOf { it.cueEvents.size })
    }
    val fired = firedSignalLock.withLock { firedSignalIds.toList() }
    return mapOf(
      "sessionId" to sessionId,
      "positionMs" to timelineSnapshot.first,
      "stageId" to (timelineSnapshot.second ?: ""),
      "firedSignalIds" to fired,
      "plannedSignalCount" to timelineSnapshot.third,
      "firedCueIds" to firedSignalLock.withLock { firedCueIds.toList() },
      "plannedCueIds" to lock.withLock { timeline?.stages?.flatMap { it.cueEvents.map { cue -> cue.id } } ?: emptyList<String>() },
      "seed" to lock.withLock { timeline?.seed },
      "expectedCompletionAtMs" to lock.withLock { parameters.sleepEndMs },
    )
  }

  /** Fires the fixed lucidity cue once. Safe to call at any time; a call while
   * the cue is already ringing restarts it cleanly rather than layering. */
  fun triggerCue(fadeInMs: Double = 0.0) {
    cuePendingFadeInMs = if (fadeInMs.isFinite()) clamp(fadeInMs, 0.0, 500.0) else 0.0
    cuePending = true
  }

  fun setPrivateOutput(isPrivate: Boolean) {
    privateOutputTarget = if (isPrivate) 1.0 else 0.0
  }

  /** Mirrors iOS stop(): clears render-thread DSP state and any active timeline. */
  fun reset() {
    phases.fill(0.0)
    gains.fill(0.0)
    resetThresholdShift()
    random = XORSHIFT_SEED
    pink.fill(0.0)
    brown = 0.0
    greyLow = 0.0
    rainPockets = buildRainPockets()
    noiseEnvelope = 0.0
    renderedNoiseColor = null
    pendingNoiseColor = null
    isChangingNoiseColor = false
    fadingFromNoiseColor = null
    noiseCrossfade = 0.0
    noiseCutSmoothed = 20_000.0
    noiseCutOne = 0.0
    noiseCutTwo = 0.0
    rainMix = 0.0
    oceanEnvelope = 0.0
    oceanModel.reset(XORSHIFT_SEED, sampleRate)
    oceanGulls.reset(XORSHIFT_SEED, sampleRate)
    abyssalEnvelope = 0.0
    abyssalModel.reset(XORSHIFT_SEED, sampleRate)
    windEnvelope = 0.0
    windRandom = XORSHIFT_SEED xor 0x7f4a7c15L
    windBody = 0.0
    windAirLeft = 0.0
    windAirRight = 0.0
    fireEnvelope = 0.0
    fireModel.reset(XORSHIFT_SEED, sampleRate)
    bedSide.reset(XORSHIFT_SEED)
    bedDrift.reset(XORSHIFT_SEED)
    binauralBreath.reset(XORSHIFT_SEED)
    binauralStack.reset()
    mirrorGlass.reset(XORSHIFT_SEED)
    mirrorRoom.reset()
    worldSpace.reset()
    mirrorWalk.reset()
    mirrorAnchor.reset(XORSHIFT_SEED)
    cosmicEnvelope = 0.0
    cosmicModel.reset(XORSHIFT_SEED, sampleRate)
    worldSalience.reset(sampleRate)
    cueTimelineThresholdMs = -1.0
    voiceTimelineThresholdMs = -1.0
    footstepsTimelineThresholdMs = -1.0
    aumTimelineThresholdMs = -1.0
    walkTimelineThresholdMs = -1.0
    voiceActive = false
    voiceElapsedFrames = 0.0
    voiceBedGain = 1.0
    cueDisturbed = false
    cueSettlePending = false
    cueHoldUntilMs = -1.0
    heldCueId = null
    checkpointSessionId = null
    firedSignalLock.withLock { firedSignalIds.clear(); firedCueIds.clear() }
    forestEnvelope = 0.0
    forestRandom = XORSHIFT_SEED xor 0xc2b2ae35L
    forestBirdActive = false
    forestBirdFramesRemaining = 0.0
    forestBirdDurationFrames = 0.0
    forestBirdPhase = 0.0
    forestBirdFreqStart = 0.0
    forestBirdFreqRange = 0.0
    forestBirdAmp = 0.0
    forestBirdPan = 0.0
    forestModel.reset(XORSHIFT_SEED, sampleRate)
    cricketModel.reset(XORSHIFT_SEED, sampleRate)
    templeSpaceEnvelope = 0.0
    aumChant.reset(XORSHIFT_SEED)
    sanctumChorus.reset(XORSHIFT_SEED)
    sanctumEnvelope = 0.0
    templeSpaceRandom = XORSHIFT_SEED xor 0x6a09e667L
    templeSpaceAirLeft = 0.0
    templeSpaceAirRight = 0.0
    templeSpaceBreathLowLeft = 0.0
    templeSpaceBreathLowRight = 0.0
    templeSpaceBreathMidLeft = 0.0
    templeSpaceBreathMidRight = 0.0
    templeSpacePhases.fill(0.0)
    templeSpaceDropFramesRemaining = 0.0
    templeSpaceDropAgeFrames = 0.0
    templeSpaceDropDurationFrames = 0.0
    templeSpaceNextDropFrames = sampleRate * 3.2
    templeSpaceDropEcho.fill(0.0)
    templeSpaceDropEchoIndex = 0
    templeAccents.reset(XORSHIFT_SEED, sampleRate)
    templeFootsteps.reset(XORSHIFT_SEED, sampleRate)
    templeSpaceDelay.fill(0.0)
    templeSpaceDelayIndex = 0
    templeEnvelope = 0.0
    templeRandom = XORSHIFT_SEED xor 0x9c2f5a31L
    templePhases.fill(0.0)
    templeAmps.fill(0.0)
    templeFreqs.fill(0.0)
    cuePending = false
    cueActive = false
    cueElapsedFrames = 0.0
    cueTotalFrames = 0.0
    cueLeftCombs = emptyArray()
    cueRightCombs = emptyArray()
    cueLeftAllpasses = emptyArray()
    cueRightAllpasses = emptyArray()
    orbitMix = 0.0
    orbitNoiseFilter = 0.0
    renderedPan = 0.0
    renderedSpatialRoom = 1.0
    renderedSpatialDistance = 1.0
    privateOutputMix = privateOutputTarget
    renderElapsedFrames = 0.0
    sleepStopScheduled = false
    totalRenderedFrames = 0L
    lastRenderHeartbeatAtMs = 0L
    lock.withLock {
      timeline = null
      timelineElapsedFrames = 0.0
      pausedSleepRemainingMs = null
      // An armed timer belongs to the session that armed it. Left in place, a
      // timer that has already expired would mute and stop the next session
      // in its very first render buffer, before JS can arm a new one.
      parameters.sleepEndMs = null
      timelineGeneration++
    }
  }

  /** A point-in-time read for diagnosing a session that looks alive but is not rendering. */
  fun debugState(): Map<String, Any?> = lock.withLock {
    mapOf(
      "timelineLoaded" to (timeline != null),
      "timelinePositionMs" to timeline?.let { timelineElapsedFrames * 1_000.0 / sampleRate },
      "sleepEndMs" to parameters.sleepEndMs,
      "renderedFrames" to totalRenderedFrames.toDouble(),
      "renderHeartbeatAtMs" to lastRenderHeartbeatAtMs.toDouble(),
      "sampleRate" to sampleRate,
    )
  }

  /**
   * Renders [frameCount] stereo frames into [output] (interleaved L,R, size >= frameCount*2).
   * Must only ever be called from a single dedicated audio render thread.
   */
  fun render(output: FloatArray, frameCount: Int) {
    val baseTarget = renderBaseTarget
    val activeTimeline: AudioTimelineState?
    val timelineStartFrame: Double
    val renderStartFrame = renderElapsedFrames
    val generation: Long
    val settleCues: Boolean
    lock.withLock {
      baseTarget.setFrom(parameters)
      activeTimeline = timeline
      timelineStartFrame = timelineElapsedFrames
      generation = timelineGeneration
      settleCues = cueSettlePending
      cueSettlePending = false
    }
    if (activeTimeline != null && renderedTimelineGeneration != generation) {
      random = activeTimeline.seed
      oceanModel.reset(activeTimeline.seed, sampleRate)
      oceanGulls.reset(activeTimeline.seed, sampleRate)
      abyssalModel.reset(activeTimeline.seed, sampleRate)
      windRandom = activeTimeline.seed xor 0x7f4a7c15L
      fireModel.reset(activeTimeline.seed, sampleRate)
      bedSide.reset(activeTimeline.seed)
      bedDrift.reset(activeTimeline.seed)
      binauralBreath.reset(activeTimeline.seed)
      binauralStack.reset()
      mirrorGlass.reset(activeTimeline.seed)
      mirrorRoom.reset()
      worldSpace.reset()
      mirrorWalk.reset()
      mirrorAnchor.reset(activeTimeline.seed)
      cosmicModel.reset(activeTimeline.seed, sampleRate)
      worldSalience.reset(sampleRate)
      resetThresholdShift()
      templeRandom = activeTimeline.seed xor 0x9c2f5a31L
      rainPockets = buildRainPockets(activeTimeline.seed)
      pink.fill(0.0)
      brown = 0.0
      greyLow = 0.0
      forestRandom = activeTimeline.seed xor 0xc2b2ae35L
      forestBirdActive = false
      forestBirdFramesRemaining = 0.0
      forestModel.reset(activeTimeline.seed, sampleRate)
      cricketModel.reset(activeTimeline.seed, sampleRate)
      templeSpaceRandom = activeTimeline.seed xor 0x6a09e667L
      aumChant.reset(activeTimeline.seed)
      sanctumChorus.reset(activeTimeline.seed)
      templeSpaceAirLeft = 0.0
      templeSpaceAirRight = 0.0
      templeSpaceBreathLowLeft = 0.0
      templeSpaceBreathLowRight = 0.0
      templeSpaceBreathMidLeft = 0.0
      templeSpaceBreathMidRight = 0.0
      templeSpacePhases.fill(0.0)
      templeSpaceDropFramesRemaining = 0.0
      templeSpaceDropAgeFrames = 0.0
      templeSpaceDropDurationFrames = 0.0
      templeSpaceNextDropFrames = sampleRate * 3.2
      templeSpaceDropEcho.fill(0.0)
      templeSpaceDropEchoIndex = 0
      templeAccents.reset(activeTimeline.seed, sampleRate)
      templeFootsteps.reset(activeTimeline.seed, sampleRate)
      templeSpaceDelay.fill(0.0)
      templeSpaceDelayIndex = 0
      // Anything at-or-before the timeline's current position counts as
      // already fired, so a fresh timeline or a seek doesn't replay past cues.
      cueTimelineThresholdMs = timelineStartFrame * 1_000.0 / sampleRate
      voiceTimelineThresholdMs = timelineStartFrame * 1_000.0 / sampleRate
      footstepsTimelineThresholdMs = timelineStartFrame * 1_000.0 / sampleRate
      aumTimelineThresholdMs = timelineStartFrame * 1_000.0 / sampleRate
      walkTimelineThresholdMs = timelineStartFrame * 1_000.0 / sampleRate
      voiceActive = false
      voiceElapsedFrames = 0.0
      voiceBedGain = 1.0
      cueHoldUntilMs = -1.0
      heldCueId = null
      renderedTimelineGeneration = generation
    }
    if (settleCues) cueHoldUntilMs = timelineStartFrame * 1_000.0 / sampleRate + CUE_SETTLE_MS
    if (cuePending) {
      cuePending = false
      startCue(fadeInMs = cuePendingFadeInMs)
    }
    val tau = Math.PI * 2
    val bufferStartMs = wallClockMs().toDouble()

    for (frame in 0 until frameCount) {
      val target = activeTimeline?.let {
        timelineParameters(it, (timelineStartFrame + frame) * 1_000.0 / sampleRate, baseTarget, timelineTarget)
      } ?: baseTarget
      val spatialTime = (if (activeTimeline == null) renderStartFrame else timelineStartFrame) + frame
      val spatialSeconds = spatialTime / sampleRate
      val journeyFade = activeTimeline?.let {
        if (it.fadeInMs > 0) min(1.0, spatialTime * 1_000.0 / sampleRate / it.fadeInMs) else 1.0
      } ?: 1.0
      val timelineElapsedMs = spatialTime * 1_000.0 / sampleRate
      val threshold = activeTimeline?.let { timelineThresholdState(it, target) }
      val recognitionSpace = activeTimeline?.let { timelineRecognitionSpace(it, timelineElapsedMs) }
      val event = activeTimeline?.let { timelineSpatialEvent(it, timelineElapsedMs) }
      if (activeTimeline != null) {
        val cueFireMs = timelineCueEventMs(activeTimeline, timelineElapsedMs, cueTimelineThresholdMs)
          ?.takeUnless { holdCue(activeTimeline, it, timelineElapsedMs) }
        if (cueFireMs != null) {
          cueTimelineThresholdMs = cueFireMs
          val cueEvent = cueEventAt(activeTimeline, cueFireMs)
          startCue(cueEvent?.signalGainScale ?: 1.0, cueEvent?.cueFadeInMs ?: 0.0)
          val firedSignalId = recognitionSignalId ?: "ascending"
          val cueId = cueIdAt(activeTimeline, cueFireMs)
          firedSignalLock.withLock {
            if (firedSignalIds.size < 240) firedSignalIds.add(firedSignalId)
            if (firedCueIds.size < 512) firedCueIds.add(cueId)
          }
          recordDiagnostic("recognition_signal_fired", extras = mapOf(
            "signalId" to firedSignalId,
            "cueId" to cueId,
            "scheduledPositionMs" to cueFireMs,
            "actualPositionMs" to timelineElapsedMs,
            "driftMs" to (timelineElapsedMs - cueFireMs),
          ))
        }
      }
      if (activeTimeline != null) {
        val voiceFireMs = timelineVoiceEventMs(activeTimeline, timelineElapsedMs, voiceTimelineThresholdMs)
        if (voiceFireMs != null) {
          voiceTimelineThresholdMs = voiceFireMs
          startVoice(activeTimeline, voiceFireMs, timelineElapsedMs)
        }
        val footstepsFire = timelineFootstepsEvent(activeTimeline, timelineElapsedMs, footstepsTimelineThresholdMs)
        if (footstepsFire != null) {
          footstepsTimelineThresholdMs = footstepsFire.first
          templeFootsteps.trigger(footstepsFire.second.approach)
        }
        val aumFire = timelineAumEvent(activeTimeline, timelineElapsedMs, aumTimelineThresholdMs)
        if (aumFire != null) {
          aumTimelineThresholdMs = aumFire.first
          aumChant.trigger(aumFire.second.kind)
        }
        val walkFire = timelineWalkEvent(activeTimeline, timelineElapsedMs, walkTimelineThresholdMs)
        if (walkFire != null) {
          walkTimelineThresholdMs = walkFire.first
          mirrorWalk.trigger(walkFire.second.shape, walkFire.second.pitchHz, walkFire.second.gainScale, walkFire.second.swellSeconds)
        }
      }
      worldSalience.beginFrame(recognitionSpace != null || cueActive)
      val orbitPhase = spatialSeconds * target.spatialRate * Math.PI * 2 / 60
      val overhead = target.spatialMode == "overhead"
      // Overhead: how near the passing body is (1 as it crosses over the listener, 0 when it has gone to the side).
      val orbitNear = if (overhead) overheadProximity(spatialSeconds, target.spatialRate) else (cos(orbitPhase) + 1) / 2
      // Vortex reuses orbit's "pulled toward/away from center" distance-darkening
      // mechanic — a spiral is a kind of orbit whose radius and rate aren't constant.
      val orbitTarget = if (target.spatialMode == "orbit" || target.spatialMode == "vortex" || overhead) 1.0 else 0.0
      val orbitStep = 1 / max(1.0, sampleRate * 2.0)
      orbitMix += clamp(orbitTarget - orbitMix, -orbitStep, orbitStep)
      val requestedPan = event?.pan ?: spatialPan(target, spatialSeconds)
      val requestedSpatialRoom = min(
        spatialCenterGain(target, spatialSeconds),
        event?.let { 1 - 0.62 * it.crossing } ?: 1.0,
      )
      // Overhead: down to a fifth when the body is far off at the side, and a further 3 dB above full as it crosses over.
      val orbitDistance = if (overhead) {
        (1 - target.spatialDepth * OVERHEAD_FAR_DROP * (1 - orbitNear)) * (1 + (OVERHEAD_PEAK_GAIN - 1) * orbitNear)
      } else {
        1 - target.spatialDepth * 0.5 * (1 - orbitNear)
      }
      val requestedSpatialDistance = 1 + (orbitDistance - 1) * orbitMix
      val spatialSlew = 1 / max(1.0, sampleRate * 0.12)
      renderedPan += clamp(requestedPan - renderedPan, -spatialSlew, spatialSlew)
      renderedSpatialRoom += clamp(requestedSpatialRoom - renderedSpatialRoom, -spatialSlew, spatialSlew)
      renderedSpatialDistance += clamp(requestedSpatialDistance - renderedSpatialDistance, -spatialSlew, spatialSlew)
      val pan = renderedPan
      val spatialRoom = renderedSpatialRoom
      val spatialDistance = renderedSpatialDistance
      val leftSpatial = 1 - pan
      val rightSpatial = 1 + pan
      val smoothing = min(1.0, 1 / max(1.0, target.rampSeconds * sampleRate))
      val leftHz = max(20.0, target.binauralCarrierHz - target.deltaHz / 2)
      val rightHz = min(2_000.0, target.binauralCarrierHz + target.deltaHz / 2)
      val routeStep = 1 / max(1.0, sampleRate * 5.0)
      privateOutputMix += clamp(privateOutputTarget - privateOutputMix, -routeStep, routeStep)
      gains[0] += (target.toneGain - gains[0]) * smoothing
      gains[1] += (target.binauralGain - gains[1]) * smoothing
      gains[2] += (target.noiseGain - gains[2]) * smoothing
      gains[3] += (target.masterGain - gains[3]) * smoothing
      if (target.noiseColor != renderedNoiseColor && (!isChangingNoiseColor || pendingNoiseColor != target.noiseColor)) {
        if (target.noiseColor != null && renderedNoiseColor != null && !isChangingNoiseColor && fadingFromNoiseColor == null &&
          noiseEnvelope > 0.99 && target.noiseGain > 0.0001) {
          // One color of noise into another: blend them, so the bed never drops out between the two.
          fadingFromNoiseColor = renderedNoiseColor
          renderedNoiseColor = target.noiseColor
          noiseCrossfade = 0.0
          when (target.noiseColor) {
            "pink" -> pink.fill(0.0)
            "brown" -> brown = 0.0
            "grey" -> greyLow = 0.0
          }
        } else {
          pendingNoiseColor = target.noiseColor
          isChangingNoiseColor = true
        }
      }
      val noiseIsPresent = renderedNoiseColor != null && target.noiseGain > 0.0001
      val noiseEnvelopeTarget = if (isChangingNoiseColor) 0.0 else if (noiseIsPresent) 1.0 else 0.0
      val noiseEnvelopeStep = 1 / max(1.0, sampleRate * 4.5)
      noiseEnvelope += clamp(noiseEnvelopeTarget - noiseEnvelope, -noiseEnvelopeStep, noiseEnvelopeStep)
      if (isChangingNoiseColor && noiseEnvelope <= 0.0001) {
        renderedNoiseColor = pendingNoiseColor
        pendingNoiseColor = null
        isChangingNoiseColor = false
        fadingFromNoiseColor = null
        pink.fill(0.0)
        brown = 0.0
        greyLow = 0.0
      }
      if (fadingFromNoiseColor != null) {
        noiseCrossfade += 1.0 / max(1.0, sampleRate * NOISE_CROSSFADE_SECONDS)
        if (noiseCrossfade >= 1.0) fadingFromNoiseColor = null
      }
      val rainTarget = if (target.spatialMode == "rain") 1.0 else 0.0
      val rainStep = 1 / max(1.0, sampleRate * 4.5)
      rainMix += clamp(rainTarget - rainMix, -rainStep, rainStep)
      val oceanTarget = if (target.environment == "ocean" && target.environmentGain > 0.0001) 1.0 else 0.0
      val oceanStep = 1 / max(1.0, sampleRate * 4.5)
      oceanEnvelope += clamp(oceanTarget - oceanEnvelope, -oceanStep, oceanStep)
      val abyssalTarget = if (target.environment == "abyssal" && target.environmentGain > 0.0001) 1.0 else 0.0
      val abyssalStep = 1 / max(1.0, sampleRate * 6.0)
      abyssalEnvelope += clamp(abyssalTarget - abyssalEnvelope, -abyssalStep, abyssalStep)
      val windTarget = if (target.environment == "wind" && target.environmentGain > 0.0001) 1.0 else 0.0
      val windStep = 1 / max(1.0, sampleRate * 4.5)
      windEnvelope += clamp(windTarget - windEnvelope, -windStep, windStep)
      val fireTarget = if (target.environment == "fire" && target.environmentGain > 0.0001) 1.0 else 0.0
      val fireStep = 1 / max(1.0, sampleRate * 4.5)
      fireEnvelope += clamp(fireTarget - fireEnvelope, -fireStep, fireStep)
      val cosmicTarget = if (target.environment == "cosmic" && target.environmentGain > 0.0001) 1.0 else 0.0
      val cosmicStep = 1 / max(1.0, sampleRate * 4.5)
      cosmicEnvelope += clamp(cosmicTarget - cosmicEnvelope, -cosmicStep, cosmicStep)
      val forestTarget = if (target.environment == "forest" && target.environmentGain > 0.0001) 1.0 else 0.0
      val forestStep = 1 / max(1.0, sampleRate * 4.5)
      forestEnvelope += clamp(forestTarget - forestEnvelope, -forestStep, forestStep)
      // The sanctum is the Temple's hall with its own character, so it shares this path.
      val templeSpaceTarget = if ((target.environment == "temple" || target.environment == "sanctum") && target.environmentGain > 0.0001) 1.0 else 0.0
      val templeSpaceStep = 1 / max(1.0, sampleRate * 4.5)
      templeSpaceEnvelope += clamp(templeSpaceTarget - templeSpaceEnvelope, -templeSpaceStep, templeSpaceStep)
      val sanctumTarget = if (target.environment == "sanctum" && target.environmentGain > 0.0001) 1.0 else 0.0
      sanctumEnvelope += clamp(sanctumTarget - sanctumEnvelope, -templeSpaceStep, templeSpaceStep)
      // Temple is its own independent layer (like tone/binaural/noise), not tied
      // to the mutually-exclusive environment selector.
      val templeTarget = if (target.templeGain > 0.0001) 1.0 else 0.0
      val templeStep = 1 / max(1.0, sampleRate * 4.5)
      // Pick a fresh (seeded) fundamental and start from silence right as temple
      // fades in, so re-engaging it always begins cleanly rather than resuming
      // mid-swell from whatever partial amplitudes were left over.
      if (templeTarget > 0 && templeEnvelope <= 0.0001) {
        val templeBase = 196 + Math.abs(nextTempleWhite()) * 51
        for (index in 0 until 4) {
          templeFreqs[index] = templeBase * templeRatios[index]
          templePhases[index] = 0.0
          templeAmps[index] = 0.0
        }
      }
      templeEnvelope += clamp(templeTarget - templeEnvelope, -templeStep, templeStep)
      val warmth = target.harmonicWarmth
      val carrierBody = sin(phases[0]) + warmth * (sin(phases[3]) * 0.22 + sin(phases[4]) * 0.14)
      val carrier = carrierBody / (1 + warmth * 0.18) * gains[0]
      val leavingNoiseColor = fadingFromNoiseColor
      val colorNoise = if (leavingNoiseColor != null) {
        val incoming = nextNoise(renderedNoiseColor)
        val outgoing = nextNoise(leavingNoiseColor)
        val blendAngle = noiseCrossfade * Math.PI / 2
        outgoing * cos(blendAngle) + incoming * sin(blendAngle)
      } else nextNoise(renderedNoiseColor)
      // A high cut on the bed (two poles, 12 dB per octave), so a world's own sound is not covered by hiss above it.
      noiseCutSmoothed += (target.noiseHighCutHz - noiseCutSmoothed) / max(1.0, sampleRate * NOISE_CUT_SMOOTH_SECONDS)
      val rawNoise = if (noiseCutSmoothed < NOISE_CUT_OFF_HZ) {
        val cutCoefficient = 1.0 - Math.exp(-2.0 * Math.PI * noiseCutSmoothed / sampleRate)
        noiseCutOne += cutCoefficient * (colorNoise - noiseCutOne)
        noiseCutTwo += cutCoefficient * (noiseCutOne - noiseCutTwo)
        noiseCutTwo
      } else {
        noiseCutOne = colorNoise
        noiseCutTwo = colorNoise
        colorNoise
      }
      val orbitShadow = orbitMix * target.spatialDepth * (1 - orbitNear)
      val orbitFilterCoefficient = 0.06 + 0.94 * (1 - orbitShadow)
      orbitNoiseFilter += orbitFilterCoefficient * (rawNoise - orbitNoiseFilter)
      val orbitShapedNoise = rawNoise * (1 - orbitShadow) + orbitNoiseFilter * orbitShadow
      val noise = orbitShapedNoise * gains[2] * noiseEnvelope
      val movesTone = target.spatialTarget == "tone" || target.spatialTarget == "both"
      val movesNoise = target.spatialTarget == "noise" || target.spatialTarget == "both"
      val leftCarrier = carrier * (if (movesTone) leftSpatial * spatialDistance else spatialRoom)
      val rightCarrier = carrier * (if (movesTone) rightSpatial * spatialDistance else spatialRoom)
      val baseLeftNoise: Double
      val baseRightNoise: Double
      if (target.noiseWidth > 0.0001 || target.noiseDriftDb > 0.0001) {
        // A wide bed: different noise in each ear, and each ear's level drifting on its own irregular schedule.
        val side = bedSide.next(sampleRate, renderedNoiseColor, leavingNoiseColor, noiseCrossfade, noiseCutSmoothed) * gains[2] * noiseEnvelope
        bedDrift.render(sampleRate, target.noiseDriftDb, target.noiseDriftSeconds)
        val width = target.noiseWidth
        val widthNorm = 1.0 / Math.sqrt(1.0 + width * width)
        baseLeftNoise = (noise + width * side) * widthNorm * bedDrift.left * (if (movesNoise) leftSpatial else 1.0)
        baseRightNoise = (noise - width * side) * widthNorm * bedDrift.right * (if (movesNoise) rightSpatial else 1.0)
      } else {
        baseLeftNoise = noise * (if (movesNoise) leftSpatial else 1.0)
        baseRightNoise = noise * (if (movesNoise) rightSpatial else 1.0)
      }
      val rainNoise = nextRainNoise(target)
      val rainGain = gains[2] * noiseEnvelope
      val leftNoise = (baseLeftNoise * (1 - rainMix) + rainNoise.first * rainGain * rainMix) * spatialDistance
      val rightNoise = (baseRightNoise * (1 - rainMix) + rainNoise.second * rainGain * rainMix) * spatialDistance
      val ocean = if (oceanEnvelope > 0.0001) nextOcean(spatialSeconds, target.environmentIntensity, target.identityPresence, target.identityDensity, target.identityVariety) else silentStereo
      val oceanGain = target.environmentGain * oceanEnvelope
      val abyssal = if (abyssalEnvelope > 0.0001) nextAbyssal(spatialSeconds, target.environmentIntensity, target.identityPresence, target.identityDensity, target.identityVariety) else silentStereo
      val abyssalGain = target.environmentGain * abyssalEnvelope
      val wind = if (windEnvelope > 0.0001) nextWind(spatialSeconds, target.environmentIntensity) else silentStereo
      val windGain = target.environmentGain * windEnvelope
      val fire = if (fireEnvelope > 0.0001) nextFire(spatialSeconds, target.environmentIntensity, target.identityPresence, target.identityDensity, target.identityVariety) else silentStereo
      val fireGain = target.environmentGain * fireEnvelope
      val cosmic = if (cosmicEnvelope > 0.0001) nextCosmic(spatialSeconds, target.environmentIntensity, target.identityPresence, target.identityDensity, target.identityVariety) else silentStereo
      val cosmicGain = target.environmentGain * cosmicEnvelope
      val forest = if (forestEnvelope > 0.0001) nextForest(spatialSeconds, target.environmentIntensity, target.identityPresence, target.identityDensity, target.identityVariety) else silentStereo
      val forestGain = target.environmentGain * forestEnvelope
      val templeSpace = if (templeSpaceEnvelope > 0.0001) nextTempleSpace(spatialSeconds, target.environmentIntensity, target.identityPresence, target.identityDensity, target.identityVariety) else silentStereo
      val templeSpaceGain = target.environmentGain * templeSpaceEnvelope
      val temple = if (templeEnvelope > 0.0001) nextTemple(spatialSeconds, target.templeIntensity) else silentStereo
      val templeLevel = target.templeGain * templeEnvelope
      val cue = nextCue()
      val sampleNowMs = bufferStartMs + frame * 1_000.0 / sampleRate
      val sleepGain = target.sleepEndMs?.let { clamp((it - sampleNowMs) / 6_000.0, 0.0, 1.0) } ?: 1.0
      val pulseEnvelope = 0.12 + 0.88 * (0.5 - 0.5 * cos(phases[6]))
      // The binaural layer breathes: its level rises over an inhale and eases back over an exhale.
      binauralBreath.render(sampleRate, target.binauralBreathDb, target.binauralBreathInSeconds, target.binauralBreathOutSeconds, target.binauralBreathVariation)
      val binauralLevel = gains[1] * binauralBreath.gain
      // The single pair, or a stack of pairs for the worlds that ask for one (Mirror); with the stack off this is the pair untouched.
      binauralStack.render(
        sampleRate, target.binauralStack, target.binauralArrivalMix, target.binauralArrivalCarrierHz, target.binauralArrivalDeltaHz,
        target.binauralCarrierHz, target.deltaHz, sin(phases[1]), sin(phases[2]), sin(phases[5]), pulseEnvelope,
      )
      val speakerPulse = binauralStack.speaker * binauralLevel * spatialRoom
      val leftEntrainment = binauralStack.left * binauralLevel * spatialRoom * privateOutputMix + speakerPulse * (1 - privateOutputMix)
      val rightEntrainment = binauralStack.right * binauralLevel * spatialRoom * privateOutputMix + speakerPulse * (1 - privateOutputMix)
      mirrorGlass.render(sampleRate, target.mirrorGlassLow, target.mirrorGlassHigh, target.mirrorChord, target.mirrorAir, binauralBreath.gain, target.mirrorSpace)
      mirrorAnchor.render(sampleRate, target.mirrorAnchor, target.mirrorAnchorMinS, target.mirrorAnchorMaxS, worldSalience, mirrorWalk)
      mirrorWalk.render(sampleRate)
      mirrorRoom.render(sampleRate, mirrorGlass.sendLeft + mirrorWalk.sendLeft, mirrorGlass.sendRight + mirrorWalk.sendRight, mirrorGlass.spaceNow)
      val thresholdDepth = threshold?.depth ?: 0.0
      val thresholdMotion = threshold?.motion ?: 0.0
      val harmonicTranslation = nextHarmonicTranslation(target)
      val shepardDescent = nextThresholdShepard(thresholdDepth, thresholdMotion) * target.environmentGain * 0.075
      val thresholdCenter = harmonicTranslation + shepardDescent
      val rawEnvironmentLeft = ocean.first * oceanGain + abyssal.first * abyssalGain + wind.first * windGain + fire.first * fireGain + cosmic.first * cosmicGain + forest.first * forestGain + templeSpace.first * templeSpaceGain + temple.first * templeLevel + thresholdCenter
      val rawEnvironmentRight = ocean.second * oceanGain + abyssal.second * abyssalGain + wind.second * windGain + fire.second * fireGain + cosmic.second * cosmicGain + forest.second * forestGain + templeSpace.second * templeSpaceGain + temple.second * templeLevel + thresholdCenter
      val thresholdCutoff = 5_500.0 / (1.0 + 2.928571 * thresholdDepth)
      val thresholdFilter = tau * thresholdCutoff / (sampleRate + tau * thresholdCutoff)
      thresholdEnvironmentLowLeft += thresholdFilter * (rawEnvironmentLeft - thresholdEnvironmentLowLeft)
      thresholdEnvironmentLowRight += thresholdFilter * (rawEnvironmentRight - thresholdEnvironmentLowRight)
      thresholdNoiseLowLeft += thresholdFilter * (leftNoise - thresholdNoiseLowLeft)
      thresholdNoiseLowRight += thresholdFilter * (rightNoise - thresholdNoiseLowRight)
      val darkEnvironmentLeft = rawEnvironmentLeft * (1.0 - thresholdDepth) + thresholdEnvironmentLowLeft * thresholdDepth
      val darkEnvironmentRight = rawEnvironmentRight * (1.0 - thresholdDepth) + thresholdEnvironmentLowRight * thresholdDepth
      val delayLeftFrames = min(thresholdDelayLeft.size - 1, max(1, (sampleRate * 0.031).toInt()))
      val delayRightFrames = min(thresholdDelayRight.size - 1, max(1, (sampleRate * 0.043).toInt()))
      val delayedLeft = thresholdDelayLeft[(thresholdDelayIndex - delayLeftFrames + thresholdDelayLeft.size) % thresholdDelayLeft.size]
      val delayedRight = thresholdDelayRight[(thresholdDelayIndex - delayRightFrames + thresholdDelayRight.size) % thresholdDelayRight.size]
      thresholdDelayLeft[thresholdDelayIndex] = darkEnvironmentLeft + delayedRight * 0.18
      thresholdDelayRight[thresholdDelayIndex] = darkEnvironmentRight + delayedLeft * 0.18
      thresholdDelayIndex = (thresholdDelayIndex + 1) % thresholdDelayLeft.size
      val thresholdWet = thresholdDepth * 0.08
      val expandedEnvironmentLeft = darkEnvironmentLeft * (1.0 - thresholdWet) + delayedLeft * thresholdWet
      val expandedEnvironmentRight = darkEnvironmentRight * (1.0 - thresholdWet) + delayedRight * thresholdWet
      val environmentMid = (expandedEnvironmentLeft + expandedEnvironmentRight) * 0.5
      val thresholdWidth = 1.0 + thresholdDepth * 0.12
      val environmentSide = (expandedEnvironmentLeft - expandedEnvironmentRight) * 0.5 * thresholdWidth * (recognitionSpace?.width ?: 1.0)
      val recognitionGain = recognitionSpace?.gain ?: 1.0
      // The shared spatial layer sits on the world's environment sound (exactly the input when its level is 0).
      worldSpace.render(sampleRate, (environmentMid + environmentSide) * recognitionGain, (environmentMid - environmentSide) * recognitionGain, target.worldSpace)
      val shapedEnvironmentLeft = worldSpace.left
      val shapedEnvironmentRight = worldSpace.right
      val recognitionNoiseGain = max(0.0, 1.0 - RECOGNITION_NOISE_THINNING * (1.0 - recognitionGain))
      val thresholdNoiseMix = thresholdDepth * 0.72
      val shapedNoiseLeft = (leftNoise * (1.0 - thresholdNoiseMix) + thresholdNoiseLowLeft * thresholdNoiseMix) * recognitionNoiseGain
      val shapedNoiseRight = (rightNoise * (1.0 - thresholdNoiseMix) + thresholdNoiseLowRight * thresholdNoiseMix) * recognitionNoiseGain
      val voice = nextVoice()
      val voiceDuckTarget = if (voiceActive) VOICE_BED_DUCK else 1.0
      val voiceDuckStep = (1.0 - VOICE_BED_DUCK) / (sampleRate * if (voiceDuckTarget < voiceBedGain) VOICE_DUCK_ATTACK_SECONDS else VOICE_DUCK_RELEASE_SECONDS)
      voiceBedGain += clamp(voiceDuckTarget - voiceBedGain, -voiceDuckStep, voiceDuckStep)
      val leftMix = ((leftCarrier + leftEntrainment + shapedNoiseLeft + shapedEnvironmentLeft + mirrorGlass.left + mirrorWalk.left + mirrorRoom.left) * voiceBedGain + cue.first + voice) * gains[3] * journeyFade * sleepGain * 0.32
      val rightMix = ((rightCarrier + rightEntrainment + shapedNoiseRight + shapedEnvironmentRight + mirrorGlass.right + mirrorWalk.right + mirrorRoom.right) * voiceBedGain + cue.second + voice) * gains[3] * journeyFade * sleepGain * 0.32
      output[frame * 2] = softLimit(leftMix).toFloat()
      output[frame * 2 + 1] = softLimit(rightMix).toFloat()
      phases[0] = (phases[0] + tau * target.carrierHz / sampleRate) % tau
      phases[1] = (phases[1] + tau * leftHz / sampleRate) % tau
      phases[2] = (phases[2] + tau * rightHz / sampleRate) % tau
      phases[3] = (phases[3] + tau * target.carrierHz * 2 / sampleRate) % tau
      phases[4] = (phases[4] + tau * target.carrierHz * 1.5 / sampleRate) % tau
      phases[5] = (phases[5] + tau * target.binauralCarrierHz / sampleRate) % tau
      phases[6] = (phases[6] + tau * target.deltaHz / sampleRate) % tau
      worldSalience.advanceFrame()
    }

    if (activeTimeline != null) {
      lock.withLock {
        if (generation == timelineGeneration) timelineElapsedFrames += frameCount.toDouble()
      }
    }
    renderElapsedFrames += frameCount.toDouble()
    totalRenderedFrames += frameCount
    lastRenderHeartbeatAtMs = wallClockMs()

    val endMs = baseTarget.sleepEndMs
    if (endMs != null && bufferStartMs >= endMs && !sleepStopScheduled) {
      sleepStopScheduled = true
      lastTimerCompletionAtMs = wallClockMs().toDouble()
      // Rendered frames and how long past its end the timer was when it fired
      // tell an ordinary ending (small age, many frames) from a stale timer
      // (large age, almost no frames).
      recordDiagnostic("sleep_timer_fired", extras = mapOf(
        "detail" to "ageMs=${(bufferStartMs - endMs).toLong()} rendered=$totalRenderedFrames",
      ))
      onSleepTimerElapsed?.invoke()
    }
  }

  private fun nextNoise(color: String?): Double {
    color ?: return 0.0
    val white = nextWhite()
    return when (color) {
      "pink" -> {
        pink[0] = 0.99886 * pink[0] + white * 0.0555179
        pink[1] = 0.99332 * pink[1] + white * 0.0750759
        pink[2] = 0.96900 * pink[2] + white * 0.1538520
        pink[3] = 0.86650 * pink[3] + white * 0.3104856
        pink[4] = 0.55000 * pink[4] + white * 0.5329522
        pink[5] = -0.7616 * pink[5] - white * 0.0168980
        val value = pink[0] + pink[1] + pink[2] + pink[3] + pink[4] + pink[5] + pink[6] + white * 0.5362
        pink[6] = white * 0.115926
        value * 0.11
      }
      "brown" -> {
        brown = (brown + 0.02 * white) / 1.02
        brown * 3.5
      }
      "grey" -> {
        greyLow += 0.015 * (white - greyLow)
        (white - greyLow) * 0.7
      }
      else -> white
    }
  }

  /**
   * The overhead pass: a heavy body crossing over the listener from one side to the other in [OVERHEAD_PASS_SECONDS],
   * once a cycle, then resting out at the far side while the next pass is awaited. Passes alternate direction.
   * Progress through this cycle's pass, 0 before it and 1 after it.
   */
  private fun overheadProgress(elapsedSeconds: Double, cyclesPerMinute: Double): Double {
    val period = 60.0 / max(0.5, cyclesPerMinute)
    val passSeconds = min(OVERHEAD_PASS_SECONDS, period * 0.5)
    val within = elapsedSeconds - Math.floor(elapsedSeconds / period) * period
    return clamp((within - (period - passSeconds) / 2) / passSeconds, 0.0, 1.0)
  }

  /** The pass eased so it moves fastest as it crosses overhead. */
  private fun overheadEase(elapsedSeconds: Double, cyclesPerMinute: Double): Double {
    val progress = overheadProgress(elapsedSeconds, cyclesPerMinute)
    return progress * progress * (3 - 2 * progress)
  }

  private fun overheadDirection(elapsedSeconds: Double, cyclesPerMinute: Double): Double {
    val period = 60.0 / max(0.5, cyclesPerMinute)
    return if (Math.floor(elapsedSeconds / period).toLong() % 2L == 0L) 1.0 else -1.0
  }

  /** 1 as the body crosses overhead, falling to 0 at the sides and between passes. */
  private fun overheadProximity(elapsedSeconds: Double, cyclesPerMinute: Double): Double {
    val shape = sin(Math.PI * overheadProgress(elapsedSeconds, cyclesPerMinute))
    return shape * shape
  }

  private fun spatialPan(target: AudioParameters, elapsedSeconds: Double): Double {
    if (target.spatialMode == "still" || target.spatialDepth <= 0) return 0.0
    val phase = elapsedSeconds * target.spatialRate * Math.PI * 2 / 60
    val movement: Double = when (target.spatialMode) {
      "rain" -> return 0.0
      "orbit" -> sin(phase)
      "vortex" -> {
        // A spiral's swing widens and narrows as it turns, rather than tracing
        // orbit's constant-radius circle — it reads as being pulled inward and
        // released rather than simply revolving.
        sin(phase) * (0.75 + 0.25 * sin(phase * 0.33))
      }
      "channelTest" -> {
        val cycle = elapsedSeconds % 4.0 / 4.0
        when {
          cycle < 0.4 -> -1.0
          cycle < 0.5 -> {
            val t = (cycle - 0.4) / 0.1
            -1 + 2 * (t * t * (3 - 2 * t))
          }
          cycle < 0.9 -> 1.0
          else -> {
            val t = (cycle - 0.9) / 0.1
            1 - 2 * (t * t * (3 - 2 * t))
          }
        }
      }
      "pendulum" -> sin(phase)
      "overhead" -> overheadDirection(elapsedSeconds, target.spatialRate) * (2 * overheadEase(elapsedSeconds, target.spatialRate) - 1)
      "swoosh" -> {
        val cycle = phase % (Math.PI * 2) / (Math.PI * 2)
        when {
          cycle < 0.38 -> 1.0
          cycle < 0.5 -> {
            val t = (cycle - 0.38) / 0.12
            1 - 2 * (t * t * (3 - 2 * t))
          }
          cycle < 0.88 -> -1.0
          else -> {
            val t = (cycle - 0.88) / 0.12
            -1 + 2 * (t * t * (3 - 2 * t))
          }
        }
      }
      else -> sin(phase) * 0.68 + sin(phase * 0.43 + 1.7) * 0.22 + sin(phase * 1.71 + 4.1) * 0.1
    }
    return clamp(movement * target.spatialDepth, -0.8, 0.8)
  }

  private fun spatialCenterGain(target: AudioParameters, elapsedSeconds: Double): Double {
    if (target.spatialDepth <= 0) return 1.0
    return when (target.spatialMode) {
      "drift" -> 1 - 0.14 * target.spatialDepth
      "pendulum" -> 1 - 0.24 * target.spatialDepth
      "swoosh" -> {
        val phase = elapsedSeconds * target.spatialRate * Math.PI * 2 / 60
        val cycle = phase % (Math.PI * 2) / (Math.PI * 2)
        val crossingProgress = when {
          cycle >= 0.38 && cycle < 0.5 -> (cycle - 0.38) / 0.12
          cycle >= 0.88 -> (cycle - 0.88) / 0.12
          else -> -1.0
        }
        val crossing = if (crossingProgress >= 0) sin(Math.PI * crossingProgress) else 0.0
        val maximumDuck = 0.58 * target.spatialDepth
        1 - maximumDuck * crossing
      }
      "rain" -> 1 - 0.12 * target.spatialDepth
      "orbit" -> 1 - 0.2 * target.spatialDepth
      "vortex" -> 1 - 0.3 * target.spatialDepth
      else -> 1.0
    }
  }

  private fun timelineVoiceEventMs(timeline: AudioTimelineState, elapsedMs: Double, afterMs: Double): Double? {
    var cursor = 0.0
    for (stage in timeline.stages) {
      for (event in stage.voiceEvents) {
        val globalAtMs = cursor + event.atMs
        if (globalAtMs > afterMs && globalAtMs <= elapsedMs) return globalAtMs
      }
      cursor += stage.durationMs
    }
    return null
  }

  /** The next Aum event that has come due since [afterMs], with its position in the whole timeline. */
  private fun timelineAumEvent(timeline: AudioTimelineState, elapsedMs: Double, afterMs: Double): Pair<Double, AumEventState>? {
    var cursor = 0.0
    for (stage in timeline.stages) {
      for (event in stage.aumEvents) {
        val globalAtMs = cursor + event.atMs
        if (globalAtMs > afterMs && globalAtMs <= elapsedMs) return Pair(globalAtMs, event)
      }
      cursor += stage.durationMs
    }
    return null
  }

  /** The next walk through the glass that has come due since [afterMs], with its position in the whole timeline. */
  private fun timelineWalkEvent(timeline: AudioTimelineState, elapsedMs: Double, afterMs: Double): Pair<Double, WalkEventState>? {
    var cursor = 0.0
    for (stage in timeline.stages) {
      for (event in stage.walkEvents) {
        val globalAtMs = cursor + event.atMs
        if (globalAtMs > afterMs && globalAtMs <= elapsedMs) return Pair(globalAtMs, event)
      }
      cursor += stage.durationMs
    }
    return null
  }

  /** The next footsteps event that has come due since [afterMs], with its position in the whole timeline. */
  private fun timelineFootstepsEvent(timeline: AudioTimelineState, elapsedMs: Double, afterMs: Double): Pair<Double, FootstepsEventState>? {
    var cursor = 0.0
    for (stage in timeline.stages) {
      for (event in stage.footstepsEvents) {
        val globalAtMs = cursor + event.atMs
        if (globalAtMs > afterMs && globalAtMs <= elapsedMs) return Pair(globalAtMs, event)
      }
      cursor += stage.durationMs
    }
    return null
  }

  private fun voiceEventAt(timeline: AudioTimelineState, atMs: Double): VoiceEventState? {
    var cursor = 0.0
    for (stage in timeline.stages) {
      for (event in stage.voiceEvents) if (cursor + event.atMs == atMs) return event
      cursor += stage.durationMs
    }
    return null
  }

  /** Starts a voice clip, or records why it could not: unloaded clip, or another still speaking. */
  private fun startVoice(timeline: AudioTimelineState, fireMs: Double, elapsedMs: Double) {
    val event = voiceEventAt(timeline, fireMs) ?: return
    val clip = voiceBank[event.clipId]
    if (clip == null) {
      recordDiagnostic("voice_clip_missing", reason = "not_loaded", extras = mapOf("cueId" to event.clipId))
      return
    }
    if (voiceActive) {
      recordDiagnostic("voice_clip_missing", reason = "overlap", extras = mapOf("cueId" to event.clipId))
      return
    }
    voiceSamples = clip.samples
    voiceRate = clip.sampleRate
    voiceGain = clip.gain
    voiceElapsedFrames = -VOICE_LEAD_IN_SECONDS * sampleRate
    voiceTotalFrames = clip.samples.size / clip.sampleRate * sampleRate
    voiceActive = voiceTotalFrames > 0
    recordDiagnostic("voice_clip_started", extras = mapOf(
      "cueId" to event.clipId,
      "scheduledPositionMs" to fireMs,
      "actualPositionMs" to elapsedMs,
      "driftMs" to (elapsedMs - fireMs),
    ))
  }

  private fun nextVoice(): Double {
    if (!voiceActive) return 0.0
    if (voiceElapsedFrames < 0) {
      voiceElapsedFrames += 1
      return 0.0
    }
    val sourcePosition = voiceElapsedFrames * voiceRate / sampleRate
    val lower = min(voiceSamples.lastIndex, sourcePosition.toInt())
    val upper = min(voiceSamples.lastIndex, lower + 1)
    val fraction = sourcePosition - lower
    val sample = voiceSamples[lower] * (1 - fraction) + voiceSamples[upper] * fraction
    val seconds = voiceElapsedFrames / sampleRate
    val remaining = (voiceTotalFrames - voiceElapsedFrames) / sampleRate
    val envelope = min(1.0, seconds / VOICE_FADE_IN_SECONDS) * min(1.0, max(0.0, remaining) / VOICE_FADE_OUT_SECONDS)
    voiceElapsedFrames += 1
    if (voiceElapsedFrames >= voiceTotalFrames) voiceActive = false
    return sample * VOICE_PLAYBACK_FACTOR * voiceGain * envelope
  }

  private fun cueEventAt(timeline: AudioTimelineState, atMs: Double): CueEventState? {
    var cursor = 0.0
    for (stage in timeline.stages) {
      for (event in stage.cueEvents) if (cursor + event.atMs == atMs) return event
      cursor += stage.durationMs
    }
    return null
  }

  /**
   * True while a due cue should wait for playback to settle after a resume. The cue stays
   * pending (the fire threshold is not advanced), so it plays on the first frame after the
   * window and the receipt shows the delay as drift. Recorded once per cue.
   */
  private fun holdCue(timeline: AudioTimelineState, cueFireMs: Double, elapsedMs: Double): Boolean {
    if (cueEventAt(timeline, cueFireMs)?.recognitionSpace != true) return false
    val lateMs = elapsedMs - cueFireMs
    if (lateMs >= CUE_MAX_HOLD_MS) return false
    val settling = elapsedMs < cueHoldUntilMs
    val behindPlayingCue = cueActive && lateMs > CUE_LATE_MS
    if (!settling && !behindPlayingCue) return false
    val cueId = cueIdAt(timeline, cueFireMs)
    if (heldCueId != cueId) {
      heldCueId = cueId
      recordDiagnostic("recognition_signal_held", extras = mapOf(
        "cueId" to cueId,
        "scheduledPositionMs" to cueFireMs,
        "holdUntilPositionMs" to maxOf(cueHoldUntilMs, elapsedMs),
      ))
    }
    return true
  }

  private fun cueIdAt(timeline: AudioTimelineState, atMs: Double): String {
    return cueEventAt(timeline, atMs)?.id ?: "unknown"
  }

  // Not loop-aware: a scheduled cue re-crossing the wrap boundary of a
  // looping timeline won't refire. None of today's journeys loop, so this
  // is left simple rather than tracking fired-state per lap.
  private fun timelineCueEventMs(timeline: AudioTimelineState, elapsedMs: Double, afterMs: Double): Double? {
    var cursor = 0.0
    var stageIndex = 0
    while (stageIndex < timeline.stages.size) {
      val stage = timeline.stages[stageIndex++]
      var eventIndex = 0
      while (eventIndex < stage.cueEvents.size) {
        val event = stage.cueEvents[eventIndex++]
        val globalAtMs = cursor + event.atMs
        if (globalAtMs > afterMs && globalAtMs <= elapsedMs) return globalAtMs
      }
      cursor += stage.durationMs
    }
    return null
  }

  /**
   * Opens a quiet field around overnight recognition cues. The curve is
   * derived directly from timeline position, so it remains sample-smooth
   * across callbacks, seeks, background playback, and process recovery.
   */
  private fun timelineRecognitionSpace(timeline: AudioTimelineState, elapsedMs: Double): RecognitionSpaceMix? {
    var cursor = 0.0
    var bestGain = 1.0
    var bestWidth = 1.0
    var active = false
    for (stage in timeline.stages) {
      for (event in stage.cueEvents) {
        if (!event.recognitionSpace) continue
        val relativeMs = elapsedMs - (cursor + event.atMs)
        val recoveryMs = event.recoverySeconds * 1_000.0
        val steadyAfterMs = min(10_000.0, recoveryMs * 0.4)
        val progress = when {
          relativeMs < -20_000.0 || relativeMs > recoveryMs -> continue
          relativeMs < -10_000.0 -> smoothStep((relativeMs + 20_000.0) / 10_000.0) * 0.45
          relativeMs < 0.0 -> 0.45 + smoothStep((relativeMs + 10_000.0) / 10_000.0) * 0.45
          relativeMs <= steadyAfterMs -> 0.9
          else -> 0.9 * (1.0 - smoothStep((relativeMs - steadyAfterMs) / max(1.0, recoveryMs - steadyAfterMs)))
        }
        val gain = 1.0 - progress * 0.46
        if (gain < bestGain) {
          bestGain = gain
          bestWidth = 1.0 + progress * 0.18
          active = true
        }
      }
      cursor += stage.durationMs
    }
    return if (active) recognitionSpaceMix.set(bestGain, bestWidth) else null
  }

  private fun smoothStep(value: Double): Double {
    val bounded = clamp(value, 0.0, 1.0)
    return bounded * bounded * (3.0 - 2.0 * bounded)
  }

  private fun startCue(gainScale: Double = 1.0, fadeInMs: Double = 0.0) {
    lock.withLock {
      activeCueSamplesLeft = recognitionSignalSamplesLeft
      activeCueSamplesRight = recognitionSignalSamplesRight
      activeCueSampleRate = recognitionSignalSampleRate
      activeCueGain = recognitionSignalGain * clamp(gainScale, 0.1, 2.0)
      activeCueFadeFrames = fadeInMs / 1_000.0 * sampleRate
    }
    cueActive = true
    cueElapsedFrames = 0.0
    // Left and right are always the same length (mono duplicates into both), so either can stand for frame count.
    cueTotalFrames = if (activeCueSamplesLeft.isEmpty()) sampleRate * CUE_TOTAL_SECONDS
      else activeCueSamplesLeft.size / activeCueSampleRate * sampleRate
    cueLeftCombs = CUE_LEFT_COMB_MS.map { ms ->
      val delaySamples = max(1, (ms / 1_000.0 * sampleRate).toInt())
      CombFilter(delaySamples, combFeedbackForRt60(delaySamples, CUE_REVERB_RT60, sampleRate))
    }.toTypedArray()
    cueRightCombs = CUE_RIGHT_COMB_MS.map { ms ->
      val delaySamples = max(1, (ms / 1_000.0 * sampleRate).toInt())
      CombFilter(delaySamples, combFeedbackForRt60(delaySamples, CUE_REVERB_RT60, sampleRate))
    }.toTypedArray()
    cueLeftAllpasses = CUE_LEFT_ALLPASS_MS.map { ms -> AllpassFilter(max(1, (ms / 1_000.0 * sampleRate).toInt())) }.toTypedArray()
    cueRightAllpasses = CUE_RIGHT_ALLPASS_MS.map { ms -> AllpassFilter(max(1, (ms / 1_000.0 * sampleRate).toInt())) }.toTypedArray()
  }

  private fun timelineSpatialEvent(timeline: AudioTimelineState, rawElapsedMs: Double): SpatialCrossing? {
    if (timeline.totalDurationMs <= 0) return null
    val elapsedMs = if (timeline.loop) rawElapsedMs % timeline.totalDurationMs else min(rawElapsedMs, timeline.totalDurationMs)
    var cursor = 0.0
    var stageIndex = 0
    while (stageIndex < timeline.stages.size) {
      val stage = timeline.stages[stageIndex++]
      val localMs = elapsedMs - cursor
      if (localMs >= 0 && localMs < stage.durationMs) {
        var eventIndex = 0
        while (eventIndex < stage.spatialEvents.size) {
          val event = stage.spatialEvents[eventIndex++]
          if (localMs >= event.atMs && localMs <= event.atMs + event.durationMs) {
            val progress = clamp((localMs - event.atMs) / event.durationMs, 0.0, 1.0)
            val smooth = progress * progress * (3 - 2 * progress)
            val direction = if (event.direction == "left") -1.0 else 1.0
            return spatialCrossing.set(
              pan = (-direction + 2 * direction * smooth) * event.depth,
              crossing = sin(Math.PI * progress),
            )
          }
        }
        return null
      }
      cursor += stage.durationMs
    }
    return null
  }

  private fun nextRainNoise(target: AudioParameters): StereoSample {
    var left = 0.0
    var right = 0.0
    for (pocket in rainPockets) {
      if (pocket.framesRemaining <= 0) {
        pocket.targetPan = clamp(nextPocketWhite(pocket) * 0.8, -0.8, 0.8)
        pocket.targetLevel = 0.08 + Math.abs(nextPocketWhite(pocket)) * 0.34
        val speedScale = clamp(target.spatialRate / 1.2, 0.35, 2.5)
        pocket.framesRemaining = sampleRate * (0.45 + Math.abs(nextPocketWhite(pocket)) * 2.2) / speedScale
      }
      val step = min(1.0, 1 / max(1.0, pocket.framesRemaining))
      pocket.pan += (pocket.targetPan - pocket.pan) * step
      pocket.level += (pocket.targetLevel - pocket.level) * step
      pocket.framesRemaining -= 1
      val white = nextPocketWhite(pocket)
      val value = when (target.noiseColor) {
        "brown" -> {
          pocket.filter = (pocket.filter + 0.02 * white) / 1.02
          pocket.filter * 3.2
        }
        "grey" -> {
          pocket.filter += 0.015 * (white - pocket.filter)
          (white - pocket.filter) * 0.65
        }
        "pink" -> {
          pocket.filter += 0.075 * (white - pocket.filter)
          (pocket.filter * 0.8 + white * 0.2) * 1.6
        }
        else -> white
      }
      left += value * pocket.level * (1 - pocket.pan)
      right += value * pocket.level * (1 + pocket.pan)
    }
    return rainNoiseSample.set(left * 0.42, right * 0.42)
  }

  private fun nextPocketWhite(pocket: RainPocket): Double {
    var state = pocket.random
    state = state xor (state shl 13)
    state = state xor (state ushr 7)
    state = state xor (state shl 17)
    pocket.random = state
    return (state and 0x00ff_ffffL).toDouble() / 0x007f_ffffL.toDouble() - 1
  }

  private fun nextOcean(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double): StereoSample {
    oceanModel.render(sampleRate, intensity, worldSalience, presence, density, variety)
    oceanGulls.render(sampleRate, intensity, density, worldSalience)
    return oceanSample.set(oceanModel.left + oceanGulls.left, oceanModel.right + oceanGulls.right)
  }

  private fun nextAbyssal(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double): StereoSample {
    abyssalModel.render(sampleRate, intensity, elapsedSeconds, worldSalience, presence, density, variety)
    return abyssalSample.set(abyssalModel.left, abyssalModel.right)
  }

  private fun nextWind(elapsedSeconds: Double, intensity: Double): StereoSample {
    val shared = nextWindWhite()
    windBody += 0.012 * (shared - windBody)
    val rawGust = clamp(
      0.52 + 0.3 * sin(elapsedSeconds * Math.PI * 2 / 6.3 + 0.6) +
        0.2 * sin(elapsedSeconds * Math.PI * 2 / 17.8 + 2.4),
      0.0,
      1.0,
    )
    val gust = rawGust * rawGust * (3 - 2 * rawGust)
    val leftWhite = nextWindWhite()
    val rightWhite = nextWindWhite()
    windAirLeft += 0.045 * (leftWhite - windAirLeft)
    windAirRight += 0.045 * (rightWhite - windAirRight)
    val pressure = windBody * (1.2 + intensity * 0.8 + gust * (1.3 + intensity * 2.2))
    val airLevel = 0.08 + intensity * 0.08 + gust * (0.3 + intensity * 0.44)
    val leftAir = (leftWhite - windAirLeft * 0.72) * airLevel
    val rightAir = (rightWhite - windAirRight * 0.72) * airLevel
    val pass = sin(elapsedSeconds * Math.PI * 2 / 11.5 + sin(elapsedSeconds / 19.0)) * 0.26
    return windSample.set(pressure + leftAir * (1 - pass), pressure + rightAir * (1 + pass))
  }

  private fun nextWindWhite(): Double {
    windRandom = windRandom xor (windRandom shl 13)
    windRandom = windRandom xor (windRandom ushr 7)
    windRandom = windRandom xor (windRandom shl 17)
    return (windRandom and 0x00ff_ffffL).toDouble() / 0x007f_ffffL.toDouble() - 1
  }

  private fun nextFire(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double): StereoSample {
    fireModel.render(sampleRate, intensity, presence, density, variety, worldSalience)
    return fireSample.set(fireModel.left, fireModel.right)
  }

  private fun nextCosmic(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double): StereoSample {
    cosmicModel.render(sampleRate, intensity, worldSalience, presence, density, variety)
    return cosmicSample.set(cosmicModel.left, cosmicModel.right)
  }

  // The forest itself (leaves in gusts of wind, and the hollow trunk's howl) is the ForestModel. The seeded bird calls,
  // frequency-sweeping tone bursts rather than noise transients, the way an actual chirp reads as pitched motion
  // instead of a click, punctuate it at random.
  private fun nextForest(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double): StereoSample {
    if (!forestBirdActive) {
      forestBirdFramesRemaining -= 1
      if (forestBirdFramesRemaining <= 0 && worldSalience.reserve(salience = 0.38, durationSeconds = 0.3, recoverySeconds = 1.5)) {
        forestBirdActive = true
        forestBirdDurationFrames = sampleRate * (0.12 + Math.abs(nextForestWhite()) * 0.16)
        forestBirdFramesRemaining = forestBirdDurationFrames
        forestBirdFreqStart = 1_800 + Math.abs(nextForestWhite()) * 1_600
        forestBirdFreqRange = (if (nextForestWhite() < 0) -1.0 else 1.0) * (400 + Math.abs(nextForestWhite()) * 900)
        forestBirdAmp = 0.3 + Math.abs(nextForestWhite()) * 0.34
        forestBirdPan = clamp(nextForestWhite() * 0.75, -0.75, 0.75)
        forestBirdPhase = 0.0
      }
    }
    var birdMono = 0.0
    if (forestBirdActive) {
      val progress = clamp(1 - forestBirdFramesRemaining / forestBirdDurationFrames, 0.0, 1.0)
      val envelope = sin(Math.PI * progress)
      val wobble = sin(progress * Math.PI * 5) * 90
      val freq = forestBirdFreqStart + forestBirdFreqRange * progress + wobble
      forestBirdPhase = (forestBirdPhase + Math.PI * 2 * freq / sampleRate) % (Math.PI * 2)
      birdMono = sin(forestBirdPhase) * envelope * forestBirdAmp * (0.5 + intensity * 0.7) * presence.coerceIn(0.0, 1.0)
      forestBirdFramesRemaining -= 1
      if (forestBirdFramesRemaining <= 0) {
        forestBirdActive = false
        val gapSeconds = (7.0 - intensity * 4.5) * (0.4 + Math.abs(nextForestWhite()) * 1.4)
        forestBirdFramesRemaining = sampleRate * max(0.6, gapSeconds) / density.coerceIn(0.2, 1.0)
      }
    }
    val birdLeft = birdMono * (1 - forestBirdPan)
    val birdRight = birdMono * (1 + forestBirdPan)
    forestModel.render(sampleRate, intensity, presence, density, variety, worldSalience)
    cricketModel.render(sampleRate)
    return forestSample.set(forestModel.left + birdLeft + cricketModel.left, forestModel.right + birdRight + cricketModel.right)
  }

  private fun nextForestWhite(): Double {
    forestRandom = forestRandom xor (forestRandom shl 13)
    forestRandom = forestRandom xor (forestRandom ushr 7)
    forestRandom = forestRandom xor (forestRandom shl 17)
    return (forestRandom and 0x00ff_ffffL).toDouble() / 0x007f_ffffL.toDouble() - 1
  }

  private fun nextCue(): StereoSample {
    if (!cueActive) return silentStereo
    if (activeCueSamplesLeft.isNotEmpty() && activeCueSampleRate > 0) {
      val sourcePosition = cueElapsedFrames * activeCueSampleRate / sampleRate
      val lower = min(activeCueSamplesLeft.lastIndex, sourcePosition.toInt())
      val upper = min(activeCueSamplesLeft.lastIndex, lower + 1)
      val fraction = sourcePosition - lower
      val left = activeCueSamplesLeft[lower] * (1 - fraction) + activeCueSamplesLeft[upper] * fraction
      val right = activeCueSamplesRight[lower] * (1 - fraction) + activeCueSamplesRight[upper] * fraction
      val fade = cueFadeGain()
      cueElapsedFrames += 1
      if (cueElapsedFrames >= cueTotalFrames) cueActive = false
      return cueSample.set(left * 1.45 * activeCueGain * fade, right * 1.45 * activeCueGain * fade)
    }
    val t = cueElapsedFrames / sampleRate
    var dry = 0.0
    for (index in CUE_NOTE_HZ.indices) {
      val localT = t - CUE_NOTE_STARTS[index]
      if (localT < 0 || localT > CUE_NOTE_SECONDS) continue
      dry += cueNoteEnvelope(localT) * cueToneSample(localT, CUE_NOTE_HZ[index])
    }
    val leftWet = cueProcessReverb(dry, cueLeftCombs, cueLeftAllpasses)
    val rightWet = cueProcessReverb(dry, cueRightCombs, cueRightAllpasses)
    val mixedLeft = dry * CUE_DRY_GAIN + leftWet * CUE_WET_GAIN
    val mixedRight = dry * CUE_DRY_GAIN + rightWet * CUE_WET_GAIN
    val mid = (mixedLeft + mixedRight) / 2
    val side = (mixedLeft - mixedRight) / 2 * CUE_STEREO_WIDTH
    val fade = cueFadeGain()
    cueElapsedFrames += 1
    if (cueElapsedFrames >= cueTotalFrames) cueActive = false
    return cueSample.set((mid + side) * CUE_OUTPUT_GAIN * activeCueGain * fade, (mid - side) * CUE_OUTPUT_GAIN * activeCueGain * fade)
  }

  /** Exactly 1.0 unless the cue asked for a fade-in, so cues without one render bit-for-bit as before. */
  private fun cueFadeGain(): Double {
    if (activeCueFadeFrames <= 0.0 || cueElapsedFrames >= activeCueFadeFrames) return 1.0
    return 0.5 - 0.5 * cos(Math.PI * cueElapsedFrames / activeCueFadeFrames)
  }

  private fun cueNoteEnvelope(t: Double): Double {
    if (t < 0 || t > CUE_NOTE_SECONDS) return 0.0
    if (t < CUE_ATTACK_SECONDS) return 0.5 - 0.5 * cos(Math.PI * t / CUE_ATTACK_SECONDS)
    if (t > CUE_NOTE_SECONDS - CUE_RELEASE_SECONDS) {
      val releaseT = t - (CUE_NOTE_SECONDS - CUE_RELEASE_SECONDS)
      return 0.5 + 0.5 * cos(Math.PI * releaseT / CUE_RELEASE_SECONDS)
    }
    return 1.0
  }

  private fun cueToneSample(t: Double, freq: Double): Double {
    var value = 0.0
    for (index in CUE_HARMONIC_RATIOS.indices) {
      value += CUE_HARMONIC_WEIGHTS[index] * sin(Math.PI * 2 * freq * CUE_HARMONIC_RATIOS[index] * t)
    }
    return value / CUE_HARMONIC_WEIGHT_SUM
  }

  private fun cueProcessReverb(x: Double, combs: Array<CombFilter>, allpasses: Array<AllpassFilter>): Double {
    if (combs.isEmpty()) return 0.0
    var combSum = 0.0
    for (comb in combs) combSum += comb.process(x)
    combSum /= combs.size
    var y = combSum
    for (allpass in allpasses) y = allpass.process(y)
    return y
  }

  // Four inharmonic partials (a fundamental plus three off-integer overtones, the
  // way a real bowl's wall modes aren't clean octaves) sustain continuously rather
  // than being struck — each swells and recedes on its own slow, independent cycle
  // so the resonance breathes without ever fully repeating or falling silent. This
  // is a hum, not a bell: there's no attack transient, and no noise floor either —
  // it's a pure tonal layer that stays out of the way of an independent noise bed.
  private val templeRatios = doubleArrayOf(1.0, 2.76, 3.76, 5.4)
  private val templeWeights = doubleArrayOf(1.0, 0.42, 0.24, 0.12)
  private val templeSwellPeriods = doubleArrayOf(23.0, 17.0, 29.0, 13.0)
  private val templeSwellPhases = doubleArrayOf(0.0, 1.7, 3.1, 4.6)

  private fun nextTemple(elapsedSeconds: Double, intensity: Double): StereoSample {
    var body = 0.0
    val tau = Math.PI * 2
    for (index in 0 until 4) {
      val swell = 0.55 + 0.45 * sin(elapsedSeconds * tau / templeSwellPeriods[index] + templeSwellPhases[index])
      val ampTarget = templeWeights[index] * (0.35 + intensity * 0.65) * swell
      // A slow ~2.5s glide keeps amplitude changes inaudible as movement rather
      // than as a discrete event, matching the "hum" rather than "ding" feel.
      templeAmps[index] += (ampTarget - templeAmps[index]) / max(1.0, sampleRate * 2.5)
      body += sin(templePhases[index]) * templeAmps[index]
      templePhases[index] = (templePhases[index] + tau * templeFreqs[index] / sampleRate) % tau
    }
    body *= 0.5
    return templeSample.set(body, body)
  }

  /** A quiet stone chamber: modal body, filtered air, and long asymmetric reflections. */
  private fun nextTempleSpace(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double): StereoSample {
    val tau = Math.PI * 2
    var body = 0.0
    for (index in 0 until 3) {
      val breathe = 0.52 + 0.48 * sin(elapsedSeconds * tau / (31.0 + index * 13.0) + index * 1.9)
      body += sin(templeSpacePhases[index]) * templeSpaceWeights[index] * breathe
      templeSpacePhases[index] = (templeSpacePhases[index] + tau * templeSpaceFreqs[index] / sampleRate) % tau
    }
    val leftWhite = nextTempleSpaceWhite()
    val rightWhite = nextTempleSpaceWhite()
    val airRate = 0.004 + intensity * 0.006
    templeSpaceAirLeft += (leftWhite - templeSpaceAirLeft) * airRate
    templeSpaceAirRight += (rightWhite - templeSpaceAirRight) * airRate

    // A slowly opening noise band suggests shared breath without becoming a
    // literal close-miked inhale. It lives mostly in the chamber reflections.
    templeSpaceBreathLowLeft += (leftWhite - templeSpaceBreathLowLeft) * 0.0035
    templeSpaceBreathLowRight += (rightWhite - templeSpaceBreathLowRight) * 0.0035
    templeSpaceBreathMidLeft += (leftWhite - templeSpaceBreathMidLeft) * 0.028
    templeSpaceBreathMidRight += (rightWhite - templeSpaceBreathMidRight) * 0.028
    val breathCycle = 0.5 - 0.5 * cos(elapsedSeconds * tau / 12.7)
    val breathEnvelope = breathCycle * breathCycle * (0.32 + intensity * 0.28)
    val breathLeft = (templeSpaceBreathMidLeft - templeSpaceBreathLowLeft) * breathEnvelope
    val breathRight = (templeSpaceBreathMidRight - templeSpaceBreathLowRight) * breathEnvelope

    // The chant (three imperfect virtual voices, once every 31 s, each appearance its own gesture) lives in
    // AumChant. The room places its dry voice and echo, and sends a far-off chant to the reverb alone.
    // In the Sanctum the periodic Aum is off: the chorus holds the hall, and the journey calls each Aum by hand.
    val sanctum = sanctumEnvelope
    val aumPresence = if (sanctum > 0.0001) max(presence, SANCTUM_AUM_MIN_PRESENCE) else presence
    aumChant.render(sampleRate, elapsedSeconds, intensity, aumPresence, density, variety, scriptedOnly = sanctum > 0.0001)
    val chantScale = 1.0 - sanctum * (1.0 - SANCTUM_AUM_LEVEL)
    var chorusLeft = 0.0
    var chorusRight = 0.0
    var chorusFarWet = 0.0
    if (sanctum > 0.0001) {
      sanctumChorus.render(sampleRate, elapsedSeconds, intensity, presence)
      chorusLeft = sanctumChorus.voiceLeft * sanctum
      chorusRight = sanctumChorus.voiceRight * sanctum
      chorusFarWet = sanctumChorus.farWet * sanctum
    }
    val drop = nextTempleSpaceDrop(intensity, worldSalience)
    val dropEchoSize = templeSpaceDropEcho.size
    val dropEchoLeftA = templeSpaceDropEcho[(templeSpaceDropEchoIndex - (sampleRate * 0.27).toInt().coerceIn(1, dropEchoSize - 1) + dropEchoSize) % dropEchoSize]
    val dropEchoRightA = templeSpaceDropEcho[(templeSpaceDropEchoIndex - (sampleRate * 0.41).toInt().coerceIn(1, dropEchoSize - 1) + dropEchoSize) % dropEchoSize]
    val dropEchoTail = templeSpaceDropEcho[(templeSpaceDropEchoIndex - (sampleRate * 0.63).toInt().coerceIn(1, dropEchoSize - 1) + dropEchoSize) % dropEchoSize]
    templeSpaceDropEcho[templeSpaceDropEchoIndex] = (drop.first + drop.second) * 0.42 + (dropEchoLeftA + dropEchoRightA) * 0.14
    templeSpaceDropEchoIndex = (templeSpaceDropEchoIndex + 1) % dropEchoSize
    val dropEchoLeft = dropEchoLeftA * 0.48 + dropEchoTail * 0.18
    val dropEchoRight = dropEchoRightA * 0.44 + dropEchoTail * 0.20
    templeAccents.render(sampleRate, intensity, elapsedSeconds, worldSalience)
    // In the Sanctum the steps come only where the journey calls them.
    templeFootsteps.render(sampleRate, elapsedSeconds, worldSalience, scriptedOnly = sanctum > 0.0001)
    // The room reflects everything in the space at full strength except the footsteps, which send in at
    // TEMPLE_FOOTSTEPS_ROOM_SEND: enough reflection to place the distant walker in the stone space without
    // giving the short scuffs the chant's full, lingering tail.
    // In the Sanctum the hall's own modal tones, water drops and random chimes and bowls are gone (the drone is the only
    // pitched sound, and the Bell is the only one introduced), and its air and breath are a faint stone hush. The
    // chorus keeps its own tail and joins the output directly, so the room does not reverberate it a second time.
    val hallScale = 1.0 - sanctum
    val airScale = 1.0 - sanctum * (1.0 - SANCTUM_AIR_LEVEL)
    val otherLeft = body * hallScale + templeSpaceAirLeft * (0.22 + intensity * 0.12) * airScale + breathLeft * 0.7 * airScale + (aumChant.voiceLeft + aumChant.echoLeft) * chantScale + (drop.first + dropEchoLeft + templeAccents.left) * hallScale
    val otherRight = body * hallScale + templeSpaceAirRight * (0.22 + intensity * 0.12) * airScale + breathRight * 0.7 * airScale + (aumChant.voiceRight + aumChant.echoRight) * chantScale + (drop.second + dropEchoRight + templeAccents.right) * hallScale
    // The Sanctum's footsteps sit a few dB lower than the Temple's.
    val stepsScale = 1.0 - sanctum * (1.0 - SANCTUM_FOOTSTEPS_LEVEL)
    val stepsLeft = templeFootsteps.left * stepsScale
    val stepsRight = templeFootsteps.right * stepsScale
    val dryLeft = otherLeft + stepsLeft
    val dryRight = otherRight + stepsRight
    val size = templeSpaceDelay.size
    val tap71 = templeSpaceDelay[(templeSpaceDelayIndex - (sampleRate * 0.071).toInt().coerceIn(1, size - 1) + size) % size]
    val tap89 = templeSpaceDelay[(templeSpaceDelayIndex - (sampleRate * 0.089).toInt().coerceIn(1, size - 1) + size) % size]
    val tap113 = templeSpaceDelay[(templeSpaceDelayIndex - (sampleRate * 0.113).toInt().coerceIn(1, size - 1) + size) % size]
    val tap137 = templeSpaceDelay[(templeSpaceDelayIndex - (sampleRate * 0.137).toInt().coerceIn(1, size - 1) + size) % size]
    val wetLeft = tap71 * 0.58 + tap137 * 0.34
    val wetRight = tap89 * 0.56 + tap113 * 0.36
    val footstepsRoomFeed = (stepsLeft + stepsRight) * TEMPLE_FOOTSTEPS_ROOM_SEND * (1.0 - sanctum * (1.0 - SANCTUM_FOOTSTEPS_ROOM_RATIO))
    templeSpaceDelay[templeSpaceDelayIndex] = (otherLeft + otherRight) * 0.5 + footstepsRoomFeed * 0.5 + (wetLeft + wetRight) * 0.45 + aumChant.farWet * chantScale + chorusFarWet
    templeSpaceDelayIndex = (templeSpaceDelayIndex + 1) % size
    return templeSpaceSample.set(dryLeft * 0.42 + wetLeft * 0.62 + chorusLeft, dryRight * 0.42 + wetRight * 0.62 + chorusRight)
  }

  private fun nextTempleSpaceWhite(): Double {
    templeSpaceRandom = templeSpaceRandom xor (templeSpaceRandom shl 13)
    templeSpaceRandom = templeSpaceRandom xor (templeSpaceRandom ushr 7)
    templeSpaceRandom = templeSpaceRandom xor (templeSpaceRandom shl 17)
    return (templeSpaceRandom and 0x00ff_ffffL).toDouble() / 0x007f_ffffL.toDouble() - 1
  }

  private fun nextTempleSpaceDrop(intensity: Double, salience: WorldSalienceScheduler): StereoSample {
    if (templeSpaceDropFramesRemaining <= 0.0) {
      templeSpaceNextDropFrames -= 1.0
      if (templeSpaceNextDropFrames <= 0.0 && salience.reserve(salience = 0.2, durationSeconds = 0.25, recoverySeconds = 1.2)) {
        templeSpaceDropDurationFrames = sampleRate * (0.13 + Math.abs(nextTempleSpaceWhite()) * 0.11)
        templeSpaceDropFramesRemaining = templeSpaceDropDurationFrames
        templeSpaceDropAgeFrames = 0.0
        templeSpaceDropPhase = 0.0
        templeSpaceDropFrequency = 820.0 + Math.abs(nextTempleSpaceWhite()) * 1_050.0
        templeSpaceDropAmplitude = 0.02 + Math.abs(nextTempleSpaceWhite()) * 0.02
        templeSpaceDropPan = clamp(nextTempleSpaceWhite() * 0.72, -0.72, 0.72)
        val pair = nextTempleSpaceWhite() > 0.78
        val gapSeconds = if (pair) 0.32 + Math.abs(nextTempleSpaceWhite()) * 0.28
          else (6.5 - intensity * 2.2) + Math.abs(nextTempleSpaceWhite()) * 8.0
        templeSpaceNextDropFrames = sampleRate * gapSeconds
      }
    }
    if (templeSpaceDropFramesRemaining <= 0.0 || templeSpaceDropDurationFrames <= 0.0) return silentStereo
    val progress = templeSpaceDropAgeFrames / templeSpaceDropDurationFrames
    val attackProgress = clamp(templeSpaceDropAgeFrames / max(1.0, sampleRate * 0.008), 0.0, 1.0)
    val attack = 0.5 - 0.5 * cos(Math.PI * attackProgress)
    val decay = (1.0 - progress) * (1.0 - progress) * (1.0 - progress)
    val frequency = templeSpaceDropFrequency * (1.0 - progress * 0.48)
    val tone = (sin(templeSpaceDropPhase) + sin(templeSpaceDropPhase * 2.0) * 0.24) * attack * decay * templeSpaceDropAmplitude
    templeSpaceDropPhase = (templeSpaceDropPhase + Math.PI * 2 * frequency / sampleRate) % (Math.PI * 2)
    templeSpaceDropAgeFrames += 1.0
    templeSpaceDropFramesRemaining -= 1.0
    val left = tone * (1.0 - templeSpaceDropPan) * 0.56
    val right = tone * (1.0 + templeSpaceDropPan) * 0.56
    return templeSpaceSample.set(left, right)
  }

  private fun nextTempleWhite(): Double {
    templeRandom = templeRandom xor (templeRandom shl 13)
    templeRandom = templeRandom xor (templeRandom ushr 7)
    templeRandom = templeRandom xor (templeRandom shl 17)
    return (templeRandom and 0x00ff_ffffL).toDouble() / 0x007f_ffffL.toDouble() - 1
  }

  private fun nextWhite(): Double {
    random = random xor (random shl 13)
    random = random xor (random ushr 7)
    random = random xor (random shl 17)
    return (random and 0x00ff_ffffL).toDouble() / 0x007f_ffffL.toDouble() - 1
  }

  private fun normalizedParameters(raw: AudioConfigRecord, sleepEndMs: Double?): AudioParameters {
    val noiseColor = raw.noiseColor.takeIf { it == "white" || it == "pink" || it == "brown" || it == "grey" }
    val spatialMode = raw.spatialMode.takeIf {
      it == "still" || it == "drift" || it == "pendulum" || it == "swoosh" || it == "rain" || it == "orbit" || it == "vortex" || it == "overhead" || it == "channelTest"
    } ?: "still"
    val spatialTarget = raw.spatialTarget.takeIf { it == "noise" || it == "tone" || it == "both" } ?: "noise"
    return AudioParameters(
      carrierHz = clamp(raw.carrierHz, 20.0, 2_000.0),
      binauralCarrierHz = clamp(raw.binauralCarrierHz, 100.0, 500.0),
      deltaHz = clamp(raw.binauralDeltaHz, 0.5, 40.0),
      toneGain = clamp(raw.toneGain, 0.0, 1.0),
      harmonicWarmth = clamp(raw.harmonicWarmth, 0.0, 1.0),
      binauralGain = clamp(raw.binauralGain, 0.0, 1.0),
      noiseColor = noiseColor,
      noiseGain = clamp(raw.noiseGain, 0.0, 1.0),
      environment = if (raw.environment == "cave") "cosmic" else raw.environment.takeIf { it == "ocean" || it == "wind" || it == "fire" || it == "cosmic" || it == "forest" || it == "temple" || it == "abyssal" || it == "sanctum" || it == "mirror" } ?: "none",
      environmentGain = clamp(raw.environmentGain, 0.0, 1.0),
      environmentIntensity = clamp(raw.environmentIntensity, 0.0, 1.0),
      thresholdShift = clamp(raw.thresholdShift, 0.0, 1.0),
      harmonicTranslation = clamp(raw.harmonicTranslation, 0.0, 1.0),
      templeGain = clamp(raw.templeGain, 0.0, 1.0),
      templeIntensity = clamp(raw.templeIntensity, 0.0, 1.0),
      masterGain = clamp(raw.masterGain, 0.0, 1.0),
      rampSeconds = clamp(raw.rampMs, 20.0, 5_000.0) / 1_000.0,
      spatialMode = spatialMode,
      spatialTarget = spatialTarget,
      spatialDepth = clamp(raw.spatialDepth, 0.0, 0.8),
      spatialRate = clamp(raw.spatialRate, 0.1, 3.0),
      identityPresence = clamp(raw.identityPresence, 0.0, 12.0),
      identityDensity = clamp(raw.identityDensity, 0.2, 1.0),
      identityVariety = clamp(raw.identityVariety, 0.0, 1.0),
      noiseHighCutHz = clamp(raw.noiseHighCutHz, 300.0, 20_000.0),
      noiseWidth = clamp(raw.noiseWidth, 0.0, 1.0),
      noiseDriftDb = clamp(raw.noiseDriftDb, 0.0, 8.0),
      noiseDriftSeconds = clamp(raw.noiseDriftSeconds, 3.0, 40.0),
      binauralBreathDb = clamp(raw.binauralBreathDb, 0.0, 20.0),
      binauralBreathInSeconds = clamp(raw.binauralBreathInSeconds, 1.0, 12.0),
      binauralBreathOutSeconds = clamp(raw.binauralBreathOutSeconds, 2.0, 20.0),
      binauralBreathVariation = clamp(raw.binauralBreathVariation, 0.0, 0.4),
      binauralStack = clamp(raw.binauralStack, 0.0, 1.0),
      binauralArrivalCarrierHz = if (raw.binauralArrivalCarrierHz <= 0.0) 0.0 else clamp(raw.binauralArrivalCarrierHz, 100.0, 500.0),
      binauralArrivalDeltaHz = clamp(raw.binauralArrivalDeltaHz, 0.0, 40.0),
      binauralArrivalMix = clamp(raw.binauralArrivalMix, 0.0, 1.0),
      mirrorGlassLow = clamp(raw.mirrorGlassLow, 0.0, 1.0),
      mirrorGlassHigh = clamp(raw.mirrorGlassHigh, 0.0, 1.0),
      mirrorChord = clamp(raw.mirrorChord, 0.0, 1.0),
      mirrorAir = clamp(raw.mirrorAir, 0.0, 1.0),
      mirrorSpace = clamp(raw.mirrorSpace, 0.0, 1.0),
      worldSpace = clamp(raw.worldSpace, 0.0, 1.0),
      mirrorAnchor = clamp(raw.mirrorAnchor, 0.0, 1.0),
      mirrorAnchorMinS = clamp(raw.mirrorAnchorMinS, 0.0, 7200.0),
      mirrorAnchorMaxS = clamp(raw.mirrorAnchorMaxS, 0.0, 7200.0),
      sleepEndMs = sleepEndMs,
    )
  }

  private fun timelineParameters(timeline: AudioTimelineState, rawElapsedMs: Double, base: AudioParameters, output: AudioParameters): AudioParameters {
    val last = timeline.stages.lastOrNull() ?: return base
    if (timeline.totalDurationMs <= 0) return base
    val elapsedMs = if (timeline.loop) rawElapsedMs % timeline.totalDurationMs else min(rawElapsedMs, timeline.totalDurationMs)
    var cursor = 0.0
    var index = 0
    while (index < timeline.stages.size) {
      val stage = timeline.stages[index]
      val end = cursor + stage.durationMs
      if (elapsedMs < end) {
        val previous = if (index > 0) timeline.stages[index - 1].parameters else (if (timeline.loop) last.parameters else base)
        val localMs = max(0.0, elapsedMs - cursor)
        renderedTimelineStageIndex = index
        renderedTimelineStageLocalMs = localMs
        val progress = if (stage.transitionMs > 0) min(1.0, localMs / stage.transitionMs) else 1.0
        val result = interpolate(previous, stage.parameters, progress, output)
        result.sleepEndMs = base.sleepEndMs
        return result
      }
      cursor = end
      index++
    }
    val result = output
    renderedTimelineStageIndex = max(0, timeline.stages.lastIndex)
    renderedTimelineStageLocalMs = last.durationMs
    result.setFrom(last.parameters)
    result.sleepEndMs = base.sleepEndMs
    return result
  }

  private fun timelineThresholdState(timeline: AudioTimelineState, target: AudioParameters): ThresholdState {
    val index = renderedTimelineStageIndex.coerceIn(0, timeline.stages.lastIndex)
    val stage = timeline.stages[index]
    val previousShift = if (index > 0) timeline.stages[index - 1].parameters.thresholdShift else 0.0
    val beginsShift = stage.parameters.thresholdShift > 0.0001 && previousShift <= 0.0001
    if (!beginsShift) return thresholdState.set(target.thresholdShift, 0.0)
    val progress = smoothStep(renderedTimelineStageLocalMs / max(1.0, stage.durationMs))
    val edgeIn = smoothStep(progress / 0.08)
    val edgeOut = smoothStep((1.0 - progress) / 0.08)
    return thresholdState.set(progress * stage.parameters.thresholdShift, min(edgeIn, edgeOut))
  }

  private fun nextThresholdShepard(progress: Double, motion: Double): Double {
    if (motion <= 0.0001) return 0.0
    var sum = 0.0
    val octaveSpan = thresholdShepardPhases.size.toDouble()
    val descendingScale = 1.0 / (1.0 + progress)
    for (index in thresholdShepardPhases.indices) {
      var position = index.toDouble() - progress
      while (position < 0.0) position += octaveSpan
      while (position >= octaveSpan) position -= octaveSpan
      val octaveMultiplier = if (index == 0 && progress > 0.0) 16.0 else (1 shl index).toDouble()
      val frequency = 45.0 * octaveMultiplier * descendingScale
      val edge = sin(Math.PI * position / octaveSpan).let { it * it }
      sum += sin(thresholdShepardPhases[index]) * edge
      thresholdShepardPhases[index] = (thresholdShepardPhases[index] + Math.PI * 2 * frequency / sampleRate) % (Math.PI * 2)
    }
    return sum * motion / 2.2
  }

  private fun nextHarmonicTranslation(target: AudioParameters): Double {
    val impliedFundamental = when (target.environment) {
      "cosmic" -> 50.0
      "ocean" -> 60.0
      "abyssal" -> 42.0
      else -> return 0.0
    }
    if (target.harmonicTranslation <= 0.0001 || target.environmentGain <= 0.0001) return 0.0
    val first = sin(harmonicTranslationPhases[0]) * 0.58
    val second = sin(harmonicTranslationPhases[1]) * 0.34
    harmonicTranslationPhases[0] = (harmonicTranslationPhases[0] + Math.PI * 2 * impliedFundamental * 2.0 / sampleRate) % (Math.PI * 2)
    harmonicTranslationPhases[1] = (harmonicTranslationPhases[1] + Math.PI * 2 * impliedFundamental * 3.0 / sampleRate) % (Math.PI * 2)
    return (first + second) * target.harmonicTranslation * target.environmentGain * 0.1
  }

  private fun resetThresholdShift() {
    thresholdShepardPhases.fill(0.0)
    harmonicTranslationPhases.fill(0.0)
    thresholdEnvironmentLowLeft = 0.0
    thresholdEnvironmentLowRight = 0.0
    thresholdNoiseLowLeft = 0.0
    thresholdNoiseLowRight = 0.0
    thresholdDelayLeft.fill(0.0)
    thresholdDelayRight.fill(0.0)
    thresholdDelayIndex = 0
    renderedTimelineStageIndex = 0
    renderedTimelineStageLocalMs = 0.0
  }

  private fun interpolate(from: AudioParameters, to: AudioParameters, progress: Double, output: AudioParameters): AudioParameters {
    val t = clamp(progress, 0.0, 1.0)
    fun lerp(start: Double, end: Double) = start + (end - start) * t
    output.carrierHz = lerp(from.carrierHz, to.carrierHz)
    output.binauralCarrierHz = lerp(from.binauralCarrierHz, to.binauralCarrierHz)
    output.deltaHz = lerp(from.deltaHz, to.deltaHz)
    output.toneGain = lerp(from.toneGain, to.toneGain)
    output.harmonicWarmth = lerp(from.harmonicWarmth, to.harmonicWarmth)
    output.binauralGain = lerp(from.binauralGain, to.binauralGain)
    output.noiseColor = if (t < 0.5) from.noiseColor else to.noiseColor
    output.noiseGain = lerp(from.noiseGain, to.noiseGain)
    output.environment = if (t < 0.5) from.environment else to.environment
    output.environmentGain = lerp(from.environmentGain, to.environmentGain)
    output.environmentIntensity = lerp(from.environmentIntensity, to.environmentIntensity)
    output.thresholdShift = lerp(from.thresholdShift, to.thresholdShift)
    output.harmonicTranslation = lerp(from.harmonicTranslation, to.harmonicTranslation)
    output.templeGain = lerp(from.templeGain, to.templeGain)
    output.templeIntensity = lerp(from.templeIntensity, to.templeIntensity)
    output.masterGain = lerp(from.masterGain, to.masterGain)
    output.rampSeconds = lerp(from.rampSeconds, to.rampSeconds)
    output.spatialMode = if (t < 0.5) from.spatialMode else to.spatialMode
    output.spatialTarget = if (t < 0.5) from.spatialTarget else to.spatialTarget
    output.spatialDepth = lerp(from.spatialDepth, to.spatialDepth)
    output.spatialRate = lerp(from.spatialRate, to.spatialRate)
    output.identityPresence = lerp(from.identityPresence, to.identityPresence)
    output.identityDensity = lerp(from.identityDensity, to.identityDensity)
    output.identityVariety = lerp(from.identityVariety, to.identityVariety)
    output.noiseHighCutHz = lerp(from.noiseHighCutHz, to.noiseHighCutHz)
    output.noiseWidth = lerp(from.noiseWidth, to.noiseWidth)
    output.noiseDriftDb = lerp(from.noiseDriftDb, to.noiseDriftDb)
    output.noiseDriftSeconds = lerp(from.noiseDriftSeconds, to.noiseDriftSeconds)
    output.binauralBreathDb = lerp(from.binauralBreathDb, to.binauralBreathDb)
    output.binauralBreathInSeconds = lerp(from.binauralBreathInSeconds, to.binauralBreathInSeconds)
    output.binauralBreathOutSeconds = lerp(from.binauralBreathOutSeconds, to.binauralBreathOutSeconds)
    output.binauralBreathVariation = lerp(from.binauralBreathVariation, to.binauralBreathVariation)
    output.binauralStack = lerp(from.binauralStack, to.binauralStack)
    output.binauralArrivalMix = lerp(from.binauralArrivalMix, to.binauralArrivalMix)
    output.mirrorGlassLow = lerp(from.mirrorGlassLow, to.mirrorGlassLow)
    output.mirrorGlassHigh = lerp(from.mirrorGlassHigh, to.mirrorGlassHigh)
    output.mirrorChord = lerp(from.mirrorChord, to.mirrorChord)
    output.mirrorAir = lerp(from.mirrorAir, to.mirrorAir)
    output.mirrorSpace = lerp(from.mirrorSpace, to.mirrorSpace)
    output.worldSpace = lerp(from.worldSpace, to.worldSpace)
    output.mirrorAnchor = lerp(from.mirrorAnchor, to.mirrorAnchor)
    // A gap is a setting, not a level: a world that has none takes the other stage's, so a fade never passes through a rapid one.
    output.mirrorAnchorMinS = if (from.mirrorAnchorMinS <= 0.0) to.mirrorAnchorMinS else if (to.mirrorAnchorMinS <= 0.0) from.mirrorAnchorMinS else lerp(from.mirrorAnchorMinS, to.mirrorAnchorMinS)
    output.mirrorAnchorMaxS = if (from.mirrorAnchorMaxS <= 0.0) to.mirrorAnchorMaxS else if (to.mirrorAnchorMaxS <= 0.0) from.mirrorAnchorMaxS else lerp(from.mirrorAnchorMaxS, to.mirrorAnchorMaxS)
    // 0 means "not set": a stage that has no second stack yet takes the next stage's, so the carrier never glides up from 0 Hz.
    output.binauralArrivalCarrierHz = if (from.binauralArrivalCarrierHz <= 0.0) to.binauralArrivalCarrierHz else if (to.binauralArrivalCarrierHz <= 0.0) from.binauralArrivalCarrierHz else lerp(from.binauralArrivalCarrierHz, to.binauralArrivalCarrierHz)
    output.binauralArrivalDeltaHz = if (from.binauralArrivalDeltaHz <= 0.0) to.binauralArrivalDeltaHz else if (to.binauralArrivalDeltaHz <= 0.0) from.binauralArrivalDeltaHz else lerp(from.binauralArrivalDeltaHz, to.binauralArrivalDeltaHz)
    output.sleepEndMs = null
    return output
  }

  private fun softLimit(sample: Double) = tanh(sample * 1.1) / 1.1

  private class SpatialCrossing {
    var pan = 0.0
    var crossing = 0.0
    fun set(pan: Double, crossing: Double): SpatialCrossing {
      this.pan = pan
      this.crossing = crossing
      return this
    }
  }

  private class RecognitionSpaceMix {
    var gain = 1.0
    var width = 1.0
    fun set(gain: Double, width: Double): RecognitionSpaceMix {
      this.gain = gain
      this.width = width
      return this
    }
  }

  private class ThresholdState {
    var depth = 0.0
    var motion = 0.0
    fun set(depth: Double, motion: Double): ThresholdState {
      this.depth = depth
      this.motion = motion
      return this
    }
  }
}
