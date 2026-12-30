import React from 'react';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { expect, it, jest } from '@jest/globals';
import { useWithinSpread } from '../../hooks/useWithinSpread';

jest.mock('react-native-gesture-handler', () => ({
  Gesture: { Pinch: () => {
    const callbacks: Record<string, unknown> = {};
    const gesture = { callbacks, enabled: () => gesture, runOnJS: () => gesture,
      onTouchesDown(fn: unknown) { callbacks.down = fn; return gesture; },
      onTouchesMove(fn: unknown) { callbacks.move = fn; return gesture; },
      onEnd(fn: unknown) { callbacks.end = fn; return gesture; },
      onFinalize(fn: unknown) { callbacks.finalize = fn; return gesture; },
    };
    return gesture;
  }},
}));

it('clears the Home preview even when navigation interrupts gesture finalization', () => {
  const bounds = { current: { cx: 100, cy: 100, hitDiameter: 110 } };
  const start = jest.fn(), enter = jest.fn();
  let result!: ReturnType<typeof useWithinSpread>;
  let tree!: ReactTestRenderer;
  function Probe({ focused }: { focused: boolean }) {
    result = useWithinSpread(focused, bounds, start, enter);
    return null;
  }
  act(() => { tree = TestRenderer.create(<Probe focused />); });
  const callbacks = (result.gesture as any).callbacks;
  const fingers = (d: number) => ({ allTouches: [{x:100-d,y:100},{x:100+d,y:100}] });
  act(() => { callbacks.down(fingers(40)); callbacks.move(fingers(90)); });
  expect(result.progress).not.toBeNull();
  act(() => { callbacks.end({}, true); });
  expect(enter).toHaveBeenCalledTimes(1);
  expect(result.progress).toBeNull();
  act(() => { tree.update(<Probe focused={false} />); });
  act(() => { tree.update(<Probe focused />); });
  expect(result.progress).toBeNull();
  expect(result.multi.current).toBe(false);
  act(() => tree.unmount());
});
