export type NoiseColor = 'white' | 'pink' | 'brown' | 'grey';
export type ProceduralEnvironment = 'none' | 'ocean' | 'wind' | 'fire' | 'cosmic' | 'forest' | 'temple' | 'abyssal' | 'sanctum' | 'mirror';
export type SpatialMovementMode = 'still' | 'drift' | 'pendulum' | 'swoosh' | 'rain' | 'orbit' | 'vortex' | 'overhead' | 'channelTest';
export type SpatialMovementTarget = 'noise' | 'tone' | 'both';
export type AudioSessionEndPolicy = 'fadeAndStop' | 'protocolControlled' | 'userControlled';

export type AudioSwooshEvent = {
  id: string;
  atMs: number;
  type: 'swoosh';
  direction: 'left' | 'right';
  durationMs: number;
  depth: number;
};

/** Fires the fixed lucidity cue at a scheduled point within a stage. */
export type AudioCueEvent = {
  id: string;
  atMs: number;
  type: 'cue';
  /** Opens a quieter native sound field around overnight recognition signals. */
  recognitionSpace?: boolean;
  /** Per-presentation multiplier applied on top of the selected signal's calibrated trim. */
  signalGainScale?: number;
  /** How long the protected sound field settles after this presentation. */
  recoverySeconds?: number;
  /** Native raised-cosine fade-in over the start of the signal, in ms. Absent or 0 leaves the signal's own attack. */
  cueFadeInMs?: number;
};

/** Plays a recorded voice clip loaded with `setVoiceClips`. Used in waking-preparation stages and in The Induction. */
export type AudioVoiceEvent = {
  id: string;
  atMs: number;
  type: 'voice';
  clipId: string;
};

/**
 * One passage of footsteps on the hall's stone, walking toward the listener or away from them. Authored,
 * so it happens exactly here. While a Sanctum is sounding the hall's own random passers-by are off.
 */
export type AudioFootstepsEvent = {
  id: string;
  atMs: number;
  type: 'footsteps';
  direction: 'approach' | 'recede';
};

/**
 * One appearance of the Aum, the hall's chant, exactly here. While a Sanctum is sounding the periodic Aum is off, so
 * it is heard only where a journey calls it.
 */
export type AudioAumEvent = {
  id: string;
  atMs: number;
  type: 'aum';
  /**
   * Its shape: `still` is the designed chant, `approach` comes near from far off, `retreat` starts close and
   * recedes. Carried to the engines in the event's direction field.
   */
  direction: 'still' | 'approach' | 'retreat';
};

/**
 * One walk through the Mirror's glass: a tone swells in over `durationMs` (warped, leaning to one side), resolves clean as it
 * crosses, then bounces about the stereo field like a dropped ball. `cross` is the introduction's large arrival;
 * `small` is the quiet anchor for longer listening. Plays only in the Mirror world. Carried to the engines in the event's
 * direction, signalGainScale (level, 1 = designed) and pitchHz (0 = 330 Hz) fields.
 */
export type AudioWalkEvent = {
  id: string;
  atMs: number;
  type: 'walk';
  direction: 'cross' | 'small';
  durationMs: number;
  signalGainScale?: number;
  pitchHz?: number;
};

export type AudioSpatialEvent = AudioSwooshEvent | AudioCueEvent | AudioVoiceEvent | AudioFootstepsEvent | AudioAumEvent | AudioWalkEvent;

