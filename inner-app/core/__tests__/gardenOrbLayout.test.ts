import { describe, expect, it } from '@jest/globals';
import { gardenOrbLayout } from '../gardenOrbLayout';

describe('Garden orb', () => {
  it.each([[360, 640], [412, 915], [393, 852], [320, 568]])(
    'tracks the covered altar at %i × %i', (width, height) => {
      const { size, centerY } = gardenOrbLayout(width, height, 24);
      const scale = Math.max(width / 1080, height / 1920);
      expect(centerY).toBeCloseTo((height - 1920 * scale) / 2 + 326 * scale);
      expect(size).toBeCloseTo(190 * scale);
    },
  );

  it.each([[375, 667, 44], [430, 932, 62], [768, 1024, 24], [915, 412, 24]])(
    'keeps the entire breath above the title at %i × %i', (width, height, inset) => {
      const { size, centerY, hitSize } = gardenOrbLayout(width, height, inset);
      expect(hitSize).toBeGreaterThanOrEqual(size);
      expect(centerY + hitSize / 2).toBeLessThanOrEqual(height * 0.3 + 0.001);
      expect(size).toBeGreaterThan(0);
      expect(centerY - size * 0.53).toBeGreaterThanOrEqual(inset - 0.001);
      expect(centerY + size * 0.53).toBeLessThanOrEqual(height * 0.3 + 0.001);
    },
  );
});
