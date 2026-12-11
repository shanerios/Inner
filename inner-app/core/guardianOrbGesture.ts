/**
 * Decides whether an upward drag on the Home orb reveals the Guardian orb.
 *
 * The earlier upward Fling only recognised fast flicks, so slower, natural swipes were dropped. This accepts a short
 * upward drag or a quick one, allows some sideways drift, and ignores where the finger ends. Distances are in screen
 * points and come from the caller, already scaled for the device.
 */

export type OrbBounds = { cx: number; cy: number; hitDiameter: number };

export type GuardianPanThresholds = {
  /** Upward movement at which the gesture claims the touch from the other Home gestures. */
  activateUp: number;
  /** Upward movement that reveals the Guardian orb at any speed. */
  revealUp: number;
  /** Upward speed (points per second) that reveals it after only `minFastUp` of movement. */
  revealVelocity: number;
  minFastUp: number;
  /** Sideways drift always allowed; more is allowed as the drag gets longer. */
  maxDrift: number;
};

/** The gesture must begin within this share of the orb's hit diameter from its centre (radius), a little past the orb. */
export const ORB_GESTURE_REACH = 0.75;

export function startsOnOrb(x: number, y: number, orb: OrbBounds, reach: number = ORB_GESTURE_REACH): boolean {
  if (!(orb.hitDiameter > 0)) return false;
  return Math.hypot(x - orb.cx, y - orb.cy) <= orb.hitDiameter * reach;
}

function driftAllowed(dx: number, up: number, t: GuardianPanThresholds): boolean {
  return Math.abs(dx) <= t.maxDrift + Math.max(0, up) * 0.5;
}

/** While the finger moves: claim the touch, give it up to the other Home gestures, or keep waiting. */
export function guardianPanIntent(dx: number, dy: number, t: GuardianPanThresholds): 'activate' | 'fail' | 'wait' {
  const up = -dy;
  if (dy >= t.activateUp) return 'fail';
  if (!driftAllowed(dx, up, t)) return 'fail';
  return up >= t.activateUp ? 'activate' : 'wait';
}

/** True once the drag is far enough, or quick enough, upward without too much drift. */
export function isGuardianReveal(dx: number, dy: number, velocityY: number, t: GuardianPanThresholds): boolean {
  const up = -dy;
  if (up <= 0 || !driftAllowed(dx, up, t)) return false;
  if (up >= t.revealUp) return true;
  return velocityY <= -t.revealVelocity && up >= t.minFastUp;
}

/**
 * One gesture's state: where it began and whether it has already revealed. `update` and `end` return true at most once
 * per gesture, so a drag that keeps moving after the reveal cannot fire it again.
 */
export function createGuardianPanTracker(t: GuardianPanThresholds) {
  let onOrb = false;
  let fired = false;
  const check = (dx: number, dy: number, velocityY: number) => {
    if (!onOrb || fired || !isGuardianReveal(dx, dy, velocityY, t)) return false;
    fired = true;
    return true;
  };
  return {
    begin(x: number, y: number, orb: OrbBounds): boolean {
      onOrb = startsOnOrb(x, y, orb);
      fired = false;
      return onOrb;
    },
    /** For a gesture attached to the orb's own touch area, where the start is on the orb by construction. */
    beginOnOrb() {
      onOrb = true;
      fired = false;
    },
    update: check,
    end: check,
    reset() {
      onOrb = false;
      fired = false;
    },
  };
}