export type ProceduralAudioConfig = {
  carrierHz: number;
  binauralCarrierHz: number;
  binauralDeltaHz: number;
  toneGain: number;
  harmonicWarmth: number;
  binauralGain: number;
  noiseColor: NoiseColor | null;
  noiseGain: number;
  environment: ProceduralEnvironment;
  environmentGain: number;
  environmentIntensity: number;
  /** 0 outside the overnight arc; 1 from completed descent through protected sleep. */
  thresholdShift: number;
  /**
   * Level of the world's identity sound: the Aum (temple), whale call (abyssal) and Cosmic voice (cosmic).
   * 1 is the world's own level; other worlds ignore it. See identityArc.ts for how the overnight arc sets it.
   */
  identityPresence: number;
  /** How often the identity sound speaks, 1 = every occasion, 0.5 = about every other one. */
  identityDensity: number;
  /** How much each appearance differs from the last (level, pitch, ear to ear, distance, echo): 0 = identical every time. */
  identityVariety: number;
  /** Rolls the noise bed off above this frequency in Hz (12 dB per octave). 20000 leaves it untouched. */
  noiseHighCutHz: number;
  /** How different the noise is in the two ears: 0 = the same noise in both, 1 = independent noise in each. */
  noiseWidth: number;
  /** How far, in dB, each ear's bed swells either side of its average on its own irregular schedule, so the bed drifts from side to side. 0 = still. */
  noiseDriftDb: number;
  /** A typical length, in seconds, of one of those swells. */
  noiseDriftSeconds: number;
  /** How far, in dB, the binaural layer's level falls from the top of a slow breath to the bottom of it. 0 = it holds still. */
  binauralBreathDb: number;
  /** The lengths, in seconds, of the inhale (the level rising) and the exhale (it easing back). */
  binauralBreathInSeconds: number;
  binauralBreathOutSeconds: number;
  /** How much each breath differs from the last: 0 = exactly the same, 0.15 = each up to 15% longer or shorter. */
  binauralBreathVariation: number;
  /**
   * Turns the binaural pair into a stack: 0 = the single pair at binauralCarrierHz (every world but Mirror); 1 = three pairs
   * at 1, 1.25 and 1.5 times the carrier (4:5:6), all with the same beat. Between, the upper two fade in. The stack is
   * level-matched to the single pair, so changing it changes the colour of the layer and not its loudness.
   *
   * The four stack fields are optional and left out when 0, so every other world's timeline serialises exactly as it did
   * before; the native engines read a missing field as 0.
   */
  binauralStack?: number;
  /** A second stack, fading in as the first fades out: its carrier (0 = none; the others are 100 to 500 Hz). */
  binauralArrivalCarrierHz?: number;
  /** The second stack's own beat in Hz (0 = the same beat as the first). */
  binauralArrivalDeltaHz?: number;
  /** 0 = only the first stack sounds, 1 = only the second; between, a linear crossfade over the stage transition. */
  binauralArrivalMix?: number;
  /**
   * The Mirror world's bright layer, each 0 to 1 and left out when 0: the low glass (440 Hz family), the high glass (880 Hz
   * family), the arrival chord and the arrival air. Every other world leaves them out.
   */
  mirrorGlassLow?: number;
  mirrorGlassHigh?: number;
  mirrorChord?: number;
  mirrorAir?: number;
  /** The Mirror's night signature: the walk through the glass, at this level (0 = off), a gap of between the shortest and longest of these many seconds apart. */
  mirrorAnchor?: number;
  /** How wide and deep the glass sits (0 to 1): near and far notes, two-copy width, slow drift. */
  mirrorSpace?: number;
  /** How wide and airy a world's environment sits (0 to 1): bands that lean slowly, decorrelated width and a soft room. */
  worldSpace?: number;
  mirrorAnchorMinS?: number;
  mirrorAnchorMaxS?: number;
  /** Adds quiet upper harmonics that imply a lower environmental fundamental. */
  harmonicTranslation: number;
  templeGain: number;
  templeIntensity: number;
  masterGain: number;
  rampMs: number;
  spatialMode: SpatialMovementMode;
  spatialTarget: SpatialMovementTarget;
  spatialDepth: number;
  spatialRate: number;
};

export type ProceduralAudioPatch = Partial<ProceduralAudioConfig>;

export type AudioJourneyStage = {
  id: string;
  label: string;
  durationMs: number;
  transitionMs?: number;
  target: ProceduralAudioPatch;
  spatialEvents?: AudioSpatialEvent[];
};

