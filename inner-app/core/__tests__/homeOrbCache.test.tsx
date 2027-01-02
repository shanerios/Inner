import React from 'react';
import { AppState, Image, View } from 'react-native';
import { expect, it, jest } from '@jest/globals';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import LabProceduralOrb from '../../components/LabProceduralOrb';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../core/innerLab', () => ({ INNER_LAB_BUILD: false, PROCEDURAL_ORBS: true }));
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));

const mockFiles = new Map<string, string>();
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  EncodingType: { Base64: 'base64' },
  getInfoAsync: async (path: string) => ({ exists: mockFiles.has(path), size: mockFiles.get(path)?.length }),
  makeDirectoryAsync: async () => {},
  writeAsStringAsync: async (path: string, data: string) => { mockFiles.set(path, data); },
  moveAsync: async ({ from, to }: { from: string; to: string }) => {
    mockFiles.set(to, mockFiles.get(from)!);
    mockFiles.delete(from);
  },
  deleteAsync: async (path: string) => { mockFiles.delete(path); },
  readDirectoryAsync: async (dir: string) => [...mockFiles.keys()].filter(p => p.startsWith(dir)).map(p => p.slice(dir.length)),
}));

it('hands off to a native image, retains lighting and reuses only matching Home frames', async () => {
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  const render = (fingerprint = 1, size = 200, active = true) => (
    <LabProceduralOrb cacheFrame active={active} material="inner" size={size}
      fingerprint={fingerprint} fallback={42}><View testID="light" /></LabProceduralOrb>
  );
  let screen!: ReactTestRenderer;
  await act(async () => { screen = TestRenderer.create(render()); });
  const web = () => screen.root.findAllByType('WebView');
  const image = () => screen.root.findAllByType(Image).find(i => i.props.source.uri);
  const light = () => screen.root.findAll(n => n.props.testID === 'light');
  expect(web()[0].props.source.html).toContain("canvas.toDataURL('image/png')");
  act(() => web()[0].props.onMessage({ nativeEvent: { data: 'data:image/png;base64,iVBORw0KGgo=' } }));
  expect(web()).toHaveLength(0);
  expect(light()).toHaveLength(0);
  await act(async () => image()!.props.onLoad());
  expect(light().length).toBeGreaterThan(0);
  const frame = image()!;
  await act(async () => screen.update(render(1, 200, false)));
  expect(screen.root.findAllByType(Image)).toHaveLength(1);
  expect(image()).toBe(frame);
  expect(light()).toHaveLength(0);
  await act(async () => screen.update(render()));
  expect(image()).toBe(frame);
  expect(light().length).toBeGreaterThan(0);
  act(() => screen.unmount());
  await act(async () => { screen = TestRenderer.create(render()); });
  expect(web()).toHaveLength(0);
  expect(image()!.props.source.uri).toMatch(/^file:.*home-inner.*-1.png$/);
  await act(async () => screen.update(render(2)));
  expect(web()).toHaveLength(1);
  await act(async () => screen.update(render(2, 200, false)));
  expect(web()).toHaveLength(0);
  expect(image()).toBeUndefined();
  await act(async () => screen.update(render(1, 310)));
  expect(web()).toHaveLength(1);
  await act(async () => screen.update(render()));
  act(() => image()!.props.onError());
  expect(screen.root.findAllByType(Image)[0].props.source).toBe(42);
  await act(async () => screen.update(render(1, 200, false)));
  await act(async () => screen.update(render()));
  expect(web()).toHaveLength(1);
  act(() => screen.unmount());
});

