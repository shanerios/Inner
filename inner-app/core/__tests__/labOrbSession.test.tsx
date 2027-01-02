import React from 'react';
import { expect, it, jest } from '@jest/globals';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { LabOrbSession, useLabOrbs } from '../../components/LabOrbSession';
import { personalOrbSeed } from '../personalOrb';

let mockOrbs = true;
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../innerLab', () => ({ INNER_LAB_BUILD: false, get PROCEDURAL_ORBS() { return mockOrbs; } }));
jest.mock('../personalOrb', () => ({ personalOrbSeed: jest.fn(async () => 123456789) }));

let session: ReturnType<typeof useLabOrbs>;
function Observer() {
  session = useLabOrbs();
  return null;
}
async function launch() {
  let app!: ReactTestRenderer;
  await act(async () => { app = TestRenderer.create(<LabOrbSession><Observer /></LabOrbSession>); });
  return app;
}

it('defaults to Mine in an orb candidate and resets the artwork comparison on cold launch', async () => {
  mockOrbs = true;
  const first = await launch();
  expect(session[0]).toBe(true);
  expect(session[2]).toBe(123456789);
  act(() => session[1](false));
  expect(session[0]).toBe(false);
  act(() => first.unmount());
  const next = await launch();
  expect(session[0]).toBe(true);
  expect(session[2]).toBe(123456789);
  act(() => next.unmount());
});

it('does not load a seed or enable rendering when orbs are disabled', async () => {
  mockOrbs = false;
  jest.mocked(personalOrbSeed).mockClear();
  const app = await launch();
  act(() => session[1](true));
  expect(session[0]).toBe(false);
  expect(personalOrbSeed).not.toHaveBeenCalled();
  act(() => app.unmount());
});
