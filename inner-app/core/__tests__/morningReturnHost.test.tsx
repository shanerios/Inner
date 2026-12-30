import React from 'react';
import { AppState } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { expect, it, jest } from '@jest/globals';
import MorningReturnHost from '../../components/MorningReturnHost';
import { useMorningReturnContinuation } from '../../components/MorningReturnContext';

jest.mock('../../components/MorningReturnModal', () => 'Reflection');
jest.mock('../morningReturn', () => ({
  ...jest.requireActual<typeof import('../morningReturn')>('../morningReturn'),
  loadFirstOpenMorningReturn: async () => ({ id: 'night' }),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

it('waits for Home readiness and keeps a closed return dismissed after Within', async () => {
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  let card!: ReturnType<typeof useMorningReturnContinuation>;
  function Observer() {
    card = useMorningReturnContinuation();
    return null;
  }
  const render = (route: string) => (
    <MorningReturnHost currentRouteName={route}><Observer /></MorningReturnHost>
  );
  let screen!: ReactTestRenderer;
  await act(async () => { screen = TestRenderer.create(render('Home')); });
  expect(card.modalVisible).toBe(false);
  act(() => card.setHomeEntryReady(true));
  expect(card.modalVisible).toBe(true);
  act(() => screen.root.findAllByType('Reflection')[0].props.onRequestClose());
  expect(card.visible).toBe(true);
  act(() => screen.update(render('Within')));
  act(() => screen.update(render('Home')));
  expect(card.visible).toBe(false);
  expect(card.modalVisible).toBe(false);
  act(() => screen.unmount());
});
