import AsyncStorage from '@react-native-async-storage/async-storage';

export const growthDays = [0, 3, 7, 14, 30] as const;
const key = 'inner.lab.orb.growth.v1';
type Progress = { days: number; last: number };
let queue = Promise.resolve();
let listener: ((days: number) => void) | undefined;

export function growthStage(days: number) {
  return growthDays.filter(day => day <= days).length - 1;
}

async function read(): Promise<Progress> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return { days: 0, last: 0 };
  const value = JSON.parse(raw);
  if (!Number.isInteger(value?.days) || value.days < 0 || value.days > 30 ||
      !Number.isInteger(value.last) || value.last < 0) throw new Error('Invalid orb progress');
  return value;
}

// Only the Lab session subscribes. Keep a count and the last local calendar day,
// never session details, journal text or a record of missed days.
export function watchOrbGrowth(onChange: (days: number) => void) {
  listener = onChange;
  queue = queue.then(async () => {
    const progress = await read().catch(() => ({ days: 0 }));
    if (listener === onChange) onChange(progress.days);
  });
  return () => { if (listener === onChange) listener = undefined; };
}

export function creditOrbPractice(at: number) {
  if (!listener || !Number.isFinite(at)) return;
  const date = new Date(at);
  const last = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  if (!Number.isInteger(last)) return;
  queue = queue.then(async () => {
    const old = await read();
    if (last <= old.last || old.days >= 30) return;
    const days = old.days + 1;
    await AsyncStorage.setItem(key, JSON.stringify({ days, last }));
    listener?.(days);
  }).catch(() => { /* A cosmetic update must never interrupt practice. */ });
  return queue;
}

export function clearOrbGrowth() {
  queue = queue.then(async () => {
    await AsyncStorage.removeItem(key);
    listener?.(0);
  });
  const clearing = queue;
  queue = clearing.catch(() => {});
  return clearing;
}
