import { beforeEach, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadSavedNights, writeNight, removeNight, type NightSettings } from '../savedNights';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const settings: NightSettings = {
  durationMinutes: 450, environment: 'ocean', feel: 'deep', signalId: 'bell',
  cuePlan: 'gentle', signalGainScale: .75, quietNight: true, recognitionOnly: false, voiceGuidance: false,
};
beforeEach(async () => { await AsyncStorage.clear(); });

it('keeps named nights independent through duplicate, update, rename and removal', async () => {
  const [first] = await writeNight('  Ocean  ', settings);
  expect(first.title).toBe('Ocean');
  const [copy] = await writeNight('Copy', first.settings);
  expect(copy.id).not.toBe(first.id);
  const changed = { ...settings, recognitionOnly: true, durationMinutes: 540 as const };
  await writeNight('Long night', changed, copy.id);
  expect(await loadSavedNights()).toEqual([{ ...copy, title: 'Long night', settings: changed }, first]);
  await removeNight(copy.id);
  expect(await loadSavedNights()).toEqual([first]);
});

it('rejects invalid input without replacing existing or unreadable data', async () => {
  const [night] = await writeNight('Night', settings);
  await expect(writeNight(' ', settings)).rejects.toThrow();
  await expect(writeNight('Bad', { ...settings, signalGainScale: 20 })).rejects.toThrow();
  expect(await loadSavedNights()).toEqual([night]);
  const key = 'inner.overnight.saved.v1';
  await AsyncStorage.setItem(key, 'broken');
  await expect(writeNight('New', settings)).rejects.toThrow();
  await expect(removeNight(night.id)).rejects.toThrow();
  expect(await AsyncStorage.getItem(key)).toBe('broken');
});
