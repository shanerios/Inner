import { expect, it, jest } from '@jest/globals';
import { creditOrbPractice, watchOrbGrowth, clearOrbGrowth, growthStage } from '../orbEvolution';
import { makeLabOrbHtml } from '../labOrbHtml';
import { recordPracticeActivity, finishPracticeActivity } from '../practiceHistory';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

it('counts each local practice day once, retains growth after breaks and caps it', async () => {
  await clearOrbGrowth();
  const day = (n: number) => new Date(2026, 0, n, 12).getTime();
  await creditOrbPractice(day(1)); // No Lab subscriber
  const counts: number[] = [];
  const stop = watchOrbGrowth(days => counts.push(days));
  await Promise.all([creditOrbPractice(day(2)), creditOrbPractice(day(2) + 500)]);
  await creditOrbPractice(day(12));
  await creditOrbPractice(day(9));
  expect(counts).toEqual([0, 1, 2]);
  stop();
  const stopAgain = watchOrbGrowth(days => counts.push(days));
  for (let n = 13; n <= 50; n++) await creditOrbPractice(day(n));
  expect(counts.slice(3)).toEqual(Array.from({ length: 29 }, (_, i) => i + 2));
  await clearOrbGrowth();
  expect(counts.at(-1)).toBe(0);
  stopAgain();
});

it('excludes short player visits and counts a minute only once', async () => {
  const days: number[] = [];
  const stop = watchOrbGrowth(n => days.push(n));
  const start = new Date(2026, 0, 1, 12).getTime();
  for (const elapsed of [5000, 60000]) {
    const id = String(elapsed);
    await recordPracticeActivity({ id, type: 'guardian', contentTitle: 'test', startedAt: start });
    await finishPracticeActivity(id, start + elapsed);
  }
  await clearOrbGrowth();
  expect(days).toEqual([0, 1, 0]);
  stop();
});

it('evolves only Mine at the four milestones on every material', () => {
  expect([0,2,3,6,7,13,14,29,30].map(growthStage)).toEqual([0,0,1,1,2,2,3,3,4]);
  for (const face of ['inner','guardian','ember'] as const) {
    expect(makeLabOrbHtml(face, 300, false, 123456789, true, 4)).toContain('let growth=1;');
    expect(makeLabOrbHtml(face, 300, false, 1, true, 4)).toContain('let growth=0;');
  }
});
