import AVFoundation
import ExpoModulesCore
import MediaPlayer
import UIKit

struct AudioConfigRecord: Record {
  @Field var carrierHz = 528.0
  @Field var binauralCarrierHz = 200.0
  @Field var binauralDeltaHz = 4.0
  @Field var toneGain = 0.22
  @Field var harmonicWarmth = 0.0
  @Field var binauralGain = 0.0
  @Field var noiseColor: String?
  @Field var noiseGain = 0.0
  @Field var environment = "none"
  @Field var environmentGain = 0.0
  @Field var environmentIntensity = 0.5
  @Field var thresholdShift = 0.0
  @Field var identityPresence = 1.0
  @Field var identityDensity = 1.0
  @Field var identityVariety = 0.0
  @Field var noiseHighCutHz = 20_000.0
  @Field var noiseWidth = 0.0
  @Field var noiseDriftDb = 0.0
  @Field var noiseDriftSeconds = 12.0
  @Field var binauralBreathDb = 0.0
  @Field var binauralBreathInSeconds = 4.0
  @Field var binauralBreathOutSeconds = 8.0
  @Field var binauralBreathVariation = 0.0
  @Field var binauralStack = 0.0
  @Field var binauralArrivalCarrierHz = 0.0
  @Field var binauralArrivalDeltaHz = 0.0
  @Field var binauralArrivalMix = 0.0
  @Field var mirrorGlassLow = 0.0
  @Field var mirrorGlassHigh = 0.0
  @Field var mirrorChord = 0.0
  @Field var mirrorAir = 0.0
  @Field var mirrorAnchor = 0.0
  @Field var mirrorSpace = 0.0
  @Field var worldSpace = 0.0
  @Field var mirrorAnchorMinS = 0.0
  @Field var mirrorAnchorMaxS = 0.0
  @Field var harmonicTranslation = 0.0
  @Field var templeGain = 0.0
  @Field var templeIntensity = 0.5
  @Field var masterGain = 0.8
  @Field var rampMs = 80.0
  @Field var spatialMode = "still"
  @Field var spatialTarget = "noise"
  @Field var spatialDepth = 0.0
  @Field var spatialRate = 0.3
}

struct TimelineStageRecord: Record {
  @Field var id = ""
  @Field var label = ""
  @Field var durationMs = 1_000.0
  @Field var transitionMs = 0.0
  @Field var config = AudioConfigRecord()
  @Field var spatialEvents: [SpatialEventRecord] = []
}

struct SpatialEventRecord: Record {
  @Field var id = ""
  @Field var atMs = 0.0
  @Field var type = "swoosh"
  @Field var direction = "right"
  @Field var durationMs = 1_200.0
  @Field var depth = 0.8
  @Field var recognitionSpace = false
  @Field var signalGainScale = 1.0
  @Field var recoverySeconds = 30.0
  @Field var cueFadeInMs = 0.0
  @Field var clipId = ""
  @Field var pitchHz = 0.0
}

struct VoiceClipRecord: Record {
  @Field var id = ""
  @Field var uri = ""
  @Field var gain = 1.0
}

struct AudioTimelineRecord: Record {
  @Field var id = ""
  @Field var title = ""
  @Field var seed = 1.0
  @Field var loop = false
  @Field var fadeInMs = 0.0
  @Field var totalDurationMs = 0.0
  @Field var stages: [TimelineStageRecord] = []
}

public final class InnerAudioModule: Module {
  private let engine = ProceduralAudioEngine()

  public func definition() -> ModuleDefinition {
    Name("InnerAudio")
    Function("isAvailable") { true }
    AsyncFunction("configure") { (config: AudioConfigRecord) in self.engine.configure(config) }
    AsyncFunction("setTimeline") { (timeline: AudioTimelineRecord?) in self.engine.setTimeline(timeline) }
    AsyncFunction("seekTimeline") { (positionMs: Double) in self.engine.seekTimeline(positionMs) }
    AsyncFunction("setNowPlaying") { (title: String) in self.engine.setNowPlaying(title) }
    AsyncFunction("setSleepTimer") { (endAtMs: Double?) in self.engine.setSleepTimer(endAtMs) }
    AsyncFunction("setCheckpointSessionId") { (sessionId: String?) in self.engine.setCheckpointSessionId(sessionId) }
    Function("getCheckpoint") { try self.engine.readCheckpoints().last }
    Function("getCheckpoints") { try self.engine.readCheckpoints() }
    AsyncFunction("clearCheckpoint") { (sessionId: String?) in try self.engine.clearCheckpoint(sessionId) }
    Function("getLastTimerCompletionAtMs") { self.engine.getLastTimerCompletionAtMs() }
    Function("getPlaybackState") { self.engine.getPlaybackState() }
    Function("getTimelinePositionMs") { self.engine.getTimelinePositionMs() }
    Function("getEngineDebugState") { self.engine.debugState() }
    Function("drainDiagnosticEvents") { self.engine.drainDiagnosticEvents() }
    AsyncFunction("setRecognitionSignal") { (signalId: String?, uri: String?, gain: Double?) in try self.engine.setRecognitionSignal(signalId, uri, gain ?? 1) }
    AsyncFunction("setVoiceClips") { (clips: [VoiceClipRecord]) in self.engine.setVoiceClips(clips) }
    AsyncFunction("triggerCue") { (fadeInMs: Double?) in self.engine.triggerCue(fadeInMs: fadeInMs ?? 0) }
    AsyncFunction("play") { try self.engine.play() }
    AsyncFunction("pause") { self.engine.pause() }
    AsyncFunction("stop") { self.engine.stop() }
    OnDestroy { self.engine.stop(reason: "module_destroyed") }
  }
}

private struct Parameters {
  var carrierHz = 528.0
  var binauralCarrierHz = 200.0
  var deltaHz = 4.0
  var toneGain = 0.22
  var harmonicWarmth = 0.0
  var binauralGain = 0.0
  var noiseColor: String?
  var noiseGain = 0.0
  var environment = "none"
  var environmentGain = 0.0
  var environmentIntensity = 0.5
  var thresholdShift = 0.0
  /// Level of a world's signature sounds (Aum, whale call, Cosmic voice) without touching its bed. 1 = unchanged.
  var identityPresence = 1.0
  /// How often those signature sounds appear, 1 = as designed, lower = sparser.
  var identityDensity = 1.0
  /// How much each appearance of an identity sound differs from the last: 0 = identical every time, 1 = fullest.
  var identityVariety = 0.0
  /// Rolls the noise bed off above this frequency. 20 kHz leaves it untouched.
  var noiseHighCutHz = 20_000.0
  /// How different the noise is in the two ears (0 = the same noise in both, 1 = independent noise in each).
  var noiseWidth = 0.0
  /// How far each ear's bed swells either side of its average, in dB, on its own irregular schedule. 0 = still.
  var noiseDriftDb = 0.0
  var noiseDriftSeconds = 12.0
  /// How far the binaural layer's level falls from the top of a slow breath to the bottom of it, in dB. 0 = it holds still.
  var binauralBreathDb = 0.0
  var binauralBreathInSeconds = 4.0
  var binauralBreathOutSeconds = 8.0
  var binauralBreathVariation = 0.0
  /// 0 = the single binaural pair; 1 = a stack of three (4:5:6). See BinauralStack.
  var binauralStack = 0.0
  /// A second stack that fades in as the first fades out: its carrier (0 = none), its beat (0 = the first's) and the crossfade.
  var binauralArrivalCarrierHz = 0.0
  var binauralArrivalDeltaHz = 0.0
  var binauralArrivalMix = 0.0
  /// The Mirror world's bright layer, each 0 to 1: the low and high glass, the arrival chord and the arrival air. See MirrorGlass.
  var mirrorGlassLow = 0.0
  var mirrorGlassHigh = 0.0
  var mirrorChord = 0.0
  var mirrorAir = 0.0
  var mirrorAnchor = 0.0
  var mirrorSpace = 0.0
  var worldSpace = 0.0
  var mirrorAnchorMinS = 0.0
  var mirrorAnchorMaxS = 0.0
  var harmonicTranslation = 0.0
  var templeGain = 0.0
  var templeIntensity = 0.5
  var masterGain = 0.8
  var rampSeconds = 0.08
  var spatialMode = "still"
  var spatialTarget = "noise"
  var spatialDepth = 0.0
  var spatialRate = 0.3
  var sleepEndMs: Double?
}

private struct TimelineStage {
  let id: String
  let durationMs: Double
  let transitionMs: Double
  let parameters: Parameters
  let spatialEvents: [SpatialEvent]
  let cueEvents: [CueEvent]
  let voiceEvents: [VoiceEvent]
  let footstepsEvents: [FootstepsEvent]
  let aumEvents: [AumEvent]
  let walkEvents: [WalkEvent]
}

private struct VoiceEvent {
  let atMs: Double
  let clipId: String
}

/// One appearance of the Aum the journey calls at this point in a stage.
private struct AumEvent {
  let atMs: Double
  let kind: Int
}

/// One walk through the Mirror's glass the journey calls at this point in a stage.
private struct WalkEvent {
  let atMs: Double
  let shape: Int
  let pitchHz: Double
  let gainScale: Double
  let swellSeconds: Double
}

/// A passage of footsteps the journey calls at this point in a stage.
private struct FootstepsEvent {
  let atMs: Double
  let approach: Bool
}

private struct VoiceClip {
  let samples: [Float]
  let sampleRate: Double
  let gain: Double
}

private struct CueEvent {
  let id: String
  let atMs: Double
  let recognitionSpace: Bool
  let signalGainScale: Double
  let recoverySeconds: Double
  /// Raised-cosine fade-in over the start of the signal; 0 leaves the signal's own attack untouched.
  let cueFadeInMs: Double
}

private struct SpatialEvent {
  let atMs: Double
  let durationMs: Double
  let direction: String
  let depth: Double
}

private struct RainPocket {
  var pan = 0.0
  var targetPan = 0.0
  var level = 0.0
  var targetLevel = 0.0
  var framesRemaining = 0.0
  var filter = 0.0
  var previousFilter = 0.0
  var random: UInt64
}

// A short feedback comb filter -- one tap of a Schroeder-style reverb tank.
private final class CombFilter {
  private var buffer: [Double]
  private var index = 0
  private let feedback: Double
  init(delaySamples: Int, feedback: Double) {
    buffer = [Double](repeating: 0, count: max(1, delaySamples))
    self.feedback = feedback
  }
  func process(_ x: Double) -> Double {
    let y = buffer[index]
    buffer[index] = x + y * feedback
    index = (index + 1) % buffer.count
    return y
  }
}

private final class AllpassFilter {
  private var buffer: [Double]
  private var index = 0
  private let gain: Double
  init(delaySamples: Int, gain: Double = 0.7) {
    buffer = [Double](repeating: 0, count: max(1, delaySamples))
    self.gain = gain
  }
  func process(_ x: Double) -> Double {
    let buffered = buffer[index]
    let y = -gain * x + buffered
    buffer[index] = x + buffered * gain
    index = (index + 1) % buffer.count
    return y
  }
}

private struct AudioTimeline {
  let seed: UInt64
  let loop: Bool
  let fadeInMs: Double
  let totalDurationMs: Double
  let stages: [TimelineStage]
}

final class WorldSalienceScheduler {
  private var rate = 48_000.0
  private var frame: UInt64 = 0
  private var reservedUntil: UInt64 = 0
  private var clearUntil: UInt64 = 0
  private var suppressed = false

  func reset(sampleRate: Double) {
    rate = sampleRate
    frame = 0
    reservedUntil = 0
    clearUntil = 0
    suppressed = false
  }

  func beginFrame(suppressRareEvents: Bool) {
    if suppressed && !suppressRareEvents {
      clearUntil = max(clearUntil, frame + UInt64(rate * 2))
    }
    suppressed = suppressRareEvents
  }

  /// True around a recognition cue and for two seconds after it: a world holds its own rare events until then.
  func isSuppressed() -> Bool { suppressed || frame < clearUntil }

  func reserve(salience: Double, durationSeconds: Double, recoverySeconds: Double) -> Bool {
    guard !suppressed, frame >= reservedUntil, frame >= clearUntil else { return false }
    reservedUntil = frame + UInt64(rate * durationSeconds)
    let recoveryScale = 0.75 + min(1, max(0, salience)) * 0.5
    clearUntil = reservedUntil + UInt64(rate * recoverySeconds * recoveryScale)
    return true
  }

  func advanceFrame() { frame &+= 1 }
}

final class ProceduralAudioEngine: NSObject {
  private enum PauseReason { case user, routeLoss, interruption }
  private var engine = AVAudioEngine()
  private let lock = NSLock()
  private var parameters = Parameters()
  private var timeline: AudioTimeline?
  private var timelineElapsedFrames = 0.0
  private var timelineGeneration: UInt64 = 0
  private var renderedTimelineGeneration: UInt64 = .max
  private var source: AVAudioSourceNode?
  private var sampleRate = 48_000.0
  // carrier, binaural L/R, carrier harmonics, speaker carrier + pulse envelope
  private var phases = [Double](repeating: 0, count: 7)
  private var gains = [Double](repeating: 0, count: 4)
  private var thresholdShepardPhases = [Double](repeating: 0, count: 4)
  private var harmonicTranslationPhases = [Double](repeating: 0, count: 2)
  private var thresholdEnvironmentLowLeft = 0.0
  private var thresholdEnvironmentLowRight = 0.0
  private var thresholdNoiseLowLeft = 0.0
  private var thresholdNoiseLowRight = 0.0
  private var thresholdDelayLeft = [Double](repeating: 0, count: 4_096)
  private var thresholdDelayRight = [Double](repeating: 0, count: 4_096)
  private var thresholdDelayIndex = 0
  private var renderedTimelineStageIndex = 0
  private var renderedTimelineStageLocalMs = 0.0
  private var privateOutputTarget = 0.0
  private var privateOutputMix = 0.0
  private var random: UInt64 = 0x9e3779b97f4a7c15
  private var pink = [Double](repeating: 0, count: 7)
  private var brown = 0.0
  private var greyLow = 0.0
  private var rainPockets = (0..<5).map { RainPocket(random: 0x9e3779b97f4a7c15 &+ UInt64($0 + 1) * 0x100000001b3) }
  private var noiseEnvelope = 0.0
  private var renderedNoiseColor: String?
  private var pendingNoiseColor: String?
  private var isChangingNoiseColor = false
  /// While one noise color blends into another: the color being left, and how far the blend has gone (0 to 1).
  private var fadingFromNoiseColor: String?
  private var noiseCrossfade = 0.0
  private var noiseCutSmoothed = 20_000.0
  private var noiseCutOne = 0.0
  private var noiseCutTwo = 0.0
  private var rainMix = 0.0
  private var oceanEnvelope = 0.0
  private let oceanModel = OceanModel()
  private let oceanGulls = OceanGulls()
  private var abyssalEnvelope = 0.0
  private let abyssalModel = AbyssalModel()
  private var windEnvelope = 0.0
  private var windRandom: UInt64 = 0x9e3779b97f4a7c15 ^ 0x7f4a7c15
  private var windBody = 0.0
  private var windAirLeft = 0.0
  private var windAirRight = 0.0
  private var fireEnvelope = 0.0
  private let fireModel = FireModel()
  private let bedSide = BedSideNoise()
  private let bedDrift = BedDrift()
  private let binauralBreath = BinauralBreath()
  private let binauralStack = BinauralStack()
  private let mirrorGlass = MirrorGlass()
  private let mirrorRoom = MirrorRoom()
  private let worldSpace = WorldSpace()
  private let mirrorWalk = MirrorWalk()
  private let mirrorAnchor = MirrorAnchor()
  private var cosmicEnvelope = 0.0
  private let cosmicModel = CosmicModel()
  private let worldSalience = WorldSalienceScheduler()
  private var forestEnvelope = 0.0
  private let forestModel = ForestModel()
  private let cricketModel = CricketModel()
  private var forestRandom: UInt64 = 0x9e3779b97f4a7c15 ^ 0xc2b2ae35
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
  private let aumChant = AumChant()
  private let sanctumChorus = SanctumChorus()
  private var templeSpaceRandom: UInt64 = 0x9e3779b97f4a7c15 ^ 0x6a09e667
  private var templeSpaceAirLeft = 0.0
  private var templeSpaceAirRight = 0.0
  private var templeSpaceBreathLowLeft = 0.0
  private var templeSpaceBreathLowRight = 0.0
  private var templeSpaceBreathMidLeft = 0.0
  private var templeSpaceBreathMidRight = 0.0
  private var templeSpacePhases = [Double](repeating: 0, count: 3)
  private static let templeSpaceFreqs = [73.42, 110.0, 164.81]
  private static let templeSpaceWeights = [0.46, 0.25, 0.13]
  private var templeSpaceDropFramesRemaining = 0.0
  private var templeSpaceDropAgeFrames = 0.0
  private var templeSpaceDropDurationFrames = 0.0
  private var templeSpaceDropPhase = 0.0
  private var templeSpaceDropFrequency = 0.0
  private var templeSpaceDropAmplitude = 0.0
  private var templeSpaceDropPan = 0.0
  private var templeSpaceNextDropFrames = 0.0
  private var templeSpaceDropEcho = [Double](repeating: 0, count: 48_000)
  private var templeSpaceDropEchoIndex = 0
  private var templeSpaceDelay = [Double](repeating: 0, count: 48_000)
  private let templeAccents = TempleAccents()
  private let templeFootsteps = TempleFootsteps()
  private var templeSpaceDelayIndex = 0
  private var templeEnvelope = 0.0
  private var templeRandom: UInt64 = 0x9e3779b97f4a7c15 ^ 0x9c2f5a31
  private var templePhases = [Double](repeating: 0, count: 4)
  private var templeAmps = [Double](repeating: 0, count: 4)
  private var templeFreqs = [Double](repeating: 0, count: 4)
  private var cuePending = false
  private var cuePendingFadeInMs = 0.0
  private var cueTimelineThresholdMs = -1.0
  private var voiceBank: [String: VoiceClip] = [:]
  private var voiceTimelineThresholdMs = -1.0
  private var footstepsTimelineThresholdMs = -1.0
  private var aumTimelineThresholdMs = -1.0
  private var walkTimelineThresholdMs = -1.0
  private var voiceActive = false
  private var voiceSamples: [Float] = []
  private var voiceRate = 0.0
  private var voiceGain = 1.0
  private var voiceElapsedFrames = 0.0
  private var voiceTotalFrames = 0.0
  private var voiceBedGain = 1.0
  // After a resume from any pause, a due recognition cue waits for this window to end
  // (the sleeper may just have been woken); never longer than the cap past its schedule.
  // Mirrors the Kotlin engine's CUE_SETTLE_MS / CUE_MAX_HOLD_MS. `cueDisturbed` and
  // `cueSettlePending` are written under `lock`; the hold itself is render-thread only.
  private static let cueSettleMs = 90_000.0
  private static let cueMaxHoldMs = 300_000.0
  private static let cueLateMs = 1_000.0
  private var cueDisturbed = false
  private var cueSettlePending = false
  private var cueHoldUntilMs = -1.0
  private var heldCueId: String?
  private var cueActive = false
  private var cueElapsedFrames = 0.0
  private var cueTotalFrames = 0.0
  private var cueLeftCombs: [CombFilter] = []
  private var cueRightCombs: [CombFilter] = []
  private var cueLeftAllpasses: [AllpassFilter] = []
  private var cueRightAllpasses: [AllpassFilter] = []
  /// A mono signal duplicates its one channel into both; a stereo signal keeps its own left and right.
  private var recognitionSignalSamplesLeft: [Float] = []
  private var recognitionSignalSamplesRight: [Float] = []
  private var recognitionSignalSampleRate = 0.0
  private var recognitionSignalId: String?
  /// Linear level trim for the selected signal, set from JS (see recognitionSignals.ts).
  private var recognitionSignalGain = 1.0
  private var activeCueSamplesLeft: [Float] = []
  private var activeCueSamplesRight: [Float] = []
  private var activeCueGain = 1.0
  private var activeCueFadeFrames = 0.0
  private var activeCueSampleRate = 0.0
  private var orbitMix = 0.0
  private var orbitNoiseFilter = 0.0
  private var renderedPan = 0.0
  private var renderedSpatialRoom = 1.0
  private var renderedSpatialDistance = 1.0
  private var renderElapsedFrames = 0.0
  private var nowPlayingTitle = "Inner"
  private var desiredPlaying = false
  private var pauseReason: PauseReason?
  private var resumeFadeGeneration = 0
  private var sleepStopScheduled = false
  private var pausedSleepRemainingMs: Double?
  private var lastTimerCompletionAtMs: Double?
  private var remoteTargets: [(MPRemoteCommand, Any)] = []
  private var nowPlayingRefreshTimer: DispatchSourceTimer?
  private var isSystemInterrupted = false
  /// Why the engine last stopped (user, sleep timer, ...). Diagnostics only.
  private var lastStopReason: String?
  /// Frames the render callback has produced since the last stop. Guarded by `lock`.
  private var totalRenderedFrames = 0.0
  private let diagnosticLock = NSLock()
  private var diagnosticEvents: [[String: Any]] = []
  private static let processInstanceId = UUID().uuidString
  private static let checkpointStore = JourneyCheckpointStore(url: FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("inner-journey-checkpoints.json"))
  private var checkpointSessionId: String?
  /// Volume and route are judged only after this much of the journey: people set both while settling in.
  private static let outputEvidenceSettleMs = 900_000.0
  private var volumeSessionId: String?
  private var routeSessionId: String?
  private var routeAtStart = "unknown"
  private var lastSampledRoute = "unknown"
  private var routeChanges = 0
  private var outputVolumeMin: Float = 1
  private var outputVolumeMax: Float = 0
  private var checkpointTimer: DispatchSourceTimer?
  // These bounded ledgers share diagnosticLock, not the render/configuration lock.
  private var firedSignalIds: [String] = []
  private var firedCueIds: Set<String> = []

  override init() {
    super.init()
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(handleInterruption(_:)),
      name: AVAudioSession.interruptionNotification,
      object: AVAudioSession.sharedInstance()
    )
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(handleRouteChange(_:)),
      name: AVAudioSession.routeChangeNotification,
      object: AVAudioSession.sharedInstance()
    )
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(handleMediaServicesLost(_:)),
      name: AVAudioSession.mediaServicesWereLostNotification,
      object: AVAudioSession.sharedInstance()
    )
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(handleMediaServicesReset(_:)),
      name: AVAudioSession.mediaServicesWereResetNotification,
      object: AVAudioSession.sharedInstance()
    )
  }

  deinit {
    checkpointTimer?.cancel()
    NotificationCenter.default.removeObserver(self)
  }

  func setCheckpointSessionId(_ sessionId: String?) {
    lock.lock(); checkpointSessionId = sessionId; lock.unlock()
  }

  func readCheckpoints() throws -> [[String: Any]] { try Self.checkpointStore.read() }
  func clearCheckpoint(_ sessionId: String?) throws { try Self.checkpointStore.acknowledge(sessionId) }

  private func startCheckpointTimer() {
    lock.lock()
    defer { lock.unlock() }
    guard checkpointSessionId != nil, checkpointTimer == nil else { return }
    let timer = DispatchSource.makeTimerSource(queue: .main)
    timer.schedule(deadline: .now() + 120, repeating: 120)
    timer.setEventHandler { [weak self] in self?.persistCheckpoint() }
    timer.resume()
    checkpointTimer = timer
  }

  /// Tracks the private/speaker class across checkpoint writes and route-change
  /// notifications, so learning can disqualify a night whose route changed.
  private func noteAudioRoute(sessionId: String, positionMs: Double) {
    let route = isPrivateOutput(AVAudioSession.sharedInstance().currentRoute) ? "private" : "speaker"
    diagnosticLock.lock()
    defer { diagnosticLock.unlock() }
    if routeSessionId != sessionId {
      routeSessionId = sessionId
      routeAtStart = route
      lastSampledRoute = route
      routeChanges = 0
    }
    if positionMs < Self.outputEvidenceSettleMs {
      routeAtStart = route
    } else if route != lastSampledRoute {
      routeChanges += 1
    }
    lastSampledRoute = route
  }

  private func persistCheckpoint(terminalOutcome: String? = nil) {
    lock.lock()
    guard let sessionId = checkpointSessionId, let timeline else { lock.unlock(); return }
    let position = timelineElapsedFrames * 1_000 / sampleRate
    var cursor = 0.0
    let stage = timeline.stages.first { stage in
      let contains = position < cursor + stage.durationMs
      if !contains { cursor += stage.durationMs }
      return contains
    } ?? timeline.stages.last
    var record: [String: Any] = [
      "schemaVersion": 2, "sessionId": sessionId, "positionMs": position,
      "stageId": stage?.id ?? "", "seed": timeline.seed,
      "plannedCueIds": timeline.stages.flatMap { $0.cueEvents.map { $0.id } },
      "plannedSignalCount": timeline.stages.reduce(0) { $0 + $1.cueEvents.count },
      "renderedFrames": totalRenderedFrames,
      "processId": ProcessInfo.processInfo.processIdentifier,
      "processInstanceId": Self.processInstanceId,
      "lastUpdatedAt": InnerAudioWallClock.nowMs(),
    ]
    if let end = parameters.sleepEndMs { record["expectedCompletionAtMs"] = end }
    lock.unlock()
    diagnosticLock.lock()
    record["firedSignalIds"] = firedSignalIds
    record["firedCueIds"] = firedCueIds.sorted()
    record["pendingDiagnostics"] = diagnosticEvents
    diagnosticLock.unlock()
    record["playbackState"] = terminalOutcome == nil ? getPlaybackState() : "stopped"
    record["engineRunning"] = engine.isRunning
    record["audioRoute"] = isPrivateOutput(AVAudioSession.sharedInstance().currentRoute) ? "private" : "speaker"
    record["audioFocus"] = "unknown"
    noteAudioRoute(sessionId: sessionId, positionMs: position)
    diagnosticLock.lock()
    record["audioRouteAtStart"] = routeAtStart
    record["audioRouteChanges"] = routeChanges
    diagnosticLock.unlock()
    // System media volume (0..1) with this session's lowest and highest samples. Evidence only.
    let currentVolume = AVAudioSession.sharedInstance().outputVolume
    diagnosticLock.lock()
    if volumeSessionId != sessionId || position < Self.outputEvidenceSettleMs {
      volumeSessionId = sessionId
      outputVolumeMin = currentVolume
      outputVolumeMax = currentVolume
    } else {
      outputVolumeMin = min(outputVolumeMin, currentVolume)
      outputVolumeMax = max(outputVolumeMax, currentVolume)
    }
    record["outputVolume"] = Double(currentVolume)
    record["outputVolumeMin"] = Double(outputVolumeMin)
    record["outputVolumeMax"] = Double(outputVolumeMax)
    diagnosticLock.unlock()
    record["desiredPlaying"] = desiredPlaying
    if let pauseReason { record["pauseReason"] = pauseReason == .user ? "user" : pauseReason == .routeLoss ? "route_loss" : "interruption" }
    if let lastStopReason { record["lastStopReason"] = lastStopReason }
    if let terminalOutcome { record["terminalOutcome"] = terminalOutcome }
    do { try Self.checkpointStore.save(record) }
    catch { recordDiagnostic("error", reason: "checkpoint_write_failed") }
  }

  func configure(_ raw: AudioConfigRecord) {
    lock.lock()
    defer { lock.unlock() }
    parameters = normalizedParameters(raw, sleepEndMs: parameters.sleepEndMs)
    timeline = nil
    timelineElapsedFrames = 0
    timelineGeneration &+= 1
  }

  func setTimeline(_ raw: AudioTimelineRecord?) {
    lock.lock()
    defer { lock.unlock() }
    guard let raw, !raw.stages.isEmpty else {
      timeline = nil
      timelineElapsedFrames = 0
      timelineGeneration &+= 1
      return
    }
    let stages = raw.stages.prefix(32).map { stage in
      TimelineStage(
        id: stage.id,
        durationMs: clamp(stage.durationMs, 1_000, 14_400_000),
        transitionMs: clamp(stage.transitionMs, 0, stage.durationMs),
        parameters: normalizedParameters(stage.config, sleepEndMs: nil),
        spatialEvents: stage.spatialEvents.prefix(16).compactMap { event in
          guard event.type == "swoosh", event.atMs >= 0, event.durationMs >= 500 else { return nil }
          return SpatialEvent(
            atMs: event.atMs,
            durationMs: min(5_000, event.durationMs),
            direction: event.direction == "left" ? "left" : "right",
            depth: clamp(event.depth, 0, 0.8)
          )
        },
        cueEvents: stage.spatialEvents.prefix(16).compactMap { event in
          guard event.type == "cue", event.atMs >= 0 else { return nil }
          return CueEvent(
            id: "\(stage.id)/\(event.id)",
            atMs: event.atMs,
            recognitionSpace: event.recognitionSpace,
            signalGainScale: clamp(event.signalGainScale, 0.1, 2),
            recoverySeconds: clamp(event.recoverySeconds, 10, 120),
            cueFadeInMs: clamp(event.cueFadeInMs, 0, 500)
          )
        },
        voiceEvents: stage.spatialEvents.prefix(16).compactMap { event in
          guard event.type == "voice", event.atMs >= 0, !event.clipId.isEmpty else { return nil }
          return VoiceEvent(atMs: event.atMs, clipId: event.clipId)
        },
        footstepsEvents: stage.spatialEvents.prefix(16).compactMap { event in
          guard event.type == "footsteps", event.atMs >= 0 else { return nil }
          return FootstepsEvent(atMs: event.atMs, approach: event.direction == "approach")
        },
        aumEvents: stage.spatialEvents.prefix(16).compactMap { event in
          guard event.type == "aum", event.atMs >= 0 else { return nil }
          // The event's direction names its shape: still (the designed chant), approach, or retreat.
          let kind = event.direction == "approach" ? AumGesture.kindApproach : (event.direction == "retreat" ? AumGesture.kindRetreat : AumGesture.kindPlain)
          return AumEvent(atMs: event.atMs, kind: kind)
        },
        walkEvents: stage.spatialEvents.prefix(16).compactMap { event in
          guard event.type == "walk", event.atMs >= 0 else { return nil }
          // The event's direction names its shape: cross (the introduction's arrival) or small (the quiet anchor).
          return WalkEvent(
            atMs: event.atMs,
            shape: event.direction == "small" ? MirrorWalk.kindSmall : MirrorWalk.kindCross,
            pitchHz: event.pitchHz > 0 ? event.pitchHz : MirrorWalk.defaultHz,
            gainScale: clamp(event.signalGainScale, 0, 2),
            swellSeconds: clamp(event.durationMs / 1_000, 1, 12)
          )
        }
      )
    }
    let total = stages.reduce(0) { $0 + $1.durationMs }
    timeline = AudioTimeline(seed: max(1, UInt64(raw.seed.rounded(.towardZero))), loop: raw.loop, fadeInMs: clamp(raw.fadeInMs, 0, 10_000), totalDurationMs: total, stages: stages)
    timelineElapsedFrames = 0
    timelineGeneration &+= 1
  }

  func seekTimeline(_ positionMs: Double) {
    lock.lock()
    defer { lock.unlock() }
    guard let timeline else { return }
    let boundedMs = timeline.loop
      ? max(0, positionMs).truncatingRemainder(dividingBy: timeline.totalDurationMs)
      : clamp(positionMs, 0, timeline.totalDurationMs)
    timelineElapsedFrames = boundedMs * sampleRate / 1_000
    timelineGeneration &+= 1
  }

  func play(reason: String = "play_request", gentleFadeIn: Bool = false) throws {
    desiredPlaying = true
    pauseReason = nil
    resumeSleepTimer()
    if engine.isRunning { updateNowPlaying(rate: 1); return }
    let session = AVAudioSession.sharedInstance()
    do {
      // Playback sessions route to A2DP/AirPlay automatically. Supplying the
      // A2DP option with `.playback` is rejected with paramErr (-50) on some
      // physical iOS versions even though the simulator accepts it.
      try session.setCategory(.playback, mode: .default, options: [])
    } catch {
      recordPlaybackError("play_setCategory_failed", error)
      throw stageError("setCategory", error)
    }
    do {
      try session.setActive(true)
    } catch {
      recordPlaybackError("play_setActive_failed", error)
      // Another app or a call holds the audio session: report it as such, with
      // the same code Android uses, so JS can answer in one voice.
      if let busy = AVAudioSession.ErrorCode(rawValue: (error as NSError).code),
         busy == .isBusy || busy == .cannotInterruptOthers || busy == .insufficientPriority {
        throw Exception(
          name: "AudioBusy",
          description: "Audio was not started because another app is holding the audio output.",
          code: "ERR_AUDIO_BUSY"
        )
      }
      throw stageError("setActive", error)
    }
    updatePrivateOutput(for: session.currentRoute)
    let hardwareFormat = engine.outputNode.inputFormat(forBus: 0)
    sampleRate = hardwareFormat.sampleRate > 0 ? hardwareFormat.sampleRate : 48_000
    if source == nil { installSource(channelCount: max(2, hardwareFormat.channelCount)) }
    engine.mainMixerNode.outputVolume = gentleFadeIn ? 0 : 1
    engine.prepare()
    do {
      try engine.start()
    } catch {
      recordPlaybackError("play_engine_start_failed", error)
      throw stageError("engine.start", error)
    }
    installRemoteCommandsIfNeeded()
    updateNowPlaying(rate: 1)
    startNowPlayingRefresh()
    startCheckpointTimer()
    if gentleFadeIn { startGentleResumeFade() }
    recordDiagnostic("playback_resumed", reason: reason)
    persistCheckpoint()
  }

  // react-native-track-player's underlying SwiftAudioEx player reacts to its queue
  // becoming empty (exactly what TrackPlayer.reset() produces, which every screen
  // calls immediately before starting a procedural session) by both nil-ing the
  // shared MPNowPlayingInfoCenter *and* deactivating the shared AVAudioSession
  // (RNTrackPlayer.configureAudioSession() -> AudioSessionController.deactivateSession()
  // when player.currentItem == nil). Both of SwiftAudioEx's own event listeners fire
  // asynchronously on a private queue (see SwiftAudioEx's `Event.emit`), so neither
  // race is bounded by the time TrackPlayer.reset()'s JS promise resolves — the
  // deactivation in particular can land *after* our play() has already activated the
  // session and started engine rendering. AVAudioEngine keeps producing audio either
  // way (deactivating the session doesn't stop Core Audio I/O already in progress),
  // but iOS ties lock-screen/Control Center eligibility to the session being active,
  // so a stray deactivation silently hides every control with no error on our side —
  // republishing Now Playing info alone can't fix that. Keep re-asserting both, on
  // the same cadence RNTP uses for its own elapsed-time updates (1s), for as long as
  // we're the active engine, so either race — this one or a later one — self-heals
  // within a second instead of being permanent. setActive(true) on an already-active
  // session is a documented no-op, so this costs nothing when RNTP hasn't touched it.
  private func startNowPlayingRefresh() {
    guard nowPlayingRefreshTimer == nil else { return }
    let timer = DispatchSource.makeTimerSource(queue: .main)
    timer.schedule(deadline: .now() + 1, repeating: 1.0)
    timer.setEventHandler { [weak self] in
      guard let self else { return }
      // Never fight a genuine system interruption (phone call, Siri, alarm) for the
      // session — only RNTP's spurious deactivation, which happens outside of one.
      if !self.isSystemInterrupted {
        try? AVAudioSession.sharedInstance().setActive(true, options: [])
      }
      self.updateNowPlaying(rate: self.engine.isRunning ? 1 : 0)
    }
    timer.resume()
    nowPlayingRefreshTimer = timer
  }

  private func stopNowPlayingRefresh() {
    nowPlayingRefreshTimer?.cancel()
    nowPlayingRefreshTimer = nil
  }

  private func stageError(_ stage: String, _ error: Error) -> NSError {
    NSError(
      domain: "InnerAudio",
      code: (error as NSError).code,
      userInfo: [NSLocalizedDescriptionKey: "\(stage) failed: \(error.localizedDescription)"]
    )
  }

  func pause() {
    desiredPlaying = false
    pause(reason: .user)
  }

  private func pause(reason: PauseReason) {
    pauseReason = reason
    pauseSleepTimer()
    resumeFadeGeneration &+= 1
    engine.pause()
    updateNowPlaying(rate: 0)
    recordDiagnostic("playback_paused", reason: reason == .user ? "user_pause" : reason == .routeLoss ? "route_loss" : "interruption")
    persistCheckpoint()
  }

  func stop(reason: String = "stop_request") {
    // Every session begins by stopping the engine; only a stop that actually
    // ended something is worth recording as the last stop.
    if engine.isRunning || source != nil {
      lastStopReason = reason
      recordDiagnostic("playback_stopped", reason: reason)
    }
    // Write terminal evidence before resetting any timeline or cue state.
    // Module destruction is an interruption, never a deliberate user stop.
    persistCheckpoint(terminalOutcome: reason == "module_destroyed" ? nil : reason == "sleep_timer" ? "completed" : "user_stopped")
    lock.lock()
    checkpointTimer?.cancel()
    checkpointTimer = nil
    checkpointSessionId = nil
    lock.unlock()
    diagnosticLock.lock(); firedSignalIds.removeAll(); firedCueIds.removeAll(); diagnosticLock.unlock()
    desiredPlaying = false
    pauseReason = nil
    resumeFadeGeneration &+= 1
    isSystemInterrupted = false
    stopNowPlayingRefresh()
    engine.stop()
    if let source { engine.detach(source); self.source = nil }
    phases = [Double](repeating: 0, count: 7)
    gains = [Double](repeating: 0, count: 4)
    resetThresholdShift()
    privateOutputMix = privateOutputTarget
    pink = [Double](repeating: 0, count: 7)
    brown = 0
    greyLow = 0
    rainPockets = (0..<5).map { RainPocket(random: 0x9e3779b97f4a7c15 &+ UInt64($0 + 1) * 0x100000001b3) }
    noiseEnvelope = 0
    renderedNoiseColor = nil
    pendingNoiseColor = nil
    isChangingNoiseColor = false
    fadingFromNoiseColor = nil
    noiseCrossfade = 0
    noiseCutSmoothed = 20_000
    noiseCutOne = 0
    noiseCutTwo = 0
    rainMix = 0
    oceanEnvelope = 0
    oceanModel.reset(seed: 0x9e3779b97f4a7c15, sampleRate: sampleRate)
    oceanGulls.reset(seed: 0x9e3779b97f4a7c15, sampleRate: sampleRate)
    abyssalEnvelope = 0
    abyssalModel.reset(seed: 0x9e3779b97f4a7c15, sampleRate: sampleRate)
    windEnvelope = 0
    windRandom = 0x9e3779b97f4a7c15 ^ 0x7f4a7c15
    windBody = 0
    windAirLeft = 0
    windAirRight = 0
    fireEnvelope = 0
    fireModel.reset(seed: 0x9e3779b97f4a7c15, sampleRate: sampleRate)
    bedSide.reset(seed: 0x9e3779b97f4a7c15)
    bedDrift.reset(seed: 0x9e3779b97f4a7c15)
    binauralBreath.reset(seed: 0x9e3779b97f4a7c15)
    mirrorGlass.reset(seed: 0x9e3779b97f4a7c15)
    mirrorRoom.reset()
    worldSpace.reset()
    mirrorWalk.reset()
    mirrorAnchor.reset(seed: 0x9e3779b97f4a7c15)
    binauralStack.reset()
    cosmicEnvelope = 0
    cosmicModel.reset(seed: 0x9e3779b97f4a7c15, sampleRate: sampleRate)
    worldSalience.reset(sampleRate: sampleRate)
    forestEnvelope = 0
    forestRandom = 0x9e3779b97f4a7c15 ^ 0xc2b2ae35
    forestBirdActive = false
    forestBirdFramesRemaining = 0
    forestBirdDurationFrames = 0
    forestBirdPhase = 0
    forestBirdFreqStart = 0
    forestBirdFreqRange = 0
    forestBirdAmp = 0
    forestBirdPan = 0
    forestModel.reset(seed: 0x9e3779b97f4a7c15, sampleRate: sampleRate)
    cricketModel.reset(seed: 0x9e3779b97f4a7c15, sampleRate: sampleRate)
    templeSpaceEnvelope = 0
    templeSpaceRandom = 0x9e3779b97f4a7c15 ^ 0x6a09e667
    templeSpaceAirLeft = 0
    templeSpaceAirRight = 0
    templeSpaceBreathLowLeft = 0
    templeSpaceBreathLowRight = 0
    templeSpaceBreathMidLeft = 0
    templeSpaceBreathMidRight = 0
    aumChant.reset(seed: 0x9e3779b97f4a7c15)
    sanctumChorus.reset(seed: 0x9e3779b97f4a7c15)
    sanctumEnvelope = 0
    templeSpacePhases = [Double](repeating: 0, count: 3)
    templeSpaceDropFramesRemaining = 0
    templeSpaceDropAgeFrames = 0
    templeSpaceDropDurationFrames = 0
    templeSpaceNextDropFrames = sampleRate * 3.2
    templeSpaceDropEcho = [Double](repeating: 0, count: 48_000)
    templeSpaceDropEchoIndex = 0
    templeAccents.reset(seed: 0x9e3779b97f4a7c15, sampleRate: sampleRate)
    templeFootsteps.reset(seed: 0x9e3779b97f4a7c15, sampleRate: sampleRate)
    templeSpaceDelay = [Double](repeating: 0, count: 48_000)
    templeSpaceDelayIndex = 0
    templeEnvelope = 0
    templeRandom = 0x9e3779b97f4a7c15 ^ 0x9c2f5a31
    templePhases = [Double](repeating: 0, count: 4)
    templeAmps = [Double](repeating: 0, count: 4)
    templeFreqs = [Double](repeating: 0, count: 4)
    cuePending = false
    cueTimelineThresholdMs = -1
    voiceTimelineThresholdMs = -1
    footstepsTimelineThresholdMs = -1
    aumTimelineThresholdMs = -1
    walkTimelineThresholdMs = -1
    voiceActive = false
    voiceElapsedFrames = 0
    voiceBedGain = 1
    cueDisturbed = false
    cueSettlePending = false
    cueHoldUntilMs = -1
    heldCueId = nil
    cueActive = false
    cueElapsedFrames = 0
    cueTotalFrames = 0
    cueLeftCombs = []
    cueRightCombs = []
    cueLeftAllpasses = []
    cueRightAllpasses = []
    orbitMix = 0
    orbitNoiseFilter = 0
    renderedPan = 0
    renderedSpatialRoom = 1
    renderedSpatialDistance = 1
    renderElapsedFrames = 0
    sleepStopScheduled = false
    pausedSleepRemainingMs = nil
    lock.lock()
    timeline = nil
    timelineElapsedFrames = 0
    totalRenderedFrames = 0
    // An armed timer belongs to the session that armed it. Left in place, a
    // timer that has already expired would mute and stop the next session in
    // its very first render buffer, before JS can arm a new one.
    parameters.sleepEndMs = nil
    timelineGeneration &+= 1
    lock.unlock()
    removeRemoteCommands()
    MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
  }

  func setNowPlaying(_ title: String) {
    nowPlayingTitle = title.isEmpty ? "Inner" : title
    updateNowPlaying(rate: engine.isRunning ? 1 : 0)
  }

  func setSleepTimer(_ endAtMs: Double?) {
    lock.lock()
    parameters.sleepEndMs = endAtMs
    pausedSleepRemainingMs = nil
    sleepStopScheduled = false
    lastTimerCompletionAtMs = nil
    lock.unlock()
  }

  func getLastTimerCompletionAtMs() -> Double? {
    lock.lock()
    defer { lock.unlock() }
    return lastTimerCompletionAtMs
  }

  func getPlaybackState() -> String {
    engine.isRunning ? "playing" : (source == nil ? "stopped" : "paused")
  }

  func getTimelinePositionMs() -> Double? {
    lock.lock()
    defer { lock.unlock() }
    guard timeline != nil else { return nil }
    return timelineElapsedFrames * 1_000 / sampleRate
  }

  /// A point-in-time read for diagnosing a session that looks alive but is not rendering.
  func debugState() -> [String: Any] {
    let playbackState = getPlaybackState()
    lock.lock()
    defer { lock.unlock() }
    var state: [String: Any] = [
      "playbackState": playbackState,
      "engineRunning": engine.isRunning,
      "timelineLoaded": timeline != nil,
      "renderedFrames": totalRenderedFrames,
      "sampleRate": sampleRate,
      "privateOutput": privateOutputTarget > 0.5,
    ]
    state["checkpointSessionId"] = checkpointSessionId
    state["processInstanceId"] = Self.processInstanceId
    if timeline != nil { state["timelinePositionMs"] = timelineElapsedFrames * 1_000 / sampleRate }
    if let endMs = parameters.sleepEndMs { state["sleepEndMs"] = endMs }
    if let lastStopReason { state["lastStopReason"] = lastStopReason }
    return state
  }

  private func pauseSleepTimer() {
    lock.lock()
    cueDisturbed = true
    if let endAtMs = parameters.sleepEndMs {
      pausedSleepRemainingMs = max(0, endAtMs - InnerAudioWallClock.nowMs())
      parameters.sleepEndMs = nil
    }
    lock.unlock()
  }

  private func resumeSleepTimer() {
    lock.lock()
    if cueDisturbed {
      cueDisturbed = false
      cueSettlePending = true
    }
    if let remainingMs = pausedSleepRemainingMs {
      parameters.sleepEndMs = InnerAudioWallClock.nowMs() + remainingMs
      pausedSleepRemainingMs = nil
    }
    lock.unlock()
  }

  private func startGentleResumeFade() {
    resumeFadeGeneration &+= 1
    let generation = resumeFadeGeneration
    for step in 1...10 {
      DispatchQueue.main.asyncAfter(deadline: .now() + Double(step) * 0.06) { [weak self] in
        guard let self, self.resumeFadeGeneration == generation, self.engine.isRunning else { return }
        self.engine.mainMixerNode.outputVolume = Float(step) / 10
      }
    }
  }

  func drainDiagnosticEvents() -> [[String: Any]] {
    diagnosticLock.lock()
    defer { diagnosticLock.unlock() }
    let events = diagnosticEvents
    diagnosticEvents.removeAll(keepingCapacity: true)
    return events
  }

  func setRecognitionSignal(_ signalId: String?, _ uri: String?, _ gain: Double) throws {
    // Bounded so a bad value can never turn a cue into something jarring: at most +6 dB.
    let signalGain = gain.isFinite ? min(2, max(0, gain)) : 1
    guard let uri, !uri.isEmpty else {
      lock.lock()
      recognitionSignalSamplesLeft = []
      recognitionSignalSamplesRight = []
      recognitionSignalSampleRate = 0
      recognitionSignalId = signalId
      recognitionSignalGain = signalGain
      lock.unlock()
      return
    }
    guard let url = URL(string: uri), url.isFileURL else {
      throw NSError(domain: "InnerAudio", code: 1, userInfo: [NSLocalizedDescriptionKey: "Recognition signal requires a local file URL"])
    }
    let file = try AVAudioFile(forReading: url)
    guard let buffer = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: AVAudioFrameCount(file.length)) else {
      throw NSError(domain: "InnerAudio", code: 2, userInfo: [NSLocalizedDescriptionKey: "Could not allocate recognition signal buffer"])
    }
    try file.read(into: buffer)
    let channelCount = Int(file.processingFormat.channelCount)
    guard let channels = buffer.floatChannelData, buffer.frameLength > 0, channelCount == 1 || channelCount == 2 else {
      throw NSError(domain: "InnerAudio", code: 3, userInfo: [NSLocalizedDescriptionKey: "Recognition signal must be mono or stereo PCM"])
    }
    let left = Array(UnsafeBufferPointer(start: channels[0], count: Int(buffer.frameLength)))
    let right = channelCount == 2 ? Array(UnsafeBufferPointer(start: channels[1], count: Int(buffer.frameLength))) : left
    lock.lock()
    recognitionSignalSamplesLeft = left
    recognitionSignalSamplesRight = right
    recognitionSignalSampleRate = file.processingFormat.sampleRate
    recognitionSignalId = signalId
    recognitionSignalGain = signalGain
    lock.unlock()
  }

  /// Replaces the recorded voice clips tonight's timeline refers to. A clip that cannot be read, is too
  /// long, or exceeds the bank limit is skipped and reported, and never stops the others or the night.
  func setVoiceClips(_ clips: [VoiceClipRecord]) {
    var bank: [String: VoiceClip] = [:]
    for clip in clips.prefix(Self.maxVoiceClips) {
      guard !clip.id.isEmpty, !clip.uri.isEmpty else { continue }
      do {
        guard let url = URL(string: clip.uri), url.isFileURL else { throw NSError(domain: "InnerAudio", code: 1) }
        let file = try AVAudioFile(forReading: url)
        let rate = file.processingFormat.sampleRate
        guard rate > 0, Double(file.length) / rate <= Self.maxVoiceSeconds,
              let buffer = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: AVAudioFrameCount(file.length)) else {
          throw NSError(domain: "InnerAudio", code: 2)
        }
        try file.read(into: buffer)
        let channelCount = Int(file.processingFormat.channelCount)
        guard let channels = buffer.floatChannelData, buffer.frameLength > 0, channelCount == 1 || channelCount == 2 else {
          throw NSError(domain: "InnerAudio", code: 3)
        }
        let count = Int(buffer.frameLength)
        let left = Array(UnsafeBufferPointer(start: channels[0], count: count))
        // Mono mix: a recorded voice is centered, and a stereo file keeps its image only if it was meant to.
        let mono: [Float] = channelCount == 2
          ? zip(left, UnsafeBufferPointer(start: channels[1], count: count)).map { ($0 + $1) * 0.5 }
          : left
        bank[clip.id] = VoiceClip(samples: mono, sampleRate: rate, gain: clip.gain.isFinite ? min(2, max(0, clip.gain)) : 1)
      } catch {
        recordDiagnostic("voice_clip_missing", reason: "invalid_clip", extras: ["cueId": clip.id])
      }
    }
    lock.lock()
    voiceBank = bank
    lock.unlock()
    recordDiagnostic("voice_clips_loaded", extras: ["detail": "loaded=\(bank.count) requested=\(clips.count)"])
  }

  private func timelineVoiceEventMs(_ timeline: AudioTimeline, elapsedMs: Double, afterMs: Double) -> Double? {
    var cursor = 0.0
    for stage in timeline.stages {
      for event in stage.voiceEvents {
        let globalAtMs = cursor + event.atMs
        if globalAtMs > afterMs && globalAtMs <= elapsedMs { return globalAtMs }
      }
      cursor += stage.durationMs
    }
    return nil
  }

  /// The next Aum event that has come due since `afterMs`, with its position in the whole timeline.
  private func timelineAumEvent(_ timeline: AudioTimeline, elapsedMs: Double, afterMs: Double) -> (atMs: Double, kind: Int)? {
    var cursor = 0.0
    for stage in timeline.stages {
      for event in stage.aumEvents {
        let globalAtMs = cursor + event.atMs
        if globalAtMs > afterMs && globalAtMs <= elapsedMs { return (globalAtMs, event.kind) }
      }
      cursor += stage.durationMs
    }
    return nil
  }

  /// The next footsteps event that has come due since `afterMs`, with its position in the whole timeline.
  private func timelineWalkEvent(_ timeline: AudioTimeline, elapsedMs: Double, afterMs: Double) -> (atMs: Double, shape: Int, pitchHz: Double, gainScale: Double, swellSeconds: Double)? {
    var cursor = 0.0
    for stage in timeline.stages {
      for event in stage.walkEvents {
        let globalAtMs = cursor + event.atMs
        if globalAtMs > afterMs && globalAtMs <= elapsedMs { return (globalAtMs, event.shape, event.pitchHz, event.gainScale, event.swellSeconds) }
      }
      cursor += stage.durationMs
    }
    return nil
  }

  private func timelineFootstepsEvent(_ timeline: AudioTimeline, elapsedMs: Double, afterMs: Double) -> (atMs: Double, approach: Bool)? {
    var cursor = 0.0
    for stage in timeline.stages {
      for event in stage.footstepsEvents {
        let globalAtMs = cursor + event.atMs
        if globalAtMs > afterMs && globalAtMs <= elapsedMs { return (globalAtMs, event.approach) }
      }
      cursor += stage.durationMs
    }
    return nil
  }

  private func voiceEventAt(_ timeline: AudioTimeline, atMs: Double) -> VoiceEvent? {
    var cursor = 0.0
    for stage in timeline.stages {
      for event in stage.voiceEvents where cursor + event.atMs == atMs { return event }
      cursor += stage.durationMs
    }
    return nil
  }

  /// Starts a voice clip, or records why it could not: unloaded clip, or another still speaking.
  private func startVoice(_ timeline: AudioTimeline, fireMs: Double, elapsedMs: Double) {
    guard let event = voiceEventAt(timeline, atMs: fireMs) else { return }
    lock.lock()
    let clip = voiceBank[event.clipId]
    lock.unlock()
    guard let clip else {
      recordDiagnostic("voice_clip_missing", reason: "not_loaded", extras: ["cueId": event.clipId])
      return
    }
    if voiceActive {
      recordDiagnostic("voice_clip_missing", reason: "overlap", extras: ["cueId": event.clipId])
      return
    }
    voiceSamples = clip.samples
    voiceRate = clip.sampleRate
    voiceGain = clip.gain
    voiceElapsedFrames = -Self.voiceLeadInSeconds * sampleRate
    voiceTotalFrames = Double(clip.samples.count) / clip.sampleRate * sampleRate
    voiceActive = voiceTotalFrames > 0
    recordDiagnostic("voice_clip_started", extras: [
      "cueId": event.clipId,
      "scheduledPositionMs": fireMs,
      "actualPositionMs": elapsedMs,
      "driftMs": elapsedMs - fireMs,
    ])
  }

  private func nextVoice() -> Double {
    guard voiceActive else { return 0 }
    if voiceElapsedFrames < 0 {
      voiceElapsedFrames += 1
      return 0
    }
    let sourcePosition = voiceElapsedFrames * voiceRate / sampleRate
    let lower = min(voiceSamples.count - 1, Int(sourcePosition))
    let upper = min(voiceSamples.count - 1, lower + 1)
    let fraction = sourcePosition - Double(lower)
    let sample = Double(voiceSamples[lower]) * (1 - fraction) + Double(voiceSamples[upper]) * fraction
    let seconds = voiceElapsedFrames / sampleRate
    let remaining = (voiceTotalFrames - voiceElapsedFrames) / sampleRate
    let envelope = min(1, seconds / Self.voiceFadeInSeconds) * min(1, max(0, remaining) / Self.voiceFadeOutSeconds)
    voiceElapsedFrames += 1
    if voiceElapsedFrames >= voiceTotalFrames { voiceActive = false }
    return sample * Self.voicePlaybackFactor * voiceGain * envelope
  }

  private func recordDiagnostic(_ type: String, reason: String? = nil, route: String? = nil, extras: [String: Any] = [:]) {
    var event: [String: Any] = ["type": type, "atMs": Date().timeIntervalSince1970 * 1_000]
    if let reason { event["reason"] = reason }
    if let route { event["route"] = route }
    for (key, value) in extras { event[key] = value }
    diagnosticLock.lock()
    diagnosticEvents.append(event)
    if diagnosticEvents.count > 100 { diagnosticEvents.removeFirst(diagnosticEvents.count - 100) }
    diagnosticLock.unlock()
    if type == "audio_route_changed" || type == "interruption_began" || type == "interruption_ended" {
      DispatchQueue.main.async { [weak self] in self?.persistCheckpoint() }
    }
  }

  /// Fires the fixed lucidity cue once. Safe to call at any time; a call
  /// while the cue is already ringing restarts it cleanly rather than
  /// layering.
  func triggerCue(fadeInMs: Double = 0) {
    cuePendingFadeInMs = fadeInMs.isFinite ? clamp(fadeInMs, 0, 500) : 0
    cuePending = true
  }

  private func installSource(channelCount: AVAudioChannelCount) {
    // The simulator commonly runs at a fixed 48 kHz stereo format, while a
    // physical device's active route may advertise a different hardware
    // format. Build the source from the active route instead of assuming it.
    let format = AVAudioFormat(
      standardFormatWithSampleRate: sampleRate,
      channels: min(2, channelCount)
    )!
    let node = AVAudioSourceNode(format: format) { [weak self] _, _, frames, list in
      self?.render(frames, into: list)
      return noErr
    }
    engine.attach(node)
    engine.connect(node, to: engine.mainMixerNode, format: format)
    source = node
  }

  private func render(_ frameCount: AVAudioFrameCount, into list: UnsafeMutablePointer<AudioBufferList>) {
    lock.lock()
    let baseTarget = parameters
    let activeTimeline = timeline
    let timelineStartFrame = timelineElapsedFrames
    let renderStartFrame = renderElapsedFrames
    let generation = timelineGeneration
    let routeTarget = privateOutputTarget
    let settleCues = cueSettlePending
    cueSettlePending = false
    lock.unlock()
    if let activeTimeline, renderedTimelineGeneration != generation {
      random = activeTimeline.seed
      oceanModel.reset(seed: activeTimeline.seed, sampleRate: sampleRate)
      oceanGulls.reset(seed: activeTimeline.seed, sampleRate: sampleRate)
      abyssalModel.reset(seed: activeTimeline.seed, sampleRate: sampleRate)
      windRandom = activeTimeline.seed ^ 0x7f4a7c15
      fireModel.reset(seed: activeTimeline.seed, sampleRate: sampleRate)
      bedSide.reset(seed: activeTimeline.seed)
      bedDrift.reset(seed: activeTimeline.seed)
      binauralBreath.reset(seed: activeTimeline.seed)
      mirrorGlass.reset(seed: activeTimeline.seed)
      mirrorRoom.reset()
      worldSpace.reset()
      mirrorWalk.reset()
      mirrorAnchor.reset(seed: activeTimeline.seed)
      binauralStack.reset()
      cosmicModel.reset(seed: activeTimeline.seed, sampleRate: sampleRate)
      worldSalience.reset(sampleRate: sampleRate)
      resetThresholdShift()
      templeRandom = activeTimeline.seed ^ 0x9c2f5a31
      rainPockets = (0..<5).map { RainPocket(random: activeTimeline.seed &+ UInt64($0 + 1) * 0x100000001b3) }
      pink = [Double](repeating: 0, count: 7)
      brown = 0
      greyLow = 0
      forestRandom = activeTimeline.seed ^ 0xc2b2ae35
      forestBirdActive = false
      forestBirdFramesRemaining = 0
      forestModel.reset(seed: activeTimeline.seed, sampleRate: sampleRate)
      cricketModel.reset(seed: activeTimeline.seed, sampleRate: sampleRate)
      templeSpaceRandom = activeTimeline.seed ^ 0x6a09e667
      templeSpaceAirLeft = 0
      templeSpaceAirRight = 0
      templeSpaceBreathLowLeft = 0
      templeSpaceBreathLowRight = 0
      templeSpaceBreathMidLeft = 0
      templeSpaceBreathMidRight = 0
      aumChant.reset(seed: activeTimeline.seed)
      sanctumChorus.reset(seed: activeTimeline.seed)
      templeSpacePhases = [Double](repeating: 0, count: 3)
      templeSpaceDropFramesRemaining = 0
      templeSpaceDropAgeFrames = 0
      templeSpaceDropDurationFrames = 0
      templeSpaceNextDropFrames = sampleRate * 3.2
      templeSpaceDropEcho = [Double](repeating: 0, count: 48_000)
      templeSpaceDropEchoIndex = 0
      templeAccents.reset(seed: activeTimeline.seed, sampleRate: sampleRate)
      templeFootsteps.reset(seed: activeTimeline.seed, sampleRate: sampleRate)
      templeSpaceDelay = [Double](repeating: 0, count: 48_000)
      templeSpaceDelayIndex = 0
      // Anything at-or-before the timeline's current position counts as
      // already fired, so a fresh timeline or a seek doesn't replay past cues.
      cueTimelineThresholdMs = timelineStartFrame * 1_000 / sampleRate
      voiceTimelineThresholdMs = timelineStartFrame * 1_000 / sampleRate
      footstepsTimelineThresholdMs = timelineStartFrame * 1_000 / sampleRate
      aumTimelineThresholdMs = timelineStartFrame * 1_000 / sampleRate
      walkTimelineThresholdMs = timelineStartFrame * 1_000 / sampleRate
      voiceActive = false
      voiceElapsedFrames = 0
      voiceBedGain = 1
      cueHoldUntilMs = -1
      heldCueId = nil
      renderedTimelineGeneration = generation
    }
    if settleCues { cueHoldUntilMs = timelineStartFrame * 1_000 / sampleRate + Self.cueSettleMs }
    if cuePending {
      cuePending = false
      startCue(fadeInMs: cuePendingFadeInMs)
    }
    let buffers = UnsafeMutableAudioBufferListPointer(list)
    guard buffers.count >= 2,
          let left = buffers[0].mData?.assumingMemoryBound(to: Float.self),
          let right = buffers[1].mData?.assumingMemoryBound(to: Float.self) else { return }
    let tau = Double.pi * 2
    let bufferStartMs = InnerAudioWallClock.nowMs()

    for frame in 0..<Int(frameCount) {
      let target = activeTimeline.map {
        timelineParameters($0, elapsedMs: (timelineStartFrame + Double(frame)) * 1_000 / sampleRate, base: baseTarget)
      } ?? baseTarget
      let spatialTime = (activeTimeline == nil ? renderStartFrame : timelineStartFrame) + Double(frame)
      let spatialSeconds = spatialTime / sampleRate
      let journeyFade = activeTimeline.map {
        $0.fadeInMs > 0 ? min(1, spatialTime * 1_000 / sampleRate / $0.fadeInMs) : 1
      } ?? 1
      let timelineElapsedMs = spatialTime * 1_000 / sampleRate
      let threshold = activeTimeline.map { timelineThresholdState($0, target: target) }
      let recognitionSpace = activeTimeline.flatMap { timelineRecognitionSpace($0, elapsedMs: timelineElapsedMs) }
      let event = activeTimeline.flatMap { timelineSpatialEvent($0, elapsedMs: timelineElapsedMs) }
      if let activeTimeline,
         let cueFireMs = timelineCueEventMs(activeTimeline, elapsedMs: timelineElapsedMs, afterMs: cueTimelineThresholdMs),
         !holdCue(activeTimeline, cueFireMs: cueFireMs, elapsedMs: timelineElapsedMs) {
        cueTimelineThresholdMs = cueFireMs
        let cueEvent = cueEventAt(activeTimeline, atMs: cueFireMs)
        startCue(gainScale: cueEvent?.signalGainScale ?? 1, fadeInMs: cueEvent?.cueFadeInMs ?? 0)
        let cueId = cueIdAt(activeTimeline, atMs: cueFireMs)
        diagnosticLock.lock()
        if firedSignalIds.count < 240 { firedSignalIds.append(recognitionSignalId ?? "ascending") }
        if firedCueIds.count < 512 { firedCueIds.insert(cueId) }
        diagnosticLock.unlock()
        recordDiagnostic("recognition_signal_fired", extras: [
          "cueId": cueId,
          "signalId": recognitionSignalId ?? "ascending",
          "scheduledPositionMs": cueFireMs,
          "actualPositionMs": timelineElapsedMs,
          "driftMs": timelineElapsedMs - cueFireMs,
        ])
      }
      if let activeTimeline,
         let voiceFireMs = timelineVoiceEventMs(activeTimeline, elapsedMs: timelineElapsedMs, afterMs: voiceTimelineThresholdMs) {
        voiceTimelineThresholdMs = voiceFireMs
        startVoice(activeTimeline, fireMs: voiceFireMs, elapsedMs: timelineElapsedMs)
      }
      if let activeTimeline,
         let footstepsFire = timelineFootstepsEvent(activeTimeline, elapsedMs: timelineElapsedMs, afterMs: footstepsTimelineThresholdMs) {
        footstepsTimelineThresholdMs = footstepsFire.atMs
        templeFootsteps.trigger(approach: footstepsFire.approach)
      }
      if let activeTimeline,
         let aumFire = timelineAumEvent(activeTimeline, elapsedMs: timelineElapsedMs, afterMs: aumTimelineThresholdMs) {
        aumTimelineThresholdMs = aumFire.atMs
        aumChant.trigger(kind: aumFire.kind)
      }
      if let activeTimeline,
         let walkFire = timelineWalkEvent(activeTimeline, elapsedMs: timelineElapsedMs, afterMs: walkTimelineThresholdMs) {
        walkTimelineThresholdMs = walkFire.atMs
        mirrorWalk.trigger(shape: walkFire.shape, pitchHz: walkFire.pitchHz, gainScale: walkFire.gainScale, swellSeconds: walkFire.swellSeconds)
      }
      worldSalience.beginFrame(suppressRareEvents: recognitionSpace != nil || cueActive)
      let orbitPhase = spatialSeconds * target.spatialRate * Double.pi * 2 / 60
      let overhead = target.spatialMode == "overhead"
      // Overhead: how near the passing body is (1 as it crosses over the listener, 0 when it has gone to the side).
      let orbitNear = overhead ? overheadProximity(spatialSeconds, cyclesPerMinute: target.spatialRate) : (cos(orbitPhase) + 1) / 2
      // Vortex reuses orbit's "pulled toward/away from center" distance-darkening
      // mechanic — a spiral is a kind of orbit whose radius and rate aren't constant.
      let orbitTarget = (target.spatialMode == "orbit" || target.spatialMode == "vortex" || overhead) ? 1.0 : 0.0
      let orbitStep = 1 / max(1, sampleRate * 2.0)
      orbitMix += clamp(orbitTarget - orbitMix, -orbitStep, orbitStep)
      let requestedPan = event?.pan ?? spatialPan(target, elapsedSeconds: spatialSeconds)
      let requestedSpatialRoom = min(
        spatialCenterGain(target, elapsedSeconds: spatialSeconds),
        event.map { 1 - 0.62 * $0.crossing } ?? 1
      )
      // Orbit follows an ellipse around the listener. At the front it returns
      // near full presence; behind the listener it becomes quieter and darker.
      // Overhead: down to a fifth when the body is far off at the side, and a further 3 dB above full as it crosses over.
      let orbitDistance = overhead
        ? (1 - target.spatialDepth * Self.overheadFarDrop * (1 - orbitNear)) * (1 + (Self.overheadPeakGain - 1) * orbitNear)
        : 1 - target.spatialDepth * 0.5 * (1 - orbitNear)
      let requestedSpatialDistance = 1 + (orbitDistance - 1) * orbitMix
      // Categorical movement changes happen at stage boundaries. Slew their
      // output briefly so a new mode can never snap between stereo positions.
      let spatialSlew = 1 / max(1, sampleRate * 0.12)
      renderedPan += clamp(requestedPan - renderedPan, -spatialSlew, spatialSlew)
      renderedSpatialRoom += clamp(requestedSpatialRoom - renderedSpatialRoom, -spatialSlew, spatialSlew)
      renderedSpatialDistance += clamp(requestedSpatialDistance - renderedSpatialDistance, -spatialSlew, spatialSlew)
      let pan = renderedPan
      let spatialRoom = renderedSpatialRoom
      let spatialDistance = renderedSpatialDistance
      // Constant-sum amplitude panning makes depth perceptually legible:
      // pan -0.8 = 90/10 left/right, 0 = 50/50, +0.8 = 10/90.
      // The sum remains constant through the movement, avoiding a center bump.
      let leftSpatial = 1 - pan
      let rightSpatial = 1 + pan
      let smoothing = min(1, 1 / max(1, target.rampSeconds * sampleRate))
      let leftHz = max(20, target.binauralCarrierHz - target.deltaHz / 2)
      let rightHz = min(2_000, target.binauralCarrierHz + target.deltaHz / 2)
      let routeStep = 1 / max(1, sampleRate * 5.0)
      privateOutputMix += clamp(routeTarget - privateOutputMix, -routeStep, routeStep)
      gains[0] += (target.toneGain - gains[0]) * smoothing
      gains[1] += (target.binauralGain - gains[1]) * smoothing
      gains[2] += (target.noiseGain - gains[2]) * smoothing
      gains[3] += (target.masterGain - gains[3]) * smoothing
      // Every noise entrance and exit uses the same long envelope. A color
      // change first fades the old generator fully out, swaps it at silence,
      // then fades the new generator in so stage transitions cannot click.
      if target.noiseColor != renderedNoiseColor && (!isChangingNoiseColor || pendingNoiseColor != target.noiseColor) {
        if target.noiseColor != nil && renderedNoiseColor != nil && !isChangingNoiseColor && fadingFromNoiseColor == nil &&
          noiseEnvelope > 0.99 && target.noiseGain > 0.0001 {
          // One color of noise into another: blend them, so the bed never drops out between the two.
          fadingFromNoiseColor = renderedNoiseColor
          renderedNoiseColor = target.noiseColor
          noiseCrossfade = 0
          switch target.noiseColor {
          case "pink": pink = [Double](repeating: 0, count: 7)
          case "brown": brown = 0
          case "grey": greyLow = 0
          default: break
          }
        } else {
          pendingNoiseColor = target.noiseColor
          isChangingNoiseColor = true
        }
      }
      let noiseIsPresent = renderedNoiseColor != nil && target.noiseGain > 0.0001
      let noiseEnvelopeTarget = isChangingNoiseColor ? 0.0 : (noiseIsPresent ? 1.0 : 0.0)
      let noiseEnvelopeStep = 1 / max(1, sampleRate * 4.5)
      noiseEnvelope += clamp(noiseEnvelopeTarget - noiseEnvelope, -noiseEnvelopeStep, noiseEnvelopeStep)
      if isChangingNoiseColor && noiseEnvelope <= 0.0001 {
        renderedNoiseColor = pendingNoiseColor
        pendingNoiseColor = nil
        isChangingNoiseColor = false
        fadingFromNoiseColor = nil
        pink = [Double](repeating: 0, count: 7)
        brown = 0
        greyLow = 0
      }
      if fadingFromNoiseColor != nil {
        noiseCrossfade += 1.0 / max(1, sampleRate * Self.noiseCrossfadeSeconds)
        if noiseCrossfade >= 1.0 { fadingFromNoiseColor = nil }
      }
      // Rain is a different generator, so blend into and out of it instead of
      // swapping textures at the midpoint of a stage transition.
      let rainTarget = target.spatialMode == "rain" ? 1.0 : 0.0
      let rainStep = 1 / max(1, sampleRate * 4.5)
      rainMix += clamp(rainTarget - rainMix, -rainStep, rainStep)
      let oceanTarget = target.environment == "ocean" && target.environmentGain > 0.0001 ? 1.0 : 0.0
      let oceanStep = 1 / max(1, sampleRate * 4.5)
      oceanEnvelope += clamp(oceanTarget - oceanEnvelope, -oceanStep, oceanStep)
      let abyssalTarget = target.environment == "abyssal" && target.environmentGain > 0.0001 ? 1.0 : 0.0
      let abyssalStep = 1 / max(1, sampleRate * 6.0)
      abyssalEnvelope += clamp(abyssalTarget - abyssalEnvelope, -abyssalStep, abyssalStep)
      let windTarget = target.environment == "wind" && target.environmentGain > 0.0001 ? 1.0 : 0.0
      let windStep = 1 / max(1, sampleRate * 4.5)
      windEnvelope += clamp(windTarget - windEnvelope, -windStep, windStep)
      let fireTarget = target.environment == "fire" && target.environmentGain > 0.0001 ? 1.0 : 0.0
      let fireStep = 1 / max(1, sampleRate * 4.5)
      fireEnvelope += clamp(fireTarget - fireEnvelope, -fireStep, fireStep)
      let cosmicTarget = target.environment == "cosmic" && target.environmentGain > 0.0001 ? 1.0 : 0.0
      let cosmicStep = 1 / max(1, sampleRate * 4.5)
      cosmicEnvelope += clamp(cosmicTarget - cosmicEnvelope, -cosmicStep, cosmicStep)
      let forestTarget = target.environment == "forest" && target.environmentGain > 0.0001 ? 1.0 : 0.0
      let forestStep = 1 / max(1, sampleRate * 4.5)
      forestEnvelope += clamp(forestTarget - forestEnvelope, -forestStep, forestStep)
      // The sanctum is the Temple's hall with its own character, so it shares this path.
      let templeSpaceTarget = (target.environment == "temple" || target.environment == "sanctum") && target.environmentGain > 0.0001 ? 1.0 : 0.0
      let templeSpaceStep = 1 / max(1, sampleRate * 4.5)
      templeSpaceEnvelope += clamp(templeSpaceTarget - templeSpaceEnvelope, -templeSpaceStep, templeSpaceStep)
      let sanctumTarget = target.environment == "sanctum" && target.environmentGain > 0.0001 ? 1.0 : 0.0
      sanctumEnvelope += clamp(sanctumTarget - sanctumEnvelope, -templeSpaceStep, templeSpaceStep)
      // Temple is its own independent layer (like tone/binaural/noise), not tied
      // to the mutually-exclusive environment selector.
      let templeTarget = target.templeGain > 0.0001 ? 1.0 : 0.0
      let templeStep = 1 / max(1, sampleRate * 4.5)
      // Pick a fresh (seeded) fundamental and start from silence right as temple
      // fades in, so re-engaging it always begins cleanly rather than resuming
      // mid-swell from whatever partial amplitudes were left over.
      if templeTarget > 0 && templeEnvelope <= 0.0001 {
        let templeBase = 196 + abs(nextTempleWhite()) * 51
        for index in 0..<4 {
          templeFreqs[index] = templeBase * Self.templeRatios[index]
          templePhases[index] = 0
          templeAmps[index] = 0
        }
      }
      templeEnvelope += clamp(templeTarget - templeEnvelope, -templeStep, templeStep)
      // Preserve the selected fundamental while adding restrained octave and
      // fifth partials. Their combined level is compensated so warmth changes
      // timbre rather than producing an abrupt loudness jump.
      let warmth = target.harmonicWarmth
      let carrierBody = sin(phases[0]) + warmth * (sin(phases[3]) * 0.22 + sin(phases[4]) * 0.14)
      let carrier = carrierBody / (1 + warmth * 0.18) * gains[0]
      let colorNoise: Double
      if let leavingNoiseColor = fadingFromNoiseColor {
        let incoming = nextNoise(renderedNoiseColor)
        let outgoing = nextNoise(leavingNoiseColor)
        let blendAngle = noiseCrossfade * Double.pi / 2
        colorNoise = outgoing * cos(blendAngle) + incoming * sin(blendAngle)
      } else {
        colorNoise = nextNoise(renderedNoiseColor)
      }
      // A high cut on the bed (two poles, 12 dB per octave), so a world's own sound is not covered by hiss above it.
      noiseCutSmoothed += (target.noiseHighCutHz - noiseCutSmoothed) / max(1, sampleRate * Self.noiseCutSmoothSeconds)
      let rawNoise: Double
      if noiseCutSmoothed < Self.noiseCutOffHz {
        let cutCoefficient = 1 - exp(-2 * Double.pi * noiseCutSmoothed / sampleRate)
        noiseCutOne += cutCoefficient * (colorNoise - noiseCutOne)
        noiseCutTwo += cutCoefficient * (noiseCutOne - noiseCutTwo)
        rawNoise = noiseCutTwo
      } else {
        noiseCutOne = colorNoise
        noiseCutTwo = colorNoise
        rawNoise = colorNoise
      }
      let orbitShadow = orbitMix * target.spatialDepth * (1 - orbitNear)
      let orbitFilterCoefficient = 0.06 + 0.94 * (1 - orbitShadow)
      orbitNoiseFilter += orbitFilterCoefficient * (rawNoise - orbitNoiseFilter)
      let orbitShapedNoise = rawNoise * (1 - orbitShadow) + orbitNoiseFilter * orbitShadow
      let noise = orbitShapedNoise * gains[2] * noiseEnvelope
      let movesTone = target.spatialTarget == "tone" || target.spatialTarget == "both"
      let movesNoise = target.spatialTarget == "noise" || target.spatialTarget == "both"
      let leftCarrier = carrier * (movesTone ? leftSpatial * spatialDistance : spatialRoom)
      let rightCarrier = carrier * (movesTone ? rightSpatial * spatialDistance : spatialRoom)
      let baseLeftNoise: Double
      let baseRightNoise: Double
      if target.noiseWidth > 0.0001 || target.noiseDriftDb > 0.0001 {
        // A wide bed: different noise in each ear, and each ear's level drifting on its own irregular schedule.
        let side = bedSide.next(sampleRate: sampleRate, incoming: renderedNoiseColor, outgoing: fadingFromNoiseColor, blend: noiseCrossfade, cutHz: noiseCutSmoothed) * gains[2] * noiseEnvelope
        bedDrift.render(sampleRate: sampleRate, depthDb: target.noiseDriftDb, seconds: target.noiseDriftSeconds)
        let width = target.noiseWidth
        let widthNorm = 1.0 / (1.0 + width * width).squareRoot()
        baseLeftNoise = (noise + width * side) * widthNorm * bedDrift.left * (movesNoise ? leftSpatial : 1)
        baseRightNoise = (noise - width * side) * widthNorm * bedDrift.right * (movesNoise ? rightSpatial : 1)
      } else {
        baseLeftNoise = noise * (movesNoise ? leftSpatial : 1)
        baseRightNoise = noise * (movesNoise ? rightSpatial : 1)
      }
      let rainNoise = nextRainNoise(target)
      let rainGain = gains[2] * noiseEnvelope
      let leftNoise = (baseLeftNoise * (1 - rainMix) + rainNoise.left * rainGain * rainMix) * spatialDistance
      let rightNoise = (baseRightNoise * (1 - rainMix) + rainNoise.right * rainGain * rainMix) * spatialDistance
      let ocean = oceanEnvelope > 0.0001
        ? nextOcean(elapsedSeconds: spatialSeconds, intensity: target.environmentIntensity, presence: target.identityPresence, density: target.identityDensity, variety: target.identityVariety)
        : (left: 0.0, right: 0.0)
      let oceanGain = target.environmentGain * oceanEnvelope
      let abyssal = abyssalEnvelope > 0.0001
        ? nextAbyssal(elapsedSeconds: spatialSeconds, intensity: target.environmentIntensity, presence: target.identityPresence, density: target.identityDensity, variety: target.identityVariety)
        : (left: 0.0, right: 0.0)
      let abyssalGain = target.environmentGain * abyssalEnvelope
      let wind = windEnvelope > 0.0001
        ? nextWind(elapsedSeconds: spatialSeconds, intensity: target.environmentIntensity)
        : (left: 0.0, right: 0.0)
      let windGain = target.environmentGain * windEnvelope
      let fire = fireEnvelope > 0.0001
        ? nextFire(elapsedSeconds: spatialSeconds, intensity: target.environmentIntensity, presence: target.identityPresence, density: target.identityDensity, variety: target.identityVariety)
        : (left: 0.0, right: 0.0)
      let fireGain = target.environmentGain * fireEnvelope
      let cosmic = cosmicEnvelope > 0.0001
        ? nextCosmic(elapsedSeconds: spatialSeconds, intensity: target.environmentIntensity, presence: target.identityPresence, density: target.identityDensity, variety: target.identityVariety)
        : (left: 0.0, right: 0.0)
      let cosmicGain = target.environmentGain * cosmicEnvelope
      let forest = forestEnvelope > 0.0001
        ? nextForest(elapsedSeconds: spatialSeconds, intensity: target.environmentIntensity, presence: target.identityPresence, density: target.identityDensity, variety: target.identityVariety)
        : (left: 0.0, right: 0.0)
      let forestGain = target.environmentGain * forestEnvelope
      let templeSpace = templeSpaceEnvelope > 0.0001
        ? nextTempleSpace(elapsedSeconds: spatialSeconds, intensity: target.environmentIntensity, presence: target.identityPresence, density: target.identityDensity, variety: target.identityVariety)
        : (left: 0.0, right: 0.0)
      let templeSpaceGain = target.environmentGain * templeSpaceEnvelope
      let temple = templeEnvelope > 0.0001
        ? nextTemple(elapsedSeconds: spatialSeconds, intensity: target.templeIntensity)
        : (left: 0.0, right: 0.0)
      let templeLevel = target.templeGain * templeEnvelope
      let cue = nextCue()
      let sampleNowMs = bufferStartMs + Double(frame) * 1_000 / sampleRate
      let sleepGain = target.sleepEndMs.map { min(1, max(0, ($0 - sampleNowMs) / 6_000)) } ?? 1
      // Fixed staging keeps a single layer comfortably audible while leaving
      // room for all three layers. The final tanh stage is effectively unity
      // at normal levels and rounds only extreme peaks instead of hard-clipping.
      let pulseEnvelope = 0.12 + 0.88 * (0.5 - 0.5 * cos(phases[6]))
      // The binaural layer breathes: its level rises over an inhale and eases back over an exhale.
      binauralBreath.render(sampleRate: sampleRate, depthDb: target.binauralBreathDb, inhaleSeconds: target.binauralBreathInSeconds, exhaleSeconds: target.binauralBreathOutSeconds, variation: target.binauralBreathVariation)
      let binauralLevel = gains[1] * binauralBreath.gain
      // The single pair, or a stack of pairs for the worlds that ask for one (Mirror); with the stack off this is the pair untouched.
      binauralStack.render(
        sampleRate: sampleRate, stack: target.binauralStack, arrivalMix: target.binauralArrivalMix,
        arrivalCarrierHz: target.binauralArrivalCarrierHz, arrivalDeltaHz: target.binauralArrivalDeltaHz,
        carrierHz: target.binauralCarrierHz, deltaHz: target.deltaHz,
        mainLeft: sin(phases[1]), mainRight: sin(phases[2]), mainSpeaker: sin(phases[5]), pulse: pulseEnvelope
      )
      let speakerPulse = binauralStack.speaker * binauralLevel * spatialRoom
      let leftEntrainment = binauralStack.left * binauralLevel * spatialRoom * privateOutputMix + speakerPulse * (1 - privateOutputMix)
      let rightEntrainment = binauralStack.right * binauralLevel * spatialRoom * privateOutputMix + speakerPulse * (1 - privateOutputMix)
      mirrorGlass.render(sampleRate: sampleRate, glassLow: target.mirrorGlassLow, glassHigh: target.mirrorGlassHigh, chord: target.mirrorChord, air: target.mirrorAir, breath: binauralBreath.gain, space: target.mirrorSpace)
      mirrorAnchor.render(sampleRate: sampleRate, level: target.mirrorAnchor, minSeconds: target.mirrorAnchorMinS, maxSeconds: target.mirrorAnchorMaxS, salience: worldSalience, walk: mirrorWalk)
      mirrorWalk.render(sampleRate: sampleRate)
      mirrorRoom.render(sampleRate: sampleRate, inLeft: mirrorGlass.sendLeft + mirrorWalk.sendLeft, inRight: mirrorGlass.sendRight + mirrorWalk.sendRight, space: mirrorGlass.spaceNow)
      let thresholdDepth = threshold?.depth ?? 0
      let thresholdMotion = threshold?.motion ?? 0
      let harmonicTranslation = nextHarmonicTranslation(target)
      let shepardDescent = nextThresholdShepard(progress: thresholdDepth, motion: thresholdMotion) * target.environmentGain * 0.075
      let thresholdCenter = harmonicTranslation + shepardDescent
      let rawEnvironmentLeft = ocean.left * oceanGain + abyssal.left * abyssalGain + wind.left * windGain + fire.left * fireGain + cosmic.left * cosmicGain + forest.left * forestGain + templeSpace.left * templeSpaceGain + temple.left * templeLevel + thresholdCenter
      let rawEnvironmentRight = ocean.right * oceanGain + abyssal.right * abyssalGain + wind.right * windGain + fire.right * fireGain + cosmic.right * cosmicGain + forest.right * forestGain + templeSpace.right * templeSpaceGain + temple.right * templeLevel + thresholdCenter
      let thresholdCutoff = 5_500 / (1 + 2.928571 * thresholdDepth)
      let thresholdFilter = tau * thresholdCutoff / (sampleRate + tau * thresholdCutoff)
      thresholdEnvironmentLowLeft += thresholdFilter * (rawEnvironmentLeft - thresholdEnvironmentLowLeft)
      thresholdEnvironmentLowRight += thresholdFilter * (rawEnvironmentRight - thresholdEnvironmentLowRight)
      thresholdNoiseLowLeft += thresholdFilter * (leftNoise - thresholdNoiseLowLeft)
      thresholdNoiseLowRight += thresholdFilter * (rightNoise - thresholdNoiseLowRight)
      let darkEnvironmentLeft = rawEnvironmentLeft * (1 - thresholdDepth) + thresholdEnvironmentLowLeft * thresholdDepth
      let darkEnvironmentRight = rawEnvironmentRight * (1 - thresholdDepth) + thresholdEnvironmentLowRight * thresholdDepth
      let delayLeftFrames = min(thresholdDelayLeft.count - 1, max(1, Int(sampleRate * 0.031)))
      let delayRightFrames = min(thresholdDelayRight.count - 1, max(1, Int(sampleRate * 0.043)))
      let delayedLeft = thresholdDelayLeft[(thresholdDelayIndex - delayLeftFrames + thresholdDelayLeft.count) % thresholdDelayLeft.count]
      let delayedRight = thresholdDelayRight[(thresholdDelayIndex - delayRightFrames + thresholdDelayRight.count) % thresholdDelayRight.count]
      thresholdDelayLeft[thresholdDelayIndex] = darkEnvironmentLeft + delayedRight * 0.18
      thresholdDelayRight[thresholdDelayIndex] = darkEnvironmentRight + delayedLeft * 0.18
      thresholdDelayIndex = (thresholdDelayIndex + 1) % thresholdDelayLeft.count
      let thresholdWet = thresholdDepth * 0.08
      let expandedEnvironmentLeft = darkEnvironmentLeft * (1 - thresholdWet) + delayedLeft * thresholdWet
      let expandedEnvironmentRight = darkEnvironmentRight * (1 - thresholdWet) + delayedRight * thresholdWet
      let environmentMid = (expandedEnvironmentLeft + expandedEnvironmentRight) * 0.5
      let thresholdWidth = 1 + thresholdDepth * 0.12
      let environmentSide = (expandedEnvironmentLeft - expandedEnvironmentRight) * 0.5 * thresholdWidth * (recognitionSpace?.width ?? 1)
      let recognitionGain = recognitionSpace?.gain ?? 1
      // The shared spatial layer sits on the world's environment sound (exactly the input when its level is 0).
      worldSpace.render(sampleRate: sampleRate, inLeft: (environmentMid + environmentSide) * recognitionGain, inRight: (environmentMid - environmentSide) * recognitionGain, space: target.worldSpace)
      let shapedEnvironmentLeft = worldSpace.left
      let shapedEnvironmentRight = worldSpace.right
      let recognitionNoiseGain = max(0.0, 1.0 - Self.recognitionNoiseThinning * (1.0 - recognitionGain))
      let thresholdNoiseMix = thresholdDepth * 0.72
      let shapedNoiseLeft = (leftNoise * (1 - thresholdNoiseMix) + thresholdNoiseLowLeft * thresholdNoiseMix) * recognitionNoiseGain
      let shapedNoiseRight = (rightNoise * (1 - thresholdNoiseMix) + thresholdNoiseLowRight * thresholdNoiseMix) * recognitionNoiseGain
      let voice = nextVoice()
      let voiceDuckTarget = voiceActive ? Self.voiceBedDuck : 1.0
      let voiceDuckStep = (1.0 - Self.voiceBedDuck) / (sampleRate * (voiceDuckTarget < voiceBedGain ? Self.voiceDuckAttackSeconds : Self.voiceDuckReleaseSeconds))
      voiceBedGain += clamp(voiceDuckTarget - voiceBedGain, -voiceDuckStep, voiceDuckStep)
      let leftMix = ((leftCarrier + leftEntrainment + shapedNoiseLeft + shapedEnvironmentLeft + mirrorGlass.left + mirrorWalk.left + mirrorRoom.left) * voiceBedGain + cue.left + voice) * gains[3] * journeyFade * sleepGain * 0.32
      let rightMix = ((rightCarrier + rightEntrainment + shapedNoiseRight + shapedEnvironmentRight + mirrorGlass.right + mirrorWalk.right + mirrorRoom.right) * voiceBedGain + cue.right + voice) * gains[3] * journeyFade * sleepGain * 0.32
      left[frame] = Float(softLimit(leftMix))
      right[frame] = Float(softLimit(rightMix))
      phases[0] = fmod(phases[0] + tau * target.carrierHz / sampleRate, tau)
      phases[1] = fmod(phases[1] + tau * leftHz / sampleRate, tau)
      phases[2] = fmod(phases[2] + tau * rightHz / sampleRate, tau)
      phases[3] = fmod(phases[3] + tau * target.carrierHz * 2 / sampleRate, tau)
      phases[4] = fmod(phases[4] + tau * target.carrierHz * 1.5 / sampleRate, tau)
      phases[5] = fmod(phases[5] + tau * target.binauralCarrierHz / sampleRate, tau)
      phases[6] = fmod(phases[6] + tau * target.deltaHz / sampleRate, tau)
      worldSalience.advanceFrame()
    }

    lock.lock()
    if activeTimeline != nil, generation == timelineGeneration { timelineElapsedFrames += Double(frameCount) }
    totalRenderedFrames += Double(frameCount)
    let renderedSoFar = totalRenderedFrames
    lock.unlock()
    renderElapsedFrames += Double(frameCount)

    if let endMs = baseTarget.sleepEndMs, bufferStartMs >= endMs, !sleepStopScheduled {
      lock.lock()
      sleepStopScheduled = true
      lastTimerCompletionAtMs = InnerAudioWallClock.nowMs()
      lock.unlock()
      // Rendered frames and how long past its end the timer was when it fired
      // tell an ordinary ending (small age, many frames) from a stale timer
      // (large age, almost no frames).
      recordDiagnostic("sleep_timer_fired", extras: [
        "detail": "ageMs=\(Int64(bufferStartMs - endMs)) rendered=\(Int64(renderedSoFar))"
      ])
      DispatchQueue.main.async { [weak self] in self?.stop(reason: "sleep_timer") }
    }
  }

  private func nextNoise(_ color: String?) -> Double {
    guard let color else { return 0 }
    let white = nextWhite()
    switch color {
    case "pink":
      pink[0] = 0.99886 * pink[0] + white * 0.0555179
      pink[1] = 0.99332 * pink[1] + white * 0.0750759
      pink[2] = 0.96900 * pink[2] + white * 0.1538520
      pink[3] = 0.86650 * pink[3] + white * 0.3104856
      pink[4] = 0.55000 * pink[4] + white * 0.5329522
      pink[5] = -0.7616 * pink[5] - white * 0.0168980
      let value = pink[0] + pink[1] + pink[2] + pink[3] + pink[4] + pink[5] + pink[6] + white * 0.5362
      pink[6] = white * 0.115926
      return value * 0.11
    case "brown":
      brown = (brown + 0.02 * white) / 1.02
      return brown * 3.5
    case "grey":
      greyLow += 0.015 * (white - greyLow)
      return (white - greyLow) * 0.7
    default: return white
    }
  }

  private func spatialPan(_ target: Parameters, elapsedSeconds: Double) -> Double {
    guard target.spatialMode != "still", target.spatialDepth > 0 else { return 0 }
    let phase = elapsedSeconds * target.spatialRate * Double.pi * 2 / 60
    let movement: Double
    if target.spatialMode == "rain" {
      return 0
    } else if target.spatialMode == "orbit" {
      movement = sin(phase)
    } else if target.spatialMode == "vortex" {
      // A spiral's swing widens and narrows as it turns, rather than tracing
      // orbit's constant-radius circle — it reads as being pulled inward and
      // released rather than simply revolving.
      movement = sin(phase) * (0.75 + 0.25 * sin(phase * 0.33))
    } else if target.spatialMode == "channelTest" {
      // Four-second diagnostic cycle: hold left, cross smoothly, hold right,
      // then cross back. This deliberately ignores the creative rate control.
      let cycle = elapsedSeconds.truncatingRemainder(dividingBy: 4) / 4
      if cycle < 0.4 {
        movement = -1
      } else if cycle < 0.5 {
        let t = (cycle - 0.4) / 0.1
        movement = -1 + 2 * (t * t * (3 - 2 * t))
      } else if cycle < 0.9 {
        movement = 1
      } else {
        let t = (cycle - 0.9) / 0.1
        movement = 1 - 2 * (t * t * (3 - 2 * t))
      }
    } else if target.spatialMode == "pendulum" {
      movement = sin(phase)
    } else if target.spatialMode == "overhead" {
      movement = overheadDirection(elapsedSeconds, cyclesPerMinute: target.spatialRate) * (2 * overheadEase(elapsedSeconds, cyclesPerMinute: target.spatialRate) - 1)
    } else if target.spatialMode == "swoosh" {
      let cycle = phase.truncatingRemainder(dividingBy: Double.pi * 2) / (Double.pi * 2)
      if cycle < 0.38 {
        movement = 1
      } else if cycle < 0.5 {
        let t = (cycle - 0.38) / 0.12
        let smooth = t * t * (3 - 2 * t)
        movement = 1 - 2 * smooth
      } else if cycle < 0.88 {
        movement = -1
      } else {
        let t = (cycle - 0.88) / 0.12
        let smooth = t * t * (3 - 2 * t)
        movement = -1 + 2 * smooth
      }
    } else {
      // Related slow curves create an organic path while remaining continuous
      // and deterministic through pause, resume, and timeline seeking.
      movement = sin(phase) * 0.68 + sin(phase * 0.43 + 1.7) * 0.22 + sin(phase * 1.71 + 4.1) * 0.1
    }
    return clamp(movement * target.spatialDepth, -0.8, 0.8)
  }

  /// The overhead pass: a heavy body crossing over the listener from one side to the other in `overheadPassSeconds`,
  /// once a cycle, then resting out at the far side while the next pass is awaited. Passes alternate direction.
  /// Progress through this cycle's pass, 0 before it and 1 after it.
  private func overheadProgress(_ elapsedSeconds: Double, cyclesPerMinute: Double) -> Double {
    let period = 60.0 / max(0.5, cyclesPerMinute)
    let passSeconds = min(Self.overheadPassSeconds, period * 0.5)
    let within = elapsedSeconds - floor(elapsedSeconds / period) * period
    return clamp((within - (period - passSeconds) / 2) / passSeconds, 0, 1)
  }

  /// The pass eased so it moves fastest as it crosses overhead.
  private func overheadEase(_ elapsedSeconds: Double, cyclesPerMinute: Double) -> Double {
    let progress = overheadProgress(elapsedSeconds, cyclesPerMinute: cyclesPerMinute)
    return progress * progress * (3 - 2 * progress)
  }

  private func overheadDirection(_ elapsedSeconds: Double, cyclesPerMinute: Double) -> Double {
    let period = 60.0 / max(0.5, cyclesPerMinute)
    return Int64(floor(elapsedSeconds / period)) % 2 == 0 ? 1.0 : -1.0
  }

  /// 1 as the body crosses overhead, falling to 0 at the sides and between passes.
  private func overheadProximity(_ elapsedSeconds: Double, cyclesPerMinute: Double) -> Double {
    let shape = sin(Double.pi * overheadProgress(elapsedSeconds, cyclesPerMinute: cyclesPerMinute))
    return shape * shape
  }

  private func spatialCenterGain(_ target: Parameters, elapsedSeconds: Double) -> Double {
    guard target.spatialDepth > 0 else { return 1 }
    switch target.spatialMode {
    case "drift":
      return 1 - 0.14 * target.spatialDepth
    case "pendulum":
      return 1 - 0.24 * target.spatialDepth
    case "swoosh":
      let phase = elapsedSeconds * target.spatialRate * Double.pi * 2 / 60
      let cycle = phase.truncatingRemainder(dividingBy: Double.pi * 2) / (Double.pi * 2)
      let crossingProgress: Double?
      if cycle >= 0.38 && cycle < 0.5 {
        crossingProgress = (cycle - 0.38) / 0.12
      } else if cycle >= 0.88 {
        crossingProgress = (cycle - 0.88) / 0.12
      } else {
        crossingProgress = nil
      }
      // A sine window reaches its deepest point halfway through the crossing
      // and returns smoothly to the full mix as the noise settles.
      let crossing = crossingProgress.map { sin(Double.pi * $0) } ?? 0
      let maximumDuck = 0.58 * target.spatialDepth
      return 1 - maximumDuck * crossing
    case "rain":
      return 1 - 0.12 * target.spatialDepth
    case "orbit":
      return 1 - 0.2 * target.spatialDepth
    case "vortex":
      return 1 - 0.3 * target.spatialDepth
    default:
      return 1
    }
  }

  private func cueEventAt(_ timeline: AudioTimeline, atMs: Double) -> CueEvent? {
    var cursor = 0.0
    for stage in timeline.stages {
      for event in stage.cueEvents where cursor + event.atMs == atMs { return event }
      cursor += stage.durationMs
    }
    return nil
  }

  /// True while a due cue should wait for playback to settle after a resume. The cue stays
  /// pending (the fire threshold is not advanced), so it plays on the first frame after the
  /// window and the receipt shows the delay as drift. Recorded once per cue.
  private func holdCue(_ timeline: AudioTimeline, cueFireMs: Double, elapsedMs: Double) -> Bool {
    guard cueEventAt(timeline, atMs: cueFireMs)?.recognitionSpace == true else { return false }
    let lateMs = elapsedMs - cueFireMs
    if lateMs >= Self.cueMaxHoldMs { return false }
    let settling = elapsedMs < cueHoldUntilMs
    let behindPlayingCue = cueActive && lateMs > Self.cueLateMs
    if !settling && !behindPlayingCue { return false }
    let cueId = cueIdAt(timeline, atMs: cueFireMs)
    if heldCueId != cueId {
      heldCueId = cueId
      recordDiagnostic("recognition_signal_held", extras: [
        "cueId": cueId,
        "scheduledPositionMs": cueFireMs,
        "holdUntilPositionMs": max(cueHoldUntilMs, elapsedMs),
      ])
    }
    return true
  }

  private func cueIdAt(_ timeline: AudioTimeline, atMs: Double) -> String {
    cueEventAt(timeline, atMs: atMs)?.id ?? "unknown"
  }

  // Not loop-aware: a scheduled cue re-crossing the wrap boundary of a
  // looping timeline won't refire. None of today's journeys loop, so this
  // is left simple rather than tracking fired-state per lap.
  private func timelineCueEventMs(_ timeline: AudioTimeline, elapsedMs: Double, afterMs: Double) -> Double? {
    var cursor = 0.0
    for stage in timeline.stages {
      for event in stage.cueEvents {
        let globalAtMs = cursor + event.atMs
        if globalAtMs > afterMs && globalAtMs <= elapsedMs { return globalAtMs }
      }
      cursor += stage.durationMs
    }
    return nil
  }

  /// Opens a quiet field around overnight recognition cues. The curve comes
  /// from timeline position, keeping it sample-smooth through every callback.
  private func timelineRecognitionSpace(_ timeline: AudioTimeline, elapsedMs: Double) -> (gain: Double, width: Double)? {
    var cursor = 0.0
    var bestGain = 1.0
    var bestWidth = 1.0
    var active = false
    for stage in timeline.stages {
      for event in stage.cueEvents where event.recognitionSpace {
        let relativeMs = elapsedMs - (cursor + event.atMs)
        let recoveryMs = event.recoverySeconds * 1_000
        let steadyAfterMs = min(10_000, recoveryMs * 0.4)
        let progress: Double
        if relativeMs < -20_000 || relativeMs > recoveryMs {
          continue
        } else if relativeMs < -10_000 {
          progress = smoothStep((relativeMs + 20_000) / 10_000) * 0.45
        } else if relativeMs < 0 {
          progress = 0.45 + smoothStep((relativeMs + 10_000) / 10_000) * 0.45
        } else if relativeMs <= steadyAfterMs {
          progress = 0.9
        } else {
          progress = 0.9 * (1 - smoothStep((relativeMs - steadyAfterMs) / max(1, recoveryMs - steadyAfterMs)))
        }
        let gain = 1 - progress * 0.46
        if gain < bestGain {
          bestGain = gain
          bestWidth = 1 + progress * 0.18
          active = true
        }
      }
      cursor += stage.durationMs
    }
    return active ? (gain: bestGain, width: bestWidth) : nil
  }

  private func smoothStep(_ value: Double) -> Double {
    let bounded = clamp(value, 0, 1)
    return bounded * bounded * (3 - 2 * bounded)
  }

  private func startCue(gainScale: Double = 1, fadeInMs: Double = 0) {
    lock.lock()
    activeCueSamplesLeft = recognitionSignalSamplesLeft
    activeCueSamplesRight = recognitionSignalSamplesRight
    activeCueSampleRate = recognitionSignalSampleRate
    activeCueGain = recognitionSignalGain * clamp(gainScale, 0.1, 2)
    activeCueFadeFrames = fadeInMs / 1_000 * sampleRate
    lock.unlock()
    cueActive = true
    cueElapsedFrames = 0
    // Left and right are always the same length (mono duplicates into both), so either can stand for frame count.
    cueTotalFrames = activeCueSamplesLeft.isEmpty
      ? sampleRate * Self.cueTotalSeconds
      : Double(activeCueSamplesLeft.count) / activeCueSampleRate * sampleRate
    cueLeftCombs = Self.cueLeftCombMs.map { ms in
      let delaySamples = max(1, Int(ms / 1_000 * sampleRate))
      return CombFilter(delaySamples: delaySamples, feedback: Self.combFeedback(forRt60: Self.cueReverbRt60, delaySamples: delaySamples, sampleRate: sampleRate))
    }
    cueRightCombs = Self.cueRightCombMs.map { ms in
      let delaySamples = max(1, Int(ms / 1_000 * sampleRate))
      return CombFilter(delaySamples: delaySamples, feedback: Self.combFeedback(forRt60: Self.cueReverbRt60, delaySamples: delaySamples, sampleRate: sampleRate))
    }
    cueLeftAllpasses = Self.cueLeftAllpassMs.map { ms in AllpassFilter(delaySamples: max(1, Int(ms / 1_000 * sampleRate))) }
    cueRightAllpasses = Self.cueRightAllpassMs.map { ms in AllpassFilter(delaySamples: max(1, Int(ms / 1_000 * sampleRate))) }
  }

  private func timelineSpatialEvent(_ timeline: AudioTimeline, elapsedMs rawElapsedMs: Double) -> (pan: Double, crossing: Double)? {
    guard timeline.totalDurationMs > 0 else { return nil }
    let elapsedMs = timeline.loop
      ? rawElapsedMs.truncatingRemainder(dividingBy: timeline.totalDurationMs)
      : min(rawElapsedMs, timeline.totalDurationMs)
    var cursor = 0.0
    for stage in timeline.stages {
      let localMs = elapsedMs - cursor
      if localMs >= 0 && localMs < stage.durationMs {
        for event in stage.spatialEvents where localMs >= event.atMs && localMs <= event.atMs + event.durationMs {
          let progress = clamp((localMs - event.atMs) / event.durationMs, 0, 1)
          let smooth = progress * progress * (3 - 2 * progress)
          let direction = event.direction == "left" ? -1.0 : 1.0
          return (pan: (-direction + 2 * direction * smooth) * event.depth, crossing: sin(Double.pi * progress))
        }
        return nil
      }
      cursor += stage.durationMs
    }
    return nil
  }

  private func nextRainNoise(_ target: Parameters) -> (left: Double, right: Double) {
    var left = 0.0
    var right = 0.0
    for index in rainPockets.indices {
      var pocket = rainPockets[index]
      if pocket.framesRemaining <= 0 {
        pocket.targetPan = clamp(nextPocketWhite(&pocket.random) * 0.8, -0.8, 0.8)
        pocket.targetLevel = 0.08 + abs(nextPocketWhite(&pocket.random)) * 0.34
        let speedScale = clamp(target.spatialRate / 1.2, 0.35, 2.5)
        pocket.framesRemaining = sampleRate * (0.45 + abs(nextPocketWhite(&pocket.random)) * 2.2) / speedScale
      }
      let step = min(1, 1 / max(1, pocket.framesRemaining))
      pocket.pan += (pocket.targetPan - pocket.pan) * step
      pocket.level += (pocket.targetLevel - pocket.level) * step
      pocket.framesRemaining -= 1
      let white = nextPocketWhite(&pocket.random)
      let value: Double
      switch target.noiseColor {
      case "brown":
        pocket.filter = (pocket.filter + 0.02 * white) / 1.02
        value = pocket.filter * 3.2
      case "grey":
        pocket.filter += 0.015 * (white - pocket.filter)
        value = (white - pocket.filter) * 0.65
      case "pink":
        pocket.filter += 0.075 * (white - pocket.filter)
        value = (pocket.filter * 0.8 + white * 0.2) * 1.6
      default:
        value = white
      }
      left += value * pocket.level * (1 - pocket.pan)
      right += value * pocket.level * (1 + pocket.pan)
      rainPockets[index] = pocket
    }
    return (left * 0.42, right * 0.42)
  }

  private func nextPocketWhite(_ state: inout UInt64) -> Double {
    state ^= state << 13; state ^= state >> 7; state ^= state << 17
    return Double(state & 0x00ff_ffff) / Double(0x007f_ffff) - 1
  }

  private func nextOcean(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double) -> (left: Double, right: Double) {
    oceanModel.render(sampleRate: sampleRate, intensity: intensity, salience: worldSalience, identityPresence: presence, identityDensity: density, identityVariety: variety)
    oceanGulls.render(sampleRate: sampleRate, intensity: intensity, density: density, salience: worldSalience)
    return (oceanModel.left + oceanGulls.left, oceanModel.right + oceanGulls.right)
  }

  private func nextAbyssal(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double) -> (left: Double, right: Double) {
    abyssalModel.render(sampleRate: sampleRate, intensity: intensity, elapsedSeconds: elapsedSeconds, salience: worldSalience, presence: presence, density: density, variety: variety)
    return (abyssalModel.left, abyssalModel.right)
  }

  private func nextWind(elapsedSeconds: Double, intensity: Double) -> (left: Double, right: Double) {
    let shared = nextWindWhite()
    windBody += 0.012 * (shared - windBody)
    let rawGust = clamp(
      0.52 + 0.3 * sin(elapsedSeconds * Double.pi * 2 / 6.3 + 0.6)
        + 0.2 * sin(elapsedSeconds * Double.pi * 2 / 17.8 + 2.4),
      0,
      1
    )
    let gust = rawGust * rawGust * (3 - 2 * rawGust)
    let leftWhite = nextWindWhite()
    let rightWhite = nextWindWhite()
    windAirLeft += 0.045 * (leftWhite - windAirLeft)
    windAirRight += 0.045 * (rightWhite - windAirRight)
    let pressure = windBody * (1.2 + intensity * 0.8 + gust * (1.3 + intensity * 2.2))
    let airLevel = 0.08 + intensity * 0.08 + gust * (0.3 + intensity * 0.44)
    let leftAir = (leftWhite - windAirLeft * 0.72) * airLevel
    let rightAir = (rightWhite - windAirRight * 0.72) * airLevel
    let pass = sin(elapsedSeconds * Double.pi * 2 / 11.5 + sin(elapsedSeconds / 19)) * 0.26
    return (pressure + leftAir * (1 - pass), pressure + rightAir * (1 + pass))
  }

  private func nextWindWhite() -> Double {
    windRandom ^= windRandom << 13; windRandom ^= windRandom >> 7; windRandom ^= windRandom << 17
    return Double(windRandom & 0x00ff_ffff) / Double(0x007f_ffff) - 1
  }

  private func nextFire(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double) -> (left: Double, right: Double) {
    fireModel.render(sampleRate: sampleRate, intensity: intensity, presence: presence, density: density, variety: variety, salience: worldSalience)
    return (fireModel.left, fireModel.right)
  }

  /// One color of noise blends into another over this long.
  private static let noiseCrossfadeSeconds = 4.5
  /// The bed's high cut counts as off at or above this, and moves to a new setting over this long.
  private static let noiseCutOffHz = 19_990.0
  private static let noiseCutSmoothSeconds = 3.0
  /// How much of the world's quieting the noise bed follows around a recognition cue: about 6 dB at the center of the quiet field.
  private static let recognitionNoiseThinning = 1.2
  /// How much of the Temple footsteps reach the shared room, versus everything else in the space at full strength.
  private static let templeFootstepsRoomSend = 0.55
  /// How loud a called Aum stands over the Sanctum's chorus, against the Temple's own level of 1.
  private static let sanctumAumLevel = 0.8
  /// The Sanctum's footsteps, against the Temple's own level of 1: about -8 dB.
  private static let sanctumFootstepsLevel = 0.4
  /// How much of the Temple's reverb send the Sanctum's footsteps keep: they sit mostly dry, like a nearby real sound.
  private static let sanctumFootstepsRoomRatio = 0.25
  /// How long the overhead body takes to cross from one side to the other.
  private static let overheadPassSeconds = 4.5
  /// How much quieter the passing body is, at depth 1, when it is far off at the side: down to a fifth.
  private static let overheadFarDrop = 0.8
  /// The extra level as the body crosses directly overhead, against full: +3 dB, for the weight of it.
  private static let overheadPeakGain = 1.41
  /// How much of the hall's air and breath remains in the Sanctum: a faint stone hush under the drone.
  private static let sanctumAirLevel = 0.12
  /// A called Aum is never quieter than this presence, so it still sounds when the chorus has fallen away.
  private static let sanctumAumMinPresence = 1.0

  // The lucidity cue: a fixed, non-seeded ascending three-note motif (the
  // same 400/600/800 Hz contour used in published targeted-lucidity-
  // reactivation research) with a slow harmonic swell and a wide reverb
  // tail. Unlike every other generator in this file, nothing here may vary
  // between plays -- a listener trained on this exact sound needs to hear
  // the exact same sound again later, so it must render identically every
  // time.
  private static let cueNoteHz = [400.0, 600.0, 800.0]
  private static let cueNoteStarts = [0.0, 0.93, 1.86]
  // Recorded voice guidance in the waking preparation. Played at file level times the same factor as
  // recognition signals, with a per-clip trim from JavaScript. The bed eases down underneath so the
  // words are not masked, and returns afterward. Mirrors the Kotlin engine's VOICE_* constants.
  private static let voicePlaybackFactor = 1.45
  // The voice begins this long after its scheduled time, so the bed has eased down before the first word.
  private static let voiceLeadInSeconds = 0.4
  private static let voiceFadeInSeconds = 0.04
  private static let voiceFadeOutSeconds = 0.08
  private static let voiceBedDuck = 0.708
  private static let voiceDuckAttackSeconds = 0.4
  private static let voiceDuckReleaseSeconds = 1.5
  private static let maxVoiceClips = 40
  private static let maxVoiceSeconds = 20.0
  private static let cueNoteSeconds = 0.75
  private static let cueAttackSeconds = 0.24
  private static let cueReleaseSeconds = 0.32
  private static let cueHarmonicRatios = [1.0, 2.0, 3.0, 4.0]
  private static let cueHarmonicWeights = [1.00, 0.35, 0.15, 0.06]
  private static let cueHarmonicWeightSum = cueHarmonicWeights.reduce(0, +)
  private static let cueTotalSeconds = 7.76
  private static let cueReverbRt60 = 3.6
  private static let cueDryGain = 0.48
  private static let cueWetGain = 1.15
  private static let cueStereoWidth = 1.7
  private static let cueOutputGain = 0.2925
  private static let cueLeftCombMs = [27.5, 33.9, 39.4, 46.1, 52.3]
  private static let cueRightCombMs = [30.9, 36.7, 43.8, 48.6, 55.9]
  private static let cueLeftAllpassMs = [5.0, 1.7]
  private static let cueRightAllpassMs = [5.6, 2.1]

  private static func combFeedback(forRt60 rt60: Double, delaySamples: Int, sampleRate: Double) -> Double {
    pow(10.0, -3.0 * Double(delaySamples) / (rt60 * sampleRate))
  }

  private func nextCosmic(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double) -> (left: Double, right: Double) {
    cosmicModel.render(sampleRate: sampleRate, intensity: intensity, salience: worldSalience, identityPresence: presence, density: density, variety: variety)
    return (cosmicModel.left, cosmicModel.right)
  }

  // The forest itself (leaves in gusts of wind, and the hollow trunk's howl) is the ForestModel. The seeded bird calls,
  // frequency-sweeping tone bursts rather than noise transients, the way an actual chirp reads as pitched motion
  // instead of a click, punctuate it at random.
  private func nextForest(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double) -> (left: Double, right: Double) {
    if !forestBirdActive {
      forestBirdFramesRemaining -= 1
      if forestBirdFramesRemaining <= 0 && worldSalience.reserve(salience: 0.38, durationSeconds: 0.3, recoverySeconds: 1.5) {
        forestBirdActive = true
        forestBirdDurationFrames = sampleRate * (0.12 + abs(nextForestWhite()) * 0.16)
        forestBirdFramesRemaining = forestBirdDurationFrames
        forestBirdFreqStart = 1_800 + abs(nextForestWhite()) * 1_600
        forestBirdFreqRange = (nextForestWhite() < 0 ? -1.0 : 1.0) * (400 + abs(nextForestWhite()) * 900)
        forestBirdAmp = 0.3 + abs(nextForestWhite()) * 0.34
        forestBirdPan = clamp(nextForestWhite() * 0.75, -0.75, 0.75)
        forestBirdPhase = 0
      }
    }
    var birdMono = 0.0
    if forestBirdActive {
      let progress = clamp(1 - forestBirdFramesRemaining / forestBirdDurationFrames, 0, 1)
      let envelope = sin(Double.pi * progress)
      let wobble = sin(progress * Double.pi * 5) * 90
      let freq = forestBirdFreqStart + forestBirdFreqRange * progress + wobble
      forestBirdPhase = fmod(forestBirdPhase + Double.pi * 2 * freq / sampleRate, Double.pi * 2)
      birdMono = sin(forestBirdPhase) * envelope * forestBirdAmp * (0.5 + intensity * 0.7) * max(0, min(1, presence))
      forestBirdFramesRemaining -= 1
      if forestBirdFramesRemaining <= 0 {
        forestBirdActive = false
        let gapSeconds = (7.0 - intensity * 4.5) * (0.4 + abs(nextForestWhite()) * 1.4)
        forestBirdFramesRemaining = sampleRate * max(0.6, gapSeconds) / max(0.2, min(1, density))
      }
    }
    let birdLeft = birdMono * (1 - forestBirdPan)
    let birdRight = birdMono * (1 + forestBirdPan)
    forestModel.render(sampleRate: sampleRate, intensity: intensity, presence: presence, density: density, variety: variety, salience: worldSalience)
    cricketModel.render(sampleRate: sampleRate)
    return (forestModel.left + birdLeft + cricketModel.left, forestModel.right + birdRight + cricketModel.right)
  }

  private func nextForestWhite() -> Double {
    forestRandom ^= forestRandom << 13; forestRandom ^= forestRandom >> 7; forestRandom ^= forestRandom << 17
    return Double(forestRandom & 0x00ff_ffff) / Double(0x007f_ffff) - 1
  }

  private func nextCue() -> (left: Double, right: Double) {
    guard cueActive else { return (0, 0) }
    if !activeCueSamplesLeft.isEmpty, activeCueSampleRate > 0 {
      let sourcePosition = cueElapsedFrames * activeCueSampleRate / sampleRate
      let lower = min(activeCueSamplesLeft.count - 1, Int(sourcePosition))
      let upper = min(activeCueSamplesLeft.count - 1, lower + 1)
      let fraction = sourcePosition - Double(lower)
      let left = Double(activeCueSamplesLeft[lower]) * (1 - fraction) + Double(activeCueSamplesLeft[upper]) * fraction
      let right = Double(activeCueSamplesRight[lower]) * (1 - fraction) + Double(activeCueSamplesRight[upper]) * fraction
      let fade = cueFadeGain()
      cueElapsedFrames += 1
      if cueElapsedFrames >= cueTotalFrames { cueActive = false }
      return (left * 1.45 * activeCueGain * fade, right * 1.45 * activeCueGain * fade)
    }
    let t = cueElapsedFrames / sampleRate
    var dry = 0.0
    for index in Self.cueNoteHz.indices {
      let localT = t - Self.cueNoteStarts[index]
      guard localT >= 0, localT <= Self.cueNoteSeconds else { continue }
      dry += cueNoteEnvelope(localT) * cueToneSample(localT, Self.cueNoteHz[index])
    }
    let leftWet = cueProcessReverb(dry, combs: cueLeftCombs, allpasses: cueLeftAllpasses)
    let rightWet = cueProcessReverb(dry, combs: cueRightCombs, allpasses: cueRightAllpasses)
    let mixedLeft = dry * Self.cueDryGain + leftWet * Self.cueWetGain
    let mixedRight = dry * Self.cueDryGain + rightWet * Self.cueWetGain
    let mid = (mixedLeft + mixedRight) / 2
    let side = (mixedLeft - mixedRight) / 2 * Self.cueStereoWidth
    let fade = cueFadeGain()
    cueElapsedFrames += 1
    if cueElapsedFrames >= cueTotalFrames { cueActive = false }
    return ((mid + side) * Self.cueOutputGain * activeCueGain * fade, (mid - side) * Self.cueOutputGain * activeCueGain * fade)
  }

  /// Exactly 1 unless the cue asked for a fade-in, so cues without one render exactly as before.
  private func cueFadeGain() -> Double {
    if activeCueFadeFrames <= 0 || cueElapsedFrames >= activeCueFadeFrames { return 1 }
    return 0.5 - 0.5 * cos(Double.pi * cueElapsedFrames / activeCueFadeFrames)
  }

  private func cueNoteEnvelope(_ t: Double) -> Double {
    guard t >= 0, t <= Self.cueNoteSeconds else { return 0 }
    if t < Self.cueAttackSeconds {
      return 0.5 - 0.5 * cos(Double.pi * t / Self.cueAttackSeconds)
    }
    if t > Self.cueNoteSeconds - Self.cueReleaseSeconds {
      let releaseT = t - (Self.cueNoteSeconds - Self.cueReleaseSeconds)
      return 0.5 + 0.5 * cos(Double.pi * releaseT / Self.cueReleaseSeconds)
    }
    return 1
  }

  private func cueToneSample(_ t: Double, _ freq: Double) -> Double {
    var value = 0.0
    for index in Self.cueHarmonicRatios.indices {
      value += Self.cueHarmonicWeights[index] * sin(Double.pi * 2 * freq * Self.cueHarmonicRatios[index] * t)
    }
    return value / Self.cueHarmonicWeightSum
  }

  private func cueProcessReverb(_ x: Double, combs: [CombFilter], allpasses: [AllpassFilter]) -> Double {
    guard !combs.isEmpty else { return 0 }
    var combSum = 0.0
    for comb in combs { combSum += comb.process(x) }
    combSum /= Double(combs.count)
    var y = combSum
    for allpass in allpasses { y = allpass.process(y) }
    return y
  }

  // Four inharmonic partials (a fundamental plus three off-integer overtones, the
  // way a real bowl's wall modes aren't clean octaves) sustain continuously rather
  // than being struck — each swells and recedes on its own slow, independent cycle
  // so the resonance breathes without ever fully repeating or falling silent. This
  // is a hum, not a bell: there's no attack transient, and no noise floor either —
  // it's a pure tonal layer that stays out of the way of an independent noise bed.
  private static let templeRatios = [1.0, 2.76, 3.76, 5.4]
  private static let templeWeights = [1.0, 0.42, 0.24, 0.12]
  private static let templeSwellPeriods = [23.0, 17.0, 29.0, 13.0]
  private static let templeSwellPhases = [0.0, 1.7, 3.1, 4.6]

  private func nextTemple(elapsedSeconds: Double, intensity: Double) -> (left: Double, right: Double) {
    var body = 0.0
    let tau = Double.pi * 2
    for index in 0..<4 {
      let swell = 0.55 + 0.45 * sin(elapsedSeconds * tau / Self.templeSwellPeriods[index] + Self.templeSwellPhases[index])
      let ampTarget = Self.templeWeights[index] * (0.35 + intensity * 0.65) * swell
      // A slow ~2.5s glide keeps amplitude changes inaudible as movement rather
      // than as a discrete event, matching the "hum" rather than "ding" feel.
      templeAmps[index] += (ampTarget - templeAmps[index]) / max(1, sampleRate * 2.5)
      body += sin(templePhases[index]) * templeAmps[index]
      templePhases[index] = fmod(templePhases[index] + tau * templeFreqs[index] / sampleRate, tau)
    }
    body *= 0.5
    return (body, body)
  }

  /// A quiet stone chamber: modal body, filtered air, and long asymmetric reflections.
  private func nextTempleSpace(elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double) -> (left: Double, right: Double) {
    let tau = Double.pi * 2
    var body = 0.0
    for index in 0..<3 {
      let breathe = 0.52 + 0.48 * sin(elapsedSeconds * tau / (31.0 + Double(index) * 13.0) + Double(index) * 1.9)
      body += sin(templeSpacePhases[index]) * Self.templeSpaceWeights[index] * breathe
      templeSpacePhases[index] = fmod(templeSpacePhases[index] + tau * Self.templeSpaceFreqs[index] / sampleRate, tau)
    }
    let leftWhite = nextTempleSpaceWhite()
    let rightWhite = nextTempleSpaceWhite()
    let airRate = 0.004 + intensity * 0.006
    templeSpaceAirLeft += (leftWhite - templeSpaceAirLeft) * airRate
    templeSpaceAirRight += (rightWhite - templeSpaceAirRight) * airRate

    // A slowly opening noise band suggests shared breath without becoming a
    // literal close-miked inhale. It lives mostly in the chamber reflections.
    templeSpaceBreathLowLeft += (leftWhite - templeSpaceBreathLowLeft) * 0.0035
    templeSpaceBreathLowRight += (rightWhite - templeSpaceBreathLowRight) * 0.0035
    templeSpaceBreathMidLeft += (leftWhite - templeSpaceBreathMidLeft) * 0.028
    templeSpaceBreathMidRight += (rightWhite - templeSpaceBreathMidRight) * 0.028
    let breathCycle = 0.5 - 0.5 * cos(elapsedSeconds * tau / 12.7)
    let breathEnvelope = breathCycle * breathCycle * (0.32 + intensity * 0.28)
    let breathLeft = (templeSpaceBreathMidLeft - templeSpaceBreathLowLeft) * breathEnvelope
    let breathRight = (templeSpaceBreathMidRight - templeSpaceBreathLowRight) * breathEnvelope

    // The chant (three imperfect virtual voices, once every 31 s, each appearance its own gesture) lives in
    // AumChant. The room places its dry voice and echo, and sends a far-off chant to the reverb alone.
    // In the Sanctum the periodic Aum is off: the chorus holds the hall, and the journey calls each Aum by hand.
    let sanctum = sanctumEnvelope
    let aumPresence = sanctum > 0.0001 ? max(presence, Self.sanctumAumMinPresence) : presence
    aumChant.render(sampleRate: sampleRate, elapsedSeconds: elapsedSeconds, intensity: intensity, presence: aumPresence, density: density, variety: variety, scriptedOnly: sanctum > 0.0001)
    let chantScale = 1.0 - sanctum * (1.0 - Self.sanctumAumLevel)
    var chorusLeft = 0.0
    var chorusRight = 0.0
    var chorusFarWet = 0.0
    if sanctum > 0.0001 {
      sanctumChorus.render(sampleRate: sampleRate, elapsedSeconds: elapsedSeconds, intensity: intensity, presence: presence)
      chorusLeft = sanctumChorus.voiceLeft * sanctum
      chorusRight = sanctumChorus.voiceRight * sanctum
      chorusFarWet = sanctumChorus.farWet * sanctum
    }
    let drop = nextTempleSpaceDrop(intensity: intensity, salience: worldSalience)
    let dropEchoSize = templeSpaceDropEcho.count
    let dropEchoLeftA = templeSpaceDropEcho[(templeSpaceDropEchoIndex - min(dropEchoSize - 1, max(1, Int(sampleRate * 0.27))) + dropEchoSize) % dropEchoSize]
    let dropEchoRightA = templeSpaceDropEcho[(templeSpaceDropEchoIndex - min(dropEchoSize - 1, max(1, Int(sampleRate * 0.41))) + dropEchoSize) % dropEchoSize]
    let dropEchoTail = templeSpaceDropEcho[(templeSpaceDropEchoIndex - min(dropEchoSize - 1, max(1, Int(sampleRate * 0.63))) + dropEchoSize) % dropEchoSize]
    templeSpaceDropEcho[templeSpaceDropEchoIndex] = (drop.left + drop.right) * 0.42 + (dropEchoLeftA + dropEchoRightA) * 0.14
    templeSpaceDropEchoIndex = (templeSpaceDropEchoIndex + 1) % dropEchoSize
    let dropEchoLeft = dropEchoLeftA * 0.48 + dropEchoTail * 0.18
    let dropEchoRight = dropEchoRightA * 0.44 + dropEchoTail * 0.20
    templeAccents.render(sampleRate: sampleRate, intensity: intensity, elapsedSeconds: elapsedSeconds, salience: worldSalience)
    // In the Sanctum the steps come only where the journey calls them.
    templeFootsteps.render(sampleRate: sampleRate, elapsedSeconds: elapsedSeconds, salience: worldSalience, scriptedOnly: sanctum > 0.0001)
    // The room reflects everything in the space at full strength except the footsteps, which send in at
    // templeFootstepsRoomSend: enough reflection to place the distant walker in the stone space without
    // giving the short scuffs the chant's full, lingering tail.
    // In the Sanctum the hall's own modal tones, water drops and random chimes and bowls are gone (the drone is the only
    // pitched sound, and the Bell is the only one introduced), and its air and breath are a faint stone hush. The
    // chorus keeps its own tail and joins the output directly, so the room does not reverberate it a second time.
    let hallScale = 1.0 - sanctum
    let airScale = 1.0 - sanctum * (1.0 - Self.sanctumAirLevel)
    let otherLeft = body * hallScale + templeSpaceAirLeft * (0.22 + intensity * 0.12) * airScale + breathLeft * 0.7 * airScale + (aumChant.voiceLeft + aumChant.echoLeft) * chantScale + (drop.left + dropEchoLeft + templeAccents.left) * hallScale
    let otherRight = body * hallScale + templeSpaceAirRight * (0.22 + intensity * 0.12) * airScale + breathRight * 0.7 * airScale + (aumChant.voiceRight + aumChant.echoRight) * chantScale + (drop.right + dropEchoRight + templeAccents.right) * hallScale
    // The Sanctum's footsteps sit a few dB lower than the Temple's.
    let stepsScale = 1.0 - sanctum * (1.0 - Self.sanctumFootstepsLevel)
    let stepsLeft = templeFootsteps.left * stepsScale
    let stepsRight = templeFootsteps.right * stepsScale
    let dryLeft = otherLeft + stepsLeft
    let dryRight = otherRight + stepsRight
    let size = templeSpaceDelay.count
    let tap71 = templeSpaceDelay[(templeSpaceDelayIndex - min(size - 1, max(1, Int(sampleRate * 0.071))) + size) % size]
    let tap89 = templeSpaceDelay[(templeSpaceDelayIndex - min(size - 1, max(1, Int(sampleRate * 0.089))) + size) % size]
    let tap113 = templeSpaceDelay[(templeSpaceDelayIndex - min(size - 1, max(1, Int(sampleRate * 0.113))) + size) % size]
    let tap137 = templeSpaceDelay[(templeSpaceDelayIndex - min(size - 1, max(1, Int(sampleRate * 0.137))) + size) % size]
    let wetLeft = tap71 * 0.58 + tap137 * 0.34
    let wetRight = tap89 * 0.56 + tap113 * 0.36
    let footstepsRoomFeed = (stepsLeft + stepsRight) * Self.templeFootstepsRoomSend * (1.0 - sanctum * (1.0 - Self.sanctumFootstepsRoomRatio))
    templeSpaceDelay[templeSpaceDelayIndex] = (otherLeft + otherRight) * 0.5 + footstepsRoomFeed * 0.5 + (wetLeft + wetRight) * 0.45 + aumChant.farWet * chantScale + chorusFarWet
    templeSpaceDelayIndex = (templeSpaceDelayIndex + 1) % size
    return (dryLeft * 0.42 + wetLeft * 0.62 + chorusLeft, dryRight * 0.42 + wetRight * 0.62 + chorusRight)
  }

  private func nextTempleSpaceWhite() -> Double {
    templeSpaceRandom ^= templeSpaceRandom << 13; templeSpaceRandom ^= templeSpaceRandom >> 7; templeSpaceRandom ^= templeSpaceRandom << 17
    return Double(templeSpaceRandom & 0x00ff_ffff) / Double(0x007f_ffff) - 1
  }

  private func nextTempleSpaceDrop(intensity: Double, salience: WorldSalienceScheduler) -> (left: Double, right: Double) {
    if templeSpaceDropFramesRemaining <= 0 {
      templeSpaceNextDropFrames -= 1
      if templeSpaceNextDropFrames <= 0 && salience.reserve(salience: 0.2, durationSeconds: 0.25, recoverySeconds: 1.2) {
        templeSpaceDropDurationFrames = sampleRate * (0.13 + abs(nextTempleSpaceWhite()) * 0.11)
        templeSpaceDropFramesRemaining = templeSpaceDropDurationFrames
        templeSpaceDropAgeFrames = 0
        templeSpaceDropPhase = 0
        templeSpaceDropFrequency = 820 + abs(nextTempleSpaceWhite()) * 1_050
        templeSpaceDropAmplitude = 0.02 + abs(nextTempleSpaceWhite()) * 0.02
        templeSpaceDropPan = clamp(nextTempleSpaceWhite() * 0.72, -0.72, 0.72)
        let pair = nextTempleSpaceWhite() > 0.78
        let gapSeconds = pair
          ? 0.32 + abs(nextTempleSpaceWhite()) * 0.28
          : (6.5 - intensity * 2.2) + abs(nextTempleSpaceWhite()) * 8.0
        templeSpaceNextDropFrames = sampleRate * gapSeconds
      }
    }
    guard templeSpaceDropFramesRemaining > 0, templeSpaceDropDurationFrames > 0 else { return (0, 0) }
    let progress = templeSpaceDropAgeFrames / templeSpaceDropDurationFrames
    let attackProgress = clamp(templeSpaceDropAgeFrames / max(1, sampleRate * 0.008), 0, 1)
    let attack = 0.5 - 0.5 * cos(Double.pi * attackProgress)
    let decay = (1 - progress) * (1 - progress) * (1 - progress)
    let frequency = templeSpaceDropFrequency * (1 - progress * 0.48)
    let tone = (sin(templeSpaceDropPhase) + sin(templeSpaceDropPhase * 2.0) * 0.24) * attack * decay * templeSpaceDropAmplitude
    templeSpaceDropPhase = fmod(templeSpaceDropPhase + Double.pi * 2 * frequency / sampleRate, Double.pi * 2)
    templeSpaceDropAgeFrames += 1
    templeSpaceDropFramesRemaining -= 1
    return (tone * (1 - templeSpaceDropPan) * 0.56, tone * (1 + templeSpaceDropPan) * 0.56)
  }

  private func nextTempleWhite() -> Double {
    templeRandom ^= templeRandom << 13; templeRandom ^= templeRandom >> 7; templeRandom ^= templeRandom << 17
    return Double(templeRandom & 0x00ff_ffff) / Double(0x007f_ffff) - 1
  }

  private func nextWhite() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random & 0x00ff_ffff) / Double(0x007f_ffff) - 1
  }

  private func clamp(_ value: Double, _ low: Double, _ high: Double) -> Double {
    Swift.min(high, Swift.max(low, value))
  }

  private func normalizedParameters(_ raw: AudioConfigRecord, sleepEndMs: Double?) -> Parameters {
    Parameters(
      carrierHz: clamp(raw.carrierHz, 20, 2_000),
      binauralCarrierHz: clamp(raw.binauralCarrierHz, 100, 500),
      deltaHz: clamp(raw.binauralDeltaHz, 0.5, 40),
      toneGain: clamp(raw.toneGain, 0, 1),
      harmonicWarmth: clamp(raw.harmonicWarmth, 0, 1),
      binauralGain: clamp(raw.binauralGain, 0, 1),
      noiseColor: raw.noiseColor.flatMap { ["white", "pink", "brown", "grey"].contains($0) ? $0 : nil },
      noiseGain: clamp(raw.noiseGain, 0, 1),
      environment: raw.environment == "cave" ? "cosmic" : (["ocean", "wind", "fire", "cosmic", "forest", "temple", "abyssal", "sanctum", "mirror"].contains(raw.environment) ? raw.environment : "none"),
      environmentGain: clamp(raw.environmentGain, 0, 1),
      environmentIntensity: clamp(raw.environmentIntensity, 0, 1),
      thresholdShift: clamp(raw.thresholdShift, 0, 1),
      identityPresence: clamp(raw.identityPresence, 0, 12),
      identityDensity: clamp(raw.identityDensity, 0.2, 1),
      identityVariety: clamp(raw.identityVariety, 0, 1),
      noiseHighCutHz: clamp(raw.noiseHighCutHz, 300, 20_000),
      noiseWidth: clamp(raw.noiseWidth, 0, 1),
      noiseDriftDb: clamp(raw.noiseDriftDb, 0, 8),
      noiseDriftSeconds: clamp(raw.noiseDriftSeconds, 3, 40),
      binauralBreathDb: clamp(raw.binauralBreathDb, 0, 20),
      binauralBreathInSeconds: clamp(raw.binauralBreathInSeconds, 1, 12),
      binauralBreathOutSeconds: clamp(raw.binauralBreathOutSeconds, 2, 20),
      binauralBreathVariation: clamp(raw.binauralBreathVariation, 0, 0.4),
      binauralStack: clamp(raw.binauralStack, 0, 1),
      binauralArrivalCarrierHz: raw.binauralArrivalCarrierHz <= 0 ? 0 : clamp(raw.binauralArrivalCarrierHz, 100, 500),
      binauralArrivalDeltaHz: clamp(raw.binauralArrivalDeltaHz, 0, 40),
      binauralArrivalMix: clamp(raw.binauralArrivalMix, 0, 1),
      mirrorGlassLow: clamp(raw.mirrorGlassLow, 0, 1),
      mirrorGlassHigh: clamp(raw.mirrorGlassHigh, 0, 1),
      mirrorChord: clamp(raw.mirrorChord, 0, 1),
      mirrorAir: clamp(raw.mirrorAir, 0, 1),
      mirrorAnchor: clamp(raw.mirrorAnchor, 0, 1),
      mirrorSpace: clamp(raw.mirrorSpace, 0, 1),
      worldSpace: clamp(raw.worldSpace, 0, 1),
      mirrorAnchorMinS: clamp(raw.mirrorAnchorMinS, 0, 7200),
      mirrorAnchorMaxS: clamp(raw.mirrorAnchorMaxS, 0, 7200),
      harmonicTranslation: clamp(raw.harmonicTranslation, 0, 1),
      templeGain: clamp(raw.templeGain, 0, 1),
      templeIntensity: clamp(raw.templeIntensity, 0, 1),
      masterGain: clamp(raw.masterGain, 0, 1),
      rampSeconds: clamp(raw.rampMs, 20, 5_000) / 1_000,
      spatialMode: ["still", "drift", "pendulum", "swoosh", "rain", "orbit", "vortex", "overhead", "channelTest"].contains(raw.spatialMode) ? raw.spatialMode : "still",
      spatialTarget: ["noise", "tone", "both"].contains(raw.spatialTarget) ? raw.spatialTarget : "noise",
      spatialDepth: clamp(raw.spatialDepth, 0, 0.8),
      spatialRate: clamp(raw.spatialRate, 0.1, 3),
      sleepEndMs: sleepEndMs
    )
  }

  private func timelineParameters(_ timeline: AudioTimeline, elapsedMs rawElapsedMs: Double, base: Parameters) -> Parameters {
    guard let last = timeline.stages.last, timeline.totalDurationMs > 0 else { return base }
    let elapsedMs = timeline.loop
      ? rawElapsedMs.truncatingRemainder(dividingBy: timeline.totalDurationMs)
      : min(rawElapsedMs, timeline.totalDurationMs)
    var cursor = 0.0
    for (index, stage) in timeline.stages.enumerated() {
      let end = cursor + stage.durationMs
      if elapsedMs < end {
        let previous = index > 0
          ? timeline.stages[index - 1].parameters
          : (timeline.loop ? last.parameters : base)
        let localMs = max(0, elapsedMs - cursor)
        renderedTimelineStageIndex = index
        renderedTimelineStageLocalMs = localMs
        let progress = stage.transitionMs > 0 ? min(1, localMs / stage.transitionMs) : 1
        var result = interpolate(previous, stage.parameters, progress)
        result.sleepEndMs = base.sleepEndMs
        return result
      }
      cursor = end
    }
    var result = last.parameters
    renderedTimelineStageIndex = max(0, timeline.stages.count - 1)
    renderedTimelineStageLocalMs = last.durationMs
    result.sleepEndMs = base.sleepEndMs
    return result
  }

  private func timelineThresholdState(_ timeline: AudioTimeline, target: Parameters) -> (depth: Double, motion: Double) {
    let index = min(max(0, renderedTimelineStageIndex), timeline.stages.count - 1)
    let stage = timeline.stages[index]
    let previousShift = index > 0 ? timeline.stages[index - 1].parameters.thresholdShift : 0
    let beginsShift = stage.parameters.thresholdShift > 0.0001 && previousShift <= 0.0001
    guard beginsShift else { return (target.thresholdShift, 0) }
    let progress = smoothStep(renderedTimelineStageLocalMs / max(1, stage.durationMs))
    let edgeIn = smoothStep(progress / 0.08)
    let edgeOut = smoothStep((1 - progress) / 0.08)
    return (progress * stage.parameters.thresholdShift, min(edgeIn, edgeOut))
  }

  private func nextThresholdShepard(progress: Double, motion: Double) -> Double {
    guard motion > 0.0001 else { return 0 }
    var sum = 0.0
    let octaveSpan = Double(thresholdShepardPhases.count)
    let descendingScale = 1 / (1 + progress)
    for index in thresholdShepardPhases.indices {
      var position = Double(index) - progress
      while position < 0 { position += octaveSpan }
      while position >= octaveSpan { position -= octaveSpan }
      let octaveMultiplier = index == 0 && progress > 0 ? 16.0 : Double(1 << index)
      let frequency = 45 * octaveMultiplier * descendingScale
      let edgeValue = sin(Double.pi * position / octaveSpan)
      let edge = edgeValue * edgeValue
      sum += sin(thresholdShepardPhases[index]) * edge
      thresholdShepardPhases[index] = fmod(thresholdShepardPhases[index] + Double.pi * 2 * frequency / sampleRate, Double.pi * 2)
    }
    return sum * motion / 2.2
  }

  private func nextHarmonicTranslation(_ target: Parameters) -> Double {
    let impliedFundamental: Double
    switch target.environment {
    case "cosmic": impliedFundamental = 50
    case "ocean": impliedFundamental = 60
    case "abyssal": impliedFundamental = 42
    default: return 0
    }
    guard target.harmonicTranslation > 0.0001, target.environmentGain > 0.0001 else { return 0 }
    let first = sin(harmonicTranslationPhases[0]) * 0.58
    let second = sin(harmonicTranslationPhases[1]) * 0.34
    harmonicTranslationPhases[0] = fmod(harmonicTranslationPhases[0] + Double.pi * 2 * impliedFundamental * 2 / sampleRate, Double.pi * 2)
    harmonicTranslationPhases[1] = fmod(harmonicTranslationPhases[1] + Double.pi * 2 * impliedFundamental * 3 / sampleRate, Double.pi * 2)
    return (first + second) * target.harmonicTranslation * target.environmentGain * 0.1
  }

  private func resetThresholdShift() {
    thresholdShepardPhases = [Double](repeating: 0, count: 4)
    harmonicTranslationPhases = [Double](repeating: 0, count: 2)
    thresholdEnvironmentLowLeft = 0
    thresholdEnvironmentLowRight = 0
    thresholdNoiseLowLeft = 0
    thresholdNoiseLowRight = 0
    thresholdDelayLeft = [Double](repeating: 0, count: 4_096)
    thresholdDelayRight = [Double](repeating: 0, count: 4_096)
    thresholdDelayIndex = 0
    renderedTimelineStageIndex = 0
    renderedTimelineStageLocalMs = 0
  }

  private func interpolate(_ from: Parameters, _ to: Parameters, _ progress: Double) -> Parameters {
    let t = min(1, max(0, progress))
    let lerp: (Double, Double) -> Double = { start, end in start + (end - start) * t }
    return Parameters(
      carrierHz: lerp(from.carrierHz, to.carrierHz),
      binauralCarrierHz: lerp(from.binauralCarrierHz, to.binauralCarrierHz),
      deltaHz: lerp(from.deltaHz, to.deltaHz),
      toneGain: lerp(from.toneGain, to.toneGain),
      harmonicWarmth: lerp(from.harmonicWarmth, to.harmonicWarmth),
      binauralGain: lerp(from.binauralGain, to.binauralGain),
      noiseColor: t < 0.5 ? from.noiseColor : to.noiseColor,
      noiseGain: lerp(from.noiseGain, to.noiseGain),
      environment: t < 0.5 ? from.environment : to.environment,
      environmentGain: lerp(from.environmentGain, to.environmentGain),
      environmentIntensity: lerp(from.environmentIntensity, to.environmentIntensity),
      thresholdShift: lerp(from.thresholdShift, to.thresholdShift),
      identityPresence: lerp(from.identityPresence, to.identityPresence),
      identityDensity: lerp(from.identityDensity, to.identityDensity),
      identityVariety: lerp(from.identityVariety, to.identityVariety),
      noiseHighCutHz: lerp(from.noiseHighCutHz, to.noiseHighCutHz),
      noiseWidth: lerp(from.noiseWidth, to.noiseWidth),
      noiseDriftDb: lerp(from.noiseDriftDb, to.noiseDriftDb),
      noiseDriftSeconds: lerp(from.noiseDriftSeconds, to.noiseDriftSeconds),
      binauralBreathDb: lerp(from.binauralBreathDb, to.binauralBreathDb),
      binauralBreathInSeconds: lerp(from.binauralBreathInSeconds, to.binauralBreathInSeconds),
      binauralBreathOutSeconds: lerp(from.binauralBreathOutSeconds, to.binauralBreathOutSeconds),
      binauralBreathVariation: lerp(from.binauralBreathVariation, to.binauralBreathVariation),
      binauralStack: lerp(from.binauralStack, to.binauralStack),
      // 0 means "not set": a stage that has no second stack yet takes the next stage's, so the carrier never glides up from 0 Hz.
      binauralArrivalCarrierHz: from.binauralArrivalCarrierHz <= 0 ? to.binauralArrivalCarrierHz : (to.binauralArrivalCarrierHz <= 0 ? from.binauralArrivalCarrierHz : lerp(from.binauralArrivalCarrierHz, to.binauralArrivalCarrierHz)),
      binauralArrivalDeltaHz: from.binauralArrivalDeltaHz <= 0 ? to.binauralArrivalDeltaHz : (to.binauralArrivalDeltaHz <= 0 ? from.binauralArrivalDeltaHz : lerp(from.binauralArrivalDeltaHz, to.binauralArrivalDeltaHz)),
      binauralArrivalMix: lerp(from.binauralArrivalMix, to.binauralArrivalMix),
      mirrorGlassLow: lerp(from.mirrorGlassLow, to.mirrorGlassLow),
      mirrorGlassHigh: lerp(from.mirrorGlassHigh, to.mirrorGlassHigh),
      mirrorChord: lerp(from.mirrorChord, to.mirrorChord),
      mirrorAir: lerp(from.mirrorAir, to.mirrorAir),
      mirrorAnchor: lerp(from.mirrorAnchor, to.mirrorAnchor),
      mirrorSpace: lerp(from.mirrorSpace, to.mirrorSpace),
      worldSpace: lerp(from.worldSpace, to.worldSpace),
      // The gap is a setting, not a level: a world that has none takes the other stage's, so a fade never passes through a rapid one.
      mirrorAnchorMinS: from.mirrorAnchorMinS <= 0 ? to.mirrorAnchorMinS : (to.mirrorAnchorMinS <= 0 ? from.mirrorAnchorMinS : lerp(from.mirrorAnchorMinS, to.mirrorAnchorMinS)),
      mirrorAnchorMaxS: from.mirrorAnchorMaxS <= 0 ? to.mirrorAnchorMaxS : (to.mirrorAnchorMaxS <= 0 ? from.mirrorAnchorMaxS : lerp(from.mirrorAnchorMaxS, to.mirrorAnchorMaxS)),
      harmonicTranslation: lerp(from.harmonicTranslation, to.harmonicTranslation),
      templeGain: lerp(from.templeGain, to.templeGain),
      templeIntensity: lerp(from.templeIntensity, to.templeIntensity),
      masterGain: lerp(from.masterGain, to.masterGain),
      rampSeconds: lerp(from.rampSeconds, to.rampSeconds),
      spatialMode: t < 0.5 ? from.spatialMode : to.spatialMode,
      spatialTarget: t < 0.5 ? from.spatialTarget : to.spatialTarget,
      spatialDepth: lerp(from.spatialDepth, to.spatialDepth),
      spatialRate: lerp(from.spatialRate, to.spatialRate),
      sleepEndMs: nil
    )
  }

  private func softLimit(_ sample: Double) -> Double {
    tanh(sample * 1.1) / 1.1
  }

  private func installRemoteCommandsIfNeeded() {
    let install = { [weak self] in
      guard let self, self.remoteTargets.isEmpty else { return }
      UIApplication.shared.beginReceivingRemoteControlEvents()
      let center = MPRemoteCommandCenter.shared()
      let playTarget = center.playCommand.addTarget { [weak self] _ in
        guard let self else { return .commandFailed }
        do { try self.play(); return .success } catch { return .commandFailed }
      }
      let pauseTarget = center.pauseCommand.addTarget { [weak self] _ in
        self?.pause()
        return self == nil ? .commandFailed : .success
      }
      let toggleTarget = center.togglePlayPauseCommand.addTarget { [weak self] _ in
        guard let self else { return .commandFailed }
        if self.engine.isRunning {
          self.pause()
          return .success
        }
        do { try self.play(); return .success } catch { return .commandFailed }
      }
      self.remoteTargets = [
        (center.playCommand, playTarget),
        (center.pauseCommand, pauseTarget),
        (center.togglePlayPauseCommand, toggleTarget),
      ]
      center.playCommand.isEnabled = true
      center.pauseCommand.isEnabled = true
      center.togglePlayPauseCommand.isEnabled = true
      center.changePlaybackPositionCommand.isEnabled = false
      center.nextTrackCommand.isEnabled = false
      center.previousTrackCommand.isEnabled = false
    }
    if Thread.isMainThread { install() } else { DispatchQueue.main.sync(execute: install) }
  }

  private func removeRemoteCommands() {
    let remove = { [weak self] in
      guard let self else { return }
      self.remoteTargets.forEach { command, target in command.removeTarget(target) }
      self.remoteTargets.removeAll()
      UIApplication.shared.endReceivingRemoteControlEvents()
    }
    if Thread.isMainThread { remove() } else { DispatchQueue.main.sync(execute: remove) }
  }

  private func updateNowPlaying(rate: Float) {
    let title = nowPlayingTitle
    lock.lock()
    let activeTimeline = timeline
    let elapsedSeconds = timelineElapsedFrames / max(1, sampleRate)
    lock.unlock()
    let publish = { [weak self] in
      guard let self else { return }
      let center = MPNowPlayingInfoCenter.default()
      var info: [String: Any] = [
        MPMediaItemPropertyTitle: title,
        MPMediaItemPropertyArtist: "Inner",
        MPMediaItemPropertyAlbumTitle: "Inner Soundscapes",
        MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
        MPNowPlayingInfoPropertyPlaybackRate: rate,
        MPNowPlayingInfoPropertyDefaultPlaybackRate: 1.0,
        MPNowPlayingInfoPropertyElapsedPlaybackTime: elapsedSeconds,
        MPNowPlayingInfoPropertyExternalContentIdentifier: "inner.procedural.\(title)",
        MPNowPlayingInfoPropertyServiceIdentifier: "Inner",
        MPNowPlayingInfoPropertyPlaybackQueueCount: 1,
        MPNowPlayingInfoPropertyPlaybackQueueIndex: 0,
      ]
      if let activeTimeline {
        info[MPMediaItemPropertyPlaybackDuration] = activeTimeline.totalDurationMs / 1_000
        info[MPNowPlayingInfoPropertyIsLiveStream] = false
      } else {
        info[MPNowPlayingInfoPropertyIsLiveStream] = true
      }
      center.nowPlayingInfo = info
    }
    if Thread.isMainThread { publish() } else { DispatchQueue.main.async(execute: publish) }
  }

  @objc private func handleInterruption(_ notification: Notification) {
    guard let raw = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
          let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
    if type == .began {
      isSystemInterrupted = true
      recordDiagnostic("interruption_began", reason: "system")
      pause(reason: .interruption)
      return
    }
    isSystemInterrupted = false
    let optionsRaw = notification.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
    let options = AVAudioSession.InterruptionOptions(rawValue: optionsRaw)
    recordDiagnostic("interruption_ended", reason: options.contains(.shouldResume) ? "should_resume" : "no_resume")
    if desiredPlaying && options.contains(.shouldResume) {
      do {
        try play(reason: "interruption_recovered", gentleFadeIn: true)
      } catch {
        recordPlaybackError("interruption_recovery_failed", error)
      }
    }
  }

  @objc private func handleMediaServicesLost(_ notification: Notification) {
    let wasPlaying = desiredPlaying || engine.isRunning
    desiredPlaying = false
    isSystemInterrupted = true
    pauseReason = .interruption
    if wasPlaying { pauseSleepTimer() }
    stopNowPlayingRefresh()
    updateNowPlaying(rate: 0)
    recordDiagnostic("interruption_began", reason: "media_services_lost")
  }

  @objc private func handleMediaServicesReset(_ notification: Notification) {
    // Apple requires apps to discard every object connected to the old media
    // server. Keep the procedural/timeline state, but wait for an explicit Play
    // command before attaching it to this fresh engine.
    engine = AVAudioEngine()
    source = nil
    activeCueSamplesLeft = []
    activeCueSamplesRight = []
    cueActive = false
    isSystemInterrupted = false
    desiredPlaying = false
    pauseReason = .interruption
    do {
      try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [])
      recordDiagnostic("interruption_ended", reason: "media_services_reset_manual_resume_required")
    } catch {
      recordPlaybackError("media_services_reset_failed", error)
    }
  }

  private func recordPlaybackError(_ context: String, _ error: Error) {
    let nsError = error as NSError
    recordDiagnostic("error", reason: "\(context):\(nsError.domain):\(nsError.code)")
  }

  private func isPrivateOutput(_ route: AVAudioSessionRouteDescription) -> Bool {
    route.outputs.contains { output in
      switch output.portType {
      case .headphones, .bluetoothA2DP, .bluetoothHFP, .bluetoothLE, .usbAudio:
        return true
      default:
        return false
      }
    }
  }

  private func updatePrivateOutput(for route: AVAudioSessionRouteDescription) {
    lock.lock()
    privateOutputTarget = isPrivateOutput(route) ? 1 : 0
    lock.unlock()
  }

  private func resumeAfterRouteLossIfPrivate() {
    guard pauseReason == .routeLoss else { return }
    let session = AVAudioSession.sharedInstance()
    guard isPrivateOutput(session.currentRoute) else { return }
    updatePrivateOutput(for: session.currentRoute)
    desiredPlaying = true
    do {
      try play(reason: "route_recovered", gentleFadeIn: true)
    } catch {
      recordPlaybackError("route_recovery_failed", error)
    }
  }

  @objc private func handleRouteChange(_ notification: Notification) {
    let session = AVAudioSession.sharedInstance()
    let previousRoute = notification.userInfo?[AVAudioSessionRouteChangePreviousRouteKey] as? AVAudioSessionRouteDescription
    let reasonRaw = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt ?? 0
    let reason = AVAudioSession.RouteChangeReason(rawValue: reasonRaw)
    let route = session.currentRoute.outputs.map { $0.portType.rawValue }.joined(separator: ",")
    recordDiagnostic("audio_route_changed", reason: String(reasonRaw), route: route.isEmpty ? "none" : route)
    let lostPrivateOutput = reason == .oldDeviceUnavailable
      && previousRoute.map(isPrivateOutput) == true
      && !isPrivateOutput(session.currentRoute)
    updatePrivateOutput(for: session.currentRoute)
    lock.lock()
    let routeSessionId = checkpointSessionId
    let routePositionMs = timelineElapsedFrames * 1_000 / sampleRate
    lock.unlock()
    if let routeSessionId { noteAudioRoute(sessionId: routeSessionId, positionMs: routePositionMs) }
    if lostPrivateOutput && desiredPlaying {
      desiredPlaying = false
      pause(reason: .routeLoss)
      return
    }

    if reason == .newDeviceAvailable, pauseReason == .routeLoss {
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in self?.resumeAfterRouteLossIfPrivate() }
      DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { [weak self] in self?.resumeAfterRouteLossIfPrivate() }
      DispatchQueue.main.asyncAfter(deadline: .now() + 3.0) { [weak self] in self?.resumeAfterRouteLossIfPrivate() }
      return
    }

    // A newly connected output can leave AVAudioEngine logically running while
    // its render path is still attached to the previous device. A manual
    // pause/play repairs that state; do the same automatically after iOS has had
    // a moment to finish selecting and configuring the new route.
    if reason == .newDeviceAvailable && desiredPlaying {
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in
        guard let self, self.desiredPlaying else { return }
        self.updatePrivateOutput(for: AVAudioSession.sharedInstance().currentRoute)
        self.engine.pause()
        do {
          try self.play(reason: "route_refreshed", gentleFadeIn: true)
        } catch {
          self.recordPlaybackError("route_refresh_failed", error)
        }
      }
    }
  }
}
import Foundation

/// Fixed voice pool: one bowl and three chimes, with no render-time allocation.
final class TempleAccents {
  private(set) var left = 0.0
  private(set) var right = 0.0
  private var random: UInt64 = 1
  private var rate = 48_000.0
  private var phases = [Double](repeating: 0, count: 24)
  private var frequencies = [Double](repeating: 0, count: 24)
  private var amplitudes = [Double](repeating: 0, count: 24)
  private var decays = [Double](repeating: 0, count: 24)
  private var ages = [Double](repeating: 0, count: 4)
  private var durations = [Double](repeating: 0, count: 4)
  private var attacks = [Double](repeating: 0, count: 4)
  private var pans = [Double](repeating: 0, count: 4)
  private var counts = [Int](repeating: 0, count: 4)
  private static let bowlRatios = [1.0, 1.006, 2.76, 2.772, 3.76, 5.4]
  private static let bowlWeights = [0.5, 0.25, 0.16, 0.08, 0.08, 0.04]
  private static let bowlTails = [7.0, 6.7, 4.3, 4.0, 3.0, 2.1]
  private static let chimeRatios = [1.0, 2.76, 3.76]
  private static let chimeWeights = [0.65, 0.22, 0.08]
  private static let chimeTails = [1.8, 1.2, 0.8]
  private var nextBowl = 48_000.0 * 18
  private var nextCluster = 48_000.0 * 10
  private var nextChime = 0.0
  private var pendingChimes = 0
  private var chimeCursor = 0

  func reset(seed: UInt64, sampleRate: Double) {
    random = seed ^ 0x3c6ef372
    if random == 0 { random = 1 }
    rate = sampleRate
    for i in phases.indices { phases[i] = 0; frequencies[i] = 0; amplitudes[i] = 0; decays[i] = 0 }
    for i in ages.indices { ages[i] = 0; durations[i] = 0; counts[i] = 0 }
    nextBowl = rate * 18; nextCluster = rate * 10; nextChime = 0
    pendingChimes = 0; chimeCursor = 0; left = 0; right = 0
  }

  private func unit() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random & 0x00ff_ffff) / Double(0x00ff_ffff)
  }

  private func excite(slot: Int, bowl: Bool) {
    let base = bowl ? 174 + unit() * 14 : 980 + unit() * 850
    let level = bowl ? 0.12 : 0.055 + unit() * 0.025
    ages[slot] = 0
    durations[slot] = rate * (bowl ? 14.0 : 5.0)
    attacks[slot] = rate * (bowl ? 0.045 : 0.009)
    pans[slot] = (unit() * 2 - 1) * 0.65
    counts[slot] = bowl ? 6 : 3
    for mode in 0..<counts[slot] {
      let index = slot * 6 + mode
      phases[index] = 0
      frequencies[index] = base * (bowl ? Self.bowlRatios[mode] : Self.chimeRatios[mode])
      amplitudes[index] = level * (bowl ? Self.bowlWeights[mode] : Self.chimeWeights[mode])
      decays[index] = exp(-1 / (rate * (bowl ? Self.bowlTails[mode] : Self.chimeTails[mode])))
    }
  }

  func render(sampleRate: Double, intensity: Double, elapsedSeconds: Double, salience: WorldSalienceScheduler) {
    if rate != sampleRate { reset(seed: random, sampleRate: sampleRate) }
    nextBowl -= 1
    if nextBowl <= 0 {
      if salience.reserve(salience: 0.72, durationSeconds: 14, recoverySeconds: 4) {
        excite(slot: 0, bowl: true)
      }
      nextBowl = rate * (28 + unit() * 24)
    }
    nextCluster -= 1
    let gust = sin(elapsedSeconds * Double.pi * 2 / 19.3)
    if pendingChimes == 0 && nextCluster <= 0 && gust > -0.25 {
      if salience.reserve(salience: 0.42, durationSeconds: 6, recoverySeconds: 2) {
        pendingChimes = unit() > 0.45 ? 3 : 2
        nextChime = 0
      }
      nextCluster = rate * (23 - intensity * 5 + unit() * 22)
    }
    if pendingChimes > 0 {
      nextChime -= 1
      if nextChime <= 0 {
        excite(slot: 1 + chimeCursor % 3, bowl: false)
        chimeCursor = (chimeCursor + 1) % 3
        pendingChimes -= 1
        nextChime = rate * (0.35 + unit() * 0.8)
      }
    }
    left = 0; right = 0
    for slot in 0..<4 {
      if ages[slot] >= durations[slot] { continue }
      let attack = 0.5 - 0.5 * cos(Double.pi * min(1, ages[slot] / attacks[slot]))
      let release = min(1, (durations[slot] - ages[slot]) / (rate * 0.8))
      var value = 0.0
      for mode in 0..<counts[slot] {
        let index = slot * 6 + mode
        value += sin(phases[index]) * amplitudes[index]
        phases[index] = fmod(phases[index] + Double.pi * 2 * frequencies[index] / rate, Double.pi * 2)
        amplitudes[index] *= decays[index]
      }
      value *= attack * release
      left += value * (1 - pans[slot]) * 0.7
      right += value * (1 + pans[slot]) * 0.7
      ages[slot] += 1
    }
  }
}

/// Someone passing by, far off, on the stone of the Temple: a short walking sequence of five to nine steps, each a
/// grainy drag/scuff -- sandpaper, not a knock -- receding step by step as the sequence goes, so it reads as walking
/// away rather than holding one fixed distance. Twenty percent of nights stay empty, sixty percent hear one passage,
/// and twenty percent hear two. Appearances are limited to the opening `eligibleUntilSeconds` of the journey --
/// once deeper sleep has settled in,
/// nobody else is still moving around. Feeds the Temple's own shared room (templeSpaceDelay in the engine), so it
/// carries the same reflections as the bowl and the chant rather than its own separate reverb. The Kotlin engine
/// mirrors this file.
final class TempleFootsteps {
  private(set) var left = 0.0
  private(set) var right = 0.0

  static let eligibleUntilSeconds = 2400.0
  static let minSteps = 5
  static let stepRange = 4
  static let stepTempoSeconds = 0.56
  static let tempoJitter = 0.12
  /// A passage the journey calls walks slower and less evenly: someone who is not sure they should come in.
  static let hesitantTempoSeconds = 1.05
  static let hesitantTempoJitter = 0.3
  static let stepSwellSeconds = 0.07
  static let stepTotalSeconds = 0.105
  static let grainRatePerSecond = 460.0
  static let grainDecaySeconds = 0.0025
  static let highpassHz = 2500.0
  static let lowpassHz = 8000.0
  static let thudLowpassHz = 260.0
  static let thudDecaySeconds = 0.016
  static let thudLevel = 0.22
  static let nearDistance = 0.72
  static let farDistance = 0.98
  static let distanceCutoffNearHz = 6500.0
  static let distanceCutoffRangeHz = 3600.0
  /// Level-checked by ear through the real engine, then trimmed 4.5 dB and a further 4 dB after the echo and
  /// the level together read strong against the Temple bed.
  static let levelGain = 1.0918

  private var rate = 48_000.0
  private var seed: UInt64 = 1
  private var random: UInt64 = 1

  private var appearanceAtSeconds = [Double](repeating: 0, count: 2)
  private var appearancesTotal = 0
  private var appearancesUsed = 0

  private var sequenceActive = false
  private var stepsRemainingInSequence = 0
  private var totalStepsInSequence = 0
  private var stepIndexInSequence = 0
  private var stepCountdownSamples = 0.0
  private var sequenceStartPan = 0.0
  private var sequenceEndPan = 0.0
  private var sequenceApproaching = false
  private var sequenceHesitant = false

  // a passage called by the journey: 0 = none, 1 = approaching, 2 = receding
  private var pendingTrigger = 0

  private var stepActive = false
  private var stepAgeSamples = 0.0
  private var stepPan = 0.0
  private var stepDistance = 0.0
  private var stepCutoffPole = 0.0

  private var hp = 0.0
  private var lp = 0.0
  private var grainLevel = 0.0
  private var thudAmplitude = 0.0
  private var thudLp = 0.0
  private var lowpassOne = 0.0
  private var lowpassTwo = 0.0

  private var kHp = 0.0
  private var kLp = 0.0
  private var kThudLp = 0.0
  private var grainDecay = 0.0
  private var thudDecay = 0.0

  func reset(seed: UInt64, sampleRate: Double) {
    self.seed = seed
    rate = sampleRate
    random = seed ^ 0x466f6f7473746570
    if random == 0 { random = 1 }
    let appearanceRoll = unit()
    appearancesTotal = appearanceRoll < 0.2 ? 0 : (appearanceRoll < 0.8 ? 1 : 2)
    appearancesUsed = 0
    appearanceAtSeconds[0] = 60.0 + unit() * (TempleFootsteps.eligibleUntilSeconds * 0.5 - 120.0)
    appearanceAtSeconds[1] = TempleFootsteps.eligibleUntilSeconds * 0.5 + unit() * (TempleFootsteps.eligibleUntilSeconds * 0.5 - 60.0)
    sequenceActive = false
    stepsRemainingInSequence = 0; totalStepsInSequence = 0; stepIndexInSequence = 0
    stepCountdownSamples = 0; sequenceStartPan = 0; sequenceEndPan = 0
    sequenceApproaching = false; sequenceHesitant = false; pendingTrigger = 0
    stepActive = false; stepAgeSamples = 0; stepPan = 0; stepDistance = 0; stepCutoffPole = 0
    hp = 0; lp = 0; grainLevel = 0; thudAmplitude = 0; thudLp = 0; lowpassOne = 0; lowpassTwo = 0
    kHp = pole(TempleFootsteps.highpassHz); kLp = pole(TempleFootsteps.lowpassHz); kThudLp = pole(TempleFootsteps.thudLowpassHz)
    grainDecay = exp(-1.0 / (TempleFootsteps.grainDecaySeconds * rate))
    thudDecay = exp(-1.0 / (TempleFootsteps.thudDecaySeconds * rate))
    left = 0; right = 0
  }

  private func pole(_ hz: Double) -> Double { 1.0 - exp(-2.0 * Double.pi * hz / rate) }

  private func unit() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random >> 11) / 9_007_199_254_740_992.0
  }

  private func gauss() -> Double {
    let u1 = max(1e-12, unit())
    let u2 = unit()
    return sqrt(-2.0 * log(u1)) * cos(2.0 * Double.pi * u2)
  }

  /// Asks for a passage as soon as nothing is walking: toward the listener, or away from them.
  func trigger(approach: Bool) {
    pendingTrigger = approach ? 1 : 2
  }

  private func beginSequence(approaching: Bool = false, hesitant: Bool = false) {
    sequenceActive = true
    sequenceApproaching = approaching
    sequenceHesitant = hesitant
    totalStepsInSequence = TempleFootsteps.minSteps + Int(unit() * Double(TempleFootsteps.stepRange + 1))
    stepsRemainingInSequence = totalStepsInSequence
    stepIndexInSequence = 0
    let side = unit() < 0.5 ? -1.0 : 1.0
    sequenceStartPan = side * (0.25 + unit() * 0.4)
    sequenceEndPan = -sequenceStartPan * (0.55 + unit() * 0.3)
    stepCountdownSamples = 0
  }

  private func beginStep() {
    let fraction = totalStepsInSequence <= 1 ? 0.0 : Double(stepIndexInSequence) / Double(totalStepsInSequence - 1)
    stepPan = sequenceStartPan + (sequenceEndPan - sequenceStartPan) * fraction
    let distanceFraction = sequenceApproaching ? 1.0 - fraction : fraction
    stepDistance = TempleFootsteps.nearDistance + (TempleFootsteps.farDistance - TempleFootsteps.nearDistance) * distanceFraction
    stepCutoffPole = pole(TempleFootsteps.distanceCutoffNearHz - stepDistance * TempleFootsteps.distanceCutoffRangeHz)
    stepActive = true
    stepAgeSamples = 0
    thudAmplitude = 1.0
    stepIndexInSequence += 1
    stepsRemainingInSequence -= 1
    let tempo = sequenceHesitant ? TempleFootsteps.hesitantTempoSeconds : TempleFootsteps.stepTempoSeconds
    let jitter = sequenceHesitant ? TempleFootsteps.hesitantTempoJitter : TempleFootsteps.tempoJitter
    stepCountdownSamples = (tempo * rate) * (1.0 + jitter * (unit() * 2.0 - 1.0))
  }

  func render(sampleRate: Double, elapsedSeconds: Double, salience: WorldSalienceScheduler, scriptedOnly: Bool = false) {
    if rate != sampleRate { reset(seed: seed, sampleRate: sampleRate) }

    if pendingTrigger != 0 && !sequenceActive {
      // Called by the journey, so it is never held back; it still claims the space around it.
      _ = salience.reserve(salience: 0.3, durationSeconds: 7.0, recoverySeconds: 3.0)
      beginSequence(approaching: pendingTrigger == 1, hesitant: true)
      pendingTrigger = 0
    }

    if !scriptedOnly && !sequenceActive && appearancesUsed < appearancesTotal {
      if elapsedSeconds > TempleFootsteps.eligibleUntilSeconds {
        appearancesUsed = appearancesTotal
      } else if elapsedSeconds >= appearanceAtSeconds[appearancesUsed] {
        if salience.reserve(salience: 0.3, durationSeconds: 7.0, recoverySeconds: 3.0) {
          beginSequence()
          appearancesUsed += 1
        } else {
          appearanceAtSeconds[appearancesUsed] += 4.0
        }
      }
    }

    if sequenceActive {
      stepCountdownSamples -= 1.0
      if !stepActive && stepCountdownSamples <= 0.0 {
        if stepsRemainingInSequence > 0 { beginStep() } else { sequenceActive = false }
      }
    }

    if stepActive {
      let white = unit() * 2.0 - 1.0
      hp += kHp * (white - hp)
      lp += kLp * ((white - hp) - lp)
      let grainRate = TempleFootsteps.grainRatePerSecond / rate
      if unit() < grainRate { grainLevel += exp(0.6 * gauss()) }
      grainLevel *= grainDecay
      let ageSeconds = stepAgeSamples / rate
      let shape = pow(sin(Double.pi * min(1.0, ageSeconds / TempleFootsteps.stepSwellSeconds)), 0.8)
      let drag = lp * min(grainLevel, 3.0) * shape

      let thudWhite = unit() * 2.0 - 1.0
      thudLp += kThudLp * (thudWhite - thudLp)
      let thud = thudLp * thudAmplitude * TempleFootsteps.thudLevel
      thudAmplitude *= thudDecay

      lowpassOne += stepCutoffPole * ((drag + thud) - lowpassOne)
      lowpassTwo += stepCutoffPole * (lowpassOne - lowpassTwo)

      let level = (0.35 + 0.65 * (1.0 - stepDistance)) * TempleFootsteps.levelGain
      let angle = (stepPan + 1.0) * Double.pi / 4.0
      left = lowpassTwo * cos(angle) * sqrt(2.0) * level
      right = lowpassTwo * sin(angle) * sqrt(2.0) * level

      stepAgeSamples += 1.0
      if stepAgeSamples >= TempleFootsteps.stepTotalSeconds * rate { stepActive = false }
    } else {
      left = 0
      right = 0
    }
  }
}

/// A low ember glow and occasional short, dark resonance from settling wood.
/// A hearth. A warm body, a breath of flame, and a hiss made of thousands of tiny crackles, with sharper pops
/// that arrive in bursts; none of it on a fixed rhythm. Every few dozen seconds a log settles (a low thump and a
/// cascade of crackle, sometimes with the soft steam of a damp log), and across the night the wind in the
/// chimney sings a hollow, pitched moan in gusts that the flames answer a moment later.
///
/// The fire settles with the night: the engine's `intensity` is its liveliness, so a fire given less intensity
/// has fewer crackles, fewer gusts, and a quieter roar. `presence` scales the settling logs and the wind (the
/// fire's identity), `density` how often logs settle, and `variety` gives each settle its own gesture. The
/// Kotlin engine mirrors this.
final class FireModel {
  private(set) var left = 0.0
  private(set) var right = 0.0

  private static let voiceCount = 128
  private static let pendingCount = 320
  private static let rattleModes = 48
  private static let rattlePending = 12
  private static let rattleTickAgain = 0, rattleLatch = 1, rattleLatchAgain = 2

  // The mix balance the fire was tuned to by ear, per component (already scaled to the engine's level).
  private static let gainBody = 0.8377798946198128
  private static let gainRoar = 0.33875847621449856
  private static let gainGrain = 0.03054438309889512
  private static let gainTick = 1.0434365981072087
  private static let gainPop = 11.79235856228342
  private static let gainThump = 7.652996789451071
  private static let gainRustle = 0.6880952886668884
  private static let gainSizzle = 1.0412697018660328
  private static let gainSteam = 0.18976812425198972
  private static let gainWind = 0.6626209401278369
  /// Ceilings that soften the sharpest ticks, pops and thumps so none stands out from the body.
  private static let limitTick = 0.30
  private static let limitPop = 0.75
  private static let limitThump = 0.30
  /// A final lift of 1 dB, so the new fire sits close to the level of the one it replaces in every feel.
  private static let outputTrim = 1.1220184543019633

  /// From variety 0 (Gentle, exactly as it was) to 1 (Immersive) the wind is lifted so it stays in the ear against
  /// the fire and the bed: this much more at full variety (about 2 dB), and it follows the fire's liveliness less
  /// steeply as the hearth burns down (exponent 0.85 at variety 0, this at full variety), never below its floor.
  private static let windLiftAtFullVariety = 0.26
  private static let windFollowAtFullVariety = 0.2
  private static let windFloorAtFullVariety = 0.45
  /// Immersive alone (variety 0.6 to 1) adds another 2 dB to the wind; Gentle and Deep are untouched by it.
  private static let windImmersiveBoost = 1.2589254117941673
  private static let windImmersiveFrom = 0.6
  /// Overtones of the flue's moan: hollow, favoring the odd partials.
  private static let windPartials = [1.0, 0.22, 0.5, 0.1, 0.24, 0.05]
  private static let windRoomInput = [0.5, -0.6, 0.6, -0.5]
  private static let windRoomSeconds = [0.0257, 0.0331, 0.0413, 0.0509]
  private static let steamRoomInput = [0.6, -0.5, 0.5, -0.6]
  private static let steamRoomSeconds = [0.0231, 0.0297, 0.0379, 0.0463]
  /// Both small rooms fade over this long: the steam and the wind sit in the same chimney-warm space.
  private static let roomDecaySeconds = 5.5

  /// The window answers the wind (Deep and Immersive): about one gust in three of a busy hearth makes a loose pane
  /// and latch chatter. The chance falls with the fire's liveliness, so it is rare once the hearth has burned down.
  private static let rattleAnswer = 0.4
  private static let rattleBusyExponent = 1.5
  private static let rattleBusyFloor = 0.1
  /// The pane sits to the left, partly in the room: how far left, and how much of it is the room.
  private static let rattlePan = -0.55
  private static let rattleWet = 0.35
  /// A gust must have blown this long before the pane chatters, and it settles this long before the gust ends.
  private static let rattleLeadSeconds = 0.4
  private static let rattleGain = 0.5
  /// The latch clinks a little softer than the glass ticks.
  private static let rattleLatchLevel = 0.7
  /// Balances the glass ticks and latch clinks against the buzz, as auditioned.
  private static let rattleModeGain = 0.4
  /// Brings the pane's small room to the strength it was auditioned at.
  private static let rattleRoomOut = 3.359
  private static let rattleRoomDecaySeconds = 1.1
  private static let rattleSalt: UInt64 = 0x48757365
  private static let rattleRoomInput = [0.5, -0.6, 0.6, -0.5]
  private static let rattleRoomSeconds = [0.0197, 0.0281, 0.0353, 0.0449]
  /// Turns the chatter's slow noise into one of unit strength.
  private static let chatterScale = 40.65263386191886
  /// Where the pane sits: the dry share of its signal in each ear, and its room in the rest.
  private static let rattleDryLeft = cos((FireModel.rattlePan + 1.0) * Double.pi / 4.0) * 2.0.squareRoot() * (1.0 - FireModel.rattleWet * 0.5)
  private static let rattleDryRight = sin((FireModel.rattlePan + 1.0) * Double.pi / 4.0) * 2.0.squareRoot() * (1.0 - FireModel.rattleWet * 0.5)

  private static let typeTick = 0, typePop = 1, typeKnock = 2, typeBrightTick = 3, typePing = 4

  private var rate = 48_000.0
  private var seed: UInt64 = 1
  private var fireSeed: UInt64 = 1
  private var random: UInt64 = 1
  private var sample: Int64 = 0
  private var activityStarted = false

  // slow, non-periodic modulation and the fire's overall liveliness
  private var slow = 0.0, mid = 0.0, fast = 0.0, activity = 0.5
  private var bodyLeft = 0.0, bodyRight = 0.0
  private var roarHiLeft = 0.0, roarLoLeft = 0.0, roarHiRight = 0.0, roarLoRight = 0.0
  private var hpLeft = 0.0, hpRight = 0.0
  private var grain = 0.0, crackleT = 0.0, crackleP = 0.0
  private var rustle = 0.0, rustleDecay = 0.0, rustleLow = 0.0, rustleHigh = 0.0
  private var sizzleAge = -1.0, sizzleLength = 0.0, sizzleHp = 0.0
  private var flare = 0.0, flareLeft = 0.0, flarePeak = 1.5, flareUp = false

  // the chimney wind
  private var gustAt: Int64 = 0
  private var gustAge = -1.0, gustDuration = 0.0, gustAmplitude = 0.0, gustVoice = 1.0, gustEnvelope = 0.0, gustDelayed = 0.0
  private var windJitter = 0.0
  private var flareAt: Int64 = -1
  private var flareAmplitude = 1.5
  private var windL = 0.0, windR = 0.0
  private var breathLowLeft = 0.0, breathHighLeft = 0.0, breathLowRight = 0.0, breathHighRight = 0.0
  private var windPhases = [Double](repeating: 0, count: 6)

  // the window answering the wind: its own random stream, so nothing else in the fire is disturbed by it
  private var rattleRandom: UInt64 = 1
  private var rattleGust = false, rattleLive = false
  private var rattleMono = 0.0, rattleLeft = 0.0, rattleRight = 0.0
  private var chatterOne = 0.0, chatterTwo = 0.0
  private var buzzHighOne = 0.0, buzzHighTwo = 0.0, buzzLowOne = 0.0, buzzLowTwo = 0.0
  private var kChatter = 0.0, kBuzzHigh = 0.0, kBuzzLow = 0.0
  private var mRe = [Double](repeating: 0, count: FireModel.rattleModes)
  private var mIm = [Double](repeating: 0, count: FireModel.rattleModes)
  private var mCos = [Double](repeating: 0, count: FireModel.rattleModes)
  private var mSin = [Double](repeating: 0, count: FireModel.rattleModes)
  private var mAge = [Int](repeating: 0, count: FireModel.rattleModes)
  private var mMaxAge = [Int](repeating: 0, count: FireModel.rattleModes)
  private var mActive = [Int](repeating: 0, count: FireModel.rattleModes)
  private var mActiveCount = 0
  private var mFree = [Int](repeating: 0, count: FireModel.rattleModes)
  private var mFreeCount = 0
  private var rKind = [Int](repeating: 0, count: FireModel.rattlePending)
  private var rAmp = [Double](repeating: 0, count: FireModel.rattlePending)
  private var rFreq = [Double](repeating: 0, count: FireModel.rattlePending)
  private var rDue = [Int64](repeating: -1, count: FireModel.rattlePending)
  private var rNextDue = Int64.max
  private let rattleRoom = FireRoom(seconds: FireModel.rattleRoomSeconds, decay: FireModel.rattleRoomDecaySeconds)

  // settling logs and their steam
  private var settleAt: Int64 = 0
  private var settleCount: Int64 = 0
  private var steamAge = -1.0, steamTau = 1.6, steamAmplitude = 1.0, steamRise = 1.0, steamFall = 1.0, steamFallStep = 0.0
  private var steamLow = 0.0, steamHigh = 0.0, spatter = 0.0

  // constants derived from the sample rate
  private var kSlow = 0.0, kMid = 0.0, kFast = 0.0, nSlow = 1.0, nMid = 1.0, nFast = 1.0
  private var kRoarHigh = 0.0, kRoarLow = 0.0, kHp = 0.0
  private var grainDecay = 0.0, crackleTDecay = 0.0, crackleGDecay = 0.0
  private var kRustleHigh = 0.0, kRustleLow = 0.0, kSizzle = 0.0
  private var flareRiseStep = 0.0, flareFallStep = 0.0, kDelay = 0.0
  private var kBreathHigh = 0.0, kBreathLow = 0.0, kSteamLow = 0.0, kSteamHigh = 0.0
  private var spatterDecay = 0.0, steamRiseDecay = 0.0

  // the two small rooms
  private let steamRoom = FireRoom(seconds: FireModel.steamRoomSeconds)
  private let windRoom = FireRoom(seconds: FireModel.windRoomSeconds)

  // event voices: short damped resonators, each excited by a burst of noise
  private var vComp = [Int](repeating: 0, count: FireModel.voiceCount)
  private var vEnv = [Double](repeating: 0, count: FireModel.voiceCount)
  private var vEnvDecay = [Double](repeating: 0, count: FireModel.voiceCount)
  private var vAmp = [Double](repeating: 0, count: FireModel.voiceCount)
  private var vY1 = [Double](repeating: 0, count: FireModel.voiceCount)
  private var vY2 = [Double](repeating: 0, count: FireModel.voiceCount)
  private var vC1 = [Double](repeating: 0, count: FireModel.voiceCount)
  private var vC2 = [Double](repeating: 0, count: FireModel.voiceCount)
  private var vGain = [Double](repeating: 0, count: FireModel.voiceCount)
  private var vPanLeft = [Double](repeating: 0, count: FireModel.voiceCount)
  private var vPanRight = [Double](repeating: 0, count: FireModel.voiceCount)
  private var vAge = [Int](repeating: 0, count: FireModel.voiceCount)
  private var vMaxAge = [Int](repeating: 0, count: FireModel.voiceCount)
  private var active = [Int](repeating: 0, count: FireModel.voiceCount)
  private var activeCount = 0
  private var free = [Int](repeating: 0, count: FireModel.voiceCount)
  private var freeCount = 0

  // events scheduled a little ahead: the ticks and pops of a cascade, a second knock, sparks and pings
  private var pType = [Int](repeating: 0, count: FireModel.pendingCount)
  private var pAmp = [Double](repeating: 0, count: FireModel.pendingCount)
  private var pMult = [Double](repeating: 0, count: FireModel.pendingCount)
  private var pDue = [Int64](repeating: -1, count: FireModel.pendingCount)
  private var nextDue = Int64.max

  private var sumLeft = [Double](repeating: 0, count: 4)
  private var sumRight = [Double](repeating: 0, count: 4)

  /// A four-line feedback delay network: orthogonal mixing, damped highs, a long low-frequency decay.
  private final class FireRoom {
    private let seconds: [Double]
    private var lines = [[Double]](repeating: [Double](repeating: 0, count: 4096), count: 4)
    private var index = [Int](repeating: 0, count: 4)
    private var length = [Int](repeating: 0, count: 4)
    private var damp = [Double](repeating: 0, count: 4)
    private var gain = [Double](repeating: 0, count: 4)
    private var out = [Double](repeating: 0, count: 4)
    private(set) var left = 0.0
    private(set) var right = 0.0

    private let decay: Double

    init(seconds: [Double], decay: Double = FireModel.roomDecaySeconds) { self.seconds = seconds; self.decay = decay }

    func reset(rate: Double) {
      for q in 0..<4 { for i in lines[q].indices { lines[q][i] = 0 } }
      index = [0, 0, 0, 0]; damp = [0, 0, 0, 0]; out = [0, 0, 0, 0]
      for q in 0..<4 {
        length[q] = Int(seconds[q] * rate)
        gain[q] = pow(10.0, -3.0 * seconds[q] / decay)
      }
      left = 0; right = 0
    }

    func process(_ input: Double, weights: [Double]) {
      var sum = 0.0
      for q in 0..<4 {
        let size = lines[q].count
        let read = lines[q][(index[q] - length[q] + size) % size]
        damp[q] += 0.3 * (read - damp[q])
        out[q] = damp[q] * gain[q]
        sum += out[q]
      }
      for q in 0..<4 {
        lines[q][index[q]] = out[q] - sum * 0.5 + input * weights[q]
        index[q] = (index[q] + 1) % lines[q].count
      }
      left = (out[0] + out[1] - out[2] - out[3]) * 0.5
      right = (out[0] - out[1] - out[2] + out[3]) * 0.5
    }
  }

  func reset(seed: UInt64, sampleRate: Double) {
    self.seed = seed
    rate = sampleRate
    fireSeed = seed ^ 0x46697265
    random = seed ^ 0x46697265456d6265
    if random == 0 { random = 1 }
    sample = 0
    activityStarted = false
    slow = 0; mid = 0; fast = 0
    bodyLeft = 0; bodyRight = 0
    roarHiLeft = 0; roarLoLeft = 0; roarHiRight = 0; roarLoRight = 0
    hpLeft = 0; hpRight = 0
    grain = 0; crackleT = 0; crackleP = 0
    rustle = 0; rustleDecay = exp(-1.0 / (0.45 * rate)); rustleLow = 0; rustleHigh = 0
    sizzleAge = -1; sizzleLength = 0; sizzleHp = 0
    flare = 0; flareLeft = 0; flarePeak = 1.5; flareUp = false
    gustAge = -1; gustDuration = 0; gustAmplitude = 0; gustVoice = 1; gustEnvelope = 0; gustDelayed = 0
    windJitter = 0; flareAt = -1; flareAmplitude = 1.5
    windL = 0; windR = 0
    breathLowLeft = 0; breathHighLeft = 0; breathLowRight = 0; breathHighRight = 0
    windPhases = [Double](repeating: 0, count: 6)
    steamAge = -1; steamLow = 0; steamHigh = 0; spatter = 0
    steamRoom.reset(rate: rate); windRoom.reset(rate: rate); rattleRoom.reset(rate: rate)
    rattleRandom = fireSeed ^ FireModel.rattleSalt
    if rattleRandom == 0 { rattleRandom = 1 }
    rattleGust = false; rattleLive = false
    rattleMono = 0; rattleLeft = 0; rattleRight = 0
    chatterOne = 0; chatterTwo = 0; buzzHighOne = 0; buzzHighTwo = 0; buzzLowOne = 0; buzzLowTwo = 0
    mActiveCount = 0; mFreeCount = FireModel.rattleModes
    for m in 0..<FireModel.rattleModes { mFree[m] = FireModel.rattleModes - 1 - m }
    rDue = [Int64](repeating: -1, count: FireModel.rattlePending); rNextDue = Int64.max
    settleCount = 0
    resetVoices()
    for i in 0..<FireModel.pendingCount { pDue[i] = -1 }
    nextDue = Int64.max
    for k in 0..<4 { sumLeft[k] = 0; sumRight[k] = 0 }
    left = 0; right = 0

    kSlow = 1 - exp(-2 * Double.pi * 0.11 / rate); kMid = 1 - exp(-2 * Double.pi * 0.9 / rate); kFast = 1 - exp(-2 * Double.pi * 3.5 / rate)
    nSlow = ((kSlow / (2 - kSlow)) / 3).squareRoot(); nMid = ((kMid / (2 - kMid)) / 3).squareRoot(); nFast = ((kFast / (2 - kFast)) / 3).squareRoot()
    kRoarHigh = 1 - exp(-2 * Double.pi * 900 / rate); kRoarLow = 1 - exp(-2 * Double.pi * 250 / rate)
    kHp = 1 - exp(-2 * Double.pi * 1500 / rate)
    grainDecay = exp(-1 / (0.0025 * rate))
    crackleTDecay = exp(-1 / (0.025 * rate)); crackleGDecay = exp(-1 / (0.15 * rate))
    kRustleHigh = 1 - exp(-2 * Double.pi * 2500 / rate); kRustleLow = 1 - exp(-2 * Double.pi * 400 / rate)
    kSizzle = 1 - exp(-2 * Double.pi * 4000 / rate)
    flareRiseStep = 1 - exp(-1 / (0.7 * rate)); flareFallStep = exp(-1 / (2.0 * rate))
    kDelay = 1 - exp(-1 / (0.35 * rate))
    kBreathHigh = 1 - exp(-2 * Double.pi * 1700 / rate); kBreathLow = 1 - exp(-2 * Double.pi * 550 / rate)
    kSteamLow = 1 - exp(-2 * Double.pi * 1800 / rate); kSteamHigh = 1 - exp(-2 * Double.pi * 6500 / rate)
    spatterDecay = exp(-1 / (0.003 * rate))
    steamRiseDecay = exp(-1 / (0.2 * rate))
    kChatter = 1 - exp(-2 * Double.pi * 55.0 / rate); kBuzzHigh = 1 - exp(-2 * Double.pi * 4200.0 / rate); kBuzzLow = 1 - exp(-2 * Double.pi * 1300.0 / rate)

    gustAt = Int64(rate * (8.0 + 8.0 * unit()))
    settleAt = Int64(rate * (25.0 + 20.0 * unit()))
  }

  private func resetVoices() {
    activeCount = 0
    freeCount = FireModel.voiceCount
    for i in 0..<FireModel.voiceCount { free[i] = FireModel.voiceCount - 1 - i }
  }

  private func unit() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random >> 11) / 9007199254740992.0
  }

  private func white() -> Double { unit() * 2.0 - 1.0 }

  private func gauss() -> Double {
    let u1 = max(1e-12, unit())
    let u2 = unit()
    return (-2.0 * log(u1)).squareRoot() * cos(2.0 * Double.pi * u2)
  }

  private func logUniform(_ low: Double, _ high: Double) -> Double { low * pow(high / low, unit()) }

  private func clampPan(_ pan: Double, _ limit: Double) -> Double { max(-limit, min(limit, pan)) }

  private func spawn(_ comp: Int, _ frequency: Double, _ q: Double, _ tauMs: Double, _ amplitude: Double, _ pan: Double, _ maxAge: Int) {
    if freeCount == 0 { return }
    freeCount -= 1
    let v = free[freeCount]
    let bandwidth = frequency / q
    let r = exp(-Double.pi * bandwidth / rate)
    let theta = 2 * Double.pi * frequency / rate
    vComp[v] = comp; vY1[v] = 0; vY2[v] = 0
    vC1[v] = 2 * r * cos(theta); vC2[v] = -r * r; vGain[v] = (1 - r) * 1.5
    vEnv[v] = 1; vEnvDecay[v] = exp(-1 / (tauMs / 1000.0 * rate)); vAmp[v] = amplitude
    vAge[v] = 0; vMaxAge[v] = maxAge
    let angle = (pan + 1) * Double.pi / 4
    vPanLeft[v] = cos(angle) * 2.0.squareRoot(); vPanRight[v] = sin(angle) * 2.0.squareRoot()
    active[activeCount] = v
    activeCount += 1
  }

  private func schedule(_ seconds: Double, _ type: Int, _ amplitude: Double, _ mult: Double) {
    for i in 0..<FireModel.pendingCount {
      if pDue[i] < 0 {
        let due = sample + Int64(rate * seconds)
        pDue[i] = due; pType[i] = type; pAmp[i] = amplitude; pMult[i] = mult
        if due < nextDue { nextDue = due }
        return
      }
    }
  }

  private func spawnTick(_ scale: Double, _ mult: Double) {
    let f = logUniform(1500.0, 9000.0)
    let q = 1.5 + 2.5 * unit()
    let tau = 0.35 + 0.9 * unit()
    let amp = 0.5 * scale * min(3.0, exp(0.8 * gauss())) * mult
    spawn(0, f, q, tau, amp, clampPan(gauss() * 0.4, 0.7), Int(0.02 * rate))
  }

  private func spawnPop(_ scale: Double, _ mult: Double) {
    let dull = unit() < 0.12                                        // a few duller pops; the rest are bright snaps
    let f = dull ? logUniform(250.0, 700.0) : logUniform(900.0, 5500.0)
    let q = dull ? 1.5 + unit() : 1.6 + 3.4 * unit()                // low Q: broadband, never a pitched knock
    let tau = dull ? 1.8 + 1.5 * unit() : 0.5 + 1.1 * unit()
    let amp = 2.4 * scale * min(2.0, exp(0.5 * gauss())) * (dull ? 0.8 : 1.0) * mult
    let pan = clampPan(gauss() * 0.4, 0.7)
    spawn(1, f, q, tau, amp, pan, Int(0.06 * rate))
    spawn(1, logUniform(2500.0, 8000.0), 0.9, 0.25 + 0.3 * unit(), amp * 0.9, pan, Int(0.01 * rate))   // the crack itself
  }

  private func spawnThump(_ frequency: Double, _ amplitude: Double, _ mult: Double) {
    let q = 2.2 + 1.2 * unit()
    spawn(2, frequency, q, 7.0, amplitude * mult, clampPan(gauss() * 0.25, 0.4), Int(0.6 * rate))
  }

  private func spawnBrightTick(_ scale: Double, _ mult: Double) {
    let f = logUniform(4000.0, 9500.0)
    let q = 1.5 + 2.0 * unit()
    let tau = 0.3 + 0.5 * unit()
    let amp = 0.5 * scale * min(2.5, exp(0.6 * gauss())) * mult
    spawn(0, f, q, tau, amp, clampPan(gauss() * 0.5, 0.8), Int(0.02 * rate))
  }

  private func spawnPing(_ mult: Double) {
    spawn(1, logUniform(2200.0, 5200.0), 26.0, 0.6, 1.4 * mult, clampPan(gauss() * 0.4, 0.7), Int(0.25 * rate))
  }

  private func spawnSpit(_ envelope: Double) {
    let f = logUniform(1200.0, 3600.0)
    let q = 1.8 + unit()
    let tau = 0.5 + 0.6 * unit()
    spawn(3, f, q, tau, 0.7 * min(1.0, 0.4 + envelope), clampPan(gauss() * 0.45, 0.7), Int(0.02 * rate))
  }

  private func runPending() {
    var newDue = Int64.max
    for i in 0..<FireModel.pendingCount {
      let due = pDue[i]
      if due < 0 { continue }
      if due <= sample {
        pDue[i] = -1
        let m = pMult[i]
        switch pType[i] {
        case FireModel.typeTick: spawnTick(pAmp[i], m)
        case FireModel.typePop: spawnPop(pAmp[i], m)
        case FireModel.typeKnock: spawn(2, logUniform(150.0, 260.0), 3.5, 6.0, 3.6 * pAmp[i] * m, gauss() * 0.2, Int(0.3 * rate))
        case FireModel.typeBrightTick: spawnBrightTick(pAmp[i], m)
        default: spawnPing(m)
        }
      } else if due < newDue { newDue = due }
    }
    nextDue = newDue
  }

  /// Renders one sample of the fire into `left` and `right`.
  func render(sampleRate: Double, intensity: Double, presence: Double, density: Double, variety: Double, salience: WorldSalienceScheduler) {
    if rate != sampleRate { reset(seed: seed, sampleRate: sampleRate) }
    let i = sample
    let mu = max(0.08, min(1.0, intensity * 1.25))
    if !activityStarted { activity = mu; activityStarted = true }
    if i % 480 == 0 {   // the fire's liveliness wanders on its own, with no period, toward the level it is given
      activity += (mu - activity) * 0.012 + 0.03 * gauss()
      activity = max(0.08, min(1.0, activity))
    }
    let a = activity
    let mult = presence

    let wS = white()
    slow += kSlow * (wS - slow); mid += kMid * (white() - mid); fast += kFast * (white() - fast)
    let flame = max(0.35, 1 + 0.08 * (slow / nSlow) + 0.065 * (mid / nMid) + 0.03 * (fast / nFast))
    let wL = 0.6 * wS + 0.8 * white()
    let wR = 0.6 * wS + 0.8 * white()
    bodyLeft += 0.0177 * (wL - bodyLeft); bodyRight += 0.0177 * (wR - bodyRight)
    roarHiLeft += kRoarHigh * (wL - roarHiLeft); roarLoLeft += kRoarLow * (wL - roarLoLeft)
    roarHiRight += kRoarHigh * (wR - roarHiRight); roarLoRight += kRoarLow * (wR - roarLoRight)
    if flareUp {
      flare += (1 - flare) * flareRiseStep
      flareLeft -= 1.0
      if flareLeft <= 0.0 { flareUp = false }
    } else { flare *= flareFallStep }
    let bodyGain = flame * (0.45 + 0.55 * a) * (1 + 0.12 * gustDelayed)
    let roarGain = flame * (0.2 + 0.8 * a) * (1 + flarePeak * flare) * (1 + 0.5 * gustDelayed)
    let outBodyL = bodyLeft * 4.2 * bodyGain
    let outBodyR = bodyRight * 4.2 * bodyGain
    let outRoarL = (roarHiLeft - roarLoLeft) * 2.2 * roarGain
    let outRoarR = (roarHiRight - roarLoRight) * 2.2 * roarGain

    // the hiss is made of crackle: high-passed noise that only sounds where tiny grains are firing
    hpLeft += kHp * (wL - hpLeft); hpRight += kHp * (wR - hpRight)
    if unit() < (120 + 900 * a) / rate { grain += exp(0.6 * gauss()) }
    grain *= grainDecay
    let g = min(grain, 3.0)
    let outGrainL = (wL - hpLeft) * g
    let outGrainR = (wR - hpRight) * g
    crackleT *= crackleTDecay; crackleP *= crackleGDecay

    // ---- wind gusts: busy while the fire is lively, sparse and soft as it burns down
    if i == gustAt {
      if salience.isSuppressed() { gustAt = i + Int64(3.0 * rate) }
      else {
        let amplitudeScale = max(0.15, min(1.0, pow(a / 0.85, 0.85)))
        gustAge = 0.0
        gustDuration = (4.5 + 4.5 * unit()) * rate
        gustAmplitude = (0.55 + 0.45 * unit()) * amplitudeScale
        // The flames still answer the gust as before; only how loudly the wind itself sounds is lifted.
        gustVoice = variety > 0.0 ? windVoice(a, variety, amplitudeScale) : 1.0
        rattleGust = false
        if variety > 0.0 { answerGust(a) }
        var gap = (17.0 + 21.0 * unit()) * pow(0.85 / a, 1.15)
        if unit() < 0.25 { gap = gustDuration / rate * 0.85 + 1.0 + 2.5 * unit() }      // sometimes a second gust follows on
        gustAt = i + Int64(gap * rate)
        flareAt = i + Int64(0.3 * rate)
        flareAmplitude = 0.7 + 1.5 * gustAmplitude
      }
    }
    if gustAge >= 0.0 {
      let u = gustAge / gustDuration
      gustEnvelope = gustAmplitude * (u < 0.35 ? 0.5 - 0.5 * cos(Double.pi * u / 0.35) : 0.5 + 0.5 * cos(Double.pi * (u - 0.35) / 0.65))
      gustAge += 1.0
      if gustAge >= gustDuration { gustAge = -1.0; gustEnvelope = 0.0 }
    }
    gustDelayed += kDelay * (gustEnvelope - gustDelayed)
    if i == flareAt && !flareUp && flare < 0.3 { flareUp = true; flareLeft = (0.5 * gustDuration / rate + 0.6) * rate; flarePeak = flareAmplitude }
    if gustEnvelope > 0.0 || gustDelayed > 0.001 {
      windJitter += 0.00025 * gauss(); windJitter *= 0.9999
      let f0 = (165 + 115 * gustEnvelope) * (1 + windJitter)
      let amp = pow(gustEnvelope, 1.25)
      var tone = 0.0
      for p in 0..<6 {
        windPhases[p] = fmod(windPhases[p] + 2 * Double.pi * f0 * Double(p + 1) / rate, 2 * Double.pi)
        tone += FireModel.windPartials[p] * sin(windPhases[p])
      }
      let bnL = white()
      let bnR = white()
      breathLowLeft += kBreathLow * (bnL - breathLowLeft); breathHighLeft += kBreathHigh * (bnL - breathHighLeft)
      breathLowRight += kBreathLow * (bnR - breathLowRight); breathHighRight += kBreathHigh * (bnR - breathHighRight)
      let breath = pow(gustEnvelope, 1.6)
      let windTone = tone * amp * 0.16
      windL = (windTone + (breathHighLeft - breathLowLeft) * 4.0 * breath * 0.5) * mult * gustVoice
      windR = (windTone + (breathHighRight - breathLowRight) * 4.0 * breath * 0.5) * mult * gustVoice
    } else { windL = 0; windR = 0 }

    // ---- the window answers the wind: a loose pane buzzing in its frame, with small glass ticks and a latch clink
    if rattleLive {
      var mono = 0.0
      if rattleGust && gustAge >= 0.0 {
        let e = min(1.0, gustEnvelope)
        let age = gustAge / rate
        let remaining = (gustDuration - gustAge) / rate
        let mask = max(0.0, min(1.0, (age - (FireModel.rattleLeadSeconds - 0.075)) / 0.15)) * max(0.0, min(1.0, (remaining - (FireModel.rattleLeadSeconds - 0.075)) / 0.15))
        // the buzz: bursty band-limited noise, chattering at tens of hertz, following how hard the gust blows
        chatterOne += kChatter * (rattleWhite() - chatterOne); chatterTwo += kChatter * (chatterOne - chatterTwo)
        let slowNoise = max(0.0, chatterTwo * FireModel.chatterScale)
        let chatter = slowNoise * slowNoise
        let noise = rattleWhite() * 1.7320508075688772
        buzzHighOne += kBuzzHigh * (noise - buzzHighOne); buzzHighTwo += kBuzzHigh * (buzzHighOne - buzzHighTwo)
        buzzLowOne += kBuzzLow * (buzzHighTwo - buzzLowOne)
        let band = buzzHighTwo - buzzLowOne
        buzzLowTwo += kBuzzLow * (band - buzzLowTwo)
        mono += (band - buzzLowTwo) * chatter * pow(e, 1.6) * mask * 0.55
        // the ticks: dry, short and high, more often as the gust builds
        if age >= 0.8 && remaining >= 0.6 && rattleUnit() < (5.0 * e * e + 0.3) / rate { rattleTick(e) }
      }
      if rNextDue <= i { runRattlePending(i) }
      var n = 0
      while n < mActiveCount {
        let m = mActive[n]
        mono += mIm[m]
        let re = mCos[m] * mRe[m] - mSin[m] * mIm[m]
        mIm[m] = mSin[m] * mRe[m] + mCos[m] * mIm[m]
        mRe[m] = re
        mAge[m] += 1
        if mAge[m] > mMaxAge[m] {
          mFree[mFreeCount] = m; mFreeCount += 1
          mActiveCount -= 1
          mActive[n] = mActive[mActiveCount]
        } else { n += 1 }
      }
      rattleMono = mono
      rattleRoom.process(mono, weights: FireModel.rattleRoomInput)
      rattleLeft = (mono * FireModel.rattleDryLeft + rattleRoom.left * FireModel.rattleRoomOut * FireModel.rattleWet) * mult * FireModel.rattleGain
      rattleRight = (mono * FireModel.rattleDryRight + rattleRoom.right * FireModel.rattleRoomOut * FireModel.rattleWet) * mult * FireModel.rattleGain
    }

    // ---- the bed's own crackle: ticks and pops, arriving in bursts
    if unit() < (12 + 83 * a) * (1 + 2.0 * crackleT) * (1 + 0.9 * gustDelayed) / rate { spawnTick(1.0, 1.0); crackleT += 0.08 }
    if unit() < (0.10 + 1.15 * a * a) * (1 + 3.0 * crackleP) / rate {
      spawnPop(1.0, 1.0); crackleP += 0.25
      if unit() < 0.2 { schedule(0.025 + 0.09 * unit(), FireModel.typePop, 0.6, 1.0) }
    }

    // ---- a log settles: every 51-72 s (longer when the density falls); Deep and Immersive give each its own gesture
    if i == settleAt {
      if salience.isSuppressed() { settleAt = i + Int64(3.0 * rate) }
      else { settle(i, presence: presence, density: density, variety: variety) }
    }
    if sizzleAge < 0.0 && unit() < (1.0 / 40.0) * (0.15 + a) / rate { sizzleAge = 0.0; sizzleLength = (0.35 + 0.9 * unit()) * rate }
    if unit() < (1.0 / 80.0) * (0.15 + a) / rate && !flareUp && flare < 0.05 { flareUp = true; flareLeft = (0.8 + 0.8 * unit()) * rate; flarePeak = 1.5 }
    if nextDue <= i { runPending() }

    // ---- the event voices
    for k in 0..<4 { sumLeft[k] = 0; sumRight[k] = 0 }
    var n = 0
    while n < activeCount {
      let v = active[n]
      let x = white() * vEnv[v]
      vEnv[v] *= vEnvDecay[v]
      let y = vGain[v] * x + vC1[v] * vY1[v] + vC2[v] * vY2[v]
      vY2[v] = vY1[v]; vY1[v] = y
      sumLeft[vComp[v]] += y * vPanLeft[v] * vAmp[v]
      sumRight[vComp[v]] += y * vPanRight[v] * vAmp[v]
      vAge[v] += 1
      if vAge[v] > vMaxAge[v] {
        free[freeCount] = v
        freeCount += 1
        activeCount -= 1
        active[n] = active[activeCount]
      } else { n += 1 }
    }

    // ---- wet-log steam: a soft hiss that swells, sputters with tiny bubbling spits, and dies away into a small room
    var steamL = sumLeft[3]
    var steamR = sumRight[3]
    if steamAge >= 0.0 {
      let envelope = (1 - steamRise) * steamFall * steamAmplitude
      steamRise *= steamRiseDecay; steamFall *= steamFallStep
      let sn = white()
      steamLow += kSteamLow * (sn - steamLow); steamHigh += kSteamHigh * (sn - steamHigh)
      if unit() < 260.0 / rate { spatter += 1.0 }
      spatter *= spatterDecay
      let sputter = 0.55 + 0.45 * min(1.0, spatter)
      let hiss = (steamHigh - steamLow) * envelope * sputter * 5.0
      steamL += hiss
      steamR += hiss * 0.93 + white() * 0.01 * envelope
      if unit() < (7.0 * envelope) / rate { spawnSpit(envelope) }
      steamAge += 1.0
      if steamAge > steamTau * rate * 4.5 { steamAge = -1.0 }
    }
    steamRoom.process((steamL + steamR) * 0.5, weights: FireModel.steamRoomInput)
    let outSteamL = steamL * 0.5 + steamRoom.left * 2.1
    let outSteamR = steamR * 0.5 + steamRoom.right * 2.1
    windRoom.process((windL + windR) * 0.5, weights: FireModel.windRoomInput)
    let outWindL = windL * 0.55 + windRoom.left * 1.5
    let outWindR = windR * 0.55 + windRoom.right * 1.5

    rustle *= rustleDecay
    let rw = white()
    rustleLow += kRustleLow * (rw - rustleLow); rustleHigh += kRustleHigh * (rw - rustleHigh)
    let outRustle = (rustleHigh - rustleLow) * rustle * 1.6
    var outSizzleL = 0.0
    var outSizzleR = 0.0
    if sizzleAge >= 0.0 {
      let u = sizzleAge / sizzleLength
      var env = sin(Double.pi * min(1.0, u)); env *= env
      let sw = white()
      sizzleHp += kSizzle * (sw - sizzleHp)
      let sz = (sw - sizzleHp) * env * 0.5
      outSizzleL = sz; outSizzleR = sz * 0.9 + white() * 0.02 * env
      sizzleAge += 1.0
      if sizzleAge >= sizzleLength { sizzleAge = -1.0 }
    }

    // ---- the mix, at the balance the fire was tuned to
    let tickL = FireModel.limitTick * tanh(FireModel.gainTick * sumLeft[0] / FireModel.limitTick)
    let tickR = FireModel.limitTick * tanh(FireModel.gainTick * sumRight[0] / FireModel.limitTick)
    let popL = FireModel.limitPop * tanh(FireModel.gainPop * sumLeft[1] / FireModel.limitPop)
    let popR = FireModel.limitPop * tanh(FireModel.gainPop * sumRight[1] / FireModel.limitPop)
    let thumpL = FireModel.limitThump * tanh(FireModel.gainThump * sumLeft[2] / FireModel.limitThump)
    let thumpR = FireModel.limitThump * tanh(FireModel.gainThump * sumRight[2] / FireModel.limitThump)
    left = outBodyL * FireModel.gainBody + outRoarL * FireModel.gainRoar + outGrainL * FireModel.gainGrain + tickL + popL + thumpL +
      outRustle * FireModel.gainRustle + outSizzleL * FireModel.gainSizzle + outSteamL * FireModel.gainSteam + outWindL * FireModel.gainWind
    left *= FireModel.outputTrim
    right = outBodyR * FireModel.gainBody + outRoarR * FireModel.gainRoar + outGrainR * FireModel.gainGrain + tickR + popR + thumpR +
      outRustle * FireModel.gainRustle + outSizzleR * FireModel.gainSizzle + outSteamR * FireModel.gainSteam + outWindR * FireModel.gainWind
    right *= FireModel.outputTrim
    if rattleLive { left += rattleLeft; right += rattleRight }
    sample = i + 1
  }

  private func rattleUnit() -> Double {
    rattleRandom ^= rattleRandom << 13; rattleRandom ^= rattleRandom >> 7; rattleRandom ^= rattleRandom << 17
    return Double(rattleRandom >> 11) / 9007199254740992.0
  }

  private func rattleWhite() -> Double { rattleUnit() * 2.0 - 1.0 }

  private func rattleGauss() -> Double {
    let u1 = max(1e-12, rattleUnit())
    let u2 = rattleUnit()
    return (-2.0 * log(u1)).squareRoot() * cos(2.0 * Double.pi * u2)
  }

  /// Decides whether the window answers this gust, and if so when its latch clinks.
  private func answerGust(_ a: Double) {
    let busy = max(FireModel.rattleBusyFloor, min(1.0, pow(a / 0.85, FireModel.rattleBusyExponent)))
    if rattleUnit() >= FireModel.rattleAnswer * busy { return }
    rattleGust = true; rattleLive = true
    let seconds = gustDuration / rate
    let clinks = 1 + (rattleUnit() < 0.5 ? 1 : 0)
    for _ in 0..<clinks {
      let at = 1.0 + (max(1.1, seconds - 1.0) - 1.0) * rattleUnit()
      scheduleRattle(at, FireModel.rattleLatch, 0.0, 3800.0 + 3200.0 * rattleUnit())
    }
  }

  private func scheduleRattle(_ seconds: Double, _ kind: Int, _ amplitude: Double, _ frequency: Double) {
    for q in 0..<FireModel.rattlePending {
      if rDue[q] < 0 {
        let due = sample + Int64(rate * seconds)
        rDue[q] = due; rKind[q] = kind; rAmp[q] = amplitude; rFreq[q] = frequency
        if due < rNextDue { rNextDue = due }
        return
      }
    }
  }

  private func runRattlePending(_ i: Int64) {
    var newDue = Int64.max
    for q in 0..<FireModel.rattlePending {
      let due = rDue[q]
      if due < 0 { continue }
      if due <= i {
        rDue[q] = -1
        switch rKind[q] {
        case FireModel.rattleTickAgain: rattleHit(rAmp[q])
        case FireModel.rattleLatch: latchHit(rFreq[q], false)
        default: latchHit(rFreq[q], true)
        }
      } else if due < newDue { newDue = due }
    }
    rNextDue = newDue
  }

  /// One glass tick: a few short, inharmonic modes that die within about ten milliseconds, so nothing rings or sounds like wood.
  private func rattleTick(_ e: Double) {
    let amp = (0.3 + 0.7 * pow(e, 0.8)) * exp(0.35 * rattleGauss())
    rattleHit(amp)
    if rattleUnit() < 0.4 { scheduleRattle(0.025 + 0.045 * rattleUnit(), FireModel.rattleTickAgain, amp * 0.6, 0.0) }
  }

  private func rattleHit(_ amp: Double) {
    let f = 2200.0 + 3600.0 * rattleUnit()
    addMode(f, 0.004 + 0.007 * rattleUnit(), amp)
    addMode(f * (1.3 + 1.3 * rattleUnit()), 0.003 + 0.005 * rattleUnit(), 0.6 * amp)
    addMode(f * (2.7 + 1.3 * rattleUnit()), 0.003, 0.35 * amp)
  }

  /// The latch: a small metallic double clink.
  private func latchHit(_ f: Double, _ again: Bool) {
    let s = again ? 0.6 : 1.0
    addMode(again ? f * 1.03 : f, 0.008 + 0.008 * rattleUnit(), 0.7 * s * FireModel.rattleLatchLevel)
    addMode(f * 1.47, 0.007, 0.4 * s * FireModel.rattleLatchLevel)
    if !again { scheduleRattle(0.04 + 0.05 * rattleUnit(), FireModel.rattleLatchAgain, 0.0, f) }
  }

  /// A damped sinusoid, run as a decaying phasor so it costs a few multiplies a sample.
  private func addMode(_ frequency: Double, _ tau: Double, _ amplitude: Double) {
    let phase = 2.0 * Double.pi * rattleUnit()
    if mFreeCount == 0 { return }
    mFreeCount -= 1
    let m = mFree[mFreeCount]
    let r = exp(-1.0 / (tau * rate))
    let theta = 2.0 * Double.pi * frequency / rate
    mRe[m] = amplitude * FireModel.rattleModeGain * cos(phase); mIm[m] = amplitude * FireModel.rattleModeGain * sin(phase)
    mCos[m] = r * cos(theta); mSin[m] = r * sin(theta)
    mAge[m] = 0; mMaxAge[m] = Int(min(0.4, 6.0 * tau) * rate)
    mActive[mActiveCount] = m; mActiveCount += 1
  }

  /// How much louder a gust sounds than the fire's own liveliness alone would make it, for a feel with this `variety`.
  private func windVoice(_ a: Double, _ variety: Double, _ amplitudeScale: Double) -> Double {
    let v = min(1.0, variety)
    let exponent = 0.85 - (0.85 - FireModel.windFollowAtFullVariety) * v
    let floorLevel = 0.15 + (FireModel.windFloorAtFullVariety - 0.15) * v
    let followed = max(floorLevel, min(1.0, pow(a / 0.85, exponent)))
    let immersive = pow(FireModel.windImmersiveBoost, max(0.0, min(1.0, (v - FireModel.windImmersiveFrom) / (1.0 - FireModel.windImmersiveFrom))))
    return (1.0 + FireModel.windLiftAtFullVariety * v) * immersive * followed / amplitudeScale
  }

  /// One settling log: a thump and a cascade of crackle in one of eight gestures, with the steam of a damp log.
  private func settle(_ i: Int64, presence: Double, density: Double, variety: Double) {
    let mult = presence
    let kind = variety > 0.0 ? IdentityGestures.kind(seed: fireSeed, salt: IdentityGestures.fireSalt, index: settleCount, kinds: IdentityGestures.fireKinds) : 0
    settleCount += 1
    settleAt = i + Int64(rate * (51.0 + 21.0 * unit()) / max(0.2, min(1.0, density)))
    let wetChance = (kind == 3 || kind == 4) ? 0.25 : (kind == 2 ? 0.4 : 0.6)
    if unit() < wetChance && steamAge < 0.0 {
      steamAge = 0.0
      steamTau = 1.1 + 1.3 * unit()
      steamAmplitude = (0.7 + 0.5 * unit()) * mult
      steamRise = 1.0; steamFall = 1.0
      steamFallStep = exp(-1 / (steamTau * rate))
    }
    let duration: Double
    let ticks: Int
    let pops: Int
    switch kind {
    case 1:   // a big collapse
      spawnThump(logUniform(42.0, 68.0), 7.5, mult)
      duration = 1.6 + 1.2 * unit(); ticks = 30 + Int(unit() * 30); pops = 4 + Int(unit() * 4)
      setRustle(1.5 * mult, 0.7)
    case 2:   // a log is placed: a soft wooden knock, a second knock, then the fire takes it
      spawn(2, logUniform(150.0, 260.0), 3.5, 6.0, 3.6 * mult, gauss() * 0.2, Int(0.3 * rate))
      schedule(0.14 + 0.12 * unit(), FireModel.typeKnock, 0.6, mult)
      duration = 1.4; ticks = 6 + Int(unit() * 9); pops = 1 + Int(unit() * 2)
      setRustle(1.0 * mult, 0.5)
      flareUp = true; flareLeft = (0.9 + 0.5 * unit()) * rate; flarePeak = 1.6
    case 3:   // the poker stirs the embers: a scrape, then a spray of sparks
      setRustle(1.6 * mult, 1.2); duration = 1.2; ticks = 0; pops = 1
      let sparks = 22 + Int(unit() * 22)
      for _ in 0..<sparks { let u = unit(); schedule(0.25 + 1.3 * u, FireModel.typeBrightTick, 1.6 * (1 - 0.5 * u), mult) }
      flareUp = true; flareLeft = (1.2 + 0.6 * unit()) * rate; flarePeak = 1.3
    case 4:   // a shower of bright sparks
      duration = 1.0; ticks = 0; pops = 0
      setRustle(0.4 * mult, 0.3)
      let sparks = 26 + Int(unit() * 26)
      for _ in 0..<sparks { let u = unit(); schedule(0.02 + 1.2 * u * u, FireModel.typeBrightTick, 1.8 * (1 - 0.6 * u), mult) }
      for _ in 0..<3 { schedule(0.1 + 1.0 * unit(), FireModel.typePing, 1.0, mult) }
    case 5:   // a hollow log rings
      spawnThump(logUniform(70.0, 105.0), 4.0, mult)
      spawn(2, logUniform(130.0, 190.0), 9.0, 4.0, 2.0 * mult, gauss() * 0.2, Int(0.6 * rate))
      duration = 0.9; ticks = 8 + Int(unit() * 8); pops = 2
      setRustle(0.7 * mult, 0.4)
    case 6:   // the flame catches
      duration = 1.2; ticks = 20 + Int(unit() * 14); pops = 3 + Int(unit() * 3)
      setRustle(0.5 * mult, 0.5)
      flareUp = true; flareLeft = (1.6 + 0.8 * unit()) * rate; flarePeak = 2.6
      if sizzleAge < 0.0 { sizzleAge = 0.0; sizzleLength = 0.9 * rate }
    case 7:   // a slow crumble
      spawnThump(logUniform(60.0, 90.0), 5.0, mult)
      duration = 3.4 + 1.4 * unit(); ticks = 26 + Int(unit() * 16); pops = 5 + Int(unit() * 3)
      setRustle(1.0 * mult, 1.4)
    default:   // a plain settle
      spawnThump(logUniform(55.0, 100.0), 5.0, mult)
      duration = 0.5 + 1.3 * unit(); ticks = 12 + Int(unit() * 26); pops = 2 + Int(unit() * 3)
      setRustle(1.0 * mult, 0.45)
    }
    for _ in 0..<ticks { let u = unit(); schedule(0.03 + duration * u * u, FireModel.typeTick, 2.4 * (1 - 0.6 * u), mult) }
    for _ in 0..<pops { let u = unit(); schedule(0.06 + duration * u, FireModel.typePop, 1.3 * (1 - 0.5 * u), mult) }
  }

  private func setRustle(_ level: Double, _ tau: Double) {
    rustle = level
    rustleDecay = exp(-1 / (tau * rate))
  }
}


/// A slow wind-excited hollow trunk and a quieter answer deeper in the canopy.
/// A forest. The wind moves through the canopy in gusts that have no cycle, and leaves catch and let go in clusters as
/// each gust builds: a fine hiss made of tiny grains, individual crinkles, and a low swell of air in the branches. Every
/// so often the wind finds a hollow trunk and howls through it, a breath-driven, wavering tone whose pitch rises as the
/// gust builds and sags as it fades, and a smaller tree deeper in the forest answers. The birds are the engine's own.
///
/// `intensity` is how much the canopy stirs (the leaves and the gusts settle as it falls, and below the level of the
/// Gentle feel they fall away faster), `presence` the level of the howl (the forest's identity), `density` how often it
/// comes, and `variety` shortens the wait between howls in the fuller feels and gives each its own gesture (see
/// `ForestGesture`). The Kotlin engine mirrors this file.
final class ForestModel {
  private(set) var left = 0.0
  private(set) var right = 0.0

  /// The leaves and the howl, at the levels they were auditioned at.
  static let leafGain = 0.0860993752184601
  static let howlGain = 2.818382931264454
  /// Extra level of the low swell of air under the leaves.
  static let lowBody = 6.0
  /// The howl's level, before its gain, for a presence of 1.
  static let howlLevel = 0.34
  /// How much of each partial of the trunk's voice is heard: the fundamental, then the odd partials of a hollow tube.
  static let partial1 = 1.0
  static let partial3 = 0.5
  static let partial5 = 0.22
  static let partial7 = 0.09
  static let roomSeconds = [0.0371, 0.0493, 0.0611, 0.0787]
  static let roomInput = [0.55, -0.6, 0.6, -0.5]
  static let roomDecaySeconds = 2.6
  static let gusts = 12
  static let voices = 96
  static let pending = 64
  static let echoSizeSeconds = 1.2
  /// The howl and its answer take this long from the start of the call.
  static let howlSeconds = 13.5
  static let answerDelaySeconds = 7.0
  /// Below this intensity (the Gentle feel's) the canopy quiets faster than the gentle slope above it.
  static let stirKnee = 0.34
  static let stirFall = 1.3
  /// A slip of pitch takes this long to rise and settles back over this long.
  static let slipRiseSeconds = 0.35
  static let slipSettleSeconds = 1.6
  /// The third tree: how long its gust takes, and how loud it is beside the first answer.
  static let thirdRiseSeconds = 3.0
  static let thirdFallSeconds = 4.0
  static let thirdLevel = 0.55

  private var rate = 48_000.0
  private var random: UInt64 = 1
  private var sample: Int64 = 0

  // ---- the leaves
  private var gustStart = [Double](repeating: 0, count: ForestModel.gusts)
  private var gustRise = [Double](repeating: 0, count: ForestModel.gusts)
  private var gustFall = [Double](repeating: 0, count: ForestModel.gusts)
  private var gustAmplitude = [Double](repeating: 0, count: ForestModel.gusts)
  private var gustCount = 0
  private var nextGust = 3.0
  private var gustCached = 0.0
  private var slow = 0.0
  private var flutter = 0.0
  private var hpLeft = 0.0, hpRight = 0.0, lpLeft = 0.0, lpRight = 0.0
  private var grainLeft = 0.0, grainRight = 0.0
  private var bodyHighLeft = 0.0, bodyLowLeft = 0.0, bodyHighRight = 0.0, bodyLowRight = 0.0
  private var lowHighLeft = 0.0, lowLowLeft = 0.0, lowHighRight = 0.0, lowLowRight = 0.0
  private var kHp = 0.0, kLp = 0.0, kBodyHigh = 0.0, kBodyLow = 0.0, kLowHigh = 0.0, kLowLow = 0.0
  private var grainDecay = 0.0

  // crinkle voices: short damped resonators, each excited by a burst of noise
  private var vEnv = [Double](repeating: 0, count: ForestModel.voices)
  private var vDecay = [Double](repeating: 0, count: ForestModel.voices)
  private var vAmp = [Double](repeating: 0, count: ForestModel.voices)
  private var vY1 = [Double](repeating: 0, count: ForestModel.voices)
  private var vY2 = [Double](repeating: 0, count: ForestModel.voices)
  private var vC1 = [Double](repeating: 0, count: ForestModel.voices)
  private var vC2 = [Double](repeating: 0, count: ForestModel.voices)
  private var vGain = [Double](repeating: 0, count: ForestModel.voices)
  private var vPanLeft = [Double](repeating: 0, count: ForestModel.voices)
  private var vPanRight = [Double](repeating: 0, count: ForestModel.voices)
  private var vAge = [Int](repeating: 0, count: ForestModel.voices)
  private var vMaxAge = [Int](repeating: 0, count: ForestModel.voices)
  private var active = [Int](repeating: 0, count: ForestModel.voices)
  private var activeCount = 0
  private var free = [Int](repeating: 0, count: ForestModel.voices)
  private var freeCount = 0
  // the second and later clicks of a crinkle, a moment after the first
  private var pOn = [Bool](repeating: false, count: ForestModel.pending)
  private var pDue = [Int64](repeating: 0, count: ForestModel.pending)
  private var pAmp = [Double](repeating: 0, count: ForestModel.pending)
  private var pPan = [Double](repeating: 0, count: ForestModel.pending)
  private var pFreq = [Double](repeating: 0, count: ForestModel.pending)
  private var pQ = [Double](repeating: 0, count: ForestModel.pending)
  private var pTau = [Double](repeating: 0, count: ForestModel.pending)

  // ---- the howl
  private var howlActive = false
  private var howlAge: Int64 = 0
  private var howlCount: Int64 = 0
  private var forestSeed: UInt64 = 1
  private let gesture = ForestGesture()
  private var answerDelay = ForestModel.answerDelaySeconds
  private var howlEnd = ForestModel.howlSeconds
  private var reserveSeconds = 13.2
  private var kDistantNow = 0.0
  private var exciteThird = 0.0, tremorThird = 0.0, airThirdHigh = 0.0, airThirdLow = 0.0, thirdDistantOne = 0.0, thirdDistantTwo = 0.0, kThirdDistant = 0.0
  private let thirdTrunk = (0..<3).map { _ in Bandpass() }
  private var countdown = 0.0
  private var base = 0.0, baseAnswer = 0.0, pan = 0.0, answerPan = 0.0
  private var rise = 0.0, fall = 0.0, riseAnswer = 0.0, fallAnswer = 0.0
  private var excite = 0.0, exciteAnswer = 0.0, tremor = 0.0, tremorAnswer = 0.0, drift = 0.0
  private var airHigh = 0.0, airLow = 0.0, airAnswerHigh = 0.0, airAnswerLow = 0.0
  private var distant = 0.0, answerDistantOne = 0.0, answerDistantTwo = 0.0
  private var echoIndex = 0
  private var echoInLeft = 0.0, echoInRight = 0.0
  private var echoLeft = [Double](repeating: 0, count: 1)
  private var echoRight = [Double](repeating: 0, count: 1)
  private var kAirHigh = 0.0, kAirLow = 0.0, kAirAnswerHigh = 0.0, kExcite = 0.0, kDistant = 0.0, kAnswerDistant = 0.0, kEchoSmooth = 0.0
  private let trunk = (0..<4).map { _ in Bandpass() }
  private let answerTrunk = (0..<3).map { _ in Bandpass() }
  private let room = Room(seconds: ForestModel.roomSeconds)

  /// A state-variable bandpass with unit peak gain, stable while its center moves.
  private final class Bandpass {
    private var ic1 = 0.0
    private var ic2 = 0.0
    func reset() { ic1 = 0; ic2 = 0 }
    func next(_ x: Double, frequency: Double, q: Double, rate: Double) -> Double {
      let g = tan(Double.pi * Swift.min(frequency, rate * 0.45) / rate)
      let k = 1.0 / q
      let v1 = (ic1 + g * (x - ic2)) / (1.0 + g * (g + k))
      let v2 = ic2 + g * v1
      ic1 = 2.0 * v1 - ic1
      ic2 = 2.0 * v2 - ic2
      return v1 * k
    }
  }

  /// A four-line feedback room: the small reverberant space of the forest.
  private final class Room {
    private let seconds: [Double]
    private var lines = [[Double]](repeating: [Double](repeating: 0, count: 1), count: 4)
    private var index = [Int](repeating: 0, count: 4)
    private var length = [Int](repeating: 0, count: 4)
    private var damp = [Double](repeating: 0, count: 4)
    private var gain = [Double](repeating: 0, count: 4)
    private var out = [Double](repeating: 0, count: 4)
    private(set) var left = 0.0
    private(set) var right = 0.0

    init(seconds: [Double]) { self.seconds = seconds }

    func reset(rate: Double) {
      let size = Swift.max(16_384, Int((seconds.max() ?? 0) * rate) + 8)
      if lines[0].count != size { lines = [[Double]](repeating: [Double](repeating: 0, count: size), count: 4) }
      else { for q in 0..<4 { for i in lines[q].indices { lines[q][i] = 0 } } }
      index = [0, 0, 0, 0]; damp = [0, 0, 0, 0]; out = [0, 0, 0, 0]
      for q in 0..<4 {
        length[q] = Int(seconds[q] * rate)
        gain[q] = pow(10.0, -3.0 * seconds[q] / ForestModel.roomDecaySeconds)
      }
      left = 0; right = 0
    }

    func process(_ input: Double, weights: [Double], dampCoefficient: Double) {
      var sum = 0.0
      for q in 0..<4 {
        let size = lines[q].count
        let read = lines[q][(index[q] - length[q] + size) % size]
        damp[q] += dampCoefficient * (read - damp[q])
        out[q] = damp[q] * gain[q]
        sum += out[q]
      }
      for q in 0..<4 {
        lines[q][index[q]] = out[q] - sum * 0.5 + input * weights[q]
        index[q] = (index[q] + 1) % lines[q].count
      }
      left = (out[0] + out[1] - out[2] - out[3]) * 0.5
      right = (out[0] - out[1] - out[2] + out[3]) * 0.5
    }
  }

  func reset(seed: UInt64, sampleRate: Double) {
    rate = sampleRate
    forestSeed = seed
    random = seed ^ 0x466f72657374
    if random == 0 { random = 1 }
    sample = 0
    gustCount = 0; nextGust = 3.0; gustCached = 0
    slow = 0; flutter = 0
    hpLeft = 0; hpRight = 0; lpLeft = 0; lpRight = 0; grainLeft = 0; grainRight = 0
    bodyHighLeft = 0; bodyLowLeft = 0; bodyHighRight = 0; bodyLowRight = 0
    lowHighLeft = 0; lowLowLeft = 0; lowHighRight = 0; lowLowRight = 0
    activeCount = 0; freeCount = ForestModel.voices
    for i in 0..<ForestModel.voices { free[i] = ForestModel.voices - 1 - i }
    pOn = [Bool](repeating: false, count: ForestModel.pending)
    howlActive = false; howlAge = 0; howlCount = 0; countdown = rate * 14.0
    gesture.neutral(); answerDelay = ForestModel.answerDelaySeconds; howlEnd = ForestModel.howlSeconds; reserveSeconds = 13.2
    exciteThird = 0; tremorThird = 0; airThirdHigh = 0; airThirdLow = 0; thirdDistantOne = 0; thirdDistantTwo = 0
    for b in thirdTrunk { b.reset() }
    tremor = 0; tremorAnswer = 0; drift = 0; excite = 0; exciteAnswer = 0
    airHigh = 0; airLow = 0; airAnswerHigh = 0; airAnswerLow = 0
    distant = 0; answerDistantOne = 0; answerDistantTwo = 0
    echoLeft = [Double](repeating: 0, count: Swift.max(2, Int(rate * ForestModel.echoSizeSeconds)))
    echoRight = [Double](repeating: 0, count: echoLeft.count)
    echoIndex = 0; echoInLeft = 0; echoInRight = 0
    for b in trunk { b.reset() }
    for b in answerTrunk { b.reset() }
    room.reset(rate: rate)
    left = 0; right = 0

    kHp = pole(2600.0); kLp = pole(9000.0); kBodyHigh = pole(1500.0); kBodyLow = pole(250.0)
    kLowHigh = pole(600.0); kLowLow = pole(100.0)
    grainDecay = exp(-1.0 / (0.0022 * rate))
    kAirHigh = pole(1000.0); kAirLow = pole(200.0); kAirAnswerHigh = pole(1200.0)
    kExcite = 0.25; kDistant = pole(3600.0); kAnswerDistant = pole(1500.0); kEchoSmooth = 0.02
    kDistantNow = kDistant; kThirdDistant = pole(1000.0)
  }

  private func pole(_ hz: Double) -> Double { 1.0 - exp(-2.0 * Double.pi * hz / rate) }

  private func unit() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random >> 11) / 9007199254740992.0
  }

  private func white() -> Double { unit() * 2.0 - 1.0 }

  private func gauss() -> Double {
    let u1 = Swift.max(1e-12, unit())
    let u2 = unit()
    return (-2.0 * log(u1)).squareRoot() * cos(2.0 * Double.pi * u2)
  }

  private func logUniform(_ low: Double, _ high: Double) -> Double { low * pow(high / low, unit()) }

  private func clamp(_ value: Double, _ low: Double, _ high: Double) -> Double { Swift.max(low, Swift.min(high, value)) }

  /// How much the canopy stirs at this intensity: the gentle slope the forest was tuned on, and below the Gentle feel a faster fall.
  private func stir(_ intensity: Double) -> Double {
    if intensity >= ForestModel.stirKnee { return 0.6 + 0.8 * intensity }
    return Swift.max(0.05, (0.6 + 0.8 * ForestModel.stirKnee) * pow(Swift.max(intensity, 0.0) / ForestModel.stirKnee, ForestModel.stirFall))
  }

  // ------------------------------------------------------------------ the leaves

  private func gustLevel(_ time: Double) -> Double {
    var total = 0.0
    var i = 0
    while i < gustCount {
      let age = time - gustStart[i]
      let length = gustRise[i] + gustFall[i]
      if age >= length {
        let last = gustCount - 1
        gustStart[i] = gustStart[last]; gustRise[i] = gustRise[last]; gustFall[i] = gustFall[last]; gustAmplitude[i] = gustAmplitude[last]
        gustCount -= 1
        continue
      }
      let shape = age < gustRise[i] ? 0.5 - 0.5 * cos(Double.pi * age / gustRise[i]) : 0.5 + 0.5 * cos(Double.pi * (age - gustRise[i]) / gustFall[i])
      total += gustAmplitude[i] * shape
      i += 1
    }
    return total
  }

  private func spawn(_ frequency: Double, _ q: Double, _ tauMs: Double, _ amplitude: Double, _ pan: Double, _ maxAge: Int) {
    if freeCount == 0 { return }
    freeCount -= 1
    let v = free[freeCount]
    let r = exp(-Double.pi * (frequency / q) / rate)
    let theta = 2.0 * Double.pi * frequency / rate
    vC1[v] = 2.0 * r * cos(theta); vC2[v] = -r * r; vGain[v] = (1.0 - r) * 1.5
    vY1[v] = 0; vY2[v] = 0; vEnv[v] = 1.0; vDecay[v] = exp(-1.0 / (tauMs / 1000.0 * rate)); vAmp[v] = amplitude
    let angle = (pan + 1.0) * Double.pi / 4.0
    vPanLeft[v] = cos(angle) * 2.0.squareRoot(); vPanRight[v] = sin(angle) * 2.0.squareRoot()
    vAge[v] = 0; vMaxAge[v] = maxAge
    active[activeCount] = v; activeCount += 1
  }

  /// One leaf letting go: a few short, bright clicks in a row, each a different leaf.
  private func crinkle() {
    var clicks = 1
    if unit() < 0.55 { clicks += 1 }
    if unit() < 0.3 { clicks += 1 }
    if unit() < 0.12 { clicks += 2 }
    let pan = clamp(gauss() * 0.45, -0.85, 0.85)
    var later = 0.0
    for k in 0..<clicks {
      let amplitude = 0.9 * Swift.min(2.5, exp(0.6 * gauss())) * (k == 0 ? 1.0 : 0.7)
      let frequency = logUniform(1800.0, 7500.0)
      let q = 1.5 + 3.5 * unit()
      let tau = 3.0 + 9.0 * unit()
      if k == 0 { spawn(frequency, q, tau, amplitude, pan, Int(0.05 * rate)) }
      else {
        let ear = pan + gauss() * 0.1
        for i in 0..<ForestModel.pending {
          if !pOn[i] {
            pOn[i] = true; pDue[i] = sample + Int64(rate * later); pAmp[i] = amplitude; pPan[i] = ear
            pFreq[i] = frequency; pQ[i] = q; pTau[i] = tau
            break
          }
        }
      }
      later += 0.012 + 0.05 * unit()
    }
  }

  // ------------------------------------------------------------------ the howl

  private func gust(_ seconds: Double, _ rise: Double, _ fall: Double) -> Double {
    if seconds < 0.0 || seconds >= rise + fall { return 0.0 }
    return seconds < rise ? 0.5 - 0.5 * cos(Double.pi * seconds / rise) : 0.5 + 0.5 * cos(Double.pi * (seconds - rise) / fall)
  }

  private func beginHowl() {
    howlActive = true; howlAge = 0
    base = logUniform(112.0, 168.0)
    baseAnswer = base * (1.28 + 0.24 * unit())
    rise = (2.6 + 1.5 * unit()) * gesture.stretch; fall = (4.2 + 2.2 * unit()) * gesture.stretch
    riseAnswer = 2.2 + 1.2 * unit(); fallAnswer = 3.0 + 1.5 * unit()
    pan = (unit() * 2.0 - 1.0) * 0.3
    answerPan = pan < 0.0 ? 0.5 : -0.5
    tremor = 0; tremorAnswer = 0; tremorThird = 0
    let far = gesture.distance
    kDistantNow = far == 0.0 ? kDistant : pole(3600.0 * (far > 0.0 ? 1.0 - 0.5 * far : 1.0 - 0.6 * far))
    howlCount += 1
  }

  /// How long this appearance lasts, when its answer comes, and how long it holds the room's attention.
  private func planHowl() {
    answerDelay = ForestModel.answerDelaySeconds * gesture.stretch + gesture.doubleGap * 0.7
    howlEnd = ForestModel.howlSeconds * gesture.stretch + gesture.doubleGap
    reserveSeconds = 13.2 * gesture.stretch + gesture.doubleGap
    if gesture.thirdTree {
      let thirdEnd = answerDelay + gesture.thirdDelay + ForestModel.thirdRiseSeconds + ForestModel.thirdFallSeconds + 0.5
      howlEnd = Swift.max(howlEnd, thirdEnd)
      reserveSeconds = Swift.max(reserveSeconds, thirdEnd - 0.3)
    }
  }

  /// How far the pitch has slipped up at this moment of the gust.
  private func slipFactor(_ seconds: Double) -> Double {
    let since = seconds - gesture.slipAt * (rise + fall)
    if since < 0.0 { return 1.0 }
    let envelope: Double
    if since < ForestModel.slipRiseSeconds {
      let x = since / ForestModel.slipRiseSeconds
      envelope = x * x * (3.0 - 2.0 * x)
    } else {
      envelope = exp(-(since - ForestModel.slipRiseSeconds) / ForestModel.slipSettleSeconds)
    }
    return 1.0 + (gesture.slipRatio - 1.0) * envelope
  }

  func render(sampleRate: Double, intensity: Double, presence: Double, density: Double, variety: Double, salience: WorldSalienceScheduler) {
    if rate != sampleRate { reset(seed: random, sampleRate: sampleRate) }
    let i = sample
    let time = Double(i) / rate

    // ---- the wind in the canopy: gusts of irregular size and spacing, with no cycle
    if time >= nextGust && gustCount < ForestModel.gusts {
      gustStart[gustCount] = time
      gustRise[gustCount] = 1.5 + 3.0 * unit()
      gustFall[gustCount] = 2.5 + 4.0 * unit()
      gustAmplitude[gustCount] = 0.5 + 0.5 * unit()
      gustCount += 1
      nextGust = time + (4.0 + 13.0 * unit()) / stir(intensity)
    }
    if i % 32 == 0 { gustCached = gustLevel(time) }
    if i % 480 == 0 {
      slow += (0.0 - slow) * 0.006 + 0.05 * gauss(); slow = clamp(slow, -1.0, 1.0)
      flutter += (0.0 - flutter) * 0.05 + 0.25 * gauss(); flutter = clamp(flutter, -1.5, 1.5)
    }
    let activity = clamp(0.10 + 0.05 * slow + gustCached, 0.03, 1.6) * (0.75 + 0.25 * flutter * 0.5) * stir(intensity)

    // dense hiss made of tiny grains
    let whiteLeft = white()
    let whiteRight = white()
    hpLeft += kHp * (whiteLeft - hpLeft); hpRight += kHp * (whiteRight - hpRight)
    lpLeft += kLp * ((whiteLeft - hpLeft) - lpLeft); lpRight += kLp * ((whiteRight - hpRight) - lpRight)
    let grainRate = (120.0 + 2600.0 * pow(activity, 1.3)) / rate
    if unit() < grainRate { grainLeft += exp(0.6 * gauss()) }
    if unit() < grainRate { grainRight += exp(0.6 * gauss()) }
    grainLeft *= grainDecay; grainRight *= grainDecay
    let hissLeft = lpLeft * Swift.min(grainLeft, 3.0) * 0.55
    let hissRight = lpRight * Swift.min(grainRight, 3.0) * 0.55

    // sparse crinkles, in clusters, more of them as the gust builds
    if unit() < (0.4 + 11.0 * pow(activity, 1.5)) / rate { crinkle() }
    for p in 0..<ForestModel.pending {
      if pOn[p] && pDue[p] <= i {
        pOn[p] = false
        spawn(pFreq[p], pQ[p], pTau[p], pAmp[p], pPan[p], Int(0.05 * rate))
      }
    }
    var crinkleLeft = 0.0
    var crinkleRight = 0.0
    var n = 0
    while n < activeCount {
      let v = active[n]
      let x = white() * vEnv[v]
      vEnv[v] *= vDecay[v]
      let y = vGain[v] * x + vC1[v] * vY1[v] + vC2[v] * vY2[v]
      vY2[v] = vY1[v]; vY1[v] = y
      crinkleLeft += y * vPanLeft[v] * vAmp[v]
      crinkleRight += y * vPanRight[v] * vAmp[v]
      vAge[v] += 1
      if vAge[v] > vMaxAge[v] {
        free[freeCount] = v; freeCount += 1
        activeCount -= 1
        active[n] = active[activeCount]
      } else { n += 1 }
    }

    // air in the branches, and the low swell of the whole canopy
    let bodyNoiseLeft = white()
    let bodyNoiseRight = white()
    bodyHighLeft += kBodyHigh * (bodyNoiseLeft - bodyHighLeft); bodyLowLeft += kBodyLow * (bodyNoiseLeft - bodyLowLeft)
    bodyHighRight += kBodyHigh * (bodyNoiseRight - bodyHighRight); bodyLowRight += kBodyLow * (bodyNoiseRight - bodyLowRight)
    let bodyGain = 1.6 * pow(activity, 1.1)
    let bodyLeft = (bodyHighLeft - bodyLowLeft) * bodyGain
    let bodyRight = (bodyHighRight - bodyLowRight) * bodyGain
    lowHighLeft += kLowHigh * (bodyNoiseLeft - lowHighLeft); lowLowLeft += kLowLow * (bodyNoiseLeft - lowLowLeft)
    lowHighRight += kLowHigh * (bodyNoiseRight - lowHighRight); lowLowRight += kLowLow * (bodyNoiseRight - lowLowRight)
    let lowGain = ForestModel.lowBody * pow(activity, 1.2)
    let lowLeft = (lowHighLeft - lowLowLeft) * lowGain
    let lowRight = (lowHighRight - lowLowRight) * lowGain
    let leavesLeft = hissLeft * 0.9 + crinkleLeft * 0.30 + bodyLeft * 0.55 + lowLeft
    let leavesRight = hissRight * 0.9 + crinkleRight * 0.30 + bodyRight * 0.55 + lowRight

    // ---- the howl: wind through a hollow trunk, and a second tree answering
    let fullness = clamp((variety - 0.6) / 0.4, 0.0, 1.0)
    if !howlActive {
      countdown -= 1.0
      if countdown <= 0.0 {
        if variety > 0.0 { gesture.draw(seed: forestSeed, index: howlCount, variety: variety) } else { gesture.neutral() }
        planHowl()
        if presence > 0.0001 && salience.reserve(salience: 0.5, durationSeconds: reserveSeconds, recoverySeconds: 4.0) {
          beginHowl()
          countdown = rate * (110.0 - 84.0 * fullness + unit() * (70.0 - 58.0 * fullness)) / clamp(density, 0.2, 1.0)
        } else {
          countdown = rate * 3.0
        }
      }
    }
    var main = 0.0
    var answer = 0.0
    var thirdTreeOut = 0.0
    if howlActive {
      let seconds = Double(howlAge) / rate
      if howlAge % 240 == 0 {
        tremor += (0.0 - tremor) * 0.08 + 0.22 * gauss(); tremor = clamp(tremor, -1.0, 1.0)
        tremorAnswer += (0.0 - tremorAnswer) * 0.08 + 0.22 * gauss(); tremorAnswer = clamp(tremorAnswer, -1.0, 1.0)
        drift += (0.0 - drift) * 0.02 + 0.12 * gauss(); drift = clamp(drift, -1.0, 1.0)
        if gesture.thirdTree { tremorThird += (0.0 - tremorThird) * 0.08 + 0.22 * gauss(); tremorThird = clamp(tremorThird, -1.0, 1.0) }
      }
      let firstGust = gust(seconds, rise, fall)
      let wind = gesture.doubleGap > 0.0 ? Swift.min(1.0, firstGust + 0.85 * gust(seconds - gesture.doubleGap, rise * 0.7, fall * 0.7)) : firstGust
      let pitch = base * (0.90 + 0.30 * pow(wind, 0.8)) * (1.0 + 0.004 * drift) * (gesture.slipRatio != 1.0 ? slipFactor(seconds) : 1.0)
      excite += kExcite * (white() - excite)
      let jet = excite * pow(wind, 1.25) * (1.0 + 0.32 * tremor)
      let voice = trunk[0].next(jet, frequency: pitch, q: 26.0, rate: rate) * 26.0.squareRoot() * ForestModel.partial1 +
        trunk[1].next(jet, frequency: pitch * 3.0, q: 30.0, rate: rate) * (30.0 / 3.0).squareRoot() * ForestModel.partial3 +
        trunk[2].next(jet, frequency: pitch * 5.0, q: 24.0, rate: rate) * (24.0 / 5.0).squareRoot() * ForestModel.partial5 +
        trunk[3].next(jet, frequency: pitch * 7.0, q: 16.0, rate: rate) * (16.0 / 7.0).squareRoot() * ForestModel.partial7
      let airNoise = white()
      airHigh += kAirHigh * (airNoise - airHigh); airLow += kAirLow * (airNoise - airLow)
      let whoosh = (airHigh - airLow) * pow(wind, 1.8) * 0.7
      main = (voice * 0.55 + whoosh) * gesture.mainLevel
      let answerSeconds = seconds - answerDelay
      let answerWind = gust(answerSeconds, riseAnswer, fallAnswer)
      if answerWind > 0.0 {
        let answerPitch = baseAnswer * (0.9 + 0.3 * pow(answerWind, 0.8)) * (1.0 + 0.004 * drift)
        exciteAnswer += kExcite * (white() - exciteAnswer)
        let answerJet = exciteAnswer * pow(answerWind, 1.25) * (1.0 + 0.32 * tremorAnswer)
        let answerVoice = answerTrunk[0].next(answerJet, frequency: answerPitch, q: 26.0, rate: rate) * 26.0.squareRoot() * ForestModel.partial1 +
          answerTrunk[1].next(answerJet, frequency: answerPitch * 3.0, q: 30.0, rate: rate) * (30.0 / 3.0).squareRoot() * ForestModel.partial3 * 0.9 +
          answerTrunk[2].next(answerJet, frequency: answerPitch * 5.0, q: 24.0, rate: rate) * (24.0 / 5.0).squareRoot() * ForestModel.partial5 * 0.7
        let answerAir = white()
        airAnswerHigh += kAirAnswerHigh * (answerAir - airAnswerHigh); airAnswerLow += kAirLow * (answerAir - airAnswerLow)
        answer = (answerVoice * 0.55 + (airAnswerHigh - airAnswerLow) * pow(answerWind, 1.8) * 0.6) * 0.5
        answerDistantOne += kAnswerDistant * (answer - answerDistantOne)
        answerDistantTwo += kAnswerDistant * (answerDistantOne - answerDistantTwo)
        answer = answerDistantTwo * gesture.answerLevel
      }
      if gesture.thirdTree {
        let thirdWind = gust(answerSeconds - gesture.thirdDelay, ForestModel.thirdRiseSeconds, ForestModel.thirdFallSeconds)
        if thirdWind > 0.0 {
          let thirdPitch = base * gesture.thirdRatio * (0.9 + 0.3 * pow(thirdWind, 0.8)) * (1.0 + 0.004 * drift)
          exciteThird += kExcite * (white() - exciteThird)
          let thirdJet = exciteThird * pow(thirdWind, 1.25) * (1.0 + 0.32 * tremorThird)
          let thirdVoice = thirdTrunk[0].next(thirdJet, frequency: thirdPitch, q: 26.0, rate: rate) * 26.0.squareRoot() * ForestModel.partial1 +
            thirdTrunk[1].next(thirdJet, frequency: thirdPitch * 3.0, q: 30.0, rate: rate) * (30.0 / 3.0).squareRoot() * ForestModel.partial3 * 0.9 +
            thirdTrunk[2].next(thirdJet, frequency: thirdPitch * 5.0, q: 24.0, rate: rate) * (24.0 / 5.0).squareRoot() * ForestModel.partial5 * 0.7
          let thirdAir = white()
          airThirdHigh += kAirAnswerHigh * (thirdAir - airThirdHigh); airThirdLow += kAirLow * (thirdAir - airThirdLow)
          let thirdRaw = (thirdVoice * 0.55 + (airThirdHigh - airThirdLow) * pow(thirdWind, 1.8) * 0.6) * 0.5 * ForestModel.thirdLevel
          thirdDistantOne += kThirdDistant * (thirdRaw - thirdDistantOne)
          thirdDistantTwo += kThirdDistant * (thirdDistantOne - thirdDistantTwo)
          thirdTreeOut = thirdDistantTwo
        }
      }
      howlAge += 1
      if seconds > howlEnd { howlActive = false }
    }
    // distance: the trees are not next to you, so their highs are soft
    distant += kDistantNow * (main - distant)
    let thirdPan = clamp(-pan * 1.5, -0.45, 0.45)
    let dryLeft = distant * (1.0 - pan) + answer * (1.0 - answerPan) + thirdTreeOut * (1.0 - thirdPan)
    let dryRight = distant * (1.0 + pan) + answer * (1.0 + answerPan) + thirdTreeOut * (1.0 + thirdPan)
    let size = echoLeft.count
    let first = (echoIndex - Int(rate * 0.19) + size) % size
    let second = (echoIndex - Int(rate * 0.43) + size) % size
    let third = (echoIndex - Int(rate * 0.79) + size) % size
    let reflectionLeft = echoLeft[first] * 0.42 + echoLeft[second] * 0.28 + echoLeft[third] * 0.18
    let reflectionRight = echoRight[first] * 0.42 + echoRight[second] * 0.28 + echoRight[third] * 0.18
    echoInLeft += kEchoSmooth * (reflectionLeft - echoInLeft)
    echoInRight += kEchoSmooth * (reflectionRight - echoInRight)
    echoLeft[echoIndex] = dryLeft + echoInRight * 0.45
    echoRight[echoIndex] = dryRight + echoInLeft * 0.45
    echoIndex = (echoIndex + 1) % size
    room.process((dryLeft + dryRight) * 0.5, weights: ForestModel.roomInput, dampCoefficient: 0.25)
    // A tree close by is louder and brighter and sits in less of the room; one far off is softer, darker and mostly room.
    let far = gesture.distance
    let level = ForestModel.howlLevel * clamp(presence, 0.0, 1.5) * gesture.level * (1.0 - (far > 0.0 ? 0.4 * far : 0.35 * far))
    let roomSend = 1.0 + 0.6 * far
    let howlLeft = (dryLeft + echoInLeft * 0.5 * roomSend + room.left * 1.4 * roomSend) * level
    let howlRight = (dryRight + echoInRight * 0.5 * roomSend + room.right * 1.4 * roomSend) * level

    left = leavesLeft * ForestModel.leafGain + howlLeft * ForestModel.howlGain
    right = leavesRight * ForestModel.leafGain + howlRight * ForestModel.howlGain
    sample = i + 1
  }
}

/// A cricket chorus for the forest floor: a small fixed cast of singers, each its own pitch, pulse rate, chirp-or-trill
/// style, pan and distance, calling on its own schedule from its own random stream -- never synced to the leaves, the
/// gusts, or the howl, the way a real chorus runs on its own clock. A near singer is brighter and drier; a far one is
/// duller and carries more of the shared night air. Deliberately steady: unlike the howl (the forest's identity, which
/// the night thins down) the chorus holds its level through every stage, the way insects do not go quiet for a sleeper.
/// The Kotlin engine mirrors this file.
final class CricketModel {
  var left = 0.0
  var right = 0.0

  static let singers = 6
  static let carrierLowHz = 3_600.0
  static let carrierHighHz = 5_600.0
  /// The whole chorus, level-checked by ear through the real engine render (not just the offline mockup), on the
  /// forest bed it was approved over.
  static let chorusGain = 0.504
  static let secondHarmonic = 0.35
  /// A pulse's attack, and the fraction of its length that sets its decay.
  static let pulseAttackSeconds = 0.002
  static let pulseDecayFraction = 0.45
  /// How far a singer's pitch wanders, pulse to pulse.
  static let wanderHz = 6.0
  static let wanderRange = 0.06
  /// A trill runs this many pulses before its breath; a chirp this few.
  static let trillBurstLow = 40
  static let trillBurstRange = 50
  static let chirpBurstLow = 3
  static let chirpBurstRange = 3
  static let trillGapLowSeconds = 1.2
  static let trillGapRangeSeconds = 3.3
  static let chirpGapLowSeconds = 0.25
  static let chirpGapRangeSeconds = 0.65
  /// A near singer's cutoff; a far one's is this many Hz lower.
  static let nearCutoffHz = 7_500.0
  static let distanceCutoffRangeHz = 2_500.0
  static let spaceSeconds = 0.34

  private var rate = 48_000.0
  private var seed: UInt64 = 1
  private var random: UInt64 = 1

  // fixed for the life of the model, drawn once at reset: the cast
  private var carrierHz = [Double](repeating: 0, count: CricketModel.singers)
  private var isTrill = [Bool](repeating: false, count: CricketModel.singers)
  private var pulseSeconds = [Double](repeating: 0, count: CricketModel.singers)
  private var pulseRateHz = [Double](repeating: 0, count: CricketModel.singers)
  private var panLeftGain = [Double](repeating: 0, count: CricketModel.singers)
  private var panRightGain = [Double](repeating: 0, count: CricketModel.singers)
  private var levelFactor = [Double](repeating: 0, count: CricketModel.singers)
  private var cutoffPole = [Double](repeating: 0, count: CricketModel.singers)
  private var distance = [Double](repeating: 0, count: CricketModel.singers)

  // per-sample state
  private var phase = [Double](repeating: 0, count: CricketModel.singers)
  private var freq = [Double](repeating: 0, count: CricketModel.singers)
  private var amp = [Double](repeating: 0, count: CricketModel.singers)
  private var sounding = [Bool](repeating: false, count: CricketModel.singers)
  private var ageSamples = [Double](repeating: 0, count: CricketModel.singers)
  private var countdownSamples = [Double](repeating: 0, count: CricketModel.singers)
  private var burstRemaining = [Int](repeating: 0, count: CricketModel.singers)
  private var lowpassOne = [Double](repeating: 0, count: CricketModel.singers)
  private var lowpassTwo = [Double](repeating: 0, count: CricketModel.singers)

  // one shared, short night-air send so distant singers carry a touch of the same space, not a separate room each
  private var space = [Double](repeating: 0, count: 1)
  private var spaceIndex = 0
  private var spaceSmoothed = 0.0

  func reset(seed: UInt64, sampleRate: Double) {
    self.seed = seed
    rate = sampleRate
    random = seed ^ 0x437269636b657473
    if random == 0 { random = 1 }
    for s in 0..<CricketModel.singers {
      carrierHz[s] = CricketModel.carrierLowHz + unit() * (CricketModel.carrierHighHz - CricketModel.carrierLowHz)
      isTrill[s] = unit() < 0.4
      pulseSeconds[s] = 0.012 + unit() * 0.010
      pulseRateHz[s] = 28.0 + unit() * 10.0
      let pan = unit() * 2.0 - 1.0
      let angle = (pan + 1.0) * Double.pi / 4.0
      panLeftGain[s] = cos(angle) * sqrt(2.0)
      panRightGain[s] = sin(angle) * sqrt(2.0)
      distance[s] = 0.15 + unit() * 0.85
      levelFactor[s] = 0.35 + 0.65 * (1.0 - distance[s])
      cutoffPole[s] = pole(CricketModel.nearCutoffHz - distance[s] * CricketModel.distanceCutoffRangeHz)
      phase[s] = unit() * 2.0 * Double.pi
      freq[s] = carrierHz[s]
      amp[s] = 0.0
      sounding[s] = false
      ageSamples[s] = 0.0
      countdownSamples[s] = unit() * rate * 1.5
      burstRemaining[s] = 0
      lowpassOne[s] = 0.0; lowpassTwo[s] = 0.0
    }
    space = [Double](repeating: 0, count: max(2, Int(rate * CricketModel.spaceSeconds)))
    spaceIndex = 0
    spaceSmoothed = 0.0
    left = 0.0; right = 0.0
  }

  private func pole(_ hz: Double) -> Double { 1.0 - exp(-2.0 * Double.pi * hz / rate) }

  private func unit() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random >> 11) / 9_007_199_254_740_992.0
  }

  func render(sampleRate: Double) {
    if rate != sampleRate { reset(seed: seed, sampleRate: sampleRate) }
    var dryLeft = 0.0
    var dryRight = 0.0
    var farMono = 0.0
    for s in 0..<CricketModel.singers {
      countdownSamples[s] -= 1.0
      if countdownSamples[s] <= 0.0 {
        if burstRemaining[s] > 0 {
          sounding[s] = true
          ageSamples[s] = 0.0
          freq[s] = clampHz(freq[s] + (unit() * 2.0 - 1.0) * CricketModel.wanderHz, carrier: carrierHz[s])
          amp[s] = (0.75 + 0.25 * unit()) * (isTrill[s] ? 0.6 : 1.0)
          burstRemaining[s] -= 1
          countdownSamples[s] = (rate / pulseRateHz[s]) * (1.0 + 0.06 * (unit() * 2.0 - 1.0))
        } else {
          burstRemaining[s] = isTrill[s]
            ? CricketModel.trillBurstLow + Int(unit() * Double(CricketModel.trillBurstRange))
            : CricketModel.chirpBurstLow + Int(unit() * Double(CricketModel.chirpBurstRange))
          let gapSeconds = isTrill[s]
            ? CricketModel.trillGapLowSeconds + unit() * CricketModel.trillGapRangeSeconds
            : CricketModel.chirpGapLowSeconds + unit() * CricketModel.chirpGapRangeSeconds
          countdownSamples[s] = gapSeconds * rate
        }
      }
      var voice = 0.0
      if sounding[s] {
        let t = ageSamples[s] / rate
        if t >= pulseSeconds[s] {
          sounding[s] = false
        } else {
          let envelope = min(1.0, t / CricketModel.pulseAttackSeconds) * exp(-t / (pulseSeconds[s] * CricketModel.pulseDecayFraction))
          phase[s] = (phase[s] + 2.0 * Double.pi * freq[s] / rate).truncatingRemainder(dividingBy: 2.0 * Double.pi)
          let tone = sin(phase[s]) + CricketModel.secondHarmonic * sin(2.0 * phase[s])
          voice = amp[s] * envelope * tone
          ageSamples[s] += 1.0
        }
      }
      lowpassOne[s] += cutoffPole[s] * (voice - lowpassOne[s])
      lowpassTwo[s] += cutoffPole[s] * (lowpassOne[s] - lowpassTwo[s])
      let filtered = lowpassTwo[s]
      dryLeft += filtered * panLeftGain[s] * levelFactor[s]
      dryRight += filtered * panRightGain[s] * levelFactor[s]
      farMono += filtered * distance[s]
    }
    // one shared, cheap sense of the night air around the chorus, carried mostly by the farther singers
    let size = space.count
    let tap = space[(spaceIndex - Int(rate * 0.07) + size) % size] * 0.6 +
      space[(spaceIndex - Int(rate * 0.15) + size) % size] * 0.4
    spaceSmoothed += 0.03 * (tap - spaceSmoothed)
    space[spaceIndex] = farMono + spaceSmoothed * 0.3
    spaceIndex = (spaceIndex + 1) % size
    left = (dryLeft + spaceSmoothed * 0.5) * CricketModel.chorusGain
    right = (dryRight + spaceSmoothed * 0.5) * CricketModel.chorusGain
  }

  private func clampHz(_ value: Double, carrier: Double) -> Double {
    let low = carrier * (1.0 - CricketModel.wanderRange)
    let high = carrier * (1.0 + CricketModel.wanderRange)
    return value < low ? low : (value > high ? high : value)
  }
}

final class OceanModel {
  private(set) var left = 0.0
  private(set) var right = 0.0
  private var random: UInt64 = 1
  private var rate = 48_000.0
  private var phase = 0
  private var phaseAge = 0.0
  private var phaseDuration = 96_000.0
  private var wavesRemaining = 0
  private var waveAmplitude = 0.7
  private var wavePan = 0.0
  private var bodyLevel = 0.3
  private var foamLevel = 0.05
  private var renderedPan = 0.0
  private var renderedWidth = 0.3
  private var mood = 0.5
  private var moodTarget = 0.5
  private var moodFrames = 48_000.0 * 120
  private var low = 0.0
  private var mid = 0.0
  private var foamLeft = 0.0
  private var foamRight = 0.0
  private var bubblePhases = [Double](repeating: 0, count: 8)
  private var bubbleAges = [Double](repeating: 0, count: 8)
  private var bubbleDurations = [Double](repeating: 0, count: 8)
  private var bubbleFrequencies = [Double](repeating: 0, count: 8)
  private var bubbleAmplitudes = [Double](repeating: 0, count: 8)
  private var bubblePans = [Double](repeating: 0, count: 8)
  private var bubbleCursor = 0
  private var bubbleCountdown = 0.0
  private var bubbleBurstRemaining = 0
  private var bubbleSequenceAdmitted = false
  private var bubbleLeft = 0.0
  private var bubbleRight = 0.0
  private var beaconRandom: UInt64 = 1
  private var beaconCountdown = 0.0
  private var beaconAge = -1.0
  private var beaconBaseHz = 88.0
  private var beaconPan = 0.0
  private var beaconCurrentPan = 0.0
  private var beaconPhase = 0.0
  private var beaconEcho = [Double](repeating: 0, count: 24_000)
  private var beaconEchoIndex = 0
  private var beaconWet = 0.0
  private var beaconLeft = 0.0
  private var beaconRight = 0.0
  private var beaconGestureSeed: UInt64 = 1
  private var beaconAppearance: Int64 = 0
  private var beaconRootRatio = 1.0
  private var beaconGlide = 0.0
  private var beaconBrightness = 1.0
  private var beaconLevel = 1.0
  private var beaconDistance = 0.0
  private var beaconTravel = 0.0
  private var beaconApproach = 0.0
  private var beaconAnswer = 0.0
  private var beaconAnswerPhase = 0.0
  private var beaconEchoBoost = 0.0

  func reset(seed: UInt64, sampleRate: Double) {
    random = seed ^ 0x510e527f
    if random == 0 { random = 1 }
    rate = sampleRate
    phase = 0; phaseAge = 0; phaseDuration = rate * 2; wavesRemaining = 0
    waveAmplitude = 0.7; wavePan = 0; bodyLevel = 0.3; foamLevel = 0.05
    renderedPan = 0; renderedWidth = 0.3; mood = 0.5; moodTarget = 0.5; moodFrames = rate * 120
    low = 0; mid = 0; foamLeft = 0; foamRight = 0
    for i in bubblePhases.indices {
      bubblePhases[i] = 0; bubbleAges[i] = 0; bubbleDurations[i] = 0
      bubbleFrequencies[i] = 0; bubbleAmplitudes[i] = 0; bubblePans[i] = 0
    }
    bubbleCursor = 0; bubbleCountdown = 0; bubbleBurstRemaining = 0; bubbleSequenceAdmitted = false
    beaconRandom = seed ^ 0x626561636f6e
    if beaconRandom == 0 { beaconRandom = 1 }
    beaconCountdown = rate * 16; beaconAge = -1; beaconBaseHz = 88; beaconPan = 0; beaconCurrentPan = 0; beaconPhase = 0
    beaconEcho = [Double](repeating: 0, count: max(2, Int(rate * 0.5)))
    beaconEchoIndex = 0; beaconWet = 0; beaconLeft = 0; beaconRight = 0
    beaconGestureSeed = seed; beaconAppearance = 0
    beaconRootRatio = 1; beaconGlide = 0; beaconBrightness = 1; beaconLevel = 1; beaconDistance = 0
    beaconTravel = 0; beaconApproach = 0; beaconAnswer = 0; beaconAnswerPhase = 0; beaconEchoBoost = 0
    bubbleLeft = 0; bubbleRight = 0; left = 0; right = 0
  }

  private func unit() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random & 0x00ff_ffff) / Double(0x00ff_ffff)
  }

  private func white() -> Double { unit() * 2 - 1 }

  private func beaconUnit() -> Double {
    beaconRandom ^= beaconRandom << 13; beaconRandom ^= beaconRandom >> 7; beaconRandom ^= beaconRandom << 17
    return Double(beaconRandom & 0x00ff_ffff) / Double(0x00ff_ffff)
  }

  private func drawBeaconGesture(variety: Double) {
    beaconRootRatio = 1; beaconGlide = 0; beaconBrightness = 1; beaconLevel = 1; beaconDistance = 0
    beaconTravel = 0; beaconApproach = 0; beaconAnswer = 0; beaconAnswerPhase = 0; beaconEchoBoost = 0
    let index = beaconAppearance
    beaconAppearance += 1
    if variety <= 0 { return }
    let salt = IdentityGestures.oceanSalt
    func u(_ slot: Int) -> Double { IdentityGestures.draw(seed: beaconGestureSeed, salt: salt, index: index, slot: slot) }
    let kind = IdentityGestures.kind(seed: beaconGestureSeed, salt: salt, index: index, kinds: IdentityGestures.oceanKinds)
    // Every call occupies a different point on the horizon. Near calls are clearer and stronger; far calls
    // are quieter, darker, and carried by more reflected sound. The approved neutral horn remains unchanged.
    beaconDistance = variety * u(0)
    beaconLevel = 1.32 - 0.5 * beaconDistance
    // 0 plain; 1 darker; 2 falling; 3 crossing; 4 approaching; 5 answered; 6 longer echo.
    switch kind {
    case 1:
      beaconRootRatio = pow(2, -(1 + u(1) * 2) * variety / 12)
      beaconBrightness = 1 - 0.24 * variety
    case 2: beaconGlide = -(1 + u(2) * 1.5) * variety
    case 3: beaconTravel = (u(3) < 0.5 ? -1 : 1) * 0.3 * variety
    case 4: beaconApproach = 0.75 * variety
    case 5: beaconAnswer = 0.32 * variety
    case 6: beaconEchoBoost = 0.3 * variety
    default: break
    }
    beaconBrightness *= 1 - 0.28 * beaconDistance
  }

  private func renderBeacon(salience: WorldSalienceScheduler, presence: Double, density: Double, variety: Double) {
    if beaconAge < 0 {
      beaconCountdown -= 1
      if beaconCountdown <= 0 {
        if presence > 0.0001 && salience.reserve(salience: 0.46, durationSeconds: 16, recoverySeconds: 5) {
          beaconAge = 0
          beaconBaseHz = 82 + beaconUnit() * 14
          beaconPan = (beaconUnit() * 2 - 1) * 0.28
          beaconCountdown = rate * (105 + beaconUnit() * 55) / max(0.2, min(1, density)) *
            (1 - 0.25 * max(0, min(1, (variety - 0.6) / 0.4)))
          drawBeaconGesture(variety: variety)
        } else {
          beaconCountdown = rate * 3
        }
      }
    }
    var dry = 0.0
    if beaconAge >= 0 {
      let seconds = beaconAge / rate
      let progress = max(0, min(1, seconds / 16))
      let attack = max(0, min(1, seconds / 3.2))
      let release = max(0, min(1, (16 - seconds) / 8))
      let envelope = (0.5 - 0.5 * cos(Double.pi * attack)) * (release * release * (3 - 2 * release))
      let swell = 1 + 0.004 * sin(seconds * 2 * Double.pi / 9)
      let glideRatio = beaconGlide == 0 ? 1 : pow(2, beaconGlide * progress / 12)
      beaconPhase = fmod(beaconPhase + 2 * Double.pi * beaconBaseHz * beaconRootRatio * glideRatio * swell / rate, 2 * Double.pi)
      let horn = sin(beaconPhase) * 0.56 + sin(beaconPhase * 2) * (0.28 * beaconBrightness) +
        sin(beaconPhase * 3) * (0.12 * beaconBrightness) + sin(beaconPhase * 4) * (0.04 * beaconBrightness)
      let approachDistance = beaconApproach * abs(progress * 2 - 1)
      dry = horn * envelope * beaconLevel * (1 - 0.3 * approachDistance) * 0.45 * max(0, min(1.5, presence))
      beaconCurrentPan = beaconPan + beaconTravel * (progress * 2 - 1)
      if beaconAnswer > 0 && seconds >= 6 && seconds <= 15 {
        let answerProgress = (seconds - 6) / 9
        let answerEnvelope = pow(sin(Double.pi * answerProgress), 2)
        beaconAnswerPhase = fmod(beaconAnswerPhase + 2 * Double.pi * beaconBaseHz * 0.75 / rate, 2 * Double.pi)
        let answerHorn = sin(beaconAnswerPhase) * 0.65 + sin(beaconAnswerPhase * 2) * 0.35
        dry += answerHorn * answerEnvelope * beaconAnswer * 0.45 * max(0, min(1.5, presence))
      }
      beaconAge += 1
      if seconds >= 16 { beaconAge = -1 }
    }
    let echoSize = beaconEcho.count
    let first = beaconEcho[(beaconEchoIndex - min(echoSize - 1, max(1, Int(rate * 0.19))) + echoSize) % echoSize]
    let second = beaconEcho[(beaconEchoIndex - min(echoSize - 1, max(1, Int(rate * 0.37))) + echoSize) % echoSize]
    beaconWet += ((first + second) * 0.5 - beaconWet) * 0.018
    beaconEcho[beaconEchoIndex] = dry + beaconWet * 0.35
    beaconEchoIndex = (beaconEchoIndex + 1) % echoSize
    let distant = dry * (0.8 - 0.2 * beaconDistance) +
      beaconWet * (0.42 + 0.28 * beaconDistance + beaconEchoBoost)
    beaconLeft = distant * (1 - beaconCurrentPan)
    beaconRight = distant * (1 + beaconCurrentPan)
  }

  private func enter(_ next: Int, intensity: Double, salience: WorldSalienceScheduler) {
    phase = next
    phaseAge = 0
    switch phase {
    case 0:
      phaseDuration = rate * (wavesRemaining > 0 ? 1.5 + unit() * 2.5 : 6 + unit() * 10)
    case 1:
      if wavesRemaining <= 0 { wavesRemaining = 1 + Int(unit() * 3) }
      wavesRemaining -= 1
      waveAmplitude = (0.55 + unit() * 0.38) * (0.7 + intensity * 0.3) * (0.78 + mood * 0.3)
      wavePan = (unit() * 2 - 1) * 0.52
      phaseDuration = rate * (2.2 + unit() * 2.7)
    case 2:
      phaseDuration = rate * (0.8 + unit() * 1.1)
    case 3:
      phaseDuration = rate * (1.5 + unit() * 1.8)
      bubbleSequenceAdmitted = salience.reserve(salience: 0.28, durationSeconds: 7, recoverySeconds: 2)
      bubbleBurstRemaining = bubbleSequenceAdmitted ? 3 + Int(unit() * (4 + intensity * 4)) : 0
      bubbleCountdown = rate * (0.08 + unit() * 0.18)
    case 4:
      phaseDuration = rate * (3 + unit() * 3.5)
      if bubbleSequenceAdmitted { bubbleBurstRemaining += 2 + Int(unit() * 4) }
    default:
      phaseDuration = rate * (4 + unit() * 5)
    }
  }

  private func advance(intensity: Double, salience: WorldSalienceScheduler) {
    if phaseAge >= phaseDuration { enter(phase == 5 ? 0 : phase + 1, intensity: intensity, salience: salience) }
  }

  private func exciteBubble() {
    let slot = bubbleCursor
    bubbleCursor = (bubbleCursor + 1) % bubblePhases.count
    bubblePhases[slot] = 0
    bubbleAges[slot] = 0
    bubbleDurations[slot] = rate * (0.08 + unit() * 0.20)
    bubbleFrequencies[slot] = 320 + unit() * 1_180
    bubbleAmplitudes[slot] = 0.012 + unit() * 0.025
    bubblePans[slot] = (unit() * 2 - 1) * 0.8
  }

  private func renderBubbles() {
    if bubbleBurstRemaining > 0 && (phase == 3 || phase == 4) {
      bubbleCountdown -= 1
      if bubbleCountdown <= 0 {
        exciteBubble()
        bubbleBurstRemaining -= 1
        bubbleCountdown = rate * (0.10 + unit() * 0.42)
      }
    }
    bubbleLeft = 0; bubbleRight = 0
    for slot in bubblePhases.indices {
      let duration = bubbleDurations[slot]
      if duration <= 0 || bubbleAges[slot] >= duration { continue }
      let progress = bubbleAges[slot] / duration
      let attack = 0.5 - 0.5 * cos(Double.pi * min(1, bubbleAges[slot] / max(1, rate * 0.006)))
      let envelope = attack * (1 - progress) * (1 - progress)
      let frequency = bubbleFrequencies[slot] * (1 + 0.22 * (1 - progress))
      let value = sin(bubblePhases[slot]) * envelope * bubbleAmplitudes[slot]
      bubblePhases[slot] = fmod(bubblePhases[slot] + Double.pi * 2 * frequency / rate, Double.pi * 2)
      bubbleAges[slot] += 1
      bubbleLeft += value * (1 - bubblePans[slot]) * 0.6
      bubbleRight += value * (1 + bubblePans[slot]) * 0.6
    }
  }

  func render(sampleRate: Double, intensity: Double, salience: WorldSalienceScheduler, identityPresence: Double, identityDensity: Double, identityVariety: Double) {
    if rate != sampleRate { reset(seed: random, sampleRate: sampleRate) }
    advance(intensity: intensity, salience: salience)
    moodFrames -= 1
    if moodFrames <= 0 {
      moodTarget = 0.15 + unit() * 0.75
      moodFrames = rate * (120 + unit() * 180)
    }
    mood += (moodTarget - mood) / max(1, rate * 45)
    let progress = min(1, phaseAge / max(1, phaseDuration))
    let smooth = progress * progress * (3 - 2 * progress)
    let bodyTarget: Double
    let foamTarget: Double
    let widthTarget: Double
    switch phase {
    case 0: bodyTarget = 0.25 + mood * 0.1; foamTarget = 0.04 + mood * 0.04; widthTarget = 0.25
    case 1: bodyTarget = 0.28 + waveAmplitude * 0.52 * smooth; foamTarget = 0.05 + waveAmplitude * 0.16 * smooth; widthTarget = 0.3 + smooth * 0.25
    case 2: bodyTarget = 0.56 + waveAmplitude * 0.28; foamTarget = 0.24 + waveAmplitude * 0.25; widthTarget = 0.68
    case 3: bodyTarget = 0.72 - smooth * 0.16; foamTarget = (0.66 + waveAmplitude * 0.25) * (1 - smooth * 0.18); widthTarget = 0.9
    case 4: bodyTarget = 0.54 - smooth * 0.12; foamTarget = 0.58 * (1 - smooth * 0.5); widthTarget = 0.82 - smooth * 0.18
    default: bodyTarget = 0.42 - smooth * 0.15; foamTarget = 0.28 * (1 - smooth) + 0.05; widthTarget = 0.55 - smooth * 0.25
    }
    let slew = 1 / max(1, rate * 0.28)
    bodyLevel += (bodyTarget - bodyLevel) * slew
    foamLevel += (foamTarget - foamLevel) * slew
    renderedPan += (wavePan - renderedPan) * slew
    renderedWidth += (widthTarget - renderedWidth) * slew
    let shared = white()
    low += 0.0045 * (shared - low)
    mid += 0.022 * (shared - mid)
    let leftWhite = white()
    let rightWhite = white()
    foamLeft += 0.072 * (leftWhite - foamLeft)
    foamRight += 0.072 * (rightWhite - foamRight)
    let undertow = (low * 2.8 + mid * 0.78) * bodyLevel
    let brightLeft = (leftWhite - foamLeft * 0.66) * foamLevel * (0.72 + intensity * 0.38)
    let brightRight = (rightWhite - foamRight * 0.66) * foamLevel * (0.72 + intensity * 0.38)
    renderBubbles()
    renderBeacon(salience: salience, presence: identityPresence, density: identityDensity, variety: identityVariety)
    left = undertow * (1 - renderedPan * 0.12) + brightLeft * (0.72 + renderedWidth * 0.35) * (1 - renderedPan * 0.3) + bubbleLeft + beaconLeft
    right = undertow * (1 + renderedPan * 0.12) + brightRight * (0.72 + renderedWidth * 0.35) * (1 + renderedPan * 0.3) + bubbleRight + beaconRight
    phaseAge += 1
  }
}

/// A gull, calling far off over the water: a short run of three to six rasping pulses, sometimes finishing in one
/// longer, lower, downward-sweeping cry -- the two shapes a real gull makes. Deliberately low-pitched and harsh
/// (amplitude tremolo and a soft-clipped harmonic stack, not a clean tone) -- a clean tone at songbird pitch read as
/// a tweet, not a caw. Calls on its own schedule, continuous through the night but sparse, pacing with how alive the
/// world is the way the Forest's birds do. Far off and not alarming: heavily low-passed, quiet, no close detail, no
/// room send (open air, not a chamber). The Kotlin engine mirrors this file.
final class OceanGulls {
  private(set) var left = 0.0
  private(set) var right = 0.0

  static let pulsesMin = 3
  static let pulsesRange = 3
  static let pulseLowHz = 650.0
  static let pulseHighHz = 1050.0
  static let pulseStepDown = 0.03
  static let pulseLengthLowSeconds = 0.07
  static let pulseLengthRangeSeconds = 0.04
  static let pulseBendLow = -0.15
  static let pulseBendRange = 0.13
  static let pulseGapLowSeconds = 0.015
  static let pulseGapRangeSeconds = 0.025
  static let pulseTremoloRateLow = 24.0
  static let pulseTremoloRateRange = 10.0
  static let pulseTremoloDepthLow = 0.45
  static let pulseTremoloDepthRange = 0.25
  static let pulseBreathLow = 0.15
  static let pulseBreathRange = 0.15
  static let cryChance = 0.6
  static let cryPitchLow = 1.1
  static let cryPitchRange = 0.2
  static let cryLengthLowSeconds = 0.32
  static let cryLengthRangeSeconds = 0.23
  static let cryBendLow = -0.55
  static let cryBendRange = 0.25
  static let cryTremoloRateLow = 14.0
  static let cryTremoloRateRange = 6.0
  static let cryTremoloDepthLow = 0.2
  static let cryTremoloDepthRange = 0.15
  static let cryBreathLow = 0.2
  static let cryBreathRange = 0.15
  static let attackSeconds = 0.008
  static let decayFraction = 0.4
  static let breathLowRatio = 1.0
  static let breathHighRatio = 3.2
  static let nearCutoffHz = 5_600.0
  static let distanceCutoffRangeHz = 2_400.0
  static let nearDistance = 0.45
  static let farDistance = 0.9
  static let baseGapLowSeconds = 45.0
  static let baseGapRangeSeconds = 55.0
  /// Level-checked by ear through the real engine, on the Ocean bed it was approved over.
  static let levelGain = 0.17522

  private var rate = 48_000.0
  private var seed: UInt64 = 1
  private var random: UInt64 = 1

  private var callCountdownSamples = 0.0
  private var callActive = false
  private var pulsesRemaining = 0
  private var hasCry = false
  private var inCry = false
  private var callPan = 0.0
  private var callDistance = 0.0
  private var callCutoffPole = 0.0
  private var callBase = 0.0
  private var pulseIndex = 0

  private var syllableCountdownSamples = 0.0
  private var syllableActive = false
  private var syllableAgeSamples = 0.0
  private var syllablePitch0 = 0.0
  private var syllableBend = 0.0
  private var syllableLengthSeconds = 0.0
  private var syllableTremoloRate = 0.0
  private var syllableTremoloDepth = 0.0
  private var syllableBreathiness = 0.0
  private var syllablePhase = 0.0

  private var breathHp = 0.0
  private var breathLp = 0.0
  private var kBreathHp = 0.0
  private var kBreathLp = 0.0
  private var lowpassOne = 0.0
  private var lowpassTwo = 0.0

  func reset(seed: UInt64, sampleRate: Double) {
    self.seed = seed
    rate = sampleRate
    random = seed ^ 0x477566656c6c73
    if random == 0 { random = 1 }
    callCountdownSamples = unit() * rate * 20.0
    callActive = false
    pulsesRemaining = 0; hasCry = false; inCry = false
    callPan = 0; callDistance = 0; callCutoffPole = 0; callBase = 0; pulseIndex = 0
    syllableCountdownSamples = 0; syllableActive = false; syllableAgeSamples = 0
    syllablePitch0 = 0; syllableBend = 0; syllableLengthSeconds = 0
    syllableTremoloRate = 0; syllableTremoloDepth = 0; syllableBreathiness = 0; syllablePhase = 0
    breathHp = 0; breathLp = 0; kBreathHp = 0; kBreathLp = 0; lowpassOne = 0; lowpassTwo = 0
    left = 0; right = 0
  }

  private func pole(_ hz: Double) -> Double { 1.0 - exp(-2.0 * Double.pi * hz / rate) }

  private func unit() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random >> 11) / 9_007_199_254_740_992.0
  }

  private func gauss() -> Double {
    let u1 = max(1e-12, unit())
    let u2 = unit()
    return sqrt(-2.0 * log(u1)) * cos(2.0 * Double.pi * u2)
  }

  private func beginCall() {
    callActive = true
    pulsesRemaining = OceanGulls.pulsesMin + Int(unit() * Double(OceanGulls.pulsesRange + 1))
    hasCry = unit() < OceanGulls.cryChance
    inCry = false
    pulseIndex = 0
    callBase = OceanGulls.pulseLowHz + unit() * (OceanGulls.pulseHighHz - OceanGulls.pulseLowHz)
    callPan = unit() * 2.0 - 1.0
    callDistance = OceanGulls.nearDistance + unit() * (OceanGulls.farDistance - OceanGulls.nearDistance)
    callCutoffPole = pole(OceanGulls.nearCutoffHz - callDistance * OceanGulls.distanceCutoffRangeHz)
    syllableCountdownSamples = 0
  }

  private func beginSyllable(cry: Bool) {
    if cry {
      syllablePitch0 = callBase * (OceanGulls.cryPitchLow + unit() * OceanGulls.cryPitchRange)
      syllableLengthSeconds = OceanGulls.cryLengthLowSeconds + unit() * OceanGulls.cryLengthRangeSeconds
      syllableBend = OceanGulls.cryBendLow + unit() * OceanGulls.cryBendRange
      syllableTremoloRate = OceanGulls.cryTremoloRateLow + unit() * OceanGulls.cryTremoloRateRange
      syllableTremoloDepth = OceanGulls.cryTremoloDepthLow + unit() * OceanGulls.cryTremoloDepthRange
      syllableBreathiness = OceanGulls.cryBreathLow + unit() * OceanGulls.cryBreathRange
    } else {
      syllablePitch0 = callBase * (1.0 - OceanGulls.pulseStepDown * Double(pulseIndex)) * (1.0 + 0.05 * gauss())
      syllableLengthSeconds = OceanGulls.pulseLengthLowSeconds + unit() * OceanGulls.pulseLengthRangeSeconds
      syllableBend = OceanGulls.pulseBendLow + unit() * OceanGulls.pulseBendRange
      syllableTremoloRate = OceanGulls.pulseTremoloRateLow + unit() * OceanGulls.pulseTremoloRateRange
      syllableTremoloDepth = OceanGulls.pulseTremoloDepthLow + unit() * OceanGulls.pulseTremoloDepthRange
      syllableBreathiness = OceanGulls.pulseBreathLow + unit() * OceanGulls.pulseBreathRange
      pulseIndex += 1
      pulsesRemaining -= 1
    }
    kBreathHp = pole(syllablePitch0 * OceanGulls.breathLowRatio)
    kBreathLp = pole(syllablePitch0 * OceanGulls.breathHighRatio)
    syllableActive = true
    syllableAgeSamples = 0
    syllablePhase = 0
    inCry = cry
  }

  func render(sampleRate: Double, intensity: Double, density: Double, salience: WorldSalienceScheduler) {
    if rate != sampleRate { reset(seed: seed, sampleRate: sampleRate) }

    if !callActive {
      callCountdownSamples -= 1.0
      if callCountdownSamples <= 0.0 {
        if salience.reserve(salience: 0.3, durationSeconds: 3.0, recoverySeconds: 2.0) {
          beginCall()
        } else {
          callCountdownSamples = rate * 4.0
        }
      }
    }

    if callActive && !syllableActive {
      syllableCountdownSamples -= 1.0
      if syllableCountdownSamples <= 0.0 {
        if pulsesRemaining > 0 {
          beginSyllable(cry: false)
          syllableCountdownSamples = (OceanGulls.pulseGapLowSeconds + unit() * OceanGulls.pulseGapRangeSeconds) * rate
        } else if hasCry && !inCry {
          beginSyllable(cry: true)
        } else {
          callActive = false
          let gap = (OceanGulls.baseGapLowSeconds + unit() * OceanGulls.baseGapRangeSeconds) *
            (1.4 - 0.5 * min(1, max(0, intensity))) / min(1, max(0.2, density))
          callCountdownSamples = gap * rate
        }
      }
    }

    if syllableActive {
      let t = syllableAgeSamples / rate
      if t >= syllableLengthSeconds {
        syllableActive = false
        // Ending the call (and computing its gap to the next one) happens only in the scheduling block above, on
        // the next render pass: with no pulses left and inCry already true, "hasCry && !inCry" is false there too,
        // so it falls to the same branch whether this was the last pulse or the cry. Setting callActive here
        // instead would skip that gap entirely and leave the next call paced only by the salience recovery.
      } else {
        let contour = syllablePitch0 * (1.0 + syllableBend * (t / syllableLengthSeconds))
        syllablePhase = (syllablePhase + 2.0 * Double.pi * contour / rate).truncatingRemainder(dividingBy: 2.0 * Double.pi)
        var tone = sin(syllablePhase) + 0.65 * sin(2.0 * syllablePhase) + 0.5 * sin(3.0 * syllablePhase) +
          0.35 * sin(4.0 * syllablePhase) + 0.22 * sin(5.0 * syllablePhase)
        tone = tanh(tone * 1.5) / tanh(1.5)
        let tremolo = 1.0 - syllableTremoloDepth * (0.5 - 0.5 * cos(2.0 * Double.pi * syllableTremoloRate * t))
        let breathWhite = unit() * 2.0 - 1.0
        breathHp += kBreathHp * (breathWhite - breathHp)
        breathLp += kBreathLp * ((breathWhite - breathHp) - breathLp)
        let envelope = min(1.0, t / OceanGulls.attackSeconds) * exp(-max(0.0, t - OceanGulls.attackSeconds) / (syllableLengthSeconds * OceanGulls.decayFraction))
        let voice = (tone * tremolo * (1.0 - syllableBreathiness * 0.35) + breathLp * syllableBreathiness) * envelope
        lowpassOne += callCutoffPole * (voice - lowpassOne)
        lowpassTwo += callCutoffPole * (lowpassOne - lowpassTwo)
        let level = (0.3 + 0.5 * (1.0 - callDistance)) * OceanGulls.levelGain
        let angle = (callPan + 1.0) * Double.pi / 4.0
        left = lowpassTwo * cos(angle) * sqrt(2.0) * level
        right = lowpassTwo * sin(angle) * sqrt(2.0) * level
        syllableAgeSamples += 1.0
      }
    } else {
      left = 0
      right = 0
    }
  }
}

/// Liminal harmonic environment with no fixed-period environmental motion.
// Per-appearance variation for a world's identity sound. Each time the sound appears it draws a small
// gesture: how loud, how long, how deep, where it sits and moves, whether it doubles or echoes itself.
//
// Everything is a pure function of (night seed, sound, appearance number), with no state of its own. A seek
// or a resume therefore lands on the same gesture, and no other random stream in the engine is disturbed.
// Two appearances in a row are never the same kind. The Kotlin engine mirrors this.
enum IdentityGestures {
  static let aumSalt: UInt64 = 0x41756d01
  static let aumKinds = 6
  static let whaleSalt: UInt64 = 0x5768616c
  static let whaleKinds = 7
  static let cosmicSalt: UInt64 = 0x436f736d
  static let cosmicKinds = 9
  static let fireSalt: UInt64 = 0x46697265
  static let forestSalt: UInt64 = 0x466f7273
  static let forestKinds = 8
  static let fireKinds = 8
  static let oceanSalt: UInt64 = 0x4f6365616e
  static let oceanKinds = 7
  private static var bagA = [Int](repeating: 0, count: 10)
  private static var bagB = [Int](repeating: 0, count: 10)

  private static func splitmix(_ x: UInt64) -> UInt64 {
    var z = x &+ 0x9E3779B97F4A7C15
    z = (z ^ (z >> 30)) &* 0xBF58476D1CE4E5B9
    z = (z ^ (z >> 27)) &* 0x94D049BB133111EB
    return z ^ (z >> 31)
  }

  /// A uniform draw in [0, 1) for one detail (`slot`) of one appearance.
  static func draw(seed: UInt64, salt: UInt64, index: Int64, slot: Int) -> Double {
    let bits = splitmix(splitmix(seed ^ salt) &+ UInt64(index) &* 32 &+ UInt64(slot))
    return Double(bits >> 11) / 9007199254740992.0
  }

  private static func permutation(seed: UInt64, salt: UInt64, bag: Int64, kinds: Int, into out: inout [Int]) {
    for i in 0..<kinds { out[i] = i }
    for i in stride(from: kinds - 1, through: 1, by: -1) {
      let j = min(i, Int(draw(seed: seed, salt: salt ^ 0x62616700, index: bag, slot: 16 + i) * Double(i + 1)))
      out.swapAt(i, j)
    }
  }

  /// The kind of appearance number `index`, of `kinds` in all. Kinds are dealt from a shuffled bag, so each
  /// turns up once in every `kinds` appearances; a bag's first kind is swapped if it would repeat the
  /// previous bag's last.
  static func kind(seed: UInt64, salt: UInt64, index: Int64, kinds: Int) -> Int {
    let bag = index / Int64(kinds)
    let position = Int(index % Int64(kinds))
    permutation(seed: seed, salt: salt, bag: bag, kinds: kinds, into: &bagA)
    if bag > 0 {
      permutation(seed: seed, salt: salt, bag: bag - 1, kinds: kinds, into: &bagB)
      if bagA[0] == bagB[kinds - 1] { bagA.swapAt(0, 1) }
    }
    return bagA[position]
  }
}

/// One appearance of the Aum. The neutral gesture is exactly the Aum as it has always sounded.
final class AumGesture {
  /// Consonant roots below the chant's own (A2): a whole tone, a fourth and a fifth below, and an octave down.
  static let deeper = [8.0 / 9.0, 3.0 / 4.0, 2.0 / 3.0, 1.0 / 2.0]
  static let kindPlain = 0, kindDoubled = 1, kindTraveller = 2, kindApproach = 3, kindEcho = 4, kindDeepening = 5
  /// Only ever called by hand: starts close and recedes, the approach in reverse.
  static let kindRetreat = 6
  /// How far off an authored approach starts, or a retreat ends: 0 = at the listener, 1 = far off.
  static let authoredDistance = 0.8

  var kind = AumGesture.kindPlain
  var level = 1.0
  /// Seconds after the start of its 31 s cycle before the chant begins.
  var startDelay = 0.0
  /// 1 = the designed 9 s chant; above 1 it is longer.
  var stretch = 1.0
  var rootRatio = 1.0
  /// Semitones the pitch falls over the chant.
  var glide = 0.0
  /// Level of a doubled Aum an octave beneath.
  var sub = 0.0
  var pans = false
  var panStart = 0.0
  var panEnd = 0.0
  var distant = false
  /// 0 = at the listener, 1 = far off.
  var distStart = 0.0
  var distEnd = 0.0
  var echoSend = 0.0

  func neutral() {
    kind = Self.kindPlain; level = 1; startDelay = 0; stretch = 1; rootRatio = 1; glide = 0
    sub = 0; pans = false; panStart = 0; panEnd = 0; distant = false; distStart = 0; distEnd = 0; echoSend = 0
  }

  /// An appearance a journey calls by hand: the designed chant as it was approved, or that chant coming near from far
  /// off, or going away. None of the random traits (level, length, root) are drawn, so it is exactly as authored.
  func authored(kind authoredKind: Int) {
    neutral()
    kind = authoredKind
    if authoredKind == Self.kindApproach {
      distant = true; distStart = Self.authoredDistance; distEnd = 0
    } else if authoredKind == Self.kindRetreat {
      distant = true; distStart = 0; distEnd = Self.authoredDistance
    }
  }

  /// Draws appearance number `index` at the given variety (0 = none, 1 = full).
  func draw(seed: UInt64, index: Int64, variety: Double) {
    neutral()
    let salt = IdentityGestures.aumSalt
    func u(_ slot: Int) -> Double { IdentityGestures.draw(seed: seed, salt: salt, index: index, slot: slot) }
    kind = IdentityGestures.kind(seed: seed, salt: salt, index: index, kinds: IdentityGestures.aumKinds)
    level = 1.0 + variety * (u(0) - 0.5) * 0.3
    startDelay = variety * u(1) * 9.0
    stretch = 1.0 + variety * (u(2) - 0.4) * 0.3
    // A different group, a different root: most appearances stay on the chant's own note.
    if u(3) < 0.2 + 0.45 * variety { rootRatio = Self.deeper[min(2, Int(u(4) * 3.0))] }
    switch kind {
    case Self.kindDoubled:
      level *= 1.0 + 0.4 * variety
      sub = 0.6 * variety
    case Self.kindTraveller:
      pans = true
      panStart = (u(5) < 0.5 ? -1.0 : 1.0) * variety
      panEnd = -panStart
    case Self.kindApproach:
      distant = true
      distStart = 0.9 * variety
      distEnd = 0.0
    case Self.kindEcho:
      echoSend = 0.55 * variety
    case Self.kindDeepening:
      // The group settles lower as it chants. The octave is kept for the fullest variety.
      rootRatio = Self.deeper[min(variety > 0.7 ? 3 : 2, Int(u(6) * 4.0))]
      glide = (1.0 + u(7) * 2.0) * variety
    default:
      break
    }
  }
}

/// One appearance of the forest's howl. The neutral gesture is exactly the howl as it was approved.
final class ForestGesture {
  static let kindPlain = 0, kindSlip = 1, kindAnswerOnly = 2, kindThirdTree = 3, kindLong = 4, kindDouble = 5, kindNear = 6, kindFar = 7

  var kind = ForestGesture.kindPlain
  /// Scales the whole howl.
  var level = 1.0
  /// Scales the call itself; 0 leaves only the answer.
  var mainLevel = 1.0
  var answerLevel = 1.0
  /// The pitch slips up by this ratio part-way through the gust and settles back; 1 = it does not.
  var slipRatio = 1.0
  /// Where in the gust the slip begins, as a fraction of it.
  var slipAt = 0.5
  /// Scales how long the gust takes to build and fade.
  var stretch = 1.0
  /// A second gust catches this many seconds after the first; 0 = none.
  var doubleGap = 0.0
  /// A third, larger tree answers too: how much lower it sits than the call, and how long after the first answer.
  var thirdTree = false
  var thirdRatio = 0.8
  var thirdDelay = 4.0
  /// -1 = close by, 0 = as it was, +1 = far off.
  var distance = 0.0

  func neutral() {
    kind = Self.kindPlain; level = 1; mainLevel = 1; answerLevel = 1; slipRatio = 1; slipAt = 0.5; stretch = 1
    doubleGap = 0; thirdTree = false; thirdRatio = 0.8; thirdDelay = 4.0; distance = 0
  }

  /// Draws appearance number `index` at the given variety (0 = none, 1 = full).
  func draw(seed: UInt64, index: Int64, variety: Double) {
    neutral()
    let salt = IdentityGestures.forestSalt
    func u(_ slot: Int) -> Double { IdentityGestures.draw(seed: seed, salt: salt, index: index, slot: slot) }
    kind = IdentityGestures.kind(seed: seed, salt: salt, index: index, kinds: IdentityGestures.forestKinds)
    level = 1.0 + variety * (u(0) - 0.5) * 0.24
    stretch = 1.0 + variety * (u(1) - 0.5) * 0.2
    switch kind {
    case Self.kindSlip:
      // The wind catches in the flue: the pitch slips up a fourth at the height of the gust and settles slowly back.
      slipRatio = 1.0 + variety * (4.0 / 3.0 - 1.0); slipAt = 0.35 + 0.25 * u(2)
    case Self.kindAnswerOnly:
      // No call at all: only the far tree, alone.
      mainLevel = 0.0; answerLevel = 1.0 + 0.6 * variety
    case Self.kindThirdTree:
      // A third, larger tree, deeper still, answers the answer.
      thirdTree = true; thirdRatio = 0.76 + 0.1 * u(2); thirdDelay = 3.5 + 1.5 * u(3)
    case Self.kindLong:
      // A long, slow gust.
      stretch *= 1.0 + 0.7 * variety
    case Self.kindDouble:
      // The wind catches twice.
      doubleGap = 3.0 + 1.0 * u(2)
    case Self.kindNear:
      distance = -variety
    case Self.kindFar:
      distance = variety
    default:
      break
    }
  }
}

/// One appearance of the whale call: the call, its answer, and whatever else is in the water.
final class WhaleGesture {
  static let kindPlain = 0, kindRising = 1, kindFalling = 2, kindCompanions = 3, kindFarNear = 4, kindAnswerOnly = 5, kindLongEcho = 6
  static let pitchSteady = 0, pitchRising = 1, pitchDeepFall = 2

  var kind = WhaleGesture.kindPlain
  /// Scales the call's level; 0 leaves only the answer.
  var callLevel = 1.0
  /// 0 = at the listener, 1 = far off.
  var callFar = 0.0
  var pitchMode = WhaleGesture.pitchSteady
  var durationScale = 1.0
  var answerLevel = 1.0
  /// The answer comes from close by.
  var answerNear = false
  /// Scales the answer's upper harmonics: above 1 it is brighter and closer.
  var answerBright = 1.0
  /// How many other whales answer from the distance: 0, 1 or 2.
  var companions = 0
  var echoSend = 0.0

  func neutral() {
    kind = Self.kindPlain; callLevel = 1; callFar = 0; pitchMode = Self.pitchSteady; durationScale = 1
    answerLevel = 1; answerNear = false; answerBright = 1; companions = 0; echoSend = 0
  }

  /// Draws appearance number `index` at the given variety (0 = none, 1 = full).
  func draw(seed: UInt64, index: Int64, variety: Double) {
    neutral()
    let salt = IdentityGestures.whaleSalt
    func u(_ slot: Int) -> Double { IdentityGestures.draw(seed: seed, salt: salt, index: index, slot: slot) }
    kind = IdentityGestures.kind(seed: seed, salt: salt, index: index, kinds: IdentityGestures.whaleKinds)
    callLevel = 1.0 + variety * (u(0) - 0.5) * 0.24
    durationScale = 1.0 + variety * (u(1) - 0.5) * 0.2
    switch kind {
    case Self.kindRising:
      pitchMode = Self.pitchRising
    case Self.kindFalling:
      pitchMode = Self.pitchDeepFall
      durationScale *= 1.0 + 0.3 * variety
    case Self.kindCompanions:
      // One more whale far off, and at the fullest variety often a second, smaller and farther still.
      companions = u(2) < 0.25 + 0.5 * variety ? 2 : 1
    case Self.kindFarNear:
      callFar = 0.95 * variety
      callLevel *= 1.0 - 0.4 * variety
      answerLevel = 1.0 + variety
      answerBright = 1.0 + 0.9 * variety
      answerNear = true
    case Self.kindAnswerOnly:
      callLevel = 0.0
      answerLevel = 1.0 + 0.35 * variety
    case Self.kindLongEcho:
      // Longer than it should be: up to twice the length, and it calls back to itself across the water.
      durationScale *= 1.0 + variety
      callLevel *= 0.9
      echoSend = 0.6 * variety
    default:
      break
    }
  }
}

/// One breath of the Cosmic voice. The neutral gesture is exactly the voice as it has always sounded.
final class CosmicGesture {
  /// A fifth, a major third and a minor third above: voices that sing with the drone.
  static let harmony = [3.0 / 2.0, 5.0 / 4.0, 6.0 / 5.0]
  static let kindPlain = 0, kindDeepSwell = 1, kindOctaveBeneath = 2, kindSinking = 3, kindHarmony = 4
  static let kindDrift = 5, kindCircling = 6, kindApproach = 7, kindDeepEcho = 8
  /// How far below the drone's own note the long deep voice sings: two octaves, a fundamental of about 19 Hz
  /// that is felt as a slow rumble while its harmonics carry the voice. Chosen by ear over 4, 7 and 12.
  static let deepEchoSemitones = 24.0
  /// The quietest point of a breath, as a share of its peak, in the voice as it has always been.
  static let defaultFloor = 0.1

  var kind = CosmicGesture.kindPlain
  var level = 1.0
  var floor = CosmicGesture.defaultFloor
  /// Shapes the swell: 1 = as designed; below 1 it holds nearer its peak for longer.
  var plateau = 1.0
  var echoSend = 0.0
  var rootRatio = 1.0
  /// Semitones the pitch falls over the breath.
  var glide = 0.0
  /// Semitones the pitch wanders either side of its root over the breath.
  var drift = 0.0
  /// Level of a second voice singing with the first; 0 = none.
  var second = 0.0
  var secondRatio = 1.0
  var secondPan = 0.0
  var circles = false
  /// +1 or -1: which way it circles.
  var circleDirection = 1.0
  var distant = false
  /// 0 = at the listener, 1 = far off.
  var distStart = 0.0

  func neutral() {
    kind = Self.kindPlain; level = 1; floor = Self.defaultFloor; plateau = 1; echoSend = 0; rootRatio = 1; glide = 0; drift = 0
    second = 0; secondRatio = 1; secondPan = 0; circles = false; circleDirection = 1; distant = false; distStart = 0
  }

  /// Draws breath number `index` at the given variety (0 = none, 1 = full).
  func draw(seed: UInt64, index: Int64, variety: Double) {
    neutral()
    let salt = IdentityGestures.cosmicSalt
    func u(_ slot: Int) -> Double { IdentityGestures.draw(seed: seed, salt: salt, index: index, slot: slot) }
    kind = IdentityGestures.kind(seed: seed, salt: salt, index: index, kinds: IdentityGestures.cosmicKinds)
    level = 1.0 + variety * (u(0) - 0.5) * 0.24
    // Lower is the most prominent turn: a semitone, a whole tone or a minor third below, in most breaths.
    if u(3) < 0.35 + 0.5 * variety { rootRatio = pow(2.0, -(1.0 + (u(4) * 3.0).rounded(.down)) / 12.0) }
    switch kind {
    case Self.kindDeepSwell:
      floor = Self.defaultFloor - 0.07 * variety
      level *= 1.0 + 0.3 * variety
    case Self.kindOctaveBeneath:
      // A second voice an octave beneath: the deepest, most present kind.
      second = 0.7 * variety
      secondRatio = 0.5
      secondPan = 0.0
    case Self.kindSinking:
      glide = (1.0 + u(5) * 2.0) * variety
    case Self.kindHarmony:
      second = 0.55 * variety
      secondRatio = Self.harmony[min(2, Int(u(6) * 3.0))]
      secondPan = (u(7) < 0.5 ? -1.0 : 1.0) * 0.6
    case Self.kindDrift:
      drift = (0.6 + 0.8 * u(8)) * variety * (u(9) < 0.5 ? -1.0 : 1.0)
    case Self.kindCircling:
      circles = true
      circleDirection = u(10) < 0.5 ? -1.0 : 1.0
    case Self.kindApproach:
      distant = true
      distStart = 0.85 * variety
    case Self.kindDeepEcho:
      // A long, very deep voice that holds near its peak and calls back to itself across the void.
      rootRatio = pow(2.0, -Self.deepEchoSemitones / 12.0)
      floor = 0.03
      plateau = 1.0 - 0.5 * variety
      level *= 0.78
      echoSend = 0.4 * variety
    default:
      break
    }
  }
}

/// The Temple world's chant: three imperfect virtual voices that move from an open "O" toward a closed nasal
/// hum, once every 31 seconds. Each appearance draws its own gesture (see AumGesture); at variety 0 every
/// appearance is the designed chant. The Kotlin engine mirrors this.
///
/// The chant is kept apart from the room: it returns its dry voice, its echo, and how much of it goes only to
/// the room's reverb, and the Temple world places them.
final class AumChant {
  private static let freqs = [104.0, 108.0, 111.5]
  private static let weights = [0.34, 0.28, 0.23]
  private static let echoSeconds = 2.75
  /// Seconds between appearances up to variety 0.6 (Gentle and Deep).
  private static let periodSeconds = 31.0
  /// Seconds between appearances at the fullest variety (Immersive): about a quarter more often.
  private static let periodFullSeconds = 25.0
  private static let periodShortensFrom = 0.6

  /// The chant's dry voice for this sample, already scaled by its level.
  private(set) var voiceLeft = 0.0
  private(set) var voiceRight = 0.0
  /// The chant's echo of itself.
  private(set) var echoLeft = 0.0
  private(set) var echoRight = 0.0
  /// Level sent only to the room's reverb, so a far-off chant is mostly reverb.
  private(set) var farWet = 0.0

  private var seed: UInt64 = 1
  private var gate = 1.0
  private var phases = [Double](repeating: 0, count: 3)
  private var formantIc1 = [Double](repeating: 0, count: 4)
  private var formantIc2 = [Double](repeating: 0, count: 4)
  private let gesture = AumGesture()
  private var gestureCycle: Int64 = -1
  private var gestureNeutral = true
  private var subPhases = [Double](repeating: 0, count: 3)
  private var farLeft = 0.0
  private var farRight = 0.0
  private var echoBufferLeft = [Double](repeating: 0, count: 200_000)
  private var echoBufferRight = [Double](repeating: 0, count: 200_000)
  private var echoIndex = 0
  private var echoDampLeft = 0.0
  private var echoDampRight = 0.0
  private var pendingStart = false
  private var pendingKind = AumGesture.kindPlain
  private var manualKind = -1
  private var manualStartSeconds = -1.0
  private var manualCount: Int64 = 0

  /// Asks for one appearance now, of the given `AumGesture` kind. Heard only while the chant is scripted (the Sanctum).
  func trigger(kind: Int = AumGesture.kindPlain) {
    pendingStart = true
    pendingKind = kind
  }

  /// Starts a night: clears every voice and reverb tail, and sets the seed its gestures are drawn from.
  func reset(seed nightSeed: UInt64) {
    seed = nightSeed ^ 0x1d3f9a5b
    gate = 1
    phases = [Double](repeating: 0, count: 3)
    formantIc1 = [Double](repeating: 0, count: 4)
    formantIc2 = [Double](repeating: 0, count: 4)
    gesture.neutral(); gestureNeutral = true; gestureCycle = -1
    subPhases = [Double](repeating: 0, count: 3)
    farLeft = 0; farRight = 0
    for i in echoBufferLeft.indices { echoBufferLeft[i] = 0; echoBufferRight[i] = 0 }
    echoIndex = 0; echoDampLeft = 0; echoDampRight = 0
    pendingStart = false; pendingKind = AumGesture.kindPlain; manualKind = -1; manualStartSeconds = -1; manualCount = 0
    voiceLeft = 0; voiceRight = 0; echoLeft = 0; echoRight = 0; farWet = 0
  }

  private func clamp(_ value: Double, _ low: Double, _ high: Double) -> Double { min(high, max(low, value)) }

  func render(sampleRate: Double, elapsedSeconds: Double, intensity: Double, presence: Double, density: Double, variety: Double, scriptedOnly: Bool = false) {
    let tau = Double.pi * 2
    // The period is fixed for a night (a feel's variety does not change during it); from variety 0.6 it
    // shortens, so a fuller feel hears the chant more often. The first chant stays 5 s in.
    let period = Self.periodSeconds - (Self.periodSeconds - Self.periodFullSeconds) * clamp((variety - Self.periodShortensFrom) / (1.0 - Self.periodShortensFrom), 0, 1)
    let chantPosition = elapsedSeconds + (period - 5.0)
    if scriptedOnly && pendingStart {
      pendingStart = false
      manualStartSeconds = elapsedSeconds
      manualKind = pendingKind
      manualCount += 1
    }
    let cycle = scriptedOnly ? manualCount : Int64(chantPosition / period)
    // Each appearance of the Aum draws its own gesture; at variety 0 every one is the designed chant. A called
    // appearance is exactly the kind the journey asked for.
    if scriptedOnly && manualKind >= 0 {
      if gestureNeutral || cycle != gestureCycle {
        gesture.authored(kind: manualKind)
        gestureNeutral = false
        gestureCycle = cycle
      }
    } else if variety <= 0 {
      if !gestureNeutral { gesture.neutral(); gestureNeutral = true; gestureCycle = -1 }
    } else if gestureNeutral || cycle != gestureCycle {
      gesture.draw(seed: seed, index: cycle, variety: variety)
      gestureNeutral = false
      gestureCycle = cycle
    }
    let chantTime: Double
    if scriptedOnly {
      chantTime = manualStartSeconds < 0 ? -1 : (elapsedSeconds - manualStartSeconds) / gesture.stretch
    } else {
      chantTime = (fmod(chantPosition, period) - gesture.startDelay) / gesture.stretch
    }
    // Sparser identity: the Aum sounds on every Nth 31 s cycle. The gate fades over a
    // quarter second, so a change of density mid-chant can never click.
    let chantEvery = scriptedOnly ? 1 : max(1, Int((1.0 / density).rounded()))
    let chantOpen = (chantEvery == 1 || cycle % Int64(chantEvery) == 0) ? 1.0 : 0.0
    gate += (chantOpen - gate) / max(1, sampleRate * 0.25)
    let chantEnvelope: Double
    if chantTime < 0 || chantTime >= 9.0 {
      chantEnvelope = 0
    } else if chantTime < 2.2 {
      chantEnvelope = 0.5 - 0.5 * cos(Double.pi * chantTime / 2.2)
    } else if chantTime > 6.0 {
      chantEnvelope = 0.5 + 0.5 * cos(Double.pi * (chantTime - 6.0) / 3.0)
    } else {
      chantEnvelope = 1
    }
    let chantGated = chantEnvelope * gate
    let chantProgress = clamp(chantTime / 9.0, 0, 1)
    let firstTransition = clamp(chantProgress / 0.56, 0, 1)
    let finalTransition = clamp((chantProgress - 0.56) / 0.44, 0, 1)
    let formant1 = chantProgress < 0.56
      ? 700.0 + (300.0 - 700.0) * firstTransition
      : 300.0 + (250.0 - 300.0) * finalTransition
    let formant2 = chantProgress < 0.56
      ? 1_200.0 + (800.0 - 1_200.0) * firstTransition
      : 800.0 + (2_500.0 - 800.0) * finalTransition
    let formant2Presence = 1.0 - finalTransition * 0.82
    var sourceLeft = 0.0
    var sourceRight = 0.0
    var sub = 0.0
    // The group's pitch: a deeper root, and sometimes a settling glide over the chant.
    let pitchRatio = gesture.glide == 0 ? gesture.rootRatio : gesture.rootRatio * pow(2.0, -gesture.glide * chantProgress / 12.0)
    for index in 0..<3 {
      let phase = phases[index]
      // A compact band-limited glottal source: richer than a sine but without
      // the high-frequency aliasing of a naive sawtooth.
      let glottal = sin(phase) + sin(phase * 2) * 0.42 + sin(phase * 3) * 0.18 + sin(phase * 4) * 0.08
      let shimmer = 0.96 + 0.04 * sin(elapsedSeconds * tau * (5.1 + Double(index) * 0.47) + Double(index))
      let voice = glottal * Self.weights[index] * shimmer
      sourceLeft += voice * (index == 2 ? 0.62 : 1.0)
      sourceRight += voice * (index == 0 ? 0.62 : 1.0)
      sub += sin(phase) * Self.weights[index]
      let jitter = 1.0 + 0.0014 * sin(elapsedSeconds * tau * (6.0 + Double(index) * 0.31) + Double(index) * 1.7)
      phases[index] = fmod(phase + tau * Self.freqs[index] * jitter * pitchRatio / sampleRate, tau)
    }
    let chantLeft = bandpass(sampleRate, sourceLeft, index: 0, frequency: formant1, q: 6.5) * 1.65
      + bandpass(sampleRate, sourceLeft, index: 1, frequency: formant2, q: 7.5) * 1.25 * formant2Presence
      + sub * 0.08
    let chantRight = bandpass(sampleRate, sourceRight, index: 2, frequency: formant1 * 0.992, q: 6.5) * 1.65
      + bandpass(sampleRate, sourceRight, index: 3, frequency: formant2 * 1.008, q: 7.5) * 1.25 * formant2Presence
      + sub * 0.08
    var left = chantLeft
    var right = chantRight
    if gesture.sub > 0 {
      // A doubled Aum an octave beneath, for presence.
      var beneath = 0.0
      for index in 0..<3 {
        let phase = subPhases[index]
        beneath += (sin(phase) + sin(phase * 2) * 0.4) * Self.weights[index]
        subPhases[index] = fmod(phase + tau * Self.freqs[index] * 0.5 * pitchRatio / sampleRate, tau)
      }
      left += beneath * gesture.sub * 0.9
      right += beneath * gesture.sub * 0.9
    }
    if gesture.pans {
      // It enters in one ear and crosses to the other over the chant (equal power). The move is
      // timed to the loud part of the chant, so it is heard rather than spent in the fades.
      let panProgress = clamp((chantTime - 1.2) / 6.6, 0, 1)
      let pan = gesture.panStart + (gesture.panEnd - gesture.panStart) * panProgress
      let angle = (pan + 1.0) * Double.pi / 4.0
      left *= cos(angle) * 1.4142135623730951
      right *= sin(angle) * 1.4142135623730951
    }
    var dryMix = 1.0
    var farSend = 0.0
    if gesture.distant {
      // Far off it is quieter, darker and mostly reverb; it draws near as the chant goes on.
      let travel = chantProgress * chantProgress * (3.0 - 2.0 * chantProgress)
      let distance = gesture.distStart + (gesture.distEnd - gesture.distStart) * travel
      let farCoefficient = 1.0 - exp(-tau * (6_000.0 - 5_300.0 * distance) / sampleRate)
      farLeft += (left - farLeft) * farCoefficient
      farRight += (right - farRight) * farCoefficient
      let farGain = 1.0 - 0.7 * distance
      left = farLeft * farGain
      right = farRight * farGain
      dryMix = 1.0 - 0.65 * distance
      farSend = 0.6 * distance
    }
    let chantLevel = chantGated * (0.18 + intensity * 0.12) * presence * gesture.level
    var echoOutLeft = 0.0
    var echoOutRight = 0.0
    if variety > 0 {
      // The chant answers itself a few seconds later, ping-ponging between the ears.
      let size = echoBufferLeft.count
      let length = min(size - 1, max(1, Int(sampleRate * Self.echoSeconds)))
      let readAt = (echoIndex - length + size) % size
      echoDampLeft += (echoBufferLeft[readAt] - echoDampLeft) * 0.3
      echoDampRight += (echoBufferRight[readAt] - echoDampRight) * 0.3
      echoBufferLeft[echoIndex] = left * chantLevel * gesture.echoSend + echoDampRight * 0.45
      echoBufferRight[echoIndex] = right * chantLevel * gesture.echoSend + echoDampLeft * 0.45
      echoIndex = (echoIndex + 1) % size
      echoOutLeft = echoDampLeft * 0.8
      echoOutRight = echoDampRight * 0.8
    }
    voiceLeft = left * chantLevel * dryMix
    voiceRight = right * chantLevel * dryMix
    echoLeft = echoOutLeft
    echoRight = echoOutRight
    farWet = farSend > 0 ? (left + right) * 0.5 * chantLevel * farSend : 0
  }

  /// Topology-preserving state-variable bandpass; stable while formants move.
  private func bandpass(_ sampleRate: Double, _ input: Double, index: Int, frequency: Double, q: Double) -> Double {
    let g = tan(Double.pi * frequency / sampleRate)
    let k = 1 / q
    let v1 = (formantIc1[index] + g * (input - formantIc2[index])) / (1 + g * (g + k))
    let v2 = formantIc2[index] + g * v1
    formantIc1[index] = 2 * v1 - formantIc1[index]
    formantIc2[index] = 2 * v2 - formantIc2[index]
    return v1
  }
}

/// The Sanctum's chorus: six imperfect virtual voices holding an open "O" on an A, an open fifth with its
/// octaves, each doubled a little out of tune. It never closes to a hum and has no gaps; its level is the
/// identity presence, so a journey's stages shape its arc, and it blooms in over a few seconds. It carries its
/// own long tail (four combs a side), which is what makes the hall feel enormous. The Kotlin engine mirrors this.
///
/// It replaces the Temple's periodic Aum while the Sanctum is sounding; the Temple world never uses it.
final class SanctumChorus {
  /// Hz: a sub A and E, two As an octave up (the second a little out of tune), then the E and A above them.
  private static let freqs = [27.5, 41.2, 55.0, 55.5, 82.41, 110.0]
  private static let weights = [0.34, 0.30, 0.24, 0.20, 0.12, 0.05]
  /// From the left ear (-1) to the right (1).
  private static let pans = [-0.4, 0.4, 0.0, -0.7, 0.7, 0.3]
  private static let voices = 6
  /// Seconds the chorus takes to reach a new level, so it blooms and is never switched on.
  private static let bloomSeconds = 6.0
  private static let combSecondsLeft = [0.1871, 0.2297, 0.2753, 0.3331]
  private static let combSecondsRight = [0.1993, 0.2411, 0.2879, 0.3469]
  /// About seven seconds to fade 60 dB.
  private static let combFeedback = 0.78
  private static let combDamping = 0.6
  /// Everything above this is rolled off (two one-pole stages), so the chorus is a drone and does not ring.
  private static let lowpassHz = 380.0
  private static let combCapacity = 24_000
  private static let dryMix = 0.55
  private static let wetMix = 0.9
  /// Share of the chorus that also goes to the Temple hall's own reflections.
  private static let hallSend = 0.25

  /// The chorus for this sample, already scaled by its level and placed in the stereo field.
  private(set) var voiceLeft = 0.0
  private(set) var voiceRight = 0.0
  /// Level sent to the hall's reflections as well.
  private(set) var farWet = 0.0

  private let panLeft = SanctumChorus.pans.map { cos(($0 + 1.0) * Double.pi / 4.0) * 1.4142135623730951 }
  private let panRight = SanctumChorus.pans.map { sin(($0 + 1.0) * Double.pi / 4.0) * 1.4142135623730951 }
  private var phases = [Double](repeating: 0, count: 6)
  private var offsets = [Double](repeating: 0, count: 6)
  private var formantIc1 = [Double](repeating: 0, count: 4)
  private var formantIc2 = [Double](repeating: 0, count: 4)
  private var level = 0.0
  private var combLeft = [[Double]](repeating: [Double](repeating: 0, count: SanctumChorus.combCapacity), count: 4)
  private var combRight = [[Double]](repeating: [Double](repeating: 0, count: SanctumChorus.combCapacity), count: 4)
  private var dampLeft = [Double](repeating: 0, count: 4)
  private var dampRight = [Double](repeating: 0, count: 4)
  private var lowpass = [Double](repeating: 0, count: 4)
  private var combIndex = 0

  /// Starts a night: clears every voice and tail, and sets the phases the voices begin from.
  func reset(seed nightSeed: UInt64) {
    let tau = Double.pi * 2
    for index in 0..<Self.voices {
      offsets[index] = Double((nightSeed >> UInt64(index * 8)) & 0xFF) / 256.0 * tau
      phases[index] = offsets[index]
    }
    formantIc1 = [Double](repeating: 0, count: 4)
    formantIc2 = [Double](repeating: 0, count: 4)
    level = 0
    for comb in 0..<4 {
      for i in 0..<Self.combCapacity { combLeft[comb][i] = 0; combRight[comb][i] = 0 }
    }
    dampLeft = [Double](repeating: 0, count: 4)
    dampRight = [Double](repeating: 0, count: 4)
    lowpass = [Double](repeating: 0, count: 4)
    combIndex = 0
    voiceLeft = 0; voiceRight = 0; farWet = 0
  }

  private func clamp(_ value: Double, _ low: Double, _ high: Double) -> Double { min(high, max(low, value)) }

  func render(sampleRate: Double, elapsedSeconds: Double, intensity: Double, presence: Double) {
    let tau = Double.pi * 2
    let target = clamp(presence, 0, 12) * (0.54 + intensity * 0.36)
    level += (target - level) / max(1.0, sampleRate * Self.bloomSeconds)
    // Two slow, unrelated swells: the hall breathes in and out without a cycle you can count.
    let swell = 0.62 + 0.2 * sin(elapsedSeconds * tau / 19.0 + offsets[0]) + 0.18 * sin(elapsedSeconds * tau / 27.0 + offsets[1])
    let formant1 = 170.0 * (1.0 + 0.06 * sin(elapsedSeconds * tau * 0.021 + offsets[2]))
    let formant2 = 330.0 * (1.0 + 0.06 * sin(elapsedSeconds * tau * 0.017 + offsets[3]))
    var sourceLeft = 0.0
    var sourceRight = 0.0
    var body = 0.0
    for index in 0..<Self.voices {
      let phase = phases[index]
      // A compact band-limited glottal source, softer than the Aum's so the "O" stays round and low.
      let glottal = sin(phase) + sin(phase * 2) * 0.55 + sin(phase * 3) * 0.20 + sin(phase * 4) * 0.05
      let shimmer = 0.94 + 0.06 * sin(elapsedSeconds * tau * (0.11 + Double(index) * 0.037) + offsets[index])
      let voice = glottal * Self.weights[index] * shimmer
      sourceLeft += voice * panLeft[index]
      sourceRight += voice * panRight[index]
      body += sin(phase) * Self.weights[index]
      // A slight vibrato and a slower drift keep every voice a little alive, never a held tone.
      let vibrato = 1.0 + 0.0022 * sin(elapsedSeconds * tau * (4.9 + Double(index) * 0.23) + offsets[index]) +
        0.0012 * sin(elapsedSeconds * tau * (0.07 + Double(index) * 0.013) + offsets[index])
      phases[index] = fmod(phase + tau * Self.freqs[index] * vibrato / sampleRate, tau)
    }
    let rawLeft = bandpass(sampleRate, sourceLeft, index: 0, frequency: formant1, q: 2.0) * 1.2 + bandpass(sampleRate, sourceLeft, index: 1, frequency: formant2, q: 2.2) * 0.6 + body * 1.0
    let rawRight = bandpass(sampleRate, sourceRight, index: 2, frequency: formant1 * 0.994, q: 2.0) * 1.2 + bandpass(sampleRate, sourceRight, index: 3, frequency: formant2 * 1.006, q: 2.2) * 0.6 + body * 1.0
    let lowpassCoefficient = 1.0 - exp(-tau * Self.lowpassHz / sampleRate)
    lowpass[0] += lowpassCoefficient * (rawLeft - lowpass[0])
    lowpass[1] += lowpassCoefficient * (lowpass[0] - lowpass[1])
    lowpass[2] += lowpassCoefficient * (rawRight - lowpass[2])
    lowpass[3] += lowpassCoefficient * (lowpass[2] - lowpass[3])
    let chorusLeft = lowpass[1] * level * swell
    let chorusRight = lowpass[3] * level * swell

    // The tail is fed after the level, so it fades naturally when the chorus is brought down.
    var wetLeft = 0.0
    var wetRight = 0.0
    for comb in 0..<4 {
      let delayLeft = min(max(Int(sampleRate * Self.combSecondsLeft[comb]), 1), Self.combCapacity - 1)
      let delayRight = min(max(Int(sampleRate * Self.combSecondsRight[comb]), 1), Self.combCapacity - 1)
      let readLeft = combLeft[comb][(combIndex - delayLeft + Self.combCapacity) % Self.combCapacity]
      let readRight = combRight[comb][(combIndex - delayRight + Self.combCapacity) % Self.combCapacity]
      dampLeft[comb] += (readLeft - dampLeft[comb]) * (1.0 - Self.combDamping)
      dampRight[comb] += (readRight - dampRight[comb]) * (1.0 - Self.combDamping)
      combLeft[comb][combIndex] = chorusLeft + dampLeft[comb] * Self.combFeedback
      combRight[comb][combIndex] = chorusRight + dampRight[comb] * Self.combFeedback
      wetLeft += readLeft
      wetRight += readRight
    }
    combIndex = (combIndex + 1) % Self.combCapacity
    voiceLeft = chorusLeft * Self.dryMix + wetLeft * 0.25 * Self.wetMix
    voiceRight = chorusRight * Self.dryMix + wetRight * 0.25 * Self.wetMix
    farWet = (chorusLeft + chorusRight) * 0.5 * Self.hallSend
  }

  /// Topology-preserving state-variable bandpass; stable while formants move.
  private func bandpass(_ sampleRate: Double, _ input: Double, index: Int, frequency: Double, q: Double) -> Double {
    let g = tan(Double.pi * frequency / sampleRate)
    let k = 1 / q
    let v1 = (formantIc1[index] + g * (input - formantIc2[index])) / (1 + g * (g + k))
    let v2 = formantIc2[index] + g * v1
    formantIc1[index] = 2 * v1 - formantIc1[index]
    formantIc2[index] = 2 * v2 - formantIc2[index]
    return v1
  }
}

final class CosmicModel {
  private static let phi = 1.61803398875
  private static let fieldRatios = [1.0, 1.41421356237, phi, 2.61803398875]
  private static let fieldWeights = [0.07, 0.035, 0.027, 0.016]
  private static let horizonRatios = [1.0, phi, phi * phi]
  private static let horizonWeights = [0.058, 0.02625, 0.01125]
  private static let moanWeights = [0.05, 0.04, 0.06, 0.1, 0.28, 0.12, 0.05, 0.04, 0.08, 0.2]
  /// The two copies of each voice differ by this fraction, so they shimmer slowly rather than pulse.
  private static let moanDetune = 0.0003
  /// The voice's own long reverb: four looped delays (seconds), unequal so the tail stays smooth.
  private static let moanSpaceDelays = [0.0301, 0.0373, 0.0449, 0.0545]
  private static let moanSpaceInput = [0.6, -0.5, 0.5, -0.6]
  private static let moanSpaceDecaySeconds = 15.0
  /// Per-pass loop gain that gives every line the same decay time.
  private static let moanSpaceGains = moanSpaceDelays.map { pow(10.0, -3.0 * $0 / moanSpaceDecaySeconds) }
  private static let moanSpaceDamping = 0.32
  private static let moanSpaceSend = 0.24
  private static let moanSpaceWet = 1.0
  private(set) var left = 0.0
  private(set) var right = 0.0
  private var random: UInt64 = 1
  private var rate = 48_000.0
  private var state = 0
  private var stateAge = 0.0
  private var stateDuration = 144_000.0
  private var firstPass = true
  private var mood = 0.5
  private var moodTarget = 0.5
  private var moodFrames = 48_000.0 * 120
  private var motion = 0.0
  private var motionTarget = 0.0
  private var motionFrames = 48_000.0 * 4
  private var pressure = 0.42
  private var width = 0.3
  private var brightness = 0.25
  private var presence = 0.4
  private var gravityLevel = 0.0
  private var gravityPhase = 0.0
  private var horizonLevel = 0.6
  private var horizonPhases = [Double](repeating: 0, count: 3)
  private var moanPhases = [Double](repeating: 0, count: 10)
  private var moanChoirPhases = [Double](repeating: 0, count: 10)
  private var moanBreathPhase = 0.0
  private var moanCycle: Int64 = 0
  private var gestureSeed: UInt64 = 1
  private let gesture = CosmicGesture()
  private var gestureCycle: Int64 = -1
  private var gestureNeutral = true
  private var secondPhases = [Double](repeating: 0, count: 10)
  private var echoBufferLeft = [Double](repeating: 0, count: 300_000)
  private var echoBufferRight = [Double](repeating: 0, count: 300_000)
  private var echoIndex = 0
  private var echoDampLeft = 0.0
  private var echoDampRight = 0.0
  private var moanEchoLeft = 0.0
  private var moanEchoRight = 0.0
  private var moanGate = 1.0
  private var moanOrbitPhase = 0.0
  private var moanDistanceLeft = 0.0
  private var moanDistanceRight = 0.0
  private var moanReverbSend = 0.6
  private var moanSpaceLines = [[Double]](repeating: [Double](repeating: 0, count: 8192), count: 4)
  private var moanSpaceIndex = [Int](repeating: 0, count: 4)
  private var moanSpaceDamp = [Double](repeating: 0, count: 4)
  private var moanSpaceOut = [Double](repeating: 0, count: 4)
  private var moanSpaceLeft = 0.0
  private var moanSpaceRight = 0.0
  private var moanLeft = 0.0
  private var moanRight = 0.0
  private var moanMono = 0.0
  private var rumble = 0.0
  private var airLeft = 0.0
  private var airRight = 0.0
  private var fieldPhases = [Double](repeating: 0, count: 4)
  private var bloomPhases = [Double](repeating: 0, count: 6)
  private var bloomAges = [Double](repeating: 0, count: 6)
  private var bloomDurations = [Double](repeating: 0, count: 6)
  private var bloomFrequencies = [Double](repeating: 0, count: 6)
  private var bloomAmplitudes = [Double](repeating: 0, count: 6)
  private var bloomPans = [Double](repeating: 0, count: 6)
  private var bloomCursor = 0
  private var bloomCountdown = 48_000.0 * 5
  private var delay = [Double](repeating: 0, count: 48_000)
  private var delayIndex = 0

  func reset(seed: UInt64, sampleRate: Double) {
    random = seed ^ 0x8f1bbcdc
    if random == 0 { random = 1 }
    rate = sampleRate
    state = 0; stateAge = 0; stateDuration = rate * 3; firstPass = true
    mood = 0.5; moodTarget = 0.5; moodFrames = rate * 120
    motion = 0; motionTarget = 0; motionFrames = rate * 4
    pressure = 0.42; width = 0.3; brightness = 0.25; presence = 0.4
    gravityLevel = 0; gravityPhase = 0
    horizonLevel = 0.6
    for index in horizonPhases.indices { horizonPhases[index] = 0 }
    for index in moanPhases.indices { moanPhases[index] = 0; moanChoirPhases[index] = 0 }
    moanBreathPhase = 0; moanOrbitPhase = 0
    moanCycle = 0; moanGate = 1
    gestureSeed = seed ^ 0x436f736d
    gesture.neutral(); gestureCycle = -1; gestureNeutral = true
    secondPhases = [Double](repeating: 0, count: 10)
    for i in echoBufferLeft.indices { echoBufferLeft[i] = 0; echoBufferRight[i] = 0 }
    echoIndex = 0; echoDampLeft = 0; echoDampRight = 0
    moanEchoLeft = 0; moanEchoRight = 0
    for line in moanSpaceLines.indices { for i in moanSpaceLines[line].indices { moanSpaceLines[line][i] = 0 } }
    for line in 0..<4 { moanSpaceIndex[line] = 0; moanSpaceDamp[line] = 0; moanSpaceOut[line] = 0 }
    moanSpaceLeft = 0; moanSpaceRight = 0
    moanDistanceLeft = 0; moanDistanceRight = 0; moanReverbSend = 0.6
    moanLeft = 0; moanRight = 0; moanMono = 0
    rumble = 0; airLeft = 0; airRight = 0
    for index in fieldPhases.indices { fieldPhases[index] = 0 }
    for index in bloomPhases.indices {
      bloomPhases[index] = 0; bloomAges[index] = 0; bloomDurations[index] = 0
      bloomFrequencies[index] = 0; bloomAmplitudes[index] = 0; bloomPans[index] = 0
    }
    bloomCursor = 0; bloomCountdown = rate * 5
    delay.withUnsafeMutableBufferPointer { buffer in
      buffer.baseAddress?.update(repeating: 0, count: buffer.count)
    }
    delayIndex = 0; left = 0; right = 0
  }

  private func unit() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random & 0x00ff_ffff) / Double(0x00ff_ffff)
  }

  private func white() -> Double { unit() * 2 - 1 }

  private func enter(_ next: Int) {
    state = next
    stateAge = 0
    switch state {
    case 0: stateDuration = rate * (firstPass ? 3 : 18 + unit() * 34)
    case 1: stateDuration = rate * (9 + unit() * 13)
    case 2: stateDuration = rate * (10 + unit() * 10)
    case 3: stateDuration = rate * (8 + unit() * 12)
    case 4: stateDuration = rate * (16 + unit() * 34)
    default: stateDuration = rate * (10 + unit() * 18)
    }
    motionTarget = (unit() * 2 - 1) * (state == 3 ? 0.9 : 0.55)
    if state == 1 || state == 4 { bloomCountdown = rate * (2 + unit() * 4) }
  }

  private func advance() {
    guard stateAge >= stateDuration else { return }
    if state == 5 { firstPass = false }
    enter(state == 5 ? 0 : state + 1)
  }

  private func exciteBloom(_ intensity: Double) {
    let slot = bloomCursor
    bloomCursor = (bloomCursor + 1) % bloomPhases.count
    let root = 72 + unit() * 42
    let selector = Int(unit() * 4)
    let ratio: Double
    switch selector {
    case 0: ratio = Self.phi
    case 1: ratio = 1.41421356237 * Self.phi
    case 2: ratio = Self.phi * Self.phi
    default: ratio = 1.41421356237 * Self.phi * Self.phi
    }
    bloomPhases[slot] = unit() * Double.pi * 2
    bloomAges[slot] = 0
    bloomDurations[slot] = rate * (4.5 + unit() * 7.5)
    bloomFrequencies[slot] = root * ratio
    bloomAmplitudes[slot] = (0.018 + unit() * 0.026) * (0.75 + intensity * 0.25)
    bloomPans[slot] = (unit() * 2 - 1) * 0.82
  }

  private func renderBlooms(_ intensity: Double, salience: WorldSalienceScheduler) {
    if (1...4).contains(state) {
      bloomCountdown -= 1
      if bloomCountdown <= 0 {
        if salience.reserve(salience: 0.45, durationSeconds: 12, recoverySeconds: 4) {
          exciteBloom(intensity)
        }
        bloomCountdown = rate * (4 + unit() * (10 - intensity * 3))
      }
    }
    var mono = 0.0
    var bloomLeft = 0.0
    var bloomRight = 0.0
    for slot in bloomPhases.indices {
      let duration = bloomDurations[slot]
      if duration <= 0 || bloomAges[slot] >= duration { continue }
      let progress = bloomAges[slot] / duration
      let attack = min(1, bloomAges[slot] / max(1, rate * 1.4))
      let curve = sin(Double.pi * progress)
      let envelope = curve * curve * attack
      let bend = 1 + (0.5 - progress) * 0.012 * motion
      let value = (sin(bloomPhases[slot]) + sin(bloomPhases[slot] * 0.5) * 0.14) * envelope * bloomAmplitudes[slot]
      bloomPhases[slot] = fmod(bloomPhases[slot] + Double.pi * 2 * bloomFrequencies[slot] * bend / rate, Double.pi * 2)
      bloomAges[slot] += 1
      bloomLeft += value * (1 - bloomPans[slot]) * 0.58
      bloomRight += value * (1 + bloomPans[slot]) * 0.58
      mono += value * 0.35
    }
    let nearFrames = min(delay.count - 1, max(1, Int(rate * 0.23)))
    let farFrames = min(delay.count - 1, max(1, Int(rate * 0.61)))
    let near = delay[(delayIndex - nearFrames + delay.count) % delay.count]
    let far = delay[(delayIndex - farFrames + delay.count) % delay.count]
    delay[delayIndex] = mono + moanMono * moanReverbSend + (near * 0.34 + far * 0.24) * 0.28
    delayIndex = (delayIndex + 1) % delay.count
    left += bloomLeft + near * (0.26 - motion * 0.08) + far * (0.17 + motion * 0.07)
    right += bloomRight + near * (0.26 + motion * 0.08) + far * (0.17 - motion * 0.07)
  }

  private func renderMoan(_ intensity: Double, identityPresence: Double, density: Double, variety: Double) {
    // Each breath draws its own gesture; at variety 0 every one is the voice as designed. A breath begins at
    // the quietest point of the last, so the change is never heard as a step.
    if variety <= 0 {
      if !gestureNeutral { gesture.neutral(); gestureNeutral = true; gestureCycle = -1 }
    } else if gestureNeutral || moanCycle != gestureCycle {
      gesture.draw(seed: gestureSeed, index: moanCycle, variety: variety)
      gestureNeutral = false
      gestureCycle = moanCycle
    }
    let progress = moanBreathPhase / (Double.pi * 2)
    let breath = 0.5 - 0.5 * cos(moanBreathPhase)
    let swell = gesture.plateau == 1.0 ? breath : pow(breath, gesture.plateau)
    let envelope = (gesture.floor == CosmicGesture.defaultFloor && gesture.plateau == 1.0) ? 0.1 + breath * 0.9 : gesture.floor + (1.0 - gesture.floor) * swell
    let distancePresence = 0.72 + breath * 0.28
    var fundamental = 72 + mood * 7 + sin(moanBreathPhase) * 0.45
    // The pitch: a lowered root, a settling glide, or a slow wander around the root.
    if gesture.rootRatio != 1.0 || gesture.glide != 0.0 || gesture.drift != 0.0 {
      fundamental *= gesture.rootRatio * pow(2.0, (-gesture.glide * progress + gesture.drift * sin(Double.pi * 2 * progress)) / 12.0)
    }
    var primary = 0.0
    var choir = 0.0
    for index in moanPhases.indices {
      let harmonic = Double(index + 1)
      let weight = Self.moanWeights[index]
      primary += sin(moanPhases[index]) * weight
      choir += sin(moanChoirPhases[index]) * weight
      moanPhases[index] = fmod(moanPhases[index] + Double.pi * 2 * fundamental * harmonic * (1.0 - Self.moanDetune) / rate, Double.pi * 2)
      moanChoirPhases[index] = fmod(moanChoirPhases[index] + Double.pi * 2 * fundamental * harmonic * (1.0 + Self.moanDetune) / rate, Double.pi * 2)
    }
    let choirSpread = 0.08 + (1 - breath) * 0.1
    var rawLeft = primary * (0.5 + choirSpread) + choir * (0.5 - choirSpread)
    var rawRight = primary * (0.5 - choirSpread) + choir * (0.5 + choirSpread)
    if gesture.second > 0 {
      // A second voice singing with the first: an octave beneath, or a harmony above.
      var singing = 0.0
      for index in secondPhases.indices {
        let harmonic = Double(index + 1)
        singing += sin(secondPhases[index]) * Self.moanWeights[index]
        secondPhases[index] = fmod(secondPhases[index] + Double.pi * 2 * fundamental * gesture.secondRatio * harmonic / rate, Double.pi * 2)
      }
      rawLeft += singing * gesture.second * (1.0 - gesture.secondPan)
      rawRight += singing * gesture.second * (1.0 + gesture.secondPan)
    }
    // Approaching: far off it is darker and quieter and sits more in the reverb; it draws near over the breath.
    var distance = 0.0
    if gesture.distant {
      let travel = progress * progress * (3.0 - 2.0 * progress)
      distance = gesture.distStart * (1.0 - travel)
    }
    let distanceCutoff = (340 + breath * 960) * (1.0 - 0.6 * distance)
    let distanceFilter = Double.pi * 2 * distanceCutoff / (rate + Double.pi * 2 * distanceCutoff)
    moanDistanceLeft += distanceFilter * (rawLeft - moanDistanceLeft)
    moanDistanceRight += distanceFilter * (rawRight - moanDistanceRight)
    // Circling: it sweeps across the ears once over the breath, one way or the other.
    let orbit = gesture.circles ? gesture.circleDirection * sin(Double.pi * 2 * progress) * 0.8 : sin(moanOrbitPhase) * (0.1 + breath * 0.18)
    // Sparser identity: the voice sounds on every Nth breath, fading over 1.5 s at the seams.
    let every = max(1, Int((1.0 / density).rounded()))
    let open = (every == 1 || moanCycle % Int64(every) == 0) ? 1.0 : 0.0
    moanGate += (open - moanGate) / max(1, rate * 1.5)
    let baseLevel = (0.11 + intensity * 0.055) * identityPresence * moanGate
    let level = envelope * distancePresence * baseLevel * gesture.level * (1.0 - 0.55 * distance)
    // The voice feeds its own reverb at a steady level, so as the voice itself recedes the room keeps ringing.
    renderMoanSpace((moanDistanceLeft + moanDistanceRight) * 0.5 * baseLevel * gesture.level * Self.moanSpaceSend * (1.0 + 1.2 * distance))
    moanLeft = moanDistanceLeft * (1 - orbit) * level
    moanRight = moanDistanceRight * (1 + orbit) * level
    moanMono = (moanLeft + moanRight) * 0.5
    if variety > 0 {
      // The voice calls back to itself across the void, ping-ponging between the ears, each time darker.
      let size = echoBufferLeft.count
      let length = min(size - 1, max(1, Int(rate * 5.5)))
      let readAt = (echoIndex - length + size) % size
      echoDampLeft += (echoBufferLeft[readAt] - echoDampLeft) * 0.3
      echoDampRight += (echoBufferRight[readAt] - echoDampRight) * 0.3
      echoBufferLeft[echoIndex] = moanLeft * gesture.echoSend + echoDampRight * 0.62
      echoBufferRight[echoIndex] = moanRight * gesture.echoSend + echoDampLeft * 0.62
      echoIndex = (echoIndex + 1) % size
      moanEchoLeft = echoDampLeft * 0.9
      moanEchoRight = echoDampRight * 0.9
    }
    moanReverbSend = 0.22 + (1 - breath) * 0.38
    let nextBreath = moanBreathPhase + Double.pi * 2 / (rate * 31)
    if nextBreath >= Double.pi * 2 { moanCycle += 1 }
    moanBreathPhase = fmod(nextBreath, Double.pi * 2)
    moanOrbitPhase = fmod(moanOrbitPhase + Double.pi * 2 / (rate * 79), Double.pi * 2)
  }

  /// A four-line feedback delay network: orthogonal mixing, damped highs, long low-frequency decay.
  private func renderMoanSpace(_ input: Double) {
    let size = moanSpaceLines[0].count
    var sum = 0.0
    for line in 0..<4 {
      let length = min(size - 1, max(1, Int(rate * Self.moanSpaceDelays[line])))
      let read = moanSpaceLines[line][(moanSpaceIndex[line] - length + size) % size]
      moanSpaceDamp[line] += (read - moanSpaceDamp[line]) * Self.moanSpaceDamping
      let value = moanSpaceDamp[line] * Self.moanSpaceGains[line]
      moanSpaceOut[line] = value
      sum += value
    }
    let half = sum * 0.5
    for line in 0..<4 {
      moanSpaceLines[line][moanSpaceIndex[line]] = moanSpaceOut[line] - half + input * Self.moanSpaceInput[line]
      moanSpaceIndex[line] = (moanSpaceIndex[line] + 1) % size
    }
    moanSpaceLeft = (moanSpaceOut[0] + moanSpaceOut[1] - moanSpaceOut[2] - moanSpaceOut[3]) * 0.5 * Self.moanSpaceWet
    moanSpaceRight = (moanSpaceOut[0] - moanSpaceOut[1] - moanSpaceOut[2] + moanSpaceOut[3]) * 0.5 * Self.moanSpaceWet
  }

  func render(sampleRate: Double, intensity: Double, salience: WorldSalienceScheduler, identityPresence: Double, density: Double, variety: Double) {
    if rate != sampleRate { reset(seed: random, sampleRate: sampleRate) }
    advance()
    moodFrames -= 1
    if moodFrames <= 0 {
      moodTarget = 0.12 + unit() * 0.78
      moodFrames = rate * (90 + unit() * 180)
    }
    mood += (moodTarget - mood) / max(1, rate * 55)
    motionFrames -= 1
    if motionFrames <= 0 {
      motionTarget = (unit() * 2 - 1) * (state == 3 ? 0.92 : 0.56)
      motionFrames = rate * (3 + unit() * 10)
    }
    motion += (motionTarget - motion) / max(1, rate * 3.2)

    let progress = min(1, stateAge / max(1, stateDuration))
    let arcValue = sin(Double.pi * progress)
    let arc = arcValue * arcValue
    let targetPressure: Double
    let targetWidth: Double
    let targetBrightness: Double
    let targetPresence: Double
    switch state {
    case 0: targetPressure = 0.48 + mood * 0.12; targetWidth = 0.24; targetBrightness = 0.14; targetPresence = 0.3
    case 1: targetPressure = 0.5 + arc * 0.13; targetWidth = 0.32 + arc * 0.2; targetBrightness = 0.2 + arc * 0.18; targetPresence = 0.38 + arc * 0.22
    case 2: targetPressure = 0.56 + arc * 0.2; targetWidth = 0.38; targetBrightness = 0.22 + arc * 0.08; targetPresence = 0.5 + arc * 0.12
    case 3: targetPressure = 0.56 - arc * 0.18; targetWidth = 0.52 + arc * 0.45; targetBrightness = 0.35 + arc * 0.3; targetPresence = 0.58 + arc * 0.18
    case 4: targetPressure = 0.27 - arc * 0.1; targetWidth = 0.9; targetBrightness = 0.48 + mood * 0.16; targetPresence = 0.68
    default: targetPressure = 0.34 + progress * 0.13; targetWidth = 0.78 - progress * 0.48; targetBrightness = 0.42 - progress * 0.24; targetPresence = 0.58 - progress * 0.24
    }
    let slew = 1 / max(1, rate * 1.8)
    pressure += (targetPressure - pressure) * slew
    width += (targetWidth - width) * slew
    brightness += (targetBrightness - brightness) * slew
    presence += (targetPresence - presence) * slew

    let shared = white()
    rumble += (shared - rumble) * (0.0007 + brightness * 0.0012)
    airLeft += (white() - airLeft) * (0.006 + brightness * 0.018)
    airRight += (white() - airRight) * (0.006 + brightness * 0.018)
    let voidBody = rumble * (2 + intensity * 1.15) * pressure
    let airLevel = (0.06 + intensity * 0.055) * (0.55 + brightness)
    let gravityTarget = state == 2 ? arc : 0
    gravityLevel += (gravityTarget - gravityLevel) / max(1, rate * (gravityTarget > gravityLevel ? 2.8 : 4.2))
    let gravityFrequency = 40 + intensity * 9 + mood * 3
    let gravity = (sin(gravityPhase) + sin(gravityPhase * 2) * 0.16) * gravityLevel * (0.07 + intensity * 0.035)
    gravityPhase = fmod(gravityPhase + Double.pi * 2 * gravityFrequency / rate, Double.pi * 2)
    let horizonTarget = 0.56 + mood * 0.16 + ((state == 3 || state == 4) ? 0.08 : 0)
    horizonLevel += (horizonTarget - horizonLevel) / max(1, rate * 24)
    let horizonBase = 36 + intensity * 5 + mood * 2
    var horizonLeft = 0.0
    var horizonRight = 0.0
    for index in horizonPhases.indices {
      let voice = sin(horizonPhases[index]) * Self.horizonWeights[index] * horizonLevel
      let spread = index == 0 ? 0 : motion * width * (0.1 + Double(index) * 0.07)
      horizonLeft += voice * (1 - spread)
      horizonRight += voice * (1 + spread)
      horizonPhases[index] = fmod(horizonPhases[index] + Double.pi * 2 * horizonBase * Self.horizonRatios[index] / rate, Double.pi * 2)
    }
    let base = 34 + intensity * 8 + mood * 3
    var fieldLeft = 0.0
    var fieldRight = 0.0
    for index in fieldPhases.indices {
      let sample = sin(fieldPhases[index]) * Self.fieldWeights[index] * presence
      let pan = motion * (0.22 + Double(index) * 0.11) * (index % 2 == 0 ? 1 : -1)
      fieldLeft += sample * (1 - pan * width)
      fieldRight += sample * (1 + pan * width)
      let lensBend = 1 + motion * (Double(index) - 1.5) * 0.00045 * (0.3 + width)
      fieldPhases[index] = fmod(fieldPhases[index] + Double.pi * 2 * base * Self.fieldRatios[index] * lensBend / rate, Double.pi * 2)
    }
    renderMoan(intensity, identityPresence: identityPresence, density: density, variety: variety)
    left = voidBody + gravity + horizonLeft + fieldLeft + moanLeft + moanSpaceLeft + moanEchoLeft + airLeft * airLevel * (1 - motion * width * 0.16)
    right = voidBody + gravity + horizonRight + fieldRight + moanRight + moanSpaceRight + moanEchoRight + airRight * airLevel * (1 + motion * width * 0.16)
    renderBlooms(intensity, salience: salience)
    stateAge += 1
  }
}

/// Enclosed deep-water world: pressure, hydrophone motion, glass, and sparse life.
final class AbyssalModel {
  private(set) var left = 0.0
  private(set) var right = 0.0
  private var random: UInt64 = 1
  private var rate = 48_000.0
  private var pressurePhase = 0.0
  private var pressureUpperPhase = 0.0
  private var pressureNoise = 0.0
  private var hydroMid = 0.0
  private var hydroLeft = 0.0
  private var hydroRight = 0.0
  private var glassPhases = [Double](repeating: 0, count: 4)
  private static let glassFrequencies = [146.8, 233.1, 379.9, 612.4]
  private static let glassWeights = [0.019, 0.0125, 0.007, 0.0035]
  private var chamberLeft = [Double](repeating: 0, count: 48_000)
  private var chamberRight = [Double](repeating: 0, count: 48_000)
  private var chamberIndex = 0

  private var creatureCountdown = 48_000.0 * 14
  private var creatureActive = false
  private var creatureAge = 0.0
  private var creatureDuration = 0.0
  private var creaturePhase = 0.0
  private var creatureStartHz = 94.0
  private var creatureEndHz = 58.0
  private var creaturePan = 0.0
  private var creatureLevel = 0.0
  private var responseCountdown = -1.0
  private var responseActive = false
  private var responseAge = 0.0
  private var responseDuration = 0.0
  private var responsePhase = 0.0
  private var responseStartHz = 0.0
  private var responseEndHz = 0.0
  private var responsePan = 0.0
  private var responseLevel = 0.0
  // Per-appearance gestures (see WhaleGesture). All idle at variety 0.
  private var gestureSeed: UInt64 = 1
  private let gesture = WhaleGesture()
  private var callCount: Int64 = 0
  private var gestureIndex: Int64 = 0
  private var callFarLeft = 0.0
  private var callFarRight = 0.0
  private var companionCountdown = [Double](repeating: 0, count: 2)
  private var companionActive = [Bool](repeating: false, count: 2)
  private var companionAge = [Double](repeating: 0, count: 2)
  private var companionDuration = [Double](repeating: 0, count: 2)
  private var companionPhase = [Double](repeating: 0, count: 2)
  private var companionStartHz = [Double](repeating: 0, count: 2)
  private var companionEndHz = [Double](repeating: 0, count: 2)
  private var companionPan = [Double](repeating: 0, count: 2)
  private var companionLevel = [Double](repeating: 0, count: 2)
  private var companionFar = [Double](repeating: 0, count: 2)
  private var companionFarLeft = [Double](repeating: 0, count: 2)
  private var companionFarRight = [Double](repeating: 0, count: 2)
  private var callEchoLeft = [Double](repeating: 0, count: 300_000)
  private var callEchoRight = [Double](repeating: 0, count: 300_000)
  private var callEchoIndex = 0
  private var callEchoDampLeft = 0.0
  private var callEchoDampRight = 0.0
  private var farRoom = [Double](repeating: 0, count: 48_000)
  private var farRoomIndex = 0
  private var responseLag = 0.0
  private var responseWaiting = false
  private var responseBright = 1.0
  private var gestureExtraLeft = 0.0
  private var gestureExtraRight = 0.0
  private var shapedLeft = 0.0
  private var shapedRight = 0.0

  private var bubbleCountdown = 48_000.0 * 9.5
  private var bubbleActive = false
  private var bubbleAge = 0.0
  private var bubbleDuration = 0.0
  private var bubblePhase = 0.0
  private var bubbleBaseHz = 0.0
  private var bubbleCount = 0
  private var bubblePanStart = 0.0
  private var bubblePanEnd = 0.0
  private var bubbleLevel = 0.0

  private var dropCountdown = 48_000.0 * 5.5
  private var dropAge = 0.0
  private var dropDuration = 0.0
  private var dropPhase = 0.0
  private var dropFrequency = 0.0
  private var dropPan = 0.0
  private var dropLevel = 0.0
  private var dropDelay = [Double](repeating: 0, count: 48_000)
  private var dropDelayIndex = 0

  func reset(seed: UInt64, sampleRate: Double) {
    random = seed ^ 0xbb67ae85
    if random == 0 { random = 1 }
    rate = sampleRate
    pressurePhase = 0; pressureUpperPhase = 0
    pressureNoise = 0; hydroMid = 0; hydroLeft = 0; hydroRight = 0
    glassPhases = [Double](repeating: 0, count: 4)
    chamberLeft.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) }
    chamberRight.withUnsafeMutableBufferPointer { $0.baseAddress?.update(repeating: 0, count: $0.count) }
    chamberIndex = 0
    creatureCountdown = rate * 14; creatureActive = false; creatureAge = 0
    creatureDuration = 0; creaturePhase = 0; creaturePan = 0; creatureLevel = 0
    gestureSeed = seed ^ 0x57484c45
    gesture.neutral(); callCount = 0; gestureIndex = 0
    gestureExtraLeft = 0; gestureExtraRight = 0; shapedLeft = 0; shapedRight = 0
    callFarLeft = 0; callFarRight = 0
    companionCountdown = [Double](repeating: 0, count: 2); companionActive = [Bool](repeating: false, count: 2)
    companionAge = [Double](repeating: 0, count: 2); companionDuration = [Double](repeating: 0, count: 2)
    companionPhase = [Double](repeating: 0, count: 2)
    companionFarLeft = [Double](repeating: 0, count: 2); companionFarRight = [Double](repeating: 0, count: 2)
    for i in callEchoLeft.indices { callEchoLeft[i] = 0; callEchoRight[i] = 0 }
    callEchoIndex = 0; callEchoDampLeft = 0; callEchoDampRight = 0
    for i in farRoom.indices { farRoom[i] = 0 }
    farRoomIndex = 0
    responseBright = 1
    responseCountdown = -1; responseLag = 0; responseWaiting = false; responseActive = false; responseAge = 0; responseDuration = 0
    responsePhase = 0; responseStartHz = 0; responseEndHz = 0; responsePan = 0; responseLevel = 0
    bubbleCountdown = rate * 9.5; bubbleActive = false; bubbleAge = 0; bubbleDuration = 0
    bubblePhase = 0; bubbleBaseHz = 0; bubbleCount = 0; bubblePanStart = 0; bubblePanEnd = 0; bubbleLevel = 0
    dropCountdown = rate * 5.5; dropAge = 0; dropDuration = 0
    dropPhase = 0; dropFrequency = 0; dropPan = 0; dropLevel = 0
    dropDelay.withUnsafeMutableBufferPointer { buffer in
      buffer.baseAddress?.update(repeating: 0, count: buffer.count)
    }
    dropDelayIndex = 0; left = 0; right = 0
  }

  private func unit() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random & 0x00ff_ffff) / Double(0x00ff_ffff)
  }

  private func white() -> Double { unit() * 2 - 1 }
  private func smooth(_ value: Double) -> Double {
    let x = min(1, max(0, value))
    return x * x * (3 - 2 * x)
  }

  private func nextCreature(_ intensity: Double, salience: WorldSalienceScheduler, presence: Double, density: Double, variety: Double) -> (left: Double, right: Double) {
    if !creatureActive {
      creatureCountdown -= 1
      if creatureCountdown <= 0 {
        if salience.reserve(salience: 0.58, durationSeconds: 25, recoverySeconds: 5) {
          creatureActive = true
          creatureAge = 0
          creatureDuration = rate * (8.5 + unit() * 3.5)
          creaturePhase = unit() * Double.pi * 2
          creatureStartHz = 88 + unit() * 24
          creatureEndHz = 48 + unit() * 15
          creaturePan = (unit() * 2 - 1) * 0.48
          let baseCreatureLevel = (0.09 + unit() * 0.035) * (0.78 + intensity * 0.22)
          creatureLevel = baseCreatureLevel * 1.95
          responseCountdown = creatureDuration + rate * (3.5 + unit() * 2.5)
          responseStartHz = 145 + unit() * 45
          responseEndHz = 92 + unit() * 32
          responsePan = -creaturePan * 0.9
          responseLevel = baseCreatureLevel * (0.4 + unit() * 0.12) * 1.75
          // Sparser identity: longer silences between calls. From variety 0.6 the silences shorten, down to
          // half at the fullest feel, so Immersive is populated rather than sparse (Gentle and Deep are unchanged).
          creatureCountdown = rate * (42 + unit() * 58) / density * (1.0 - 0.5 * min(1, max(0, (variety - 0.6) / 0.4)))
          beginGesture(variety)
        } else {
          creatureCountdown = rate * (3 + unit() * 3)
        }
      }
    }
    if responseCountdown > 0, !responseActive {
      responseCountdown -= 1
      if responseCountdown <= 0 {
        // The draws happen at the answer's original moment whatever the gesture, so the water's other random
        // details keep to their own schedule; a longer call only delays when the answer is heard.
        responseAge = 0
        responseDuration = rate * (5 + unit() * 2)
        responsePhase = unit() * Double.pi * 2
        if responseLag > 0 { responseWaiting = true } else { responseActive = true }
      }
    }
    if responseWaiting {
      responseLag -= 1
      if responseLag <= 0 { responseWaiting = false; responseActive = true }
    }
    var answerLeft = 0.0
    var answerRight = 0.0
    if responseActive, responseDuration > 0 {
      let progress = min(1, max(0, responseAge / responseDuration))
      let envelope = smooth(responseAge / max(1, rate * 1.6)) * (1 - smooth((progress - 0.58) / 0.42))
      let frequency = responseStartHz + (responseEndHz - responseStartHz) * smooth(progress)
      let voice = (sin(responsePhase) + sin(responsePhase * 1.51) * 0.18 * responseBright + sin(responsePhase * 2.03) * 0.12 * responseBright) * envelope * responseLevel
      responsePhase = fmod(responsePhase + Double.pi * 2 * frequency / rate, Double.pi * 2)
      responseAge += 1
      if responseAge >= responseDuration { responseActive = false }
      answerLeft = voice * (1 - responsePan) * 0.64
      answerRight = voice * (1 + responsePan) * 0.64
    }
    var callLeft = 0.0
    var callRight = 0.0
    if creatureActive, creatureDuration > 0 {
      let progress = min(1, max(0, creatureAge / creatureDuration))
      let attack = smooth(creatureAge / max(1, rate * 2.4))
      let release = 1 - smooth((progress - 0.62) / 0.38)
      let bend = smooth(progress)
      let frequency = (creatureStartHz + (creatureEndHz - creatureStartHz) * bend)
        * (1 + sin(progress * Double.pi * 9) * 0.006)
      let voice = (sin(creaturePhase) + sin(creaturePhase * 2) * 0.23 + sin(creaturePhase * 3) * 0.07)
        * attack * release * creatureLevel
      creaturePhase = fmod(creaturePhase + Double.pi * 2 * frequency / rate, Double.pi * 2)
      creatureAge += 1
      if creatureAge >= creatureDuration { creatureActive = false }
      let travel = creaturePan + sin(progress * Double.pi) * 0.12 * (creaturePan < 0 ? 1 : -1)
      callLeft = voice * (1 - travel) * 0.68
      callRight = voice * (1 + travel) * 0.68
    }
    if variety <= 0 {
      return ((callLeft + answerLeft) * presence, (callRight + answerRight) * presence)
    }
    shapeGestures(callLeft, callRight)
    return ((shapedLeft + answerLeft + gestureExtraLeft) * presence, (shapedRight + answerRight + gestureExtraRight) * presence)
  }

  /// Draws this call's gesture and bends the call, its answer and what is around them to it. It only moves
  /// things the scheduler has already drawn, and takes its own randomness from the night's seed, so the
  /// whale calls at exactly the same moments at any variety.
  private func beginGesture(_ variety: Double) {
    responseLag = 0
    responseBright = 1
    if variety <= 0 { gesture.neutral(); return }
    let index = callCount
    callCount += 1
    gestureIndex = index
    gesture.draw(seed: gestureSeed, index: index, variety: variety)
    let g = gesture
    let oldDuration = creatureDuration
    creatureDuration = oldDuration * g.durationScale
    responseLag = max(0, creatureDuration - oldDuration)
    // The next call's countdown only runs while nothing is sounding, so a longer or shorter call would move
    // every later call. Take the difference off it, and the whale calls at the same moments at any variety.
    creatureCountdown -= creatureDuration - oldDuration
    creatureLevel *= g.callLevel
    switch g.pitchMode {
    case WhaleGesture.pitchRising:
      // Up from the bottom of its range instead of down from the top.
      let low = creatureEndHz
      creatureEndHz = creatureStartHz * 1.05
      creatureStartHz = low
    case WhaleGesture.pitchDeepFall:
      creatureStartHz *= 1.25
      creatureEndHz = max(38, creatureEndHz * 0.72)
    default:
      break
    }
    responseLevel *= g.answerLevel
    // Answered from close by: nearer the middle of the room, and brighter.
    responseBright = g.answerBright
    if g.answerNear { responsePan *= 0.3 }
    for slot in 0..<2 { companionActive[slot] = false }
    companionCountdown = [Double](repeating: 0, count: 2)
    func draw(_ slot: Int) -> Double { IdentityGestures.draw(seed: gestureSeed, salt: IdentityGestures.whaleSalt, index: index, slot: slot) }
    if g.companions >= 1 {
      // A second whale, farther off, on the other side, joining a moment after.
      companionCountdown[0] = rate * (1.5 + 2.0 * draw(10))
      companionDuration[0] = creatureDuration * (0.8 + 0.3 * draw(11))
      companionStartHz[0] = 62.0 + 30.0 * draw(12)
      companionEndHz[0] = 40.0 + 14.0 * draw(13)
      companionPan[0] = (creaturePan < 0 ? 1.0 : -1.0) * (0.35 + 0.35 * draw(14))
      companionLevel[0] = creatureLevel * (0.55 + 0.25 * variety) / max(g.callLevel, 0.05)
      companionFar[0] = 0.75
    }
    if g.companions >= 2 {
      // And a third, smaller, higher and farther still.
      companionCountdown[1] = rate * (4.0 + 3.0 * draw(15))
      companionDuration[1] = creatureDuration * (0.7 + 0.3 * draw(16))
      companionStartHz[1] = 110.0 + 30.0 * draw(17)
      companionEndHz[1] = 70.0 + 20.0 * draw(18)
      companionPan[1] = (draw(19) < 0.5 ? -1.0 : 1.0) * (0.5 + 0.4 * draw(20))
      companionLevel[1] = creatureLevel * 0.4 / max(g.callLevel, 0.05)
      companionFar[1] = 0.92
    }
  }

  /// One-pole low-pass coefficient for a distance: the farther, the darker.
  private func farCoefficient(_ distance: Double) -> Double { 1.0 - exp(-Double.pi * 2 * (1_200.0 - 850.0 * distance) / rate) }

  /// Adds the gestures' far-off voices, echo and room to the call: sets the shaped call and the extras.
  private func shapeGestures(_ callLeft: Double, _ callRight: Double) {
    let g = gesture
    var left = callLeft
    var right = callRight
    var extraLeft = 0.0
    var extraRight = 0.0
    var roomIn = 0.0
    if g.callFar > 0 {
      // A far call is darker, quieter, and mostly reverb.
      let coefficient = farCoefficient(g.callFar)
      callFarLeft += (left - callFarLeft) * coefficient
      callFarRight += (right - callFarRight) * coefficient
      let gain = 1.0 - 0.7 * g.callFar
      left = callFarLeft * gain * (1.0 - 0.65 * g.callFar)
      right = callFarRight * gain * (1.0 - 0.65 * g.callFar)
      roomIn += (callFarLeft + callFarRight) * 0.5 * gain * 0.6 * g.callFar
    }
    for slot in 0..<2 {
      if !companionActive[slot] && companionCountdown[slot] > 0 {
        companionCountdown[slot] -= 1
        if companionCountdown[slot] <= 0 {
          companionActive[slot] = true
          companionAge[slot] = 0
          companionPhase[slot] = IdentityGestures.draw(seed: gestureSeed, salt: IdentityGestures.whaleSalt, index: gestureIndex, slot: 21 + slot) * Double.pi * 2
        }
      }
      if !companionActive[slot] { continue }
      let duration = companionDuration[slot]
      let progress = min(1, max(0, companionAge[slot] / duration))
      let attack = smooth(companionAge[slot] / max(1, rate * 2.4))
      let release = 1.0 - smooth((progress - 0.62) / 0.38)
      let bend = smooth(progress)
      let frequency = (companionStartHz[slot] + (companionEndHz[slot] - companionStartHz[slot]) * bend)
        * (1.0 + sin(progress * Double.pi * 9.0 + Double(slot)) * 0.006)
      let phase = companionPhase[slot]
      let voice = (sin(phase) + sin(phase * 2.0) * 0.23 + sin(phase * 3.0) * 0.07) * attack * release * companionLevel[slot]
      companionPhase[slot] = fmod(phase + Double.pi * 2 * frequency / rate, Double.pi * 2)
      companionAge[slot] += 1
      if companionAge[slot] >= duration { companionActive[slot] = false }
      let coefficient = farCoefficient(companionFar[slot])
      let gain = 1.0 - 0.7 * companionFar[slot]
      companionFarLeft[slot] += (voice * (1.0 - companionPan[slot]) * 0.68 - companionFarLeft[slot]) * coefficient
      companionFarRight[slot] += (voice * (1.0 + companionPan[slot]) * 0.68 - companionFarRight[slot]) * coefficient
      extraLeft += companionFarLeft[slot] * gain * (1.0 - 0.65 * companionFar[slot])
      extraRight += companionFarRight[slot] * gain * (1.0 - 0.65 * companionFar[slot])
      roomIn += (companionFarLeft[slot] + companionFarRight[slot]) * 0.5 * gain * 0.6 * companionFar[slot]
    }
    // The call calls back to itself, ping-ponging across the water, each time a little darker.
    let echoSize = callEchoLeft.count
    let echoLength = min(echoSize - 1, max(1, Int(rate * 4.6)))
    let echoAt = (callEchoIndex - echoLength + echoSize) % echoSize
    callEchoDampLeft += (callEchoLeft[echoAt] - callEchoDampLeft) * 0.3
    callEchoDampRight += (callEchoRight[echoAt] - callEchoDampRight) * 0.3
    callEchoLeft[callEchoIndex] = left * g.echoSend + callEchoDampRight * 0.62
    callEchoRight[callEchoIndex] = right * g.echoSend + callEchoDampLeft * 0.62
    callEchoIndex = (callEchoIndex + 1) % echoSize
    extraLeft += callEchoDampLeft * 0.9
    extraRight += callEchoDampRight * 0.9
    // Far voices sit in a room of their own.
    let roomSize = farRoom.count
    let tapLeft = farRoom[(farRoomIndex - min(roomSize - 1, max(1, Int(rate * 0.29))) + roomSize) % roomSize]
    let tapRight = farRoom[(farRoomIndex - min(roomSize - 1, max(1, Int(rate * 0.47))) + roomSize) % roomSize]
    let tapLong = farRoom[(farRoomIndex - min(roomSize - 1, max(1, Int(rate * 0.71))) + roomSize) % roomSize]
    farRoom[farRoomIndex] = roomIn + (tapLeft + tapRight) * 0.28
    farRoomIndex = (farRoomIndex + 1) % roomSize
    extraLeft += tapLeft * 0.8 + tapLong * 0.4
    extraRight += tapRight * 0.8 + tapLong * 0.4
    gestureExtraLeft = extraLeft
    gestureExtraRight = extraRight
    shapedLeft = left
    shapedRight = right
  }

  private func nextBubbleTrail(_ intensity: Double, salience: WorldSalienceScheduler) -> (left: Double, right: Double) {
    if !bubbleActive {
      bubbleCountdown -= 1
      if bubbleCountdown <= 0 {
        if salience.reserve(salience: 0.18, durationSeconds: 3.2, recoverySeconds: 1.5) {
          bubbleActive = true
          bubbleAge = 0
          bubbleDuration = rate * (2.1 + unit() * 1.1)
          bubblePhase = unit() * Double.pi * 2
          bubbleBaseHz = 310 + unit() * 210
          bubbleCount = 5 + Int(unit() * 4)
          bubblePanStart = (unit() * 2 - 1) * 0.58
          bubblePanEnd = (unit() * 2 - 1) * 0.42
          bubbleLevel = (0.026 + unit() * 0.014) * (0.8 + intensity * 0.2)
          bubbleCountdown = rate * (22 + unit() * 28)
        } else {
          bubbleCountdown = rate * (2 + unit() * 2)
        }
      }
    }
    guard bubbleActive, bubbleDuration > 0 else { return (0, 0) }
    let progress = min(1, max(0, bubbleAge / bubbleDuration))
    let position = progress * Double(bubbleCount)
    let pulsePosition = position - floor(position)
    let pulseEnvelope = pow(max(0, sin(Double.pi * pulsePosition)), 5) * (1 - smooth((progress - 0.82) / 0.18))
    let frequency = bubbleBaseHz * (1 + progress * 1.15)
    let tone = (sin(bubblePhase) + sin(bubblePhase * 1.97) * 0.28) * pulseEnvelope * bubbleLevel
    bubblePhase = fmod(bubblePhase + Double.pi * 2 * frequency / rate, Double.pi * 2)
    bubbleAge += 1
    if bubbleAge >= bubbleDuration { bubbleActive = false }
    let pan = bubblePanStart + (bubblePanEnd - bubblePanStart) * smooth(progress)
    return (tone * (1 - pan) * 0.62, tone * (1 + pan) * 0.62)
  }

  private func nextCondensation(_ intensity: Double, salience: WorldSalienceScheduler) -> (left: Double, right: Double) {
    if dropAge >= dropDuration {
      dropCountdown -= 1
      if dropCountdown <= 0 {
        if salience.reserve(salience: 0.22, durationSeconds: 1.4, recoverySeconds: 1.5) {
          dropAge = 0
          dropDuration = rate * (0.16 + unit() * 0.12)
          dropPhase = 0
          dropFrequency = 480 + unit() * 700
          dropPan = (unit() * 2 - 1) * 0.6
          dropLevel = (0.018 + unit() * 0.015) * (0.75 + intensity * 0.25)
          dropCountdown = rate * (8 + unit() * 12)
        } else {
          dropCountdown = rate * (2 + unit() * 2)
        }
      }
    }
    var dryLeft = 0.0
    var dryRight = 0.0
    if dropAge < dropDuration && dropDuration > 0 {
      let progress = dropAge / dropDuration
      let attack = smooth(dropAge / max(1, rate * 0.006))
      let decay = pow(1 - progress, 3)
      let frequency = dropFrequency * (1 - progress * 0.55)
      let tone = (sin(dropPhase) + sin(dropPhase * 2.07) * 0.2) * attack * decay * dropLevel
      dropPhase = fmod(dropPhase + Double.pi * 2 * frequency / rate, Double.pi * 2)
      dropAge += 1
      dryLeft = tone * (1 - dropPan) * 0.58
      dryRight = tone * (1 + dropPan) * 0.58
    }
    let size = dropDelay.count
    let near = dropDelay[(dropDelayIndex - min(size - 1, max(1, Int(rate * 0.23))) + size) % size]
    let far = dropDelay[(dropDelayIndex - min(size - 1, max(1, Int(rate * 0.57))) + size) % size]
    dropDelay[dropDelayIndex] = (dryLeft + dryRight) * 0.5 + (near * 0.38 + far * 0.24) * 0.42
    dropDelayIndex = (dropDelayIndex + 1) % size
    return (dryLeft + near * 0.26 + far * 0.16, dryRight + near * 0.17 + far * 0.24)
  }

  func render(sampleRate: Double, intensity: Double, elapsedSeconds: Double, salience: WorldSalienceScheduler, presence: Double, density: Double, variety: Double) {
    if rate != sampleRate { reset(seed: random, sampleRate: sampleRate) }
    let tau = Double.pi * 2
    let shared = white()
    pressureNoise += (shared - pressureNoise) * (0.00055 + intensity * 0.00035)
    hydroMid += (shared - hydroMid) * (0.004 + intensity * 0.002)
    hydroLeft += (white() - hydroLeft) * 0.0028
    hydroRight += (white() - hydroRight) * 0.0028

    let pressureBreath = 0.72 + 0.28 * (0.5 - 0.5 * cos(elapsedSeconds * tau / 27))
    let pressure = (sin(pressurePhase) * 0.17 + sin(pressureUpperPhase) * 0.055 + pressureNoise * 2.05)
      * pressureBreath * (0.82 + intensity * 0.28)
    pressurePhase = fmod(pressurePhase + tau * (39 + intensity * 4) / rate, tau)
    pressureUpperPhase = fmod(pressureUpperPhase + tau * (78 + intensity * 8) / rate, tau)

    let drift = sin(elapsedSeconds * tau / 41 + sin(elapsedSeconds / 23) * 0.5) * 0.28
    let currentPass = smooth(0.5 - 0.5 * cos(elapsedSeconds * tau / 33 + 1.1))
    let currentPan = sin(elapsedSeconds * tau / 24 + 0.7) * currentPass * 0.34
    let hydroBody = (hydroMid - pressureNoise * 0.6) * (0.55 + intensity * 0.4) * (0.84 + currentPass * 0.32)
    let waterLeft = (hydroBody + hydroLeft * (0.45 + currentPass * 0.2)) * (1 - drift - currentPan)
    let waterRight = (hydroBody + hydroRight * (0.45 + currentPass * 0.2)) * (1 + drift + currentPan)

    let flex = pow(0.5 - 0.5 * cos(elapsedSeconds * tau / 53), 2)
    var glassLeft = 0.0
    var glassRight = 0.0
    for index in glassPhases.indices {
      let value = sin(glassPhases[index]) * Self.glassWeights[index] * (0.38 + flex * 0.62)
      let spread = index % 2 == 0 ? -0.3 : 0.3
      glassLeft += value * (1 - spread)
      glassRight += value * (1 + spread)
      let bend = 1 + sin(elapsedSeconds / (17 + Double(index) * 4) + Double(index)) * 0.0015
      glassPhases[index] = fmod(glassPhases[index] + tau * Self.glassFrequencies[index] * bend / rate, tau)
    }

    let creature = nextCreature(intensity, salience: salience, presence: presence, density: density, variety: variety)
    let bubbles = nextBubbleTrail(intensity, salience: salience)
    let drop = nextCondensation(intensity, salience: salience)
    let roomLeft = chamberLeft[(chamberIndex - min(chamberLeft.count - 1, max(1, Int(rate * 0.37))) + chamberLeft.count) % chamberLeft.count]
    let roomRight = chamberRight[(chamberIndex - min(chamberRight.count - 1, max(1, Int(rate * 0.61))) + chamberRight.count) % chamberRight.count]
    let resonantLeft = waterLeft + glassLeft + creature.left + bubbles.left + drop.left
    let resonantRight = waterRight + glassRight + creature.right + bubbles.right + drop.right
    chamberLeft[chamberIndex] = resonantLeft + roomRight * 0.2
    chamberRight[chamberIndex] = resonantRight + roomLeft * 0.2
    chamberIndex = (chamberIndex + 1) % chamberLeft.count
    left = pressure + resonantLeft + roomLeft * 0.13
    right = pressure + resonantRight + roomRight * 0.13
  }
}

/// The second stream of the noise bed. The engine's own noise is one stream heard identically in both ears, which
/// sounds narrow; this makes a companion with the same color, level and high cut but different noise, so the two ears
/// can hear different noise and the bed is wide. It draws only from its own random stream. The Kotlin engine mirrors this file.
final class BedSideNoise {
  static let salt: UInt64 = 0x5369646542656421
  /// The bed's high cut counts as off at or above this (as in the engine).
  static let cutOffHz = 19_990.0

  private var random: UInt64 = 1
  private var pink = [Double](repeating: 0, count: 7)
  private var brown = 0.0
  private var greyLow = 0.0
  private var lastIncoming: String?
  private var cutOne = 0.0
  private var cutTwo = 0.0

  func reset(seed: UInt64) {
    random = seed ^ BedSideNoise.salt
    if random == 0 { random = 1 }
    pink = [Double](repeating: 0, count: 7); brown = 0; greyLow = 0
    lastIncoming = nil
    cutOne = 0; cutTwo = 0
  }

  private func white() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random & 0x00ff_ffff) / Double(0x007f_ffff) - 1
  }

  private func color(_ color: String?) -> Double {
    guard let color else { return 0 }
    let white = white()
    switch color {
    case "pink":
      pink[0] = 0.99886 * pink[0] + white * 0.0555179
      pink[1] = 0.99332 * pink[1] + white * 0.0750759
      pink[2] = 0.96900 * pink[2] + white * 0.1538520
      pink[3] = 0.86650 * pink[3] + white * 0.3104856
      pink[4] = 0.55000 * pink[4] + white * 0.5329522
      pink[5] = -0.7616 * pink[5] - white * 0.0168980
      let value = pink[0] + pink[1] + pink[2] + pink[3] + pink[4] + pink[5] + pink[6] + white * 0.5362
      pink[6] = white * 0.115926
      return value * 0.11
    case "brown":
      brown = (brown + 0.02 * white) / 1.02
      return brown * 3.5
    case "grey":
      greyLow += 0.015 * (white - greyLow)
      return (white - greyLow) * 0.7
    default: return white
    }
  }

  /// One sample of the companion noise, before the bed's gain. `incoming` is the color now sounding, `outgoing` the
  /// color it is blending away from (or nil), `blend` how far that blend has gone, `cutHz` the bed's high cut.
  func next(sampleRate: Double, incoming: String?, outgoing: String?, blend: Double, cutHz: Double) -> Double {
    if incoming != lastIncoming {
      switch incoming {
      case "pink": pink = [Double](repeating: 0, count: 7)
      case "brown": brown = 0
      case "grey": greyLow = 0
      default: break
      }
      lastIncoming = incoming
    }
    let mixed: Double
    if let outgoing {
      let arriving = color(incoming)
      let leaving = color(outgoing)
      let angle = blend * Double.pi / 2
      mixed = leaving * cos(angle) + arriving * sin(angle)
    } else {
      mixed = color(incoming)
    }
    if cutHz < BedSideNoise.cutOffHz {
      let coefficient = 1 - exp(-2 * Double.pi * cutHz / sampleRate)
      cutOne += coefficient * (mixed - cutOne)
      cutTwo += coefficient * (cutOne - cutTwo)
      return cutTwo
    }
    cutOne = mixed
    cutTwo = mixed
    return mixed
  }
}

/// A slow, irregular drift for the bed, one for each ear: randomly timed surges of random size, so the two ears swell on
/// their own schedules and the weight of the bed wanders from side to side, with no cycle to hear. Depth is how far each
/// ear's level swings either side of its average (the 5th to 95th percentile), and the average level does not change.
/// It draws only from its own random streams. The Kotlin engine mirrors this file.
final class BedDrift {
  static let leftSalt: UInt64 = 0x4c65667444726966
  static let rightSalt: UInt64 = 0x5269676874447266
  static let surges = 8
  /// The raw sum of surges is scaled by this, clipped to 0..1, and centred on this mean; this turns it into a unit swing.
  static let sumScale = 1.1112
  static let sumMean = 0.4843
  static let swing = 0.7054
  /// The level is worked out this often (samples) and smoothed over this long (seconds).
  static let updateSamples: Int64 = 64
  static let smoothSeconds = 0.4

  /// The gain for each ear: 1 when the drift is off.
  private(set) var left = 1.0
  private(set) var right = 1.0

  private final class Ear {
    let salt: UInt64
    var random: UInt64 = 1
    var start = [Double](repeating: 0, count: BedDrift.surges)
    var length = [Double](repeating: 0, count: BedDrift.surges)
    var rise = [Double](repeating: 0, count: BedDrift.surges)
    var amplitude = [Double](repeating: 0, count: BedDrift.surges)
    var count = 0
    var nextAt = 0.0
    var started = false
    var decibels = 0.0

    init(salt: UInt64) { self.salt = salt }

    func reset(seed: UInt64) {
      random = seed ^ salt
      if random == 0 { random = 1 }
      count = 0; nextAt = 0; started = false; decibels = 0
    }

    func unit() -> Double {
      random ^= random << 13; random ^= random >> 7; random ^= random << 17
      return Double(random >> 11) / 9007199254740992.0
    }

    /// Adds a surge beginning at `at` and returns when the next one should begin.
    func surge(at: Double, seconds: Double) -> Double {
      let duration = seconds * (0.7 + 0.8 * unit())
      let size = 0.45 + 0.55 * unit()
      let ramp = duration * (0.35 + 0.15 * unit())
      let gap = duration * (0.45 + 0.45 * unit())
      if count == BedDrift.surges {
        // The oldest surge has all but ended; make room.
        for i in 1..<BedDrift.surges { start[i - 1] = start[i]; length[i - 1] = length[i]; rise[i - 1] = rise[i]; amplitude[i - 1] = amplitude[i] }
        count -= 1
      }
      start[count] = at; length[count] = duration; rise[count] = ramp; amplitude[count] = size
      count += 1
      return at + gap
    }

    /// The drift, in dB, at `time`, for a depth in dB and a typical surge length in seconds.
    func update(time: Double, depthDb: Double, seconds: Double) -> Double {
      if !started {
        // Begin already in motion, as if the surges had been going on before.
        var t = -seconds
        while t < 0 { t = surge(at: t, seconds: seconds) }
        nextAt = t
        started = true
      }
      while time >= nextAt { nextAt = surge(at: nextAt, seconds: seconds) }
      var sum = 0.0
      var i = 0
      while i < count {
        let age = time - start[i]
        if age >= length[i] {
          if i + 1 < count { for j in (i + 1)..<count { start[j - 1] = start[j]; length[j - 1] = length[j]; rise[j - 1] = rise[j]; amplitude[j - 1] = amplitude[j] } }
          count -= 1
          continue
        }
        if age > 0 {
          let shape = age < rise[i] ? 0.5 - 0.5 * cos(Double.pi * age / rise[i]) : 0.5 + 0.5 * cos(Double.pi * (age - rise[i]) / (length[i] - rise[i]))
          sum += amplitude[i] * shape
        }
        i += 1
      }
      return depthDb * 2.0 * (Swift.max(0, Swift.min(1, sum / BedDrift.sumScale)) - BedDrift.sumMean) / BedDrift.swing
    }
  }

  private let leftEar = Ear(salt: BedDrift.leftSalt)
  private let rightEar = Ear(salt: BedDrift.rightSalt)
  private var sample: Int64 = 0

  func reset(seed: UInt64) {
    leftEar.reset(seed: seed); rightEar.reset(seed: seed)
    left = 1; right = 1
    sample = 0
  }

  /// Advances one sample; `depthDb` 0 keeps both gains at 1.
  func render(sampleRate: Double, depthDb: Double, seconds: Double) {
    if depthDb <= 0 {
      left = 1; right = 1
      sample += 1
      return
    }
    if sample % BedDrift.updateSamples == 0 {
      let time = Double(sample) / sampleRate
      let smoothing = 1 - exp(-Double(BedDrift.updateSamples) / (BedDrift.smoothSeconds * sampleRate))
      leftEar.decibels += smoothing * (leftEar.update(time: time, depthDb: depthDb, seconds: seconds) - leftEar.decibels)
      rightEar.decibels += smoothing * (rightEar.update(time: time, depthDb: depthDb, seconds: seconds) - rightEar.decibels)
      left = pow(10.0, leftEar.decibels / 20.0)
      right = pow(10.0, rightEar.decibels / 20.0)
    }
    sample += 1
  }
}

/// A slow breathing in the level of the binaural layer, so it sits in a world and moves with it rather than holding
/// still. The level rises over each inhale and eases back over each exhale (a raised cosine each way), between the
/// layer's own level (the top of the breath) and `render`'s depth in dB below it. Each breath is a little different
/// from the last, by up to the given variation, drawn from a stream of its own, so it never becomes a metronome.
/// A depth of 0 leaves the gain at exactly 1. The Kotlin engine mirrors this file.
final class BinauralBreath {
  static let salt: UInt64 = 0x427265617468
  /// The level is worked out this often, in samples; it moves far too slowly for this to be heard.
  static let updateSamples: Int64 = 32

  /// The gain to apply to the binaural layer this sample: 1 at the top of a breath.
  private(set) var gain = 1.0

  private var random: UInt64 = 1
  private var inhaling = true
  private var age: Int64 = 0
  private var length: Int64 = 0
  private var sample: Int64 = 0

  func reset(seed: UInt64) {
    random = seed ^ BinauralBreath.salt
    if random == 0 { random = 1 }
    inhaling = true; age = 0; length = 0; sample = 0
    gain = 1
  }

  private func unit() -> Double {
    random ^= random << 13; random ^= random >> 7; random ^= random << 17
    return Double(random >> 11) / 9007199254740992.0
  }

  private func breathLength(sampleRate: Double, seconds: Double, variation: Double) -> Int64 {
    Swift.max(1, Int64(seconds * (1.0 + variation * (unit() * 2.0 - 1.0)) * sampleRate))
  }

  /// Advances one sample.
  func render(sampleRate: Double, depthDb: Double, inhaleSeconds: Double, exhaleSeconds: Double, variation: Double) {
    if depthDb <= 0 {
      gain = 1
      return
    }
    if length == 0 { length = breathLength(sampleRate: sampleRate, seconds: inhaleSeconds, variation: variation) }
    if sample % BinauralBreath.updateSamples == 0 {
      let u = Double(age) / Double(length)
      let shape = inhaling ? 0.5 - 0.5 * cos(Double.pi * u) : 0.5 + 0.5 * cos(Double.pi * u)
      gain = pow(10.0, -depthDb * (1.0 - shape) / 20.0)
    }
    age += 1
    if age >= length {
      age = 0
      inhaling = !inhaling
      length = breathLength(sampleRate: sampleRate, seconds: inhaling ? inhaleSeconds : exhaleSeconds, variation: variation)
    }
    sample += 1
  }
}

/// The binaural layer as a stack of pairs. Every world but Mirror plays one pair; Mirror plays three at 1, 1.25 and 1.5
/// times the carrier (4:5:6), all with the same beat, and steps from one such stack to a second, higher one at its
/// arrival. `render` takes the single pair the engine already computed (its left and right sine, the speaker carrier and
/// the speaker pulse) and returns the stacked sound, so with the stack and the arrival both at 0 it returns those values
/// untouched and every other world sounds exactly as before.
///
/// Level: the stack is scaled by 1 / sqrt(1 + 2 w^2), so its power equals that of the single pair and changing the stack
/// changes the colour of the layer and not its loudness. The two stacks crossfade linearly.
///
/// Speaker: with no headphones the engine plays one carrier pulsed at the beat; the stack pulses every carrier of the
/// stack the same way, and the second stack pulses at its own beat. The Kotlin engine mirrors this file.
final class BinauralStack {
  /// The upper two carriers of a stack, as multiples of its first.
  static let ratioSecond = 1.25
  static let ratioThird = 1.5
  /// How fast the stack amount and the crossfade may move however they are set, so an abrupt patch cannot click.
  static let slewSeconds = 1.0
  static let activeFloor = 0.0001
  static let pulseFloor = 0.12
  static let pulseDepth = 0.88

  /// The stacked layer for this sample, before the layer's level: the two ears, and the speaker.
  private(set) var left = 0.0
  private(set) var right = 0.0
  private(set) var speaker = 0.0

  // First stack: upper pairs (left, right) for 1.25 and 1.5 = 0..3. Second stack: three pairs = 4..9.
  // Speaker carriers: first stack's upper two = 10, 11; second stack's three = 12..14; the second stack's pulse = 15.
  private var phases = [Double](repeating: 0, count: 16)
  private var amount = 0.0
  private var mix = 0.0

  func reset() {
    for index in phases.indices { phases[index] = 0 }
    amount = 0
    mix = 0
    left = 0
    right = 0
    speaker = 0
  }

  private func clampValue(_ value: Double, _ low: Double, _ high: Double) -> Double {
    Swift.min(high, Swift.max(low, value))
  }

  /// - stack: 0 = the single pair; 1 = three pairs.
  /// - arrivalMix: 0 = only the first stack, 1 = only the second.
  /// - arrivalCarrierHz: the second stack's carrier; 0 = there is no second stack.
  /// - arrivalDeltaHz: the second stack's beat; 0 = the same beat as the first.
  /// - mainLeft, mainRight: the single pair's left and right sine; mainSpeaker its speaker carrier; pulse its speaker pulse.
  func render(
    sampleRate: Double, stack: Double, arrivalMix: Double, arrivalCarrierHz: Double, arrivalDeltaHz: Double,
    carrierHz: Double, deltaHz: Double, mainLeft: Double, mainRight: Double, mainSpeaker: Double, pulse: Double
  ) {
    let step = 1.0 / (sampleRate * Self.slewSeconds)
    amount += clampValue(stack - amount, -step, step)
    mix += clampValue((arrivalCarrierHz > 0 ? arrivalMix : 0) - mix, -step, step)
    if amount <= Self.activeFloor && mix <= Self.activeFloor {
      left = mainLeft
      right = mainRight
      speaker = mainSpeaker * pulse
      return
    }
    let w = amount
    let norm = 1.0 / (1.0 + 2.0 * w * w).squareRoot()
    let ampA = norm * (1.0 - mix)
    let ampB = norm * mix
    let pulseB = Self.pulseFloor + Self.pulseDepth * (0.5 - 0.5 * cos(phases[15]))
    left = ampA * (mainLeft + w * (sin(phases[0]) + sin(phases[2]))) +
      ampB * (sin(phases[4]) + w * (sin(phases[6]) + sin(phases[8])))
    right = ampA * (mainRight + w * (sin(phases[1]) + sin(phases[3]))) +
      ampB * (sin(phases[5]) + w * (sin(phases[7]) + sin(phases[9])))
    speaker = ampA * pulse * (mainSpeaker + w * (sin(phases[10]) + sin(phases[11]))) +
      ampB * pulseB * (sin(phases[12]) + w * (sin(phases[13]) + sin(phases[14])))

    let arrivalCarrier = arrivalCarrierHz > 0 ? arrivalCarrierHz : carrierHz
    let arrivalDelta = arrivalDeltaHz > 0 ? arrivalDeltaHz : deltaHz
    advancePair(0, carrierHz * Self.ratioSecond, deltaHz, sampleRate)
    advancePair(2, carrierHz * Self.ratioThird, deltaHz, sampleRate)
    advance(10, carrierHz * Self.ratioSecond, sampleRate)
    advance(11, carrierHz * Self.ratioThird, sampleRate)
    advancePair(4, arrivalCarrier, arrivalDelta, sampleRate)
    advancePair(6, arrivalCarrier * Self.ratioSecond, arrivalDelta, sampleRate)
    advancePair(8, arrivalCarrier * Self.ratioThird, arrivalDelta, sampleRate)
    advance(12, arrivalCarrier, sampleRate)
    advance(13, arrivalCarrier * Self.ratioSecond, sampleRate)
    advance(14, arrivalCarrier * Self.ratioThird, sampleRate)
    advance(15, arrivalDelta, sampleRate)
  }

  private func advance(_ index: Int, _ hz: Double, _ sampleRate: Double) {
    let tau = Double.pi * 2
    phases[index] = fmod(phases[index] + tau * hz / sampleRate, tau)
  }

  /// One carrier of a stack as a pair: the left ear a half beat under it, the right a half beat over.
  private func advancePair(_ index: Int, _ carrier: Double, _ delta: Double, _ sampleRate: Double) {
    advance(index, Swift.max(20, carrier - delta / 2), sampleRate)
    advance(index + 1, Swift.min(2_000, carrier + delta / 2), sampleRate)
  }
}


/// The bright layer of the Mirror world: slow bowed-glass swells in just ratios at 440 and 880 Hz, and the arrival's
/// chord and air. See MirrorGlass.kt, which this mirrors; at 0 for all four levels it does no work and returns 0.
final class MirrorGlass {
  static let glassLowHz = 440.0
  static let glassHighHz = 880.0
  static let ratios: [Double] = [1.0, 1.25, 1.5, 2.0, 2.5]
  static let glassLowGain = 0.038
  static let glassHighGain = 0.057
  static let slots = 4
  static let noteMinSeconds = 9.5
  static let noteSpreadSeconds = 2.5
  static let spacingMinSeconds = 6.0
  static let spacingSpreadSeconds = 2.0
  static let firstNoteSeconds = 0.4
  static let attackSeconds = 3.2
  static let decayPerSecond = 0.42
  static let releaseSeconds = 1.0
  static let secondPartial = 0.28
  static let thirdPartial = 0.10
  static let thirdPartialRatio = 3.01
  static let shimmerHz = 0.23
  static let shimmerDepth = 0.05
  static let maxPan = 0.7
  /// How much of each part goes to the room as well as straight to the ears.
  static let noteSend = 0.8
  static let chordSend = 0.8
  static let airSend = 0.3
  static let pingSlots = 4
  static let pingGain = 0.032
  /// The one rule of attacks: only the short undertone ding may begin quickly. Every other tone (the bowed notes, the long
  /// rings, and the arrival swell, whose levels the journey ramps) has a long lead in and a long fall, so nothing in the
  /// Mirror is ever struck.
  static let softAttackSeconds = 0.008
  static let pingLongAttackSeconds = 2.0
  static let pingFirstDecay = 2.2
  static let pingLongDecay = 0.55
  static let pingSecondPartial = 0.15
  static let pingThirdPartial = 0.06
  static let pingFirstSeconds = 5.0
  static let pingSpacingMinSeconds = 7.0
  static let pingSpacingSpreadSeconds = 9.0
  static let pingMaxPan = 0.5
  /// A long ring takes one of the first three just ratios of the glass family sounding (the top two are too high to sit in the world).
  static let pingRatioCount = 3
  /// A long ring waits until every bowed note has faded below this (0 to 1), so only one is ever in view.
  static let inViewLevel = 0.35
  /// After a ring the next bowed note is held back at least this long, so the ring has the room to itself.
  static let ringHoldSeconds = 4.5
  /// The short "ding" undertone: its own schedule, chance, pitch (two octaves under the low glass), level and place.
  static let softChance = 0.10
  static let softFirstSeconds = 8.0
  static let softSpacingMinSeconds = 5.0
  static let softSpacingSpreadSeconds = 4.0
  static let softBaseHz = 110.0
  static let softGainScale = 0.35
  static let softDry = 0.25
  static let softMaxPan = 0.8
  static let pingDry = 0.6
  static let pingSend = 1.0
  static let pingFloor = 0.0001
  static let liftEvery = 3
  static let liftRatio = 1.5
  static let chordHz: [Double] = [880.0, 1100.0, 1320.0, 1760.0, 2200.0]
  static let chordWeights: [Double] = [1.0, 0.8, 0.7, 0.35, 0.22]
  static let chordDetuneHz = 0.3
  static let chordSecondHarmonic = 0.2
  static let chordGain = 0.016 * 0.45 * 0.6
  static let airHighPassHz = 2_200.0
  static let airLowPassHz = 7_500.0
  static let airGain = 0.034 * 1.5 * 0.55
  static let airNorm = 3.312
  static let slewPerSecond = 4.0
  static let activeFloor = 0.0001
  // Space: the night's wider, deeper placement (see MirrorGlass.kt). Off at 0, and it draws nothing from the world's own stream.
  static let halfPower = 0.70710678118
  static let spacePanLow = 0.6
  static let spacePanHigh = 0.92
  static let spaceDriftPan = 0.28
  static let spaceDriftMinSeconds = 22.0
  static let spaceDriftSpreadSeconds = 23.0
  static let spaceDetuneCents = 0.7
  static let spaceWidth = 0.32
  static let spaceFarDry = 0.5
  static let spaceSendFar = 0.55
  static let spaceSendNear = 0.25
  static let spaceNearLowPassHz = 7_000.0
  static let spaceFarLowPassHz = 2_200.0
  static let spacePingPan = 0.9
  static let spacePingDriftPan = 0.25

  private(set) var left = 0.0
  private(set) var right = 0.0
  /// What goes to the room as well.
  private(set) var sendLeft = 0.0
  private(set) var sendRight = 0.0

  private var rng: UInt64 = 1
  private var spaceRng: UInt64 = 1
  private let tau = Double.pi * 2
  private var levelSpace = 0.0
  /// How much of the space is in use now, slewed: the room follows it.
  var spaceNow: Double { levelSpace }
  private var levelLow = 0.0
  private var levelHigh = 0.0
  private var levelChord = 0.0
  private var levelAir = 0.0

  private var noteActive = [Bool](repeating: false, count: MirrorGlass.slots * 2)
  private var noteHz = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteAge = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteDuration = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteEnvelope = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var notePanLeft = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var notePanRight = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var notePhase1 = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var notePhase2 = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var notePhase3 = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteSpace = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteDist = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var notePan = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteDriftPhase = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteDriftInc = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteRatioA = [Double](repeating: 1, count: MirrorGlass.slots * 2)
  private var noteRatioB = [Double](repeating: 1, count: MirrorGlass.slots * 2)
  private var notePhaseB1 = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var notePhaseB2 = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var notePhaseB3 = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteLpA = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteLpB = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteLpCoef = [Double](repeating: 0, count: MirrorGlass.slots * 2)
  private var noteCountdown: [Double] = [MirrorGlass.firstNoteSeconds, MirrorGlass.firstNoteSeconds]
  private var noteCounter: [Int] = [0, 0]
  private var shimmerPhase = 0.0
  private var sampleRateForPings = 48_000.0

  private var pingActive = [Bool](repeating: false, count: MirrorGlass.pingSlots)
  private var pingHz = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingAge = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingEnvelope = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingAttack = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingDecayStep = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingPanLeft = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingPanRight = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingPhase1 = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingPhase2 = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingPhase3 = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingSpace = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingDist = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingPanPlace = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingDriftPhase = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingDriftInc = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  /// How many dings have sounded since the last reset: for tests.
  private(set) var pingCount = 0
  private var pingCountdown = MirrorGlass.pingFirstSeconds
  private var pingGainScale = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var pingDryLevel = [Double](repeating: 0, count: MirrorGlass.pingSlots)
  private var softCountdown = MirrorGlass.softFirstSeconds
  /// How many short undertone dings have sounded since the last reset: for tests.
  private(set) var softCount = 0

  private var chordPhaseLeft = [Double](repeating: 0, count: 5)
  private var chordPhaseRight = [Double](repeating: 0, count: 5)

  private var pinkLeft = [Double](repeating: 0, count: 3)
  private var pinkRight = [Double](repeating: 0, count: 3)
  private var airHighLeft = [Double](repeating: 0, count: 2)
  private var airHighRight = [Double](repeating: 0, count: 2)
  private var airLowLeft = [Double](repeating: 0, count: 2)
  private var airLowRight = [Double](repeating: 0, count: 2)

  func reset(seed: UInt64) {
    rng = seed == 0 ? 0x2545F4914F6CDD1D : seed ^ 0x2545F4914F6CDD1D
    spaceRng = seed == 0 ? 0x1D8E4E27C47D124F : seed ^ 0x1D8E4E27C47D124F
    levelSpace = 0
    for index in 0..<noteSpace.count { noteSpace[index] = 0 }
    for index in 0..<pingSpace.count { pingSpace[index] = 0 }
    levelLow = 0; levelHigh = 0; levelChord = 0; levelAir = 0
    for index in 0..<noteActive.count { noteActive[index] = false; noteAge[index] = 0; noteEnvelope[index] = 0 }
    noteCountdown = [Self.firstNoteSeconds, Self.firstNoteSeconds]
    noteCounter = [0, 0]
    shimmerPhase = 0
    for index in 0..<Self.pingSlots { pingActive[index] = false; pingAge[index] = 0; pingEnvelope[index] = 0 }
    pingCountdown = Self.pingFirstSeconds
    softCountdown = Self.softFirstSeconds
    pingCount = 0
    softCount = 0
    for index in 0..<5 {
      chordPhaseLeft[index] = nextUnit() * tau
      chordPhaseRight[index] = nextUnit() * tau
    }
    for index in 0..<3 { pinkLeft[index] = 0; pinkRight[index] = 0 }
    for index in 0..<2 { airHighLeft[index] = 0; airHighRight[index] = 0; airLowLeft[index] = 0; airLowRight[index] = 0 }
    left = 0; right = 0; sendLeft = 0; sendRight = 0
  }

  /// A uniform number from 0 up to 1, from the xorshift stream of the night.
  private func nextUnit() -> Double {
    rng ^= rng << 13
    rng ^= rng >> 7
    rng ^= rng << 17
    return Double(rng >> 11) / 9007199254740992.0
  }

  private func nextSpaceUnit() -> Double {
    spaceRng ^= spaceRng << 13
    spaceRng ^= spaceRng >> 7
    spaceRng ^= spaceRng << 17
    return Double(spaceRng >> 11) / 9007199254740992.0
  }

  private func slew(_ current: Double, _ target: Double, _ step: Double) -> Double {
    current + Swift.min(step, Swift.max(-step, target - current))
  }

  func render(sampleRate: Double, glassLow: Double, glassHigh: Double, chord: Double, air: Double, breath: Double, space: Double = 0) {
    sampleRateForPings = sampleRate
    let step = Self.slewPerSecond / sampleRate
    levelLow = slew(levelLow, glassLow, step)
    levelHigh = slew(levelHigh, glassHigh, step)
    levelChord = slew(levelChord, chord, step)
    levelAir = slew(levelAir, air, step)
    levelSpace = slew(levelSpace, space, step)
    var outLeft = 0.0
    var outRight = 0.0
    var wetLeft = 0.0
    var wetRight = 0.0
    let dt = 1.0 / sampleRate
    let decayStep = exp(-Self.decayPerSecond * dt)

    if levelLow > Self.activeFloor || levelHigh > Self.activeFloor || hasActiveNotes() || hasActivePings() {
      shimmerPhase = fmod(shimmerPhase + tau * Self.shimmerHz * dt, tau)
      let shimmer = 1.0 + Self.shimmerDepth * sin(shimmerPhase)
      for family in 0...1 {
        let level = family == 0 ? levelLow : levelHigh
        if level > Self.activeFloor {
          noteCountdown[family] -= dt
          if noteCountdown[family] <= 0 {
            startNote(family)
            noteCountdown[family] = Self.spacingMinSeconds + nextUnit() * Self.spacingSpreadSeconds
          }
        } else if !familyHasActiveNotes(family) {
          noteCountdown[family] = Self.firstNoteSeconds
        }
        let gain = (family == 0 ? Self.glassLowGain : Self.glassHighGain) * level * breath * shimmer
        for slot in (family * Self.slots)..<((family + 1) * Self.slots) {
          if !noteActive[slot] { continue }
          let age = noteAge[slot]
          let remaining = noteDuration[slot] - age
          if remaining <= 0 { noteActive[slot] = false; continue }
          noteEnvelope[slot] = age < Self.attackSeconds ? age / Self.attackSeconds : noteEnvelope[slot] * decayStep
          let fade = remaining < Self.releaseSeconds ? remaining / Self.releaseSeconds : 1.0
          let space = noteSpace[slot]
          if space <= 0 {
            let value = (sin(notePhase1[slot]) + Self.secondPartial * sin(notePhase2[slot] + 1.0) + Self.thirdPartial * sin(notePhase3[slot])) * noteEnvelope[slot] * fade * gain
            outLeft += value * notePanLeft[slot]
            outRight += value * notePanRight[slot]
            wetLeft += value * notePanLeft[slot] * Self.noteSend
            wetRight += value * notePanRight[slot] * Self.noteSend
            let w = tau * noteHz[slot] * dt
            notePhase1[slot] = fmod(notePhase1[slot] + w, tau)
            notePhase2[slot] = fmod(notePhase2[slot] + 2.0 * w, tau)
            notePhase3[slot] = fmod(notePhase3[slot] + Self.thirdPartialRatio * w, tau)
          } else {
            let level = noteEnvelope[slot] * fade * gain * Self.halfPower
            let copyA = (sin(notePhase1[slot]) + Self.secondPartial * sin(notePhase2[slot] + 1.0) + Self.thirdPartial * sin(notePhase3[slot])) * level
            let copyB = (sin(notePhaseB1[slot]) + Self.secondPartial * sin(notePhaseB2[slot] + 1.0) + Self.thirdPartial * sin(notePhaseB3[slot])) * level
            noteLpA[slot] += noteLpCoef[slot] * (copyA - noteLpA[slot])
            noteLpB[slot] += noteLpCoef[slot] * (copyB - noteLpB[slot])
            let limit = family == 0 ? Self.spacePanLow : Self.spacePanHigh
            let place = Swift.min(limit, Swift.max(-limit, notePan[slot] + Self.spaceDriftPan * space * sin(noteDriftPhase[slot])))
            let spread = Self.spaceWidth * space
            let angleA = (Swift.max(-1.0, place - spread) + 1.0) * Double.pi / 4.0
            let angleB = (Swift.min(1.0, place + spread) + 1.0) * Double.pi / 4.0
            let dry = 1.0 - Self.spaceFarDry * space * noteDist[slot]
            let send = Self.noteSend * (1.0 + space * (Self.spaceSendFar * noteDist[slot] - Self.spaceSendNear))
            let heardLeft = noteLpA[slot] * cos(angleA) + noteLpB[slot] * cos(angleB)
            let heardRight = noteLpA[slot] * sin(angleA) + noteLpB[slot] * sin(angleB)
            outLeft += heardLeft * dry
            outRight += heardRight * dry
            wetLeft += heardLeft * send
            wetRight += heardRight * send
            let w = tau * noteHz[slot] * dt
            let wA = w * noteRatioA[slot]
            let wB = w * noteRatioB[slot]
            notePhase1[slot] = fmod(notePhase1[slot] + wA, tau)
            notePhase2[slot] = fmod(notePhase2[slot] + 2.0 * wA, tau)
            notePhase3[slot] = fmod(notePhase3[slot] + Self.thirdPartialRatio * wA, tau)
            notePhaseB1[slot] = fmod(notePhaseB1[slot] + wB, tau)
            notePhaseB2[slot] = fmod(notePhaseB2[slot] + 2.0 * wB, tau)
            notePhaseB3[slot] = fmod(notePhaseB3[slot] + Self.thirdPartialRatio * wB, tau)
            noteDriftPhase[slot] = fmod(noteDriftPhase[slot] + noteDriftInc[slot], tau)
          }
          noteAge[slot] = age + dt
        }
      }
      let pingLevel = Swift.max(levelLow, levelHigh)
      if pingLevel > Self.activeFloor {
        pingCountdown -= dt
        if pingCountdown <= 0 && !noteInView() {
          startPingEvent()
          pingCountdown = Self.pingSpacingMinSeconds + nextUnit() * Self.pingSpacingSpreadSeconds
          for family in 0...1 { noteCountdown[family] = Swift.max(noteCountdown[family], Self.ringHoldSeconds) }
        }
        softCountdown -= dt
        if softCountdown <= 0 {
          softCountdown = Self.softSpacingMinSeconds + nextUnit() * Self.softSpacingSpreadSeconds
          if nextUnit() < Self.softChance { startSoftPing() }
        }
      } else if !hasActivePings() {
        pingCountdown = Self.pingFirstSeconds
        softCountdown = Self.softFirstSeconds
      }
      for slot in 0..<Self.pingSlots {
        if !pingActive[slot] { continue }
        let age = pingAge[slot]
        let attack = pingAttack[slot]
        pingEnvelope[slot] = age < attack ? 0.5 - 0.5 * cos(Double.pi * age / attack) : pingEnvelope[slot] * pingDecayStep[slot]
        if age >= attack && pingEnvelope[slot] < Self.pingFloor { pingActive[slot] = false; continue }
        let value = (sin(pingPhase1[slot]) + Self.pingSecondPartial * sin(pingPhase2[slot]) + Self.pingThirdPartial * sin(pingPhase3[slot])) * pingEnvelope[slot] * Self.pingGain * pingGainScale[slot] * pingLevel
        let pingSpaceLevel = pingSpace[slot]
        if pingSpaceLevel <= 0 {
          outLeft += value * pingPanLeft[slot] * pingDryLevel[slot]
          outRight += value * pingPanRight[slot] * pingDryLevel[slot]
          wetLeft += value * pingPanLeft[slot] * Self.pingSend
          wetRight += value * pingPanRight[slot] * Self.pingSend
        } else {
          let place = Swift.min(0.95, Swift.max(-0.95, pingPanPlace[slot] + Self.spacePingDriftPan * pingSpaceLevel * sin(pingDriftPhase[slot])))
          let angle = (place + 1.0) * Double.pi / 4.0
          let dry = pingDryLevel[slot] * (1.0 - Self.spaceFarDry * pingSpaceLevel * pingDist[slot])
          let send = Self.pingSend * (1.0 + pingSpaceLevel * (Self.spaceSendFar * pingDist[slot] - Self.spaceSendNear))
          outLeft += value * cos(angle) * dry
          outRight += value * sin(angle) * dry
          wetLeft += value * cos(angle) * send
          wetRight += value * sin(angle) * send
          pingDriftPhase[slot] = fmod(pingDriftPhase[slot] + pingDriftInc[slot], tau)
        }
        let w = tau * pingHz[slot] * dt
        pingPhase1[slot] = fmod(pingPhase1[slot] + w, tau)
        pingPhase2[slot] = fmod(pingPhase2[slot] + 2.0 * w, tau)
        pingPhase3[slot] = fmod(pingPhase3[slot] + 3.0 * w, tau)
        pingAge[slot] = age + dt
      }
    }

    if levelChord > Self.activeFloor {
      var chordLeft = 0.0
      var chordRight = 0.0
      for index in 0..<5 {
        let weight = Self.chordWeights[index]
        let pl = chordPhaseLeft[index]
        let pr = chordPhaseRight[index]
        chordLeft += weight * (sin(pl) + Self.chordSecondHarmonic * sin(2.0 * pl))
        chordRight += weight * (sin(pr) + Self.chordSecondHarmonic * sin(2.0 * pr))
        chordPhaseLeft[index] = fmod(pl + tau * (Self.chordHz[index] - Self.chordDetuneHz) * dt, tau)
        chordPhaseRight[index] = fmod(pr + tau * (Self.chordHz[index] + Self.chordDetuneHz) * dt, tau)
      }
      outLeft += chordLeft * Self.chordGain * levelChord
      outRight += chordRight * Self.chordGain * levelChord
      wetLeft += chordLeft * Self.chordGain * levelChord * Self.chordSend
      wetRight += chordRight * Self.chordGain * levelChord * Self.chordSend
    }

    if levelAir > Self.activeFloor {
      let highCoefficient = tau * Self.airHighPassHz / (sampleRate + tau * Self.airHighPassHz)
      let lowCoefficient = tau * Self.airLowPassHz / (sampleRate + tau * Self.airLowPassHz)
      let airLeft = airSample(&pinkLeft, &airHighLeft, &airLowLeft, highCoefficient, lowCoefficient) * Self.airGain * Self.airNorm * levelAir
      let airRight = airSample(&pinkRight, &airHighRight, &airLowRight, highCoefficient, lowCoefficient) * Self.airGain * Self.airNorm * levelAir
      outLeft += airLeft
      outRight += airRight
      wetLeft += airLeft * Self.airSend
      wetRight += airRight * Self.airSend
    }

    left = outLeft
    right = outRight
    sendLeft = wetLeft
    sendRight = wetRight
  }

  private func airSample(_ pink: inout [Double], _ high: inout [Double], _ low: inout [Double], _ highCoefficient: Double, _ lowCoefficient: Double) -> Double {
    let white = nextUnit() * 2.0 - 1.0
    pink[0] = 0.99765 * pink[0] + white * 0.0990460
    pink[1] = 0.96300 * pink[1] + white * 0.2965164
    pink[2] = 0.57000 * pink[2] + white * 1.0526913
    var x = pink[0] + pink[1] + pink[2] + white * 0.1848
    for stage in 0...1 {
      high[stage] += highCoefficient * (x - high[stage])
      x -= high[stage]
    }
    for stage in 0...1 {
      low[stage] += lowCoefficient * (x - low[stage])
      x = low[stage]
    }
    return x
  }

  private func hasActiveNotes() -> Bool {
    for slot in 0..<noteActive.count where noteActive[slot] { return true }
    return false
  }

  /// True while a bowed note is loud enough to be heard as the note in view.
  func noteInView() -> Bool {
    for slot in 0..<noteActive.count where noteActive[slot] {
      let remaining = noteDuration[slot] - noteAge[slot]
      let fade = remaining < Self.releaseSeconds ? Swift.max(0.0, remaining / Self.releaseSeconds) : 1.0
      let envelope = noteAge[slot] < Self.attackSeconds ? noteAge[slot] / Self.attackSeconds : noteEnvelope[slot]
      if envelope * fade > Self.inViewLevel { return true }
    }
    return false
  }

  private func hasActivePings() -> Bool {
    for slot in 0..<Self.pingSlots where pingActive[slot] { return true }
    return false
  }

  /// One event: a long "dinggg" on a low pitch of whichever glass family is louder, so it never leaps above the glass around it.
  private func startPingEvent() {
    let base = levelLow >= levelHigh ? Self.glassLowHz : Self.glassHighHz
    let hz = base * Self.ratios[Swift.min(Self.pingRatioCount - 1, Int(nextUnit() * Double(Self.pingRatioCount)))]
    startPing(hz, Self.pingLongDecay, (nextUnit() * 2.0 - 1.0) * Self.pingMaxPan, 1.0, Self.pingDry, Self.pingLongAttackSeconds)
  }

  /// The undertone: a short, quiet "ding" two octaves under the low glass, almost wholly in the room.
  private func startSoftPing() {
    let hz = Self.softBaseHz * Self.ratios[Swift.min(Self.ratios.count - 1, Int(nextUnit() * Double(Self.ratios.count)))]
    if startPing(hz, Self.pingFirstDecay, (nextUnit() * 2.0 - 1.0) * Self.softMaxPan, Self.softGainScale, Self.softDry, Self.softAttackSeconds) { softCount += 1 }
  }

  @discardableResult
  private func startPing(_ hz: Double, _ decayPerSecond: Double, _ pan: Double, _ gainScale: Double, _ dry: Double, _ attackSeconds: Double) -> Bool {
    var chosen = -1
    for slot in 0..<Self.pingSlots where !pingActive[slot] { chosen = slot; break }
    if chosen < 0 { return false }
    pingGainScale[chosen] = gainScale
    pingAttack[chosen] = attackSeconds
    pingDryLevel[chosen] = dry
    let angle = (pan + 1.0) * Double.pi / 4.0
    pingHz[chosen] = hz
    pingDecayStep[chosen] = exp(-decayPerSecond / sampleRateForPings)
    pingPanLeft[chosen] = cos(angle)
    pingPanRight[chosen] = sin(angle)
    let space = levelSpace
    if space > Self.activeFloor {
      pingSpace[chosen] = space
      pingDist[chosen] = nextSpaceUnit()
      pingPanPlace[chosen] = (nextSpaceUnit() * 2.0 - 1.0) * Self.spacePingPan * 0.8
      pingDriftPhase[chosen] = nextSpaceUnit() * tau
      pingDriftInc[chosen] = tau / (Self.spaceDriftMinSeconds + Self.spaceDriftSpreadSeconds * nextSpaceUnit()) / sampleRateForPings
    } else {
      pingSpace[chosen] = 0
    }
    pingAge[chosen] = 0
    pingEnvelope[chosen] = 0
    pingPhase1[chosen] = 0
    pingPhase2[chosen] = 0
    pingPhase3[chosen] = 0
    pingActive[chosen] = true
    pingCount += 1
    return true
  }

  private func familyHasActiveNotes(_ family: Int) -> Bool {
    for slot in (family * Self.slots)..<((family + 1) * Self.slots) where noteActive[slot] { return true }
    return false
  }

  private func startNote(_ family: Int) {
    var chosen = -1
    for slot in (family * Self.slots)..<((family + 1) * Self.slots) where !noteActive[slot] { chosen = slot; break }
    if chosen < 0 { return }
    let count = noteCounter[family]
    noteCounter[family] += 1
    let base = family == 0 ? Self.glassLowHz : Self.glassHighHz
    noteHz[chosen] = base * Self.ratios[count % Self.ratios.count] * (count % Self.liftEvery == Self.liftEvery - 1 ? Self.liftRatio : 1.0)
    noteDuration[chosen] = Self.noteMinSeconds + nextUnit() * Self.noteSpreadSeconds
    let pan = (nextUnit() * 2.0 - 1.0) * Self.maxPan
    let angle = (pan + 1.0) * Double.pi / 4.0
    notePanLeft[chosen] = cos(angle)
    notePanRight[chosen] = sin(angle)
    let space = levelSpace
    if space > Self.activeFloor {
      noteSpace[chosen] = space
      noteDist[chosen] = nextSpaceUnit()
      let limit = family == 0 ? Self.spacePanLow : Self.spacePanHigh
      notePan[chosen] = (nextSpaceUnit() * 2.0 - 1.0) * limit * 0.8
      noteDriftPhase[chosen] = nextSpaceUnit() * tau
      noteDriftInc[chosen] = tau / (Self.spaceDriftMinSeconds + Self.spaceDriftSpreadSeconds * nextSpaceUnit()) / sampleRateForPings
      let cents = Self.spaceDetuneCents * space
      noteRatioA[chosen] = pow(2.0, -cents / 1200.0)
      noteRatioB[chosen] = pow(2.0, cents / 1200.0)
      notePhaseB1[chosen] = 0; notePhaseB2[chosen] = 0; notePhaseB3[chosen] = 0
      noteLpA[chosen] = 0; noteLpB[chosen] = 0
      let cutoff = Self.spaceNearLowPassHz + (Self.spaceFarLowPassHz - Self.spaceNearLowPassHz) * noteDist[chosen] * space
      noteLpCoef[chosen] = 1.0 - exp(-tau * cutoff / sampleRateForPings)
    } else {
      noteSpace[chosen] = 0
    }
    noteAge[chosen] = 0
    noteEnvelope[chosen] = 0
    notePhase1[chosen] = 0
    notePhase2[chosen] = 0
    notePhase3[chosen] = 0
    noteActive[chosen] = true
  }
}


/// The Mirror world's own room: a small stereo reverb (pre-delay, four damped combs and two diffusers per ear) with a
/// bright tail of about four seconds. See MirrorRoom.kt, which this mirrors; with nothing sent and the tail gone it
/// returns exactly 0.
final class MirrorRoom {
  static let combSecondsLeft: [Double] = [0.0713, 0.0897, 0.1109, 0.1301]
  static let combSecondsRight: [Double] = [0.0737, 0.0929, 0.1151, 0.1349]
  static let allpassSecondsLeft: [Double] = [0.0050, 0.0017]
  static let allpassSecondsRight: [Double] = [0.0053, 0.0019]
  static let allpassGain = 0.5
  static let rt60Seconds = 4.2
  static let damping = 0.22
  static let predelaySeconds = 0.022
  static let returnLevel = 0.7
  // The larger, living room the night asks for with a space level (see MirrorRoom.kt).
  static let wideRt60Seconds = 7.0
  static let earlyLevel = 0.16
  static let wideReturnTrim = 0.4
  static let earlySecondsLeft: [Double] = [0.0113, 0.0271, 0.0437, 0.0583]
  static let earlySecondsRight: [Double] = [0.0151, 0.0229, 0.0359, 0.0521]
  static let earlyGains: [Double] = [0.5, 0.33, 0.22, 0.15]
  static let modulationDepthSeconds = 0.0004
  static let modulationHz: [Double] = [0.11, 0.137, 0.163, 0.19]
  static let combCapacity = 24_000
  static let predelayCapacity = 4_096
  static let allpassCapacity = 1_024
  static let idleFloor = 1e-9

  private(set) var left = 0.0
  private(set) var right = 0.0

  private var combLeft = [[Double]](repeating: [Double](repeating: 0, count: MirrorRoom.combCapacity), count: 4)
  private var combRight = [[Double]](repeating: [Double](repeating: 0, count: MirrorRoom.combCapacity), count: 4)
  private var dampLeft = [Double](repeating: 0, count: 4)
  private var dampRight = [Double](repeating: 0, count: 4)
  private var feedbackLeft = [Double](repeating: 0, count: 4)
  private var feedbackRight = [Double](repeating: 0, count: 4)
  private var wideFeedbackLeft = [Double](repeating: 0, count: 4)
  private var wideFeedbackRight = [Double](repeating: 0, count: 4)
  private var earlyFramesLeft = [Int](repeating: 1, count: 4)
  private var earlyFramesRight = [Int](repeating: 1, count: 4)
  private var modulationPhase = [Double](repeating: 0, count: 4)
  private var delayLeft = [Int](repeating: 1, count: 4)
  private var delayRight = [Int](repeating: 1, count: 4)
  private var allpassLeft = [[Double]](repeating: [Double](repeating: 0, count: MirrorRoom.allpassCapacity), count: 2)
  private var allpassRight = [[Double]](repeating: [Double](repeating: 0, count: MirrorRoom.allpassCapacity), count: 2)
  private var allpassDelayLeft = [Int](repeating: 1, count: 2)
  private var allpassDelayRight = [Int](repeating: 1, count: 2)
  private var predelayLeft = [Double](repeating: 0, count: MirrorRoom.predelayCapacity)
  private var predelayRight = [Double](repeating: 0, count: MirrorRoom.predelayCapacity)
  private var predelayFrames = 1
  private var combIndex = 0
  private var allpassIndex = 0
  private var predelayIndex = 0
  private var energy = 0.0
  private var configuredRate = 0.0

  func reset() {
    for index in 0..<4 {
      for frame in 0..<Self.combCapacity { combLeft[index][frame] = 0; combRight[index][frame] = 0 }
      dampLeft[index] = 0; dampRight[index] = 0
    }
    for index in 0..<2 {
      for frame in 0..<Self.allpassCapacity { allpassLeft[index][frame] = 0; allpassRight[index][frame] = 0 }
    }
    for frame in 0..<Self.predelayCapacity { predelayLeft[frame] = 0; predelayRight[frame] = 0 }
    combIndex = 0; allpassIndex = 0; predelayIndex = 0
    for index in 0..<4 { modulationPhase[index] = 0 }
    energy = 0
    configuredRate = 0
    left = 0; right = 0
  }

  private func configure(_ sampleRate: Double) {
    for index in 0..<4 {
      delayLeft[index] = Swift.min(Self.combCapacity - 1, Swift.max(1, Int(Self.combSecondsLeft[index] * sampleRate)))
      delayRight[index] = Swift.min(Self.combCapacity - 1, Swift.max(1, Int(Self.combSecondsRight[index] * sampleRate)))
      feedbackLeft[index] = pow(10.0, -3.0 * Self.combSecondsLeft[index] / Self.rt60Seconds)
      feedbackRight[index] = pow(10.0, -3.0 * Self.combSecondsRight[index] / Self.rt60Seconds)
      wideFeedbackLeft[index] = pow(10.0, -3.0 * Self.combSecondsLeft[index] / Self.wideRt60Seconds)
      wideFeedbackRight[index] = pow(10.0, -3.0 * Self.combSecondsRight[index] / Self.wideRt60Seconds)
      earlyFramesLeft[index] = Swift.min(Self.predelayCapacity - 1, Swift.max(1, Int(Self.earlySecondsLeft[index] * sampleRate)))
      earlyFramesRight[index] = Swift.min(Self.predelayCapacity - 1, Swift.max(1, Int(Self.earlySecondsRight[index] * sampleRate)))
    }
    for index in 0..<2 {
      allpassDelayLeft[index] = Swift.min(Self.allpassCapacity - 1, Swift.max(1, Int(Self.allpassSecondsLeft[index] * sampleRate)))
      allpassDelayRight[index] = Swift.min(Self.allpassCapacity - 1, Swift.max(1, Int(Self.allpassSecondsRight[index] * sampleRate)))
    }
    predelayFrames = Swift.min(Self.predelayCapacity - 1, Swift.max(1, Int(Self.predelaySeconds * sampleRate)))
    configuredRate = sampleRate
  }

  /// The comb's sound `frames` behind the write position, which may fall between two samples.
  private func readFractional(_ buffer: [Double], _ frames: Double) -> Double {
    let position = Double(combIndex) - frames
    let base = position.rounded(.down)
    let fraction = position - base
    let first = ((Int(base) % Self.combCapacity) + Self.combCapacity) % Self.combCapacity
    let second = (first + 1) % Self.combCapacity
    return buffer[first] * (1.0 - fraction) + buffer[second] * fraction
  }

  func render(sampleRate: Double, inLeft: Double, inRight: Double, space: Double = 0) {
    // What was sent keeps the room awake while it travels through the pre-delay and the combs.
    energy = Swift.max(Swift.max(abs(inLeft), abs(inRight)), energy * 0.99998)
    if energy < Self.idleFloor {
      left = 0; right = 0
      return
    }
    if sampleRate != configuredRate { configure(sampleRate) }

    predelayLeft[predelayIndex] = inLeft
    predelayRight[predelayIndex] = inRight
    let readIndex = (predelayIndex - predelayFrames + Self.predelayCapacity) % Self.predelayCapacity
    let feedLeft = predelayLeft[readIndex]
    let feedRight = predelayRight[readIndex]
    predelayIndex = (predelayIndex + 1) % Self.predelayCapacity

    var sumLeft = 0.0
    var sumRight = 0.0
    let wide = space > 0
    for index in 0..<4 {
      let outLeft: Double
      let outRight: Double
      let fbLeft: Double
      let fbRight: Double
      if wide {
        modulationPhase[index] = fmod(modulationPhase[index] + 2.0 * Double.pi * Self.modulationHz[index] / sampleRate, 2.0 * Double.pi)
        let swing = sin(modulationPhase[index]) * Self.modulationDepthSeconds * sampleRate * space
        outLeft = readFractional(combLeft[index], Double(delayLeft[index]) + swing)
        outRight = readFractional(combRight[index], Double(delayRight[index]) - swing)
        fbLeft = feedbackLeft[index] + (wideFeedbackLeft[index] - feedbackLeft[index]) * space
        fbRight = feedbackRight[index] + (wideFeedbackRight[index] - feedbackRight[index]) * space
      } else {
        outLeft = combLeft[index][(combIndex - delayLeft[index] + Self.combCapacity) % Self.combCapacity]
        outRight = combRight[index][(combIndex - delayRight[index] + Self.combCapacity) % Self.combCapacity]
        fbLeft = feedbackLeft[index]
        fbRight = feedbackRight[index]
      }
      dampLeft[index] = outLeft * (1.0 - Self.damping) + dampLeft[index] * Self.damping
      combLeft[index][combIndex] = feedLeft + dampLeft[index] * fbLeft
      sumLeft += outLeft
      dampRight[index] = outRight * (1.0 - Self.damping) + dampRight[index] * Self.damping
      combRight[index][combIndex] = feedRight + dampRight[index] * fbRight
      sumRight += outRight
    }
    combIndex = (combIndex + 1) % Self.combCapacity

    var diffusedLeft = sumLeft * 0.25
    var diffusedRight = sumRight * 0.25
    for index in 0..<2 {
      let heardLeft = allpassLeft[index][(allpassIndex - allpassDelayLeft[index] + Self.allpassCapacity) % Self.allpassCapacity]
      allpassLeft[index][allpassIndex] = diffusedLeft + heardLeft * Self.allpassGain
      diffusedLeft = heardLeft - diffusedLeft
      let heardRight = allpassRight[index][(allpassIndex - allpassDelayRight[index] + Self.allpassCapacity) % Self.allpassCapacity]
      allpassRight[index][allpassIndex] = diffusedRight + heardRight * Self.allpassGain
      diffusedRight = heardRight - diffusedRight
    }
    allpassIndex = (allpassIndex + 1) % Self.allpassCapacity

    let returnLevel = Self.returnLevel * (1.0 - Self.wideReturnTrim * space)
    left = diffusedLeft * returnLevel
    right = diffusedRight * returnLevel
    if wide {
      var earlyLeft = 0.0
      var earlyRight = 0.0
      for tap in 0..<4 {
        let sourceL = tap % 2 == 0 ? predelayLeft : predelayRight
        let sourceR = tap % 2 == 0 ? predelayRight : predelayLeft
        earlyLeft += sourceL[(predelayIndex - 1 - earlyFramesLeft[tap] + 2 * Self.predelayCapacity) % Self.predelayCapacity] * Self.earlyGains[tap]
        earlyRight += sourceR[(predelayIndex - 1 - earlyFramesRight[tap] + 2 * Self.predelayCapacity) % Self.predelayCapacity] * Self.earlyGains[tap]
      }
      left += earlyLeft * Self.earlyLevel * space
      right += earlyRight * Self.earlyLevel * space
    }
    energy = Swift.max(energy, Swift.max(abs(left), abs(right)))
  }
}

/// The Mirror's signature, a walk through the glass. The Kotlin `MirrorWalk` is the reference; this mirrors it.
final class MirrorWalk {
  static let kindCross = 0
  static let kindSmall = 1
  static let defaultHz = 330.0
  static let walkGain = 0.034
  static let partialSecond = 0.05
  static let partialThird = 0.012
  static let partialThirdRatio = 3.01
  static let voiceLowPassHz = 1_400.0
  static let sendLowPassHz = 1_800.0
  static let detuneCents: [Double] = [0.0, 11.0, -13.0]
  static let detuneWeight = 0.6
  static let wobbleCentsSlow = 35.0
  static let wobbleHzSlow = 1.1
  static let wobbleCentsFast = 20.0
  static let wobbleHzFast = 2.7
  static let drive = 0.8
  static let driveReference = 1.5
  static let swellPan = 0.55
  static let firstGapSeconds = 0.85
  static let gapRatio = 0.9
  static let minGapSeconds = 0.14
  static let tailSeconds = 1.2
  static let bouncePan = 0.75
  static let bouncePitchCents = 25.0
  static let bouncePitchDecay = 0.8
  static let bouncePanDecay = 0.3
  static let panSettleSeconds = 0.6
  static let maxBounces = 40
  static let side: [Double] = [-1.0, 1.0]
  static let clean: [Bool] = [false, true]
  static let floorLevel: [Double] = [0.2, 0.35]
  static let decay: [Double] = [0.22, 0.3]
  static let boost: [Double] = [5.0, 1.0]
  static let boostRampSeconds = 1.5
  static let drySwell: [Double] = [0.7, 0.45]
  static let dryBounce: [Double] = [1.0, 0.7]
  static let wetSwell: [Double] = [1.0, 1.0]
  static let wetBounce: [Double] = [0.6, 1.0]

  private(set) var left = 0.0
  private(set) var right = 0.0
  private(set) var sendLeft = 0.0
  private(set) var sendRight = 0.0
  private(set) var active = false

  private let tau = Double.pi * 2
  private var kind = 0
  private var hz = MirrorWalk.defaultHz
  private var gain = 0.0
  private var swell = 8.0
  private var age = 0.0
  private var bounceIndex = 0
  private var bounceTimes = [Double](repeating: 0, count: MirrorWalk.maxBounces)
  private var bounceCount = 0
  private var phases = [Double](repeating: 0, count: 9)
  private var voiceLow = [Double](repeating: 0, count: 2)
  private var sendLowLeft = [Double](repeating: 0, count: 2)
  private var sendLowRight = [Double](repeating: 0, count: 2)

  func reset() {
    active = false
    age = 0
    bounceIndex = 0
    for i in 0..<9 { phases[i] = 0 }
    for i in 0..<2 { voiceLow[i] = 0; sendLowLeft[i] = 0; sendLowRight[i] = 0 }
    left = 0; right = 0; sendLeft = 0; sendRight = 0
  }

  func trigger(shape: Int, pitchHz: Double, gainScale: Double, swellSeconds: Double) {
    kind = shape == MirrorWalk.kindSmall ? MirrorWalk.kindSmall : MirrorWalk.kindCross
    hz = Swift.min(880, Swift.max(110, pitchHz))
    gain = MirrorWalk.walkGain * Swift.min(2, Swift.max(0, gainScale))
    swell = Swift.min(12, Swift.max(1, swellSeconds))
    bounceTimes[0] = swell
    bounceCount = 1
    var gap = MirrorWalk.firstGapSeconds
    while gap > MirrorWalk.minGapSeconds && bounceCount < MirrorWalk.maxBounces {
      bounceTimes[bounceCount] = bounceTimes[bounceCount - 1] + gap
      bounceCount += 1
      gap *= MirrorWalk.gapRatio
    }
    age = 0
    bounceIndex = 0
    for i in 0..<9 { phases[i] = 0 }
    for i in 0..<2 { voiceLow[i] = 0; sendLowLeft[i] = 0; sendLowRight[i] = 0 }
    active = true
  }

  private func smooth(_ x: Double) -> Double { x <= 0 ? 0 : (x >= 1 ? 1 : x * x * (3 - 2 * x)) }

  func render(sampleRate: Double) {
    if !active {
      left = 0; right = 0; sendLeft = 0; sendRight = 0
      return
    }
    let dt = 1 / sampleRate
    let t = age
    let tEnd = bounceTimes[bounceCount - 1]
    if t >= tEnd + MirrorWalk.tailSeconds {
      active = false
      left = 0; right = 0; sendLeft = 0; sendRight = 0
      return
    }
    let k = kind
    let amplitude: Double
    let warp: Double
    let cents: Double
    let pan: Double
    if t < swell {
      let u = t / swell
      let s = sin(Double.pi / 2 * u)
      amplitude = s * s
      warp = MirrorWalk.clean[k] ? 0 : 1 - smooth((u - 0.5) / 0.5)
      cents = warp * (MirrorWalk.wobbleCentsSlow * sin(tau * MirrorWalk.wobbleHzSlow * t) + MirrorWalk.wobbleCentsFast * sin(tau * MirrorWalk.wobbleHzFast * t))
      pan = MirrorWalk.side[k] * MirrorWalk.swellPan * (1 - smooth(u))
    } else {
      let since = t - swell
      while bounceIndex < bounceCount - 2 && t >= bounceTimes[bounceIndex + 1] { bounceIndex += 1 }
      let rawSpan = bounceTimes[Swift.min(bounceIndex + 1, bounceCount - 1)] - bounceTimes[bounceIndex]
      let span = rawSpan == 0 ? 1 : rawSpan
      let u = Swift.min(1, (t - bounceTimes[bounceIndex]) / span)
      let hump = 0.5 + 0.5 * cos(tau * u)
      let taper = t > tEnd ? Swift.max(0, 1 - (t - tEnd) / MirrorWalk.tailSeconds) : 1
      amplitude = exp(-since * MirrorWalk.decay[k]) * (MirrorWalk.floorLevel[k] + (1 - MirrorWalk.floorLevel[k]) * hump) * taper
      warp = 0
      cents = MirrorWalk.bouncePitchCents * exp(-since * MirrorWalk.bouncePitchDecay) * (hump - 0.5)
      pan = -MirrorWalk.side[k] * MirrorWalk.bouncePan * cos(Double.pi * (Double(bounceIndex) + u)) * (0.4 + 0.6 * exp(-since * MirrorWalk.bouncePanDecay)) * smooth(since / MirrorWalk.panSettleSeconds)
    }

    var voice = 0.0
    for copy in 0..<3 {
      let weight = copy == 0 ? 1.0 : MirrorWalk.detuneWeight * warp
      if weight <= 0 { continue }
      let shifted = hz * pow(2.0, (cents + MirrorWalk.detuneCents[copy]) / 1200)
      let base = copy * 3
      phases[base] = (phases[base] + tau * shifted * dt).truncatingRemainder(dividingBy: tau)
      phases[base + 1] = (phases[base + 1] + tau * shifted * 2 * dt).truncatingRemainder(dividingBy: tau)
      phases[base + 2] = (phases[base + 2] + tau * shifted * MirrorWalk.partialThirdRatio * dt).truncatingRemainder(dividingBy: tau)
      voice += weight * (sin(phases[base]) + MirrorWalk.partialSecond * sin(phases[base + 1]) + MirrorWalk.partialThird * sin(phases[base + 2]))
    }
    if warp > 0 { voice = tanh(voice * (1 + MirrorWalk.drive * warp)) / (1 + 0.6 * warp * (MirrorWalk.drive / MirrorWalk.driveReference)) }
    let voiceCoefficient = 1 - exp(-tau * MirrorWalk.voiceLowPassHz * dt)
    voiceLow[0] += voiceCoefficient * (voice - voiceLow[0])
    voiceLow[1] += voiceCoefficient * (voiceLow[0] - voiceLow[1])
    voice = voiceLow[1]

    let lift = t < swell ? 1.0 : 1 + (MirrorWalk.boost[k] - 1) * smooth((t - swell) / MirrorWalk.boostRampSeconds)
    voice *= amplitude * gain * lift
    let angle = (pan + 1) * Double.pi / 4
    let dry = t < swell ? MirrorWalk.drySwell[k] : MirrorWalk.dryBounce[k]
    let wet = t < swell ? MirrorWalk.wetSwell[k] : MirrorWalk.wetBounce[k]
    left = voice * dry * cos(angle)
    right = voice * dry * sin(angle)
    let sendCoefficient = 1 - exp(-tau * MirrorWalk.sendLowPassHz * dt)
    var wl = voice * wet * cos(angle)
    var wr = voice * wet * sin(angle)
    for stage in 0..<2 {
      sendLowLeft[stage] += sendCoefficient * (wl - sendLowLeft[stage]); wl = sendLowLeft[stage]
      sendLowRight[stage] += sendCoefficient * (wr - sendLowRight[stage]); wr = sendLowRight[stage]
    }
    sendLeft = wl
    sendRight = wr
    age = t + dt
  }
}

/// The Mirror's signature through a night: the quiet walk through the glass, started by the engine on its own irregular
/// schedule. Mirrors MirrorAnchor.kt; see it for the reasoning.
final class MirrorAnchor {
  static let swellSeconds = 4.0
  static let reserveSeconds = 12.5
  static let recoverySeconds = 6.0
  static let salience = 0.5
  static let pitches: [Double] = [220.0, 275.0, 330.0]

  private var rng: UInt64 = 1
  private var framesLeft = 0.0
  private var armed = false

  func reset(seed: UInt64) {
    rng = seed == 0 ? 0x2545F4914F6CDD1D : seed ^ 0x2545F4914F6CDD1D
    framesLeft = 0.0
    armed = false
  }

  private func nextUnit() -> Double {
    rng ^= rng << 13
    rng ^= rng >> 7
    rng ^= rng << 17
    return Double(rng >> 11) / 9007199254740992.0
  }

  func render(sampleRate: Double, level: Double, minSeconds: Double, maxSeconds: Double, salience: WorldSalienceScheduler, walk: MirrorWalk) {
    if level <= 0 || minSeconds <= 0 {
      armed = false
      return
    }
    if !armed {
      armed = true
      framesLeft = minSeconds * sampleRate
    }
    if framesLeft > 0 {
      framesLeft -= 1.0
      return
    }
    if walk.active || !salience.reserve(salience: Self.salience, durationSeconds: Self.reserveSeconds, recoverySeconds: Self.recoverySeconds) { return }
    let index = min(Self.pitches.count - 1, max(0, Int(nextUnit() * Double(Self.pitches.count))))
    walk.trigger(shape: MirrorWalk.kindSmall, pitchHz: Self.pitches[index], gainScale: level, swellSeconds: Self.swellSeconds)
    framesLeft = (minSeconds + max(0.0, maxSeconds - minSeconds) * nextUnit()) * sampleRate
  }
}


/// A shared spatial layer for a world's environment sound, asked for with a space level from 0 to 1. See WorldSpace.kt, which
/// this mirrors; at 0, with the room's tail gone, the output is exactly the input.
final class WorldSpace {
  static let lowHz = 250.0
  static let highHz = 2_200.0
  static let midLean = 0.22
  static let highLean = 0.34
  static let midLeanSeconds = 41.0
  static let highLeanSeconds = 27.0
  static let midWidth = 0.30
  static let highWidth = 0.45
  static let allpass: [Double] = [0.70, -0.60, 0.50, -0.35]
  static let roomSend = 0.30
  static let roomSpace = 0.6
  static let slewPerSecond = 0.5
  static let activeFloor = 0.0001

  private(set) var left = 0.0
  private(set) var right = 0.0

  private let room = MirrorRoom()
  private var level = 0.0
  private var leanMid = 0.0
  private var leanHigh = 0.0
  private var lowLeft = [Double](repeating: 0, count: 2)
  private var lowRight = [Double](repeating: 0, count: 2)
  private var allpassMid = [Double](repeating: 0, count: 4)
  private var allpassHigh = [Double](repeating: 0, count: 4)
  private var allpassMidIn = [Double](repeating: 0, count: 4)
  private var allpassHighIn = [Double](repeating: 0, count: 4)

  func reset() {
    room.reset()
    level = 0; leanMid = 0; leanHigh = 0
    for index in 0..<2 { lowLeft[index] = 0; lowRight[index] = 0 }
    for index in 0..<4 { allpassMid[index] = 0; allpassHigh[index] = 0; allpassMidIn[index] = 0; allpassHighIn[index] = 0 }
    left = 0; right = 0
  }

  private func allpassChain(_ input: Double, _ y1: inout [Double], _ x1: inout [Double]) -> Double {
    var value = input
    for stage in 0..<Self.allpass.count {
      let out = -Self.allpass[stage] * value + x1[stage] + Self.allpass[stage] * y1[stage]
      x1[stage] = value
      y1[stage] = out
      value = out
    }
    return value
  }

  func render(sampleRate: Double, inLeft: Double, inRight: Double, space: Double) {
    let slew = Self.slewPerSecond / sampleRate
    level += Swift.min(slew, Swift.max(-slew, space - level))
    if level <= Self.activeFloor && space <= 0 {
      room.render(sampleRate: sampleRate, inLeft: 0, inRight: 0, space: Self.roomSpace)
      left = inLeft + room.left
      right = inRight + room.right
      return
    }
    let lowCoefficient = 1.0 - exp(-2.0 * Double.pi * Self.lowHz / sampleRate)
    let highCoefficient = 1.0 - exp(-2.0 * Double.pi * Self.highHz / sampleRate)
    lowLeft[0] += lowCoefficient * (inLeft - lowLeft[0])
    lowRight[0] += lowCoefficient * (inRight - lowRight[0])
    let bassLeft = lowLeft[0]
    let bassRight = lowRight[0]
    let restLeft = inLeft - bassLeft
    let restRight = inRight - bassRight
    lowLeft[1] += highCoefficient * (restLeft - lowLeft[1])
    lowRight[1] += highCoefficient * (restRight - lowRight[1])
    let midLeft = lowLeft[1]
    let midRight = lowRight[1]
    let topLeft = restLeft - midLeft
    let topRight = restRight - midRight

    leanMid = fmod(leanMid + 2.0 * Double.pi / (Self.midLeanSeconds * sampleRate), 2.0 * Double.pi)
    leanHigh = fmod(leanHigh + 2.0 * Double.pi / (Self.highLeanSeconds * sampleRate), 2.0 * Double.pi)
    let midAngle = (Self.midLean * level * sin(leanMid) + 1.0) * Double.pi / 4.0
    let highAngle = (Self.highLean * level * sin(leanHigh) + 1.0) * Double.pi / 4.0
    let root2 = 2.0.squareRoot()
    let midGainLeft = cos(midAngle) * root2
    let midGainRight = sin(midAngle) * root2
    let highGainLeft = cos(highAngle) * root2
    let highGainRight = sin(highAngle) * root2

    let midCentre = (midLeft + midRight) * 0.5
    let topCentre = (topLeft + topRight) * 0.5
    let midSpread = allpassChain(midCentre, &allpassMid, &allpassMidIn) * Self.midWidth * level
    let topSpread = allpassChain(topCentre, &allpassHigh, &allpassHighIn) * Self.highWidth * level

    let shapedMidLeft = midLeft * midGainLeft + midSpread
    let shapedMidRight = midRight * midGainRight - midSpread
    let shapedTopLeft = topLeft * highGainLeft + topSpread
    let shapedTopRight = topRight * highGainRight - topSpread

    room.render(sampleRate: sampleRate, inLeft: (shapedMidLeft + shapedTopLeft) * Self.roomSend * level, inRight: (shapedMidRight + shapedTopRight) * Self.roomSend * level, space: Self.roomSpace)
    left = bassLeft + shapedMidLeft + shapedTopLeft + room.left
    right = bassRight + shapedMidRight + shapedTopRight + room.right
  }
}
