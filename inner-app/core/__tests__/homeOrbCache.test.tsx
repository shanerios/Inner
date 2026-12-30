import React from 'react';
import { AppState, Image, View } from 'react-native';
import { expect, it, jest } from '@jest/globals';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import LabProceduralOrb from '../../components/LabProceduralOrb';

jest.mock('../../core/innerLab', () => ({ INNER_LAB_BUILD: true }));
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));

it('hands off to a native image, retains lighting and reuses only matching Home frames', () => {
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  const render = (fingerprint = 1, size = 200, active = true) => (
    <LabProceduralOrb cacheFrame active={active} material="inner" size={size}
      fingerprint={fingerprint} fallback={42}><View testID="light" /></LabProceduralOrb>
  );
  let screen!: ReactTestRenderer;
  act(() => { screen = TestRenderer.create(render()); });
  const web = () => screen.root.findAllByType('WebView');
  const image = () => screen.root.findAllByType(Image).find(i => i.props.source.uri);
  const light = () => screen.root.findAll(n => n.props.testID === 'light');
  expect(web()[0].props.source.html).toContain("canvas.toDataURL('image/png')");
  act(() => web()[0].props.onMessage({ nativeEvent: { data: 'data:image/png;base64,iVBORw0KGgo=' } }));
  expect(web()).toHaveLength(0);
  expect(light()).toHaveLength(0);
  act(() => image()!.props.onLoad());
  expect(light().length).toBeGreaterThan(0);
  act(() => screen.update(render(1, 200, false)));
  act(() => screen.update(render()));
  expect(web()).toHaveLength(0);
  expect(image()).toBeDefined();
  act(() => screen.update(render(2)));
  expect(web()).toHaveLength(1);
  act(() => screen.update(render(1, 310)));
  expect(web()).toHaveLength(1);
  act(() => screen.update(render()));
  act(() => image()!.props.onError());
  expect(screen.root.findAllByType(Image)[0].props.source).toBe(42);
  act(() => screen.update(render(1, 200, false)));
  act(() => screen.update(render()));
  expect(web()).toHaveLength(1);
  act(() => screen.unmount());
});
