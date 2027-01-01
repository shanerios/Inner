import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_PROCEDURAL_AUDIO_CONFIG } from './config';
import type { FactoryAudioJourney } from './factoryJourneys';
import { compileAudioJourneyTimeline } from './timeline';

const STORAGE_KEY = 'inner.audio.personalized-lucid-journeys.v1';
const MAX_SAVED_JOURNEYS = 12;

type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;

export type SavedPersonalizedJourney = FactoryAudioJourney & {
  schemaVersion: 1;
  createdAt: number;
};

function parseSavedJourney(value: unknown): SavedPersonalizedJourney | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<SavedPersonalizedJourney>;
  if (candidate.schemaVersion !== 1 || typeof candidate.id !== 'string'
    || typeof candidate.title !== 'string' || typeof candidate.durationLabel !== 'string'
    || typeof candidate.summary !== 'string' || !candidate.timeline) return null;
  const title = candidate.title.trim().slice(0, 40);
  if (!title) return null;
  const saved: SavedPersonalizedJourney = {
    schemaVersion: 1,
    id: candidate.id.trim(),
    title,
    durationLabel: candidate.durationLabel.trim().slice(0, 32),
    summary: candidate.summary.trim().slice(0, 180),
    timeline: { ...candidate.timeline, title },
    createdAt: typeof candidate.createdAt === 'number' ? candidate.createdAt : 0,
  };
  try {
    compileAudioJourneyTimeline(saved.timeline, DEFAULT_PROCEDURAL_AUDIO_CONFIG);
    return saved;
  } catch {
    return null;
  }
}

/**
 * Like `loadPersonalizedJourneys`, but a storage failure or an unparseable list
 * is reported as `unreadable` instead of an empty list, so a caller deciding
 * access can tell "not saved" from "could not check".
 */
export async function readPersonalizedJourneys(
  storage: Storage = AsyncStorage,
): Promise<{ status: 'ok'; value: SavedPersonalizedJourney[] } | { status: 'unreadable' }> {
  try {
    const raw = await storage.getItem(STORAGE_KEY);
    if (!raw) return { status: 'ok', value: [] };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { status: 'unreadable' };
    return {
      status: 'ok',
      value: parsed
        .map(parseSavedJourney)
        .filter((journey): journey is SavedPersonalizedJourney => journey !== null)
        .slice(0, MAX_SAVED_JOURNEYS),
    };
  } catch {
    return { status: 'unreadable' };
  }
}

export async function loadPersonalizedJourneys(
  storage: Storage = AsyncStorage,
): Promise<SavedPersonalizedJourney[]> {
  try {
    const raw = await storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(parseSavedJourney)
      .filter((journey): journey is SavedPersonalizedJourney => journey !== null)
      .slice(0, MAX_SAVED_JOURNEYS);
  } catch {
    return [];
  }
}

export async function savePersonalizedJourney(
  name: string,
  journey: FactoryAudioJourney,
  storage: Storage = AsyncStorage,
  now: () => number = Date.now,
): Promise<SavedPersonalizedJourney[]> {
  const title = name.trim().slice(0, 40);
  if (!title) return loadPersonalizedJourneys(storage);
  const timestamp = now();
  const id = `personal-lucid-saved-${timestamp}-${Math.random().toString(36).slice(2, 8)}`;
  const saved: SavedPersonalizedJourney = {
    ...journey,
    schemaVersion: 1,
    id,
    title,
    timeline: { ...journey.timeline, id, title },
    createdAt: timestamp,
  };
  compileAudioJourneyTimeline(saved.timeline, DEFAULT_PROCEDURAL_AUDIO_CONFIG);
  const existing = await loadPersonalizedJourneys(storage);
  const next = [saved, ...existing].slice(0, MAX_SAVED_JOURNEYS);
  await storage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export async function deletePersonalizedJourney(
  id: string,
  storage: Storage = AsyncStorage,
): Promise<SavedPersonalizedJourney[]> {
  return editSavedJourney(id, null, storage);
}

export async function renamePersonalizedJourney(id: string, name: string, storage: Storage = AsyncStorage) {
  const title = name.trim().slice(0, 40);
  if (!title) throw new Error('Missing name');
  return editSavedJourney(id, title, storage);
}

// Preserve unknown fields and other entries, even when this version cannot play them.
async function editSavedJourney(id: string, title: string | null, storage: Storage) {
  const rows = JSON.parse((await storage.getItem(STORAGE_KEY)) ?? '[]');
  if (!Array.isArray(rows)) throw new Error('Unreadable journeys');
  const index = rows.findIndex(row => row?.id === id);
  if (index < 0) throw new Error('Journey not found');
  if (title === null) rows.splice(index, 1);
  else {
    rows[index].title = title;
    rows[index].timeline.title = title;
  }
  await storage.setItem(STORAGE_KEY, JSON.stringify(rows));
  return rows.map(parseSavedJourney).filter((row): row is SavedPersonalizedJourney => !!row).slice(0, MAX_SAVED_JOURNEYS);
}
