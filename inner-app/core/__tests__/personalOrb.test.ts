import { expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { personalOrbSeed } from '../personalOrb';
import { personalFormation, fingerprints } from '../orbFingerprints';
import { makeLabOrbHtml } from '../labOrbHtml';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

it('reuses the local formation and safely replaces invalid saved values', async () => {
  await AsyncStorage.clear();
  const [a,b] = await Promise.all([personalOrbSeed(), personalOrbSeed()]);
  expect(a).toBe(b);
  expect(await personalOrbSeed()).toBe(a);
  expect(personalFormation(a)).not.toBeNull();
  await AsyncStorage.setItem('inner.lab.orb.seed.v1', 'Infinity');
  expect(personalFormation(await personalOrbSeed())).not.toBeNull();
});

it('maps the same four values into each surface and keeps them inside the visual limits', () => {
  for (const seed of [0, 12, 13, -1, NaN, Infinity, 65535, 65536.1, 2 ** 32]) {
    expect(personalFormation(seed)).toBeNull();
  }
  for (const seed of [65536, 123456789, 2 ** 32 - 1]) {
    const formation = personalFormation(seed)!;
    expect(Math.abs(formation[1])).toBeLessThanOrEqual(.44);
    expect(Math.abs(formation[2])).toBeLessThanOrEqual(.74);
    for (const material of ['inner', 'guardian', 'ember'] as const) {
      const html = makeLabOrbHtml(material, 320, false, seed);
      expect(html).toContain(JSON.stringify(formation));
      expect(html).toContain('let printIndex=' + fingerprints.length + ';');
      expect(html.includes('vec3 rock=uView*N')).toBe(material === 'ember');
      const surface = material === 'ember' ? 'float fissure=' : material === 'guardian' ? 'float motes=' : 'float interior=';
      const fragment = html.split(material === 'guardian' ? 'GUARDIAN_FRAGMENT=' : 'INNER_FRAGMENT=')[1].split('";')[0];
      expect(fragment).toContain(surface);
    }
  }
});
