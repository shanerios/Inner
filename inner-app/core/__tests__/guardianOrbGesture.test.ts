import { describe, expect, it } from '@jest/globals';
import {
  createGuardianPanTracker,
  guardianPanIntent,
  isGuardianReveal,
  startsOnOrb,
  type GuardianPanThresholds,
} from '../guardianOrbGesture';

const t: GuardianPanThresholds = { activateUp: 8, revealUp: 34, revealVelocity: 500, minFastUp: 12, maxDrift: 36 };
const orb = { cx: 200, cy: 400, hitDiameter: 150 };

describe('guardian orb pan', () => {
  it('accepts a slow upward pan that begins on the orb', () => {
    expect(startsOnOrb(205, 420, orb)).toBe(true);
    expect(isGuardianReveal(4, -36, -80, t)).toBe(true);
  });

  it('accepts a quick upward swipe before it travels far', () => {
    expect(isGuardianReveal(2, -14, -900, t)).toBe(true);
  });

  it('rejects too little movement', () => {
    expect(isGuardianReveal(0, -20, -100, t)).toBe(false);
    expect(isGuardianReveal(0, -6, -2_000, t)).toBe(false);
  });

  it('rejects downward movement', () => {
    expect(isGuardianReveal(0, 40, 800, t)).toBe(false);
    expect(guardianPanIntent(0, 10, t)).toBe('fail');
  });

  it('allows some drift but rejects a mostly sideways drag', () => {
    expect(isGuardianReveal(40, -40, -100, t)).toBe(true);
    expect(isGuardianReveal(80, -36, -100, t)).toBe(false);
    expect(guardianPanIntent(60, -4, t)).toBe('fail');
  });

  it('claims the touch only once it moves upward', () => {
    expect(guardianPanIntent(0, -4, t)).toBe('wait');
    expect(guardianPanIntent(3, -9, t)).toBe('activate');
  });

  it('ignores a gesture that begins outside the orb', () => {
    expect(startsOnOrb(200, 600, orb)).toBe(false);
    const tracker = createGuardianPanTracker(t);
    tracker.begin(200, 600, orb);
    expect(tracker.update(0, -60, -900)).toBe(false);
    expect(tracker.end(0, -60, -900)).toBe(false);
  });

  it('does not need the finger to end inside the orb', () => {
    const tracker = createGuardianPanTracker(t);
    tracker.begin(200, 400, orb);
    expect(tracker.end(10, -200, -50)).toBe(true);
  });

  it('triggers only once per gesture', () => {
    const tracker = createGuardianPanTracker(t);
    tracker.begin(200, 400, orb);
    expect(tracker.update(0, -20, -100)).toBe(false);
    expect(tracker.update(0, -36, -100)).toBe(true);
    expect(tracker.update(0, -60, -100)).toBe(false);
    expect(tracker.end(0, -80, -100)).toBe(false);
    tracker.begin(200, 400, orb);
    expect(tracker.update(0, -40, -100)).toBe(true);
  });

  it('reveals once for a gesture attached to the orb itself', () => {
    const tracker = createGuardianPanTracker(t);
    tracker.beginOnOrb();
    expect(tracker.update(2, -20, -60)).toBe(false);
    expect(tracker.update(4, -35, -60)).toBe(true);
    expect(tracker.end(4, -50, -60)).toBe(false);
  });

  it('applies the same rules to a mirrored downward drag on the Guardian orb', () => {
    const tracker = createGuardianPanTracker(t);
    const down = (dx: number, dy: number, vy: number) => tracker.update(dx, -dy, -vy);
    tracker.beginOnOrb();
    expect(down(0, 20, 60)).toBe(false);
    expect(down(3, 36, 60)).toBe(true);
    expect(down(3, 60, 60)).toBe(false);
  });
});