export type AudioJourneyGuidanceCue = {
  id: string;
  atMs: number;
  heading: string;
  prompt: string;
};

export type AudioJourneyTimeline = {
  id: string;
  title: string;
  /** Replays the same procedural micro-variation across devices. */
  seed?: number;
  loop?: boolean;
  fadeInMs?: number;
  /** Describes who owns the endpoint; finite journeys default to fadeAndStop. */
  endPolicy?: Exclude<AudioSessionEndPolicy, 'userControlled'>;
  /** Increment when authored protocol behavior changes in a material way. */
  protocolVersion?: number;
  stages: AudioJourneyStage[];
  guidance?: AudioJourneyGuidanceCue[];
};

export type CompiledAudioJourneyStage = {
  id: string;
  label: string;
  durationMs: number;
  transitionMs: number;
  config: ProceduralAudioConfig;
  spatialEvents: AudioSpatialEvent[];
};

export type CompiledAudioJourneyTimeline = {
  id: string;
  title: string;
  seed: number;
  loop: boolean;
  fadeInMs: number;
  endPolicy: Exclude<AudioSessionEndPolicy, 'userControlled'>;
  protocolVersion: number;
  totalDurationMs: number;
  stages: CompiledAudioJourneyStage[];
};

export type AudioEngineState =
  | 'idle'
  | 'starting'
  | 'playing'
  | 'paused'
  | 'stopping'
  | 'error';

export type AudioEngineSnapshot = {
  state: AudioEngineState;
  config: ProceduralAudioConfig;
  error?: string;
};

export type AudioEngineListener = (snapshot: AudioEngineSnapshot) => void;
export type NativePlaybackState = 'playing' | 'paused' | 'stopped';

export type NativeAudioDiagnosticEvent = {
  type: 'playback_resumed' | 'playback_paused' | 'playback_stopped' | 'foreground_service_started' | 'foreground_service_stopped' | 'audio_route_changed' | 'interruption_began' | 'interruption_ended' | 'recognition_signal_fired' | 'recognition_signal_held' | 'voice_clip_started' | 'voice_clip_missing' | 'voice_clips_loaded' | 'sleep_timer_fired' | 'audio_underrun' | 'error';
  atMs: number;
  reason?: string;
  /** Short machine-readable context. Never user content. */
  detail?: string;
  route?: string;
  signalId?: string;
  cueId?: string;
  scheduledPositionMs?: number;
  actualPositionMs?: number;
  driftMs?: number;
  underrunCount?: number;
};

/**
 * A point-in-time read of the native engine, for explaining a session that
 * looks alive to JavaScript but is not rendering. Numbers and flags only.
 */
export type NativeEngineDebugState = {
  checkpointSessionId?: string;
  processInstanceId?: string;
  playbackState: NativePlaybackState;
  /** Android: whether the foreground service exists. iOS: whether AVAudioEngine is running. */
  engineRunning: boolean;
  timelineLoaded: boolean;
  timelinePositionMs?: number;
  /** The armed sleep-timer end, if any. A value in the past at session start is the stale-timer signature. */
  sleepEndMs?: number;
  /** Frames the render callback has produced since the last stop. Zero while "playing" means no audio is being rendered. */
  renderedFrames: number;
  /** Wall-clock time the render callback last actually completed a buffer. Stale relative to a checkpoint's own write time is the stalled-render signature -- distinct from the process/service simply being alive. */
  renderHeartbeatAtMs?: number;
  sampleRate: number;
  privateOutput?: boolean;
  lastStopReason?: string;
};

