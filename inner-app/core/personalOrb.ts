import AsyncStorage from '@react-native-async-storage/async-storage';
import { isPersonalOrbSeed } from './orbFingerprints';

const key = 'inner.lab.orb.seed.v1';
let pending: Promise<number> | undefined;

// Local visual variation only. No account, journal or device identifiers.
export function personalOrbSeed() {
  return pending ??= (async () => {
    const saved = Number(await AsyncStorage.getItem(key));
    if (isPersonalOrbSeed(saved)) return saved;
    const seed = 65536 + Math.floor(Math.random() * (2 ** 32 - 65536));
    await AsyncStorage.setItem(key, String(seed));
    return seed;
  })().finally(() => { pending = undefined; });
}