it('releases practice renderers without evicting Home or reusing temporary frames', async () => {
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  const render = (home: boolean) => (
    <LabProceduralOrb cacheFrame={home ? true : 'transient'} active material="inner"
      size={home ? 180 : 260} fingerprint={10} fallback={42}><View testID="breath" /></LabProceduralOrb>
  );
  let screen!: ReactTestRenderer;
  await act(async () => { screen = TestRenderer.create(render(true)); });
  const web = () => screen.root.findAllByType('WebView');
  const image = () => screen.root.findAllByType(Image).find(i => i.props.source.uri);
  const finish = async (suffix: string) => {
    act(() => web()[0].props.onMessage({ nativeEvent: { data: 'data:image/png;base64,iVBOR' + suffix } }));
    expect(web()).toHaveLength(0);
    await act(async () => image()!.props.onLoad());
    expect(screen.root.findAll(n => n.props.testID === 'breath').length).toBeGreaterThan(0);
  };
  await finish('home');
  await act(async () => screen.update(render(false)));
  await finish('practice');
  await act(async () => screen.update(render(true)));
  expect(image()!.props.source.uri).toContain('/home-inner/');
  await act(async () => screen.update(render(false)));
  expect(web()).toHaveLength(1);
  act(() => web()[0].props.onRenderProcessGone());
  expect(screen.root.findAllByType(Image)[0].props.source).toBe(42);
  act(() => screen.unmount());
});

it('loads a saved splash on a new mount and regenerates a corrupt image', async () => {
  const render = () => <LabProceduralOrb cacheFrame="splash" active material="inner" size={210} fingerprint={42} fallback={77} />;
  let screen!: ReactTestRenderer;
  const web = () => screen.root.findAllByType('WebView');
  const image = () => screen.root.findAllByType(Image).find(i => i.props.source.uri)!;
  await act(async () => { screen = TestRenderer.create(render()); });
  act(() => web()[0].props.onMessage({ nativeEvent: { data: 'data:image/png;base64,iVBORtest' } }));
  await act(async () => image().props.onLoad());
  act(() => screen.unmount());
  await act(async () => { screen = TestRenderer.create(render()); });
  expect(web()).toHaveLength(0);
  const path = image().props.source.uri;
  expect(path).toContain('/splash-inner/');
  expect(mockFiles.get(path)).toBe('iVBORtest');
  await act(async () => image().props.onError());
  expect(mockFiles.has(path)).toBe(false);
  expect(web()).toHaveLength(1);
  expect(screen.root.findAllByType(Image)[0].props.source).toBe(77);
  act(() => screen.unmount());
});

it('opens Within with the selected formation and keeps its WebView while browsing', () => {
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  const ref = { current: null };
  const render = (index: number) => (
    <LabProceduralOrb active material="guardian" size={270} fallback={42}
      inspectionRef={ref} fingerprint={index} inspectionStage={3} />
  );
  let screen!: ReactTestRenderer;
  act(() => { screen = TestRenderer.create(render(123456789)); });
  const web = () => screen.root.findAllByType('WebView')[0];
  const original = web();
  const source = original.props.source;
  expect(source.html).toContain('let growth=0.75;');
  expect(source.html).toContain('let printIndex=13;');
  act(() => screen.update(render(6)));
  expect(web()).toBe(original);
  expect(web().props.source).toBe(source);
  act(() => screen.unmount());
});

it.each(['inner', 'guardian', 'ember'] as const)('restores %s artwork if iOS terminates the live renderer', material => {
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  let screen!: ReactTestRenderer;
  act(() => {
    screen = TestRenderer.create(<LabProceduralOrb active material={material} size={260}
      inspectionRef={{ current: null }} fallback={77} fingerprint={123456789} />);
  });
  const web = screen.root.findAllByType('WebView')[0];
  act(() => web.props.onMessage({ nativeEvent: { data: 'orb-ready' } }));
  expect(screen.root.findAllByType(Image)).toHaveLength(0);
  act(() => web.props.onContentProcessDidTerminate());
  expect(screen.root.findAllByType('WebView')).toHaveLength(0);
  expect(screen.root.findAllByType(Image)[0].props.source).toBe(77);
  act(() => screen.unmount());
});

it('keeps the fallback visible if Flame times out without a frame', () => {
  jest.useFakeTimers();
  let screen!: ReactTestRenderer;
  try {
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
    act(() => { screen = TestRenderer.create(<LabProceduralOrb active material="ember"
      size={260} cacheFrame="transient" fallback={77} />); });
    expect(screen.root.findAllByType('WebView')).toHaveLength(1);
    act(() => { jest.advanceTimersByTime(8000); });
    expect(screen.root.findAllByType('WebView')).toHaveLength(0);
    expect(screen.root.findAllByType(Image)[0].props.source).toBe(77);
  } finally {
    act(() => screen?.unmount());
    jest.useRealTimers();
  }
});