/** Durable native evidence, retained until the matching history write is acknowledged. */
export type NativeCheckpoint = {
  schemaVersion?: number;
  processInstanceId?: string;
  terminalOutcome?: 'completed' | 'user_stopped';
  seed?: number;
  expectedCompletionAtMs?: number;
  firedCueIds?: string[];
  plannedCueIds?: string[];
  sessionId: string;
  positionMs: number;
  stageId?: string;
  lastUpdatedAt: number;
  firedSignalIds: string[];
  plannedSignalCount?: number;
  /** Diagnostics the native ring buffer hadn't handed to JS yet at last write -- see `peekDiagnosticEvents` on Android. */
  pendingDiagnostics: NativeAudioDiagnosticEvent[];
  processId?: number;
  playbackState?: NativePlaybackState;
  engineRunning?: boolean;
  audioRoute?: 'private' | 'speaker' | 'unknown';
  audioFocus?: 'held' | 'not_held' | 'unknown';
  /** Private/speaker class when the session's first checkpoint was written, and how many times it changed since. */
  audioRouteAtStart?: 'private' | 'speaker' | 'unknown';
  audioRouteChanges?: number;
  /** System media volume 0..1 at the last checkpoint, with the lowest and highest values sampled this session. */
  outputVolume?: number;
  outputVolumeMin?: number;
  outputVolumeMax?: number;
  desiredPlaying?: boolean;
  pauseReason?: 'user' | 'route_loss' | 'interruption';
  lastStopReason?: string;
  renderedFrames?: number;
  /** See `NativeEngineDebugState.renderHeartbeatAtMs`. Android only for now. */
  renderHeartbeatAtMs?: number;
};

/** Android 11+ record for a prior app-process exit. User content is never included. */
export type NativeProcessExitInfo = {
  reasonCode: number;
  reason: string;
  timestamp: number;
  processId: number;
  processName?: string;
  importance?: number;
  status?: number;
  description?: string;
  pssKb?: number;
  rssKb?: number;
};

export interface InnerAudioEngine {
  readonly kind: 'procedural';
  isAvailable(): boolean;
  getSnapshot(): AudioEngineSnapshot;
  configure(config: ProceduralAudioConfig): Promise<void>;
  update(patch: ProceduralAudioPatch): Promise<void>;
  setTimeline(timeline: CompiledAudioJourneyTimeline | null): Promise<void>;
  seekTimeline(positionMs: number): Promise<void>;
  setNowPlaying(title: string): Promise<void>;
  setSleepTimer(endAtMs: number | null): Promise<void>;
  getLastTimerCompletionAtMs(): Promise<number | null>;
  getPlaybackState(): Promise<NativePlaybackState>;
  getTimelinePositionMs(): Promise<number | null>;
  drainDiagnosticEvents(): Promise<NativeAudioDiagnosticEvent[]>;
  /** Null when the native build predates the debug-state call. */
  getDebugState?(): Promise<NativeEngineDebugState | null>;
  /** `gain` is a linear level trim for the signal (1 = unchanged). */
  setRecognitionSignal(signalId: string | null, uri: string | null, gain?: number): Promise<void>;
  /** `fadeInMs` applies a native fade-in to this one cue; omitted or 0 plays the signal's own attack. */
  triggerCue(fadeInMs?: number): Promise<void>;
  /** Loads the recorded voice clips tonight's timeline refers to; replaces any earlier set. Absent on older native builds. */
  setVoiceClips?(clips: Array<{ id: string; uri: string; gain: number }>): Promise<void>;
  /** Associate native evidence with the durable Journey Memory session. */
  setCheckpointSessionId(sessionId: string | null): Promise<void>;
  /** Most recent native checkpoint (legacy single-record API). */
  getCheckpoint(): Promise<NativeCheckpoint | null>;
  /** All unacknowledged records, including terminal receipts from earlier journeys. */
  getCheckpoints?(): Promise<NativeCheckpoint[]>;
  /** Android 11+ historical process exits; empty on older Android and iOS. */
  getHistoricalProcessExitInfo(): Promise<NativeProcessExitInfo[]>;
  /** Acknowledge only after the outcome is durably saved. Omit ID only for legacy cleanup. */
  clearCheckpoint(sessionId?: string): Promise<void>;
  play(): Promise<void>;
  pause(): Promise<void>;
  stop(): Promise<void>;
  subscribe(listener: AudioEngineListener): () => void;
}
