import { FACTORY_AUDIO_JOURNEYS, type FactoryAudioJourney } from './factoryJourneys';
import { identityPatch } from './identityArc';
import { mirrorLevelsSaid, mirrorPatch } from './mirrorNight';
import { binauralForWorld, noiseForWorld } from './worldProfiles';
import { toneGainForEnvironment } from './config';
import { SILENT_BED, type CompiledOvernightProtocol } from './overnightProtocol';
import { RECOGNITION_ONLY_CUE_FADE_IN_MS } from '../overnightMode';
import type { ProceduralEnvironment } from './types';

/** `none` selects Recognition Only: the full night's timing and cues with no continuous audio. */
export type OvernightEnvironment = Exclude<ProceduralEnvironment, 'wind'>;
export type OvernightFeel = 'gentle' | 'deep' | 'immersive';

function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining ? `${hours}h ${remaining}m` : `${hours}h`;
}

/** Production translation. Randomness is chosen by the caller so a run can be replayed. */
export function overnightJourney(
  environment: OvernightEnvironment,
  feel: OvernightFeel,
  protocol: CompiledOvernightProtocol,
  accelerated: boolean,
  seed: number,
): FactoryAudioJourney {
  const recognitionOnly = environment === 'none';
  const base = FACTORY_AUDIO_JOURNEYS.find(journey => journey.id === 'lucid-signal')!;
  const gain = feel === 'immersive' ? 0.2 : feel === 'deep' ? 0.16 : 0.12;
  const preparationDurationMs = base.timeline.stages.reduce((total, stage) => total + stage.durationMs, 0);
  const maxNativeStageMs = 4 * 60 * 60_000;
  const overnightStages = protocol.phases
    .filter(phase => phase.kind !== 'preparation')
    .flatMap(phase => {
      const backgroundDuckGain = phase.events
        ?.flatMap(event => event.actions)
        .find(action => action.kind === 'duckAudio')?.gain ?? 1;
      const chunkCount = Math.ceil(phase.durationMs / maxNativeStageMs);
      return Array.from({ length: chunkCount }, (_, index) => {
        const chunkStartMs = index * maxNativeStageMs;
        const durationMs = Math.min(maxNativeStageMs, phase.durationMs - index * maxNativeStageMs);
        return {
          id: `overnight-${phase.id}-${index + 1}`,
          label: phase.label,
          durationMs,
          transitionMs: Math.min(5_000, durationMs),
          target: {
            ...(phase.kind === 'recognitionWindow'
              ? { ...phase.audioConfig, masterGain: phase.audioConfig.masterGain * backgroundDuckGain }
              : phase.audioConfig),
            // A level left out of a normalised config means "keep the last stage's", so the Mirror says its zeros aloud.
            ...(environment === 'mirror' ? mirrorLevelsSaid(phase.audioConfig) : {}),
          },
          spatialEvents: protocol.events
            .filter(event => event.phaseId === phase.id)
            .filter(event => event.actions.some(action => action.kind === 'playRecognitionSignal'))
            .map(event => ({ event, withinPhaseMs: event.atMs - phase.startsAtMs }))
            .filter(({ withinPhaseMs }) => withinPhaseMs >= chunkStartMs && withinPhaseMs <= chunkStartMs + durationMs)
            .map(({ event, withinPhaseMs }) => {
              const presentation = event.actions.find(action => action.kind === 'playRecognitionSignal');
              return {
                id: event.id,
                type: 'cue' as const,
                atMs: withinPhaseMs - chunkStartMs,
                recognitionSpace: true,
                signalGainScale: presentation?.kind === 'playRecognitionSignal' ? presentation.gainScale : undefined,
                recoverySeconds: presentation?.kind === 'playRecognitionSignal' ? presentation.recoverySeconds : undefined,
                ...(recognitionOnly ? { cueFadeInMs: RECOGNITION_ONLY_CUE_FADE_IN_MS } : {}),
              };
            }),
        };
      });
    });
  const preparationScale = accelerated ? (3 * 60_000) / preparationDurationMs : 1;
  const preparationStages = base.timeline.stages.map(stage => ({
    ...stage,
    durationMs: Math.max(1_000, Math.round(stage.durationMs * preparationScale)),
    transitionMs: Math.min(
      Math.max(1_000, Math.round((stage.transitionMs ?? 0) * preparationScale)),
      Math.max(1_000, Math.round(stage.durationMs * preparationScale)),
    ),
    spatialEvents: stage.spatialEvents?.map(event => ({
      ...event,
      atMs: Math.min(
        Math.max(1_000, Math.round(stage.durationMs * preparationScale)),
        Math.round(event.atMs * preparationScale),
      ),
    })),
  }));
  const scaledPreparationDurationMs = preparationStages.reduce((total, stage) => total + stage.durationMs, 0);
  return {
    ...base,
    // Keep overnight playback distinct from the standalone Lucid Signal
    // trainer; all of its cue events belong to the native overnight timeline.
    id: protocol.id,
    title: recognitionOnly ? 'Recognition Only' : 'Overnight Recognition',
    summary: recognitionOnly
      ? 'Recognition practice with no background sound, then your signal alone at the planned times during sleep.'
      : `Recognition practice shaped around the ${environment} before later signals return during sleep.`,
    durationLabel: `${durationLabel(Math.round(protocol.totalDurationMs / 60_000))} · Overnight`,
    overnight: { sleepOnsetDelayMs: scaledPreparationDurationMs, recognitionSignalId: protocol.signalId },
    timeline: {
      ...base.timeline,
      id: protocol.id,
      title: recognitionOnly ? 'Recognition Only' : 'Overnight Recognition',
      endPolicy: 'protocolControlled',
      protocolVersion: protocol.schemaVersion,
      // Fresh each night: without a seed the engine reuses one derived from the journey id.
      seed,
      stages: [
        ...preparationStages.map((stage, index) => recognitionOnly ? {
          // Keeps each stage's master level and its cue events; every continuous layer is off. The
          // engine blends the first stage from the default config (which carries a tone), so it must not fade.
          ...stage,
          transitionMs: index === 0 ? 0 : stage.transitionMs,
          spatialEvents: stage.spatialEvents?.map(event => (
            event.type === 'cue' ? { ...event, cueFadeInMs: RECOGNITION_ONLY_CUE_FADE_IN_MS } : event
          )),
          target: { ...stage.target, ...SILENT_BED },
        } : {
          ...stage,
          target: {
            ...stage.target,
            toneGain: typeof stage.target.toneGain === 'number'
              ? toneGainForEnvironment(stage.target.toneGain, environment)
              : undefined,
            environment,
            environmentGain: stage.id === 'release' ? gain * 0.55 : gain,
            environmentIntensity: feel === 'immersive' ? 0.68 : feel === 'deep' ? 0.5 : 0.34,
            ...identityPatch(environment, 'preparation', feel),
            ...binauralForWorld(environment, stage.id, stage.target),
            ...(typeof stage.target.noiseGain === 'number'
              ? noiseForWorld(environment, { noiseColor: stage.target.noiseColor ?? null, noiseGain: stage.target.noiseGain })
              : {}),
            ...mirrorPatch(
              environment,
              'preparation',
              typeof stage.target.noiseGain === 'number'
                ? noiseForWorld(environment, { noiseColor: stage.target.noiseColor ?? null, noiseGain: stage.target.noiseGain }).noiseGain
                : undefined,
            ),
          },
        }),
        ...overnightStages,
      ],
    },
  };
}
