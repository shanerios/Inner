type Point = { x: number; y: number };
type Orb = { cx: number; cy: number; hitDiameter: number };

export function startOrbSpread(points: Point[], orb: Orb) {
  if (points.length !== 2 || orb.hitDiameter <= 0) return 0;
  const [a, b] = points;
  const { cx, cy, hitDiameter } = orb;
  // Allow fingertips to straddle the rim, but reject wide screen-level pinches.
  if (Math.hypot((a.x + b.x) / 2 - cx, (a.y + b.y) / 2 - cy) > hitDiameter * 0.6) return 0;
  if (points.some(p => Math.hypot(p.x - cx, p.y - cy) > hitDiameter * 0.95)) return 0;
  const span = Math.hypot(a.x - b.x, a.y - b.y);
  return span >= 12 ? span : 0;
}

export function spreadProgress(initial: number, span: number) {
  if (!(initial > 0)) return 0;
  // Require a deliberate movement even when two fingertips start very close.
  return Math.max(0, Math.min(1, (span - initial) / Math.max(32, initial * 0.5)));
}

export const WITHIN_IDLE_MS = 10000;
