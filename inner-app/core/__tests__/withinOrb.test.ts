import { describe, expect, it } from '@jest/globals';
import { fingerprints, describeFingerprint } from '../orbFingerprints';
import { makeLabOrbHtml } from '../labOrbHtml';
import { WITHIN_CONTROLS, withinEngineSource } from '../withinOrb';

describe('Within', () => {
  it('keeps the interactive shader and gesture handlers out of ordinary orbs', () => {
    for (const material of ['guardian', 'inner'] as const) {
      const still = makeLabOrbHtml(material, 320);
      expect(still).not.toContain('withinControl');
      expect(still).not.toContain('uniform mat3 uView');
      const inspect = makeLabOrbHtml(material, 320, true);
      expect(inspect).toContain('withinControl');
      expect(() => new Function(inspect.split('<script>')[1].split('</script>')[0])).not.toThrow();
    }
  });

  it('draws the chosen Home fingerprint once without installing inspection controls', () => {
    for (const face of ['inner', 'guardian', 'ember'] as const) {
      for (let index = 1; index < fingerprints.length; index++) {
        const home = makeLabOrbHtml(face, 320, false, index);
        expect(home).toContain(`let printIndex=${index};`);
        expect(home).not.toContain('withinControl');
        expect(home).not.toContain('touchstart');
        expect(home.match(/engine.draw\(/g)).toHaveLength(1);
      }
    }
  });

  it('describes the same resting curve across all materials for every preset and personal seed sample', () => {
    expect(describeFingerprint(0, 'inner')).toBeNull();
    for (const index of [...fingerprints.slice(1).map((_, i) => i + 1), 65536, 123456789, 2 ** 32 - 1]) {
      const inner = describeFingerprint(index, 'inner')!;
      expect(inner.feature).toBe('A blue vein');
      expect(describeFingerprint(index, 'guardian')).toEqual({ ...inner, feature: 'Gold dust' });
      expect(describeFingerprint(index, 'ember')).toEqual({ ...inner, feature: 'A copper seam' });
    }
  });

  it('transforms both surfaces and applies the inverse rotation to star positions', () => {
    const source = withinEngineSource();
    expect(source.match(/uniform mat3 uView/g)).toHaveLength(3);
    expect(source.match(/uView\*N/g)).toHaveLength(4);
    expect(source.match(/vec3 stone=uView\*N/g)).toHaveLength(2);
    expect(source).toContain('"uGrain","uTint","uPrint"');
    expect(source).toContain('gl.uniform4fv(shader.uniforms.uPrint,prints[printIndex])');
    expect(source).toContain('aFeature.xyz*uView');
    expect(source).toContain('["uView","uResolution"');
    expect(source).toContain('gl.uniformMatrix3fv');
    expect(source).toContain('Math.max(0,view[8])');
    expect(source).not.toContain('if(abs(uSurfaceAngle)');
  });

  it('turns on both axes, stays orthonormal, limits zoom and resets', () => {
    const test = new Function('document', 'window', 'canvas', 'requestAnimationFrame', 'setTimeout', 'clearTimeout', `
      const view=new Float32Array([1,0,0,0,1,0,0,0,1]), horizontal=1, stopped=false;
      ${WITHIN_CONTROLS}
      return {view,turn,magnify,control:window.withinControl,getZoom:()=>zoom};
    `)({ addEventListener() {} }, {}, { style: {} }, () => 1, () => 1, () => {});
    test.turn(Math.PI / 2, 0);
    expect(test.view[6]).toBeCloseTo(-1);
    test.control('reset');
    test.turn(0, Math.PI / 2);
    expect(test.view[7]).toBeCloseTo(1);
    for (let i=0; i<1000; i++) test.turn(Math.sin(i), Math.cos(i));
    const v = test.view;
    for (const i of [0, 3, 6]) {
      expect(Math.hypot(v[i], v[i+1], v[i+2])).toBeCloseTo(1, 5);
    }
    expect(v[0]*v[3]+v[1]*v[4]+v[2]*v[5]).toBeCloseTo(0, 5);
    test.magnify(8);
    expect(test.getZoom()).toBe(2.6);
    test.control('reset');
    expect(test.getZoom()).toBe(1);
    expect(Array.from(v)).toEqual([1,0,0,0,1,0,0,0,1]);
  });
});
