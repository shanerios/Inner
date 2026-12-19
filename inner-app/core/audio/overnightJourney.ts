import { FACTORY_AUDIO_JOURNEYS, type FactoryAudioJourney } from './factoryJourneys';
import { identityPatch } from './identityArc';
import { worldSpacePatch } from './worldSpace';
import { MIRROR_SLEEP_MINUTES, mirrorLevelsSaid, mirrorPatch, mirrorSleepStage } from './mirrorNight';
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
  const mirror = environment === 'mirror';
  // The Mirror's sleep is staged by how long it has lasted, counted from the end of the descent.
  const sleepBeginsMs = protocol.phases.find(phase => phase.kind === 'descent')?.endsAtMs ?? 0;
  const overnightStages = protocol.phases
    .filter(phase => phase.kind !== 'preparation')
    .flatMap(phase => {
      const backgroundDuckGain = phase.events
        ?.flatMap(event => event.actions)
        .find(action => action.kind === 'duckAudio')?.gain ?? 1;
      // Native stages are at most four hours; the Mirror also cuts its long sleep where its night changes.
      const cuts = new Set<number>();
      for (let at = maxNativeStageMs; at < phase.durationMs; at += maxNativeStageMs) cuts.add(at);
      if (mirror && phase.kind === 'sleepProtection') {
        for (const minutes of [MIRROR_SLEEP_MINUTES.early, MIRROR_SLEEP_MINUTES.late]) {
          const at = sleepBeginsMs + minutes * 60_000 - phase.startsAtMs;
          if (at > 0 && at < phase.durationMs) cuts.add(at);
        }
      }
      const edges = [0, ...[...cuts].sort((a, b) => a - b), phase.durationMs];
      return edges.slice(0, -1).map((chunkStartMs, index) => {
        const durationMs = edges[index + 1] - chunkStartMs;
        const mirrorStage = !mirror ? undefined
          : phase.kind === 'descent' ? 'descent' as const
          : phase.kind === 'return' ? undefined
          : mirrorSleepStage((phase.startsAtMs + chunkStartMs - sleepBeginsMs) / 60_000);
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
            ...(mirror ? mirrorLevelsSaid(phase.audioConfig) : {}),
            ...worldSpacePatch(environment),
            ...(mirrorStage ? mirrorPatch(environment, mirrorStage, phase.audioConfig.noiseGain) : {}),
            ...(mirror && phase.kind === 'return' ? { mirrorAnchor: 0 } : {}),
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
          // The engine blends the first stage from its default config, which carries a 528 Hz tone: a stage that fades in from
          // it is heard as a tone that starts and falls away. The first stage begins at its own levels; the journey's
          // fade-in makes the start gentle.
          transitionMs: index === 0 ? 0 : stage.transitionMs,
          target: {
            ...stage.target,
            toneGain: typeof stage.target.toneGain === 'number'
              ? toneGainForEnvironment(stage.target.toneGain, environment)
              : undefined,
            environment,
            environmentGain: stage.id === 'release' ? gain * 0.55 : gain,
            environmentIntensity: feel === 'immersive' ? 0.68 : feel === 'deep' ? 0.5 : 0.34,
            ...identityPatch(environment, 'preparation', feel),
            ...worldSpacePatch(environment),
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
