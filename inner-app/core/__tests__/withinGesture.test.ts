import { describe, expect, it } from '@jest/globals';
import { spreadProgress, startOrbSpread } from '../withinGesture';
import { WITHIN_CONTROLS } from '../withinOrb';

const orb = { cx: 150, cy: 220, hitDiameter: 100 };

describe('Within entry', () => {
  it('accepts two fingers straddling either side of the rim', () => {
    expect(startOrbSpread([{ x: 90, y: 220 }, { x: 210, y: 220 }], orb)).toBe(120);
    expect(spreadProgress(120, 180)).toBe(1);
  });
  it('requires a deliberate outward spread', () => {
    expect(spreadProgress(70, 40)).toBe(0);
    expect(spreadProgress(24, 40)).toBeLessThan(1);
    expect(spreadProgress(0, 200)).toBe(0);
  });
  it('rejects taps, off-orb starts and whole-screen gestures', () => {
    expect(startOrbSpread([{x:150,y:220}], orb)).toBe(0);
    expect(startOrbSpread([{x:150,y:20},{x:150,y:60}], orb)).toBe(0);
    expect(startOrbSpread([{x:0,y:220},{x:300,y:220}], orb)).toBe(0);
  });
});

function inspector() {
  const events: string[] = [];
  const send = new Function('document','canvas','window','horizontal','notify',`
    ${WITHIN_CONTROLS}
    return (type, span) => touch({type,preventDefault(){},touches:span?
      [{clientX:0,clientY:0},{clientX:span,clientY:0}]:[]});
  `)({addEventListener(){}},{style:{}},{},1,(msg:string)=>events.push(msg));
  return {events, pinch:(start:number,end:number,cancel=false)=>{
    send('touchstart',start);
    send('touchmove',end);
    send(cancel?'touchcancel':'touchend',0);
  }};
}

describe('Within return', () => {
  it('only returns after release of a deliberate pinch from rest', () => {
    const {pinch,events}=inspector();
    pinch(200,130);
    expect(events).toEqual(['within-touch','within-close','within-release']);
  });
  it('keeps zoom out separate from returning home', () => {
    const {pinch,events}=inspector();
    pinch(100,200);
    pinch(200,50);
    expect(events).not.toContain('within-close');
    pinch(200,110);
    expect(events.filter(e=>e==='within-close')).toHaveLength(1);
  });
  it('cancels a small or interrupted pinch', () => {
    const {pinch,events}=inspector();
    pinch(200,150);
    pinch(200,85,true);
    expect(events).not.toContain('within-close');
  });
});
