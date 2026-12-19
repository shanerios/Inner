import type { ProceduralAudioConfig } from './types';

/**
 * How much of the shared spatial layer each world asks for (0 to 1; see WorldSpace.kt): its sound split into bands that lean
 * slowly from side to side, widened, with a large soft room round it. The Mirror has its own space, and the worlds that already
 * carry a large room of their own (Temple, Cosmic, Abyssal) stay as they were until they are listened to one by one.
 */
export const WORLD_SPACE: Partial<Record<NonNullable<ProceduralAudioConfig['environment']>, number>> = {
  ocean: 1,
  forest: 1,
  fire: 1,
};

export function worldSpacePatch(environment: ProceduralAudioConfig['environment']): Pick<ProceduralAudioConfig, 'worldSpace'> | Record<string, never> {
  const level = environment ? WORLD_SPACE[environment] ?? 0 : 0;
  return level > 0 ? { worldSpace: level } : {};
}
