import { describe, expect, it } from '@jest/globals';
import { labOrbResolution, makeLabOrbHtml } from '../labOrbHtml';

describe('Lab orb renderer document', () => {
  it('scales to native pixels, oversamples for existing breathing scale and bounds GPU work', () => {
    expect(labOrbResolution(100, 3)).toBe(375);
    expect(labOrbResolution(2, 1)).toBe(128);
    expect(labOrbResolution(1000, 4)).toBe(1024);
    expect(labOrbResolution(NaN, 2)).toBe(320);
  });

  it.each(['inner', 'guardian'] as const)('builds local, self-contained %s artwork', material => {
    const html = makeLabOrbHtml(material, 463);
    expect(html).toContain("engine.prepare('" + material + "')");
    expect(html).toContain('width="463" height="463"');
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain('orb-ready');
    expect(html).toContain('orb-failed');
    expect(html).not.toMatch(/<img\b|<script\s+src=|<link\b/i);
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    expect(script).toBeTruthy();
    expect(() => new Function(script!)).not.toThrow();
  });

  it.each(['inner', 'guardian', 'ember'] as const)('signals PNG fallback when WebGL is unavailable for %s', material => {
    const script = makeLabOrbHtml(material, 512).match(/<script>([\s\S]*?)<\/script>/)?.[1];
    const messages: string[] = [];
    const canvas = { addEventListener() {}, getContext: () => null };
    const bridge = { postMessage: (message: string) => messages.push(message) };
    new Function('window', 'document', script!)(
      { addEventListener() {}, ReactNativeWebView: bridge },
      { getElementById: () => canvas },
    );
    expect(messages).toEqual(['orb-failed']);
  });
});
