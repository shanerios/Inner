import type { ProceduralAudioConfig } from './types';

/**
 * How much of the shared spatial layer each world asks for (0 to 1; see WorldSpace.kt): its sound split into bands that lean
 * slowly from side to side, widened, with a large soft room round it. The Mirror has its own space.
 */
export const WORLD_SPACE: Partial<Record<NonNullable<ProceduralAudioConfig['environment']>, number>> = {
  ocean: 1,
  forest: 1,
  fire: 1,
  // These carry a large room of their own, so they take half the layer: less lean, less width and a smaller send.
  temple: 0.5,
  cosmic: 0.5,
  abyssal: 0.5,
};

export function worldSpacePatch(environment: ProceduralAudioConfig['environment']): Pick<ProceduralAudioConfig, 'worldSpace'> | Record<string, never> {
  const level = environment ? WORLD_SPACE[environment] ?? 0 : 0;
  return level > 0 ? { worldSpace: level } : {};
}
