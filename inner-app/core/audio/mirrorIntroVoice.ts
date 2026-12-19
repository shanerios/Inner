import { bundledClipLocation } from './inductionVoice';
import { MIRROR_INTRO_LINE3_LIFT, MIRROR_INTRO_VOICE_CLIP_IDS, MIRROR_INTRO_VOICE_GAIN, type MirrorIntroVoiceClipId } from './mirrorIntroVoiceIds';

export { MIRROR_INTRO_VOICE_CLIP_IDS, MIRROR_INTRO_VOICE_GAIN, type MirrorIntroVoiceClipId };

/**
 * The introduction's spoken lines. They ship inside the app so the first moment never waits on the network, and are
 * resolved exactly as the Induction's are (see inductionVoice.ts). Mono 16-bit PCM, 44.1 kHz, each well under the engine's
 * twenty-second limit.
 */
const VOICE_ASSETS: Record<MirrorIntroVoiceClipId, number> = {
  'mirror-intro-1': require('../../assets/voice/mirror-intro-1.wav'),
  'mirror-intro-2': require('../../assets/voice/mirror-intro-2.wav'),
  'mirror-intro-3': require('../../assets/voice/mirror-intro-3.wav'),
  'mirror-intro-inner': require('../../assets/voice/mirror-intro-inner.wav'),
  'mirror-intro-descriptor': require('../../assets/voice/mirror-intro-descriptor.wav'),
  'mirror-intro-see': require('../../assets/voice/mirror-intro-see.wav'),
};

export type MirrorIntroVoiceClip = { id: string; uri: string; gain: number };

export type MirrorIntroVoiceResolution = { clips: MirrorIntroVoiceClip[] | null; failure?: string };

/** All or nothing: a half-voiced introduction would be stranger than one with its on-screen words only. Never throws. */
export async function resolveMirrorIntroVoiceClips(): Promise<MirrorIntroVoiceResolution> {
  const clips: MirrorIntroVoiceClip[] = [];
  for (const id of Object.values(MIRROR_INTRO_VOICE_CLIP_IDS)) {
    try {
      const { uri, how } = await bundledClipLocation(VOICE_ASSETS[id]);
      if (!uri) return { clips: null, failure: `${id}: no uri (${how})` };
      clips.push({ id, uri, gain: id === MIRROR_INTRO_VOICE_CLIP_IDS.line3 ? MIRROR_INTRO_VOICE_GAIN * MIRROR_INTRO_LINE3_LIFT : MIRROR_INTRO_VOICE_GAIN });
    } catch (error) {
      return { clips: null, failure: `${id}: ${String((error as Error)?.message ?? error).slice(0, 160)}` };
    }
  }
  return { clips };
}
