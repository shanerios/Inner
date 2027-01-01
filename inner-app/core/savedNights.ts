import AsyncStorage from '@react-native-async-storage/async-storage';
import { OVERNIGHT_WORLD_PROFILES, type OvernightAudioWorld } from './audio/worldProfiles';
import { RECOGNITION_SIGNALS, MIN_RECOGNITION_SIGNAL_GAIN_SCALE, MAX_RECOGNITION_SIGNAL_GAIN_SCALE, type RecognitionSignalId } from './recognitionSignals';
import type { LucidSignalCuePlan } from './lucidSignalPlans';

const key = 'inner.overnight.saved.v1';
export const NIGHT_DURATIONS = [420, 450, 480, 540] as const;
export type NightSettings = {
  durationMinutes: typeof NIGHT_DURATIONS[number];
  environment: OvernightAudioWorld;
  feel: 'gentle' | 'deep' | 'immersive';
  signalId: RecognitionSignalId;
  signalGainScale: number;
  cuePlan: LucidSignalCuePlan;
  recognitionOnly: boolean;
  quietNight: boolean;
  voiceGuidance: boolean;
};
export type SavedNight = { id: string; title: string; settings: NightSettings };

function valid(n: SavedNight) {
  const s = n?.settings;
  return typeof n?.id === 'string' && !!n.id && typeof n.title === 'string' && !!n.title.trim() &&
    s && NIGHT_DURATIONS.includes(s.durationMinutes) && OVERNIGHT_WORLD_PROFILES.some(w => w.id === s.environment) &&
    ['gentle','deep','immersive'].includes(s.feel) && RECOGNITION_SIGNALS.some(r => r.id === s.signalId) &&
    Number.isFinite(s.signalGainScale) && s.signalGainScale >= MIN_RECOGNITION_SIGNAL_GAIN_SCALE &&
    s.signalGainScale <= MAX_RECOGNITION_SIGNAL_GAIN_SCALE && ['standard','gentle'].includes(s.cuePlan) &&
    [s.recognitionOnly, s.quietNight, s.voiceGuidance].every(v => typeof v === 'boolean');
}

export async function loadSavedNights(): Promise<SavedNight[]> {
  const data = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
  if (!Array.isArray(data) || !data.every(valid)) throw new Error('Unreadable saved nights');
  return data;
}

// Only reusable controls belong here. Timing, seed, focus and learning are rebuilt at start.
export async function writeNight(title: string, settings: NightSettings, id?: string) {
  const list = await loadSavedNights();
  const item = { id: id ?? Date.now() + '-' + Math.random().toString(36).slice(2), title: title.trim().slice(0,40), settings };
  if (!valid(item) || (id && !list.some(n => n.id === id))) throw new Error('Invalid saved night');
  const next = [item, ...list.filter(n => n.id !== item.id)];
  await AsyncStorage.setItem(key, JSON.stringify(next));
  return next;
}

export async function removeNight(id: string) {
  const next = (await loadSavedNights()).filter(n => n.id !== id);
  await AsyncStorage.setItem(key, JSON.stringify(next));
  return next;
}
