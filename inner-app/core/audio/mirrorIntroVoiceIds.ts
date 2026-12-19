/**
 * The ids of the Mirror introduction's spoken lines. Kept apart from the files themselves (core/audio/mirrorIntroVoice.ts)
 * so the journey, and the tests that read it, never load an audio asset.
 */
export const MIRROR_INTRO_VOICE_CLIP_IDS = {
  line1: 'mirror-intro-1',
  line2: 'mirror-intro-2',
  line3: 'mirror-intro-3',
  inner: 'mirror-intro-inner',
  descriptor: 'mirror-intro-descriptor',
  see: 'mirror-intro-see',
} as const;

export type MirrorIntroVoiceClipId = typeof MIRROR_INTRO_VOICE_CLIP_IDS[keyof typeof MIRROR_INTRO_VOICE_CLIP_IDS];

/** Level each clip plays at, as a multiple of the file (the files are levelled to -22 LUFS). To be set by ear on a device. */
export const MIRROR_INTRO_VOICE_GAIN = 10 ** (-3 / 20);

/** The third line is lifted 2 dB: over the build-up it sat only 1.4 dB above the bed. */
export const MIRROR_INTRO_LINE3_LIFT = 10 ** (2 / 20);
