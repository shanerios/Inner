import React from 'react';
import { AppState } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { hasInnerAccess } from '../../src/core/subscriptions/revenueCat';
import { creditOrbPractice } from '../orbEvolution';
import WithinScreen from '../../screens/WithinScreen';

jest.mock('../../src/core/subscriptions/revenueCat', () => ({
  hasInnerAccess: jest.fn(async () => false),
}));

const mockNavigation = { goBack: jest.fn(), isFocused: () => true };
let mockParams = { material: 'guardian', autoReturn: true };
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useIsFocused: () => true,
  useRoute: () => ({ params: mockParams }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'Gradient' }));
jest.mock('../../core/personalOrb', () => ({ personalOrbSeed: async () => 123456789 }));
jest.mock('../../core/innerLab', () => ({ INNER_LAB_BUILD: false, PROCEDURAL_ORBS: true }));
import { LabOrbSession } from '../../components/LabOrbSession';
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

  async function launch() {
    await act(async () => { screen = TestRenderer.create(<LabOrbSession><WithinScreen /></LabOrbSession>); });
    expect(orb()).toBeDefined();
  }

  it('waits for readiness and gives a full ten seconds after the last finger lifts', async () => {
    mockParams = { material: 'guardian', autoReturn: true };
    await launch();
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

  it('cycles twelve paired fingerprints, wraps and restores Original', async () => {
    mockParams = { material: 'guardian', autoReturn: true };
    await launch();
    act(() => orb().onReadyChange(true));
    const press = (accessibilityLabel: string) => {
      act(() => screen.root.findAll(node => node.props.accessibilityLabel === accessibilityLabel)[0].props.onPress());
    };
    const name = () => screen.root.findAll(node => node.props.accessibilityLiveRegion === 'polite')[0].props.children;
    expect(name()).toBe('Mine');
    press('Show original orb');
    expect(name()).toBe('Original');
    const seen = new Set();
    for (let i = 0; i < 12; i++) {
      press('Next fingerprint');
      seen.add(name());
    }
    expect(seen.size).toBe(12);
    expect(seen.has('Original')).toBe(false);
    press('Next fingerprint');
    expect(name()).toBe('Original');
    press('Previous fingerprint');
    const last = name();
    expect(last).toBe('Dusk');
    act(() => screen.root.findAll(node => node.props.accessibilityLabel === 'Inner' && node.props.accessibilityState?.selected === false)[0].props.onPress());
    expect(name()).toBe(last);
    press('Show original orb');
    expect(name()).toBe('Original');
  });

  it('keeps Mine on the ember face and returns to the named designs', async () => {
    await launch();
    act(() => orb().onReadyChange(true));
    const button = (name: string) => screen.root.findAll(n => n.props.accessibilityLabel === name)[0];
    const label = () => screen.root.findAll(n => n.props.accessibilityLiveRegion === 'polite')[0].props.children;
    act(() => button('Next fingerprint').props.onPress());
    expect(label()).toBe('Tide');
    await act(async () => { await button('My fingerprint').props.onPress(); });
    expect(label()).toBe('Mine');
    act(() => button('Flame').props.onPress());
    expect(orb().material).toBe('ember');
    expect(screen.root.findAll(n => n.props.testID === 'formation-detail')[0].props.children).toMatch(/^A copper seam /);
    expect(label()).toBe('Mine');
    act(() => button('Next fingerprint').props.onPress());
    expect(label()).toBe('Tide');
  });

  it('previews growth only for Mine and returns to the actual stage', async () => {
    await launch();
    act(() => orb().onReadyChange(true));
    const preview = () => screen.root.findAll(n => n.props.accessibilityLabel === 'Preview fingerprint growth');
    const press = () => act(() => preview()[0].props.onPress());
    for (const days of [3, 7, 14, 30]) {
      press();
      expect(JSON.stringify(screen.toJSON())).toContain(days + ' practice days');
    }
    press();
    expect(JSON.stringify(screen.toJSON())).toContain('Preview growth');
    act(() => screen.root.findAll(n => n.props.accessibilityLabel === 'Next fingerprint')[0].props.onPress());
    expect(preview()).toHaveLength(0);
  });

  it('allows manual return with the timer off and ignores duplicate close events', async () => {
    mockParams = { material: 'inner', autoReturn: false };
    await launch();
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

  it('opens Within and grows the personal fingerprint without checking membership', async () => {
    mockParams = { material: 'inner', autoReturn: false };
    await launch();
    act(() => orb().onReadyChange(true));
    expect(orb().inspectionStage).toBe(0);
    await act(async () => {
      for (const day of [1, 2, 3]) await creditOrbPractice(new Date(2026, 5, day, 12).getTime());
    });
    for (const [label, material] of [['Guardians', 'guardian'], ['Flame', 'ember'], ['Inner', 'inner']]) {
      act(() => screen.root.findAll(n => n.props.accessibilityLabel === label)[0].props.onPress());
      expect(orb()).toMatchObject({ material, fingerprint: 123456789, inspectionStage: 1 });
    }
    expect(hasInnerAccess).not.toHaveBeenCalled();
  });
});
