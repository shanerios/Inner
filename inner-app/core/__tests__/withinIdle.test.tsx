import React from 'react';
import { AppState } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import WithinScreen from '../../screens/WithinScreen';

const mockNavigation = { goBack: jest.fn(), isFocused: () => true };
let mockParams = { material: 'guardian', autoReturn: true };
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useIsFocused: () => true,
  useRoute: () => ({ params: mockParams }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'Gradient' }));
jest.mock('../../components/LabOrbSession', () => ({ useLabOrbs: () => [true] }));
jest.mock('../../components/LabProceduralOrb', () => 'Orb');

describe('Within idle return', () => {
  let screen: ReactTestRenderer;
  const orb = () => screen.root.findAllByType('Orb')[0].props;
  const advance = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
  beforeEach(() => {
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
    mockNavigation.goBack.mockClear();
    jest.useFakeTimers();
  });
  afterEach(() => {
    act(() => screen.unmount());
    jest.useRealTimers();
  });

  it('waits for readiness and gives a full ten seconds after the last finger lifts', () => {
    mockParams = { material: 'guardian', autoReturn: true };
    act(() => { screen = TestRenderer.create(<WithinScreen />); });
    expect(orb().material).toBe('guardian');
    advance(15000);
    act(() => orb().onReadyChange(true));
    advance(9500);
    act(() => orb().onInspection('within-touch'));
    advance(20000);
    act(() => orb().onInspection('within-release'));
    advance(9999);
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    advance(1);
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('allows manual return with the timer off and ignores duplicate close events', () => {
    mockParams = { material: 'inner', autoReturn: false };
    act(() => { screen = TestRenderer.create(<WithinScreen />); });
    expect(orb().material).toBe('inner');
    act(() => orb().onReadyChange(true));
    advance(60000);
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    act(() => {
      orb().onInspection('within-close');
      orb().onInspection('within-close');
    });
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });
});
