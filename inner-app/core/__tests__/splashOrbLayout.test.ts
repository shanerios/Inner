import { describe, expect, it } from '@jest/globals';
import { getSplashLayout, SPLASH_ORB_REST_SCALE } from '../splashLayout';

describe('Splash handoff', () => {
  it.each([[1008, 2244], [320, 568], [393, 852], [768, 1024]])(
    'covers the baked rim without moving the center on %i × %i', (w, h) => {
      const { orbLeft, orbTop, shaderInset, shaderSize } = getSplashLayout(w, h);
      const scale = Math.max(w / 1395, h / 2487);
      const center = shaderInset + shaderSize / 2;
      expect(orbLeft + center).toBeCloseTo((w - 1395 * scale) / 2 + 706 * scale);
      expect(orbTop + center).toBeCloseTo((h - 2487 * scale) / 2 + 912 * scale);
      const diameter = shaderSize * SPLASH_ORB_REST_SCALE * 0.984;
      expect(diameter * 0.975).toBeGreaterThan(366 * scale);
      expect(diameter).toBeLessThan(366 * scale * 1.05);
    },
  );
});
