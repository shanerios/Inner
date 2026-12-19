import { describe, expect, it } from '@jest/globals';
import { DEFAULT_PROCEDURAL_AUDIO_CONFIG, normalizeProceduralAudioConfig } from '../config';
import { WORLD_SPACE, worldSpacePatch } from '../worldSpace';
import { overnightJourney } from '../overnightJourney';
import { compileOvernightProtocol, createRecognitionOvernightProtocol } from '../overnightProtocol';
import { compileAudioJourneyTimeline } from '../timeline';

describe('the shared world space layer', () => {
  it('asks for full space in Ocean, Forest and Fire, half in Temple, Cosmic and Abyssal, none elsewhere, within 0 to 1', () => {
    expect(worldSpacePatch('ocean')).toEqual({ worldSpace: 1 });
    expect(worldSpacePatch('forest')).toEqual({ worldSpace: 1 });
    expect(worldSpacePatch('fire')).toEqual({ worldSpace: 1 });
    for (const environment of ['temple', 'abyssal', 'cosmic'] as const) expect(worldSpacePatch(environment)).toEqual({ worldSpace: 0.5 });
    for (const environment of ['mirror', 'none', 'wind', 'sanctum'] as const) {
      expect(worldSpacePatch(environment)).toEqual({});
    }
    expect(Object.values(WORLD_SPACE).every(level => level! >= 0 && level! <= 1)).toBe(true);
    expect(normalizeProceduralAudioConfig({ worldSpace: 4 }).worldSpace).toBe(1);
    expect(normalizeProceduralAudioConfig({ worldSpace: 0 }).worldSpace).toBeUndefined();
  });

  it.each(['ocean', 'forest', 'fire'] as const)('is on in every stage of a %s night, and off in the Mirror', environment => {
    const stagesFor = (world: Parameters<typeof overnightJourney>[0]) => {
      const protocol = compileOvernightProtocol(createRecognitionOvernightProtocol({
        sleepDurationMinutes: 480, environment: world, signalId: 'bell', cuePlan: 'standard',
      }), DEFAULT_PROCEDURAL_AUDIO_CONFIG);
      return compileAudioJourneyTimeline(overnightJourney(world, 'gentle', protocol, false, 1).timeline, DEFAULT_PROCEDURAL_AUDIO_CONFIG).stages;
    };
    for (const stage of stagesFor(environment)) expect(stage.config.worldSpace).toBe(1);
    for (const stage of stagesFor('mirror')) expect(stage.config.worldSpace ?? 0).toBe(0);
  });
});
