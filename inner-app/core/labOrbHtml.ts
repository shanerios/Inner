import { withinEngineSource, WITHIN_CONTROLS } from './withinOrb';
import { LAB_ORB_ENGINE_SOURCE } from './labOrbEngineSource';

export type LabOrbMaterial = 'inner' | 'guardian' | 'ember';

/** Draw once at device density (with headroom for existing native breath scaling). */
export function labOrbResolution(size: number, pixelRatio: number): number {
  if (!Number.isFinite(size) || size <= 0 || !Number.isFinite(pixelRatio) || pixelRatio <= 0) return 320;
  return Math.max(128, Math.min(1024, Math.ceil(size * pixelRatio * 1.25)));
}

// Canvas export excludes the CSS transform. Apply the same correction to the native image.
export function orbScaleX(material: LabOrbMaterial) {
  return material === 'ember' ? 1 : material === 'guardian' ? 0.993 : 0.975;
}

/** Local immutable document only. No network, stored user data, bitmap textures or animation loop. */
export function makeLabOrbHtml(material: LabOrbMaterial, resolution: number, inspect = false, fingerprint = 0, snapshot = false, stage = 0): string {
  const pixels = Math.max(128, Math.min(1024, Math.round(Number.isFinite(resolution) ? resolution : 320)));
  const selected = material === 'guardian' ? 'guardian' : 'inner';
  // Source images are 463px square, with a slightly elliptical blue orb and near-circular Guardian.
  const radius = selected === 'guardian' ? 0.974 : 0.984;
  const scaleX = orbScaleX(material);
  const ember = material === 'ember';
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; img-src 'none'; base-uri 'none'; form-action 'none'">
<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}canvas{display:block;width:100%;height:100%;transform:scaleX(${scaleX});pointer-events:${inspect ? 'auto' : 'none'};touch-action:none}</style></head>
<body><canvas id="orb" width="${pixels}" height="${pixels}"></canvas><script>
${inspect || fingerprint || ember ? 'const view=new Float32Array([1,0,0,0,1,0,0,0,1]);' + withinEngineSource(fingerprint, ember, stage) : LAB_ORB_ENGINE_SOURCE}
(function(){
  const canvas=document.getElementById('orb');
  let engine=null, stopped=false;
  function notify(message){window.ReactNativeWebView?.postMessage(message);}
  function fail(){if(stopped)return;stopped=true;try{engine?.dispose();}catch(e){}notify('orb-failed');}
  canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();fail();});
  window.addEventListener('pagehide',function(){stopped=true;try{engine?.dispose();}catch(e){}});
  try {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,depth:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
    if(!gl)throw new Error('WebGL unavailable');
    engine=createOrbEngine(gl);
    engine.prepare('${selected}');
    const pose={material:'${selected}',width:${pixels},height:${pixels},radius:${radius}};
    ${inspect ? 'const horizontal=' + scaleX + ';' + WITHIN_CONTROLS : ''}
    engine.draw(${(inspect || fingerprint) && selected === 'inner' ? '{...pose,detail:1.8}' : 'pose'});
    gl.finish();
    if(gl.isContextLost() || gl.getError()!==gl.NO_ERROR)throw new Error('Draw failed');
    // The native side only replaces the PNG after the procedural frame has been drawn.
    ${snapshot && !inspect
      ? "notify(canvas.toDataURL('image/png'));"
      : "requestAnimationFrame(function(){requestAnimationFrame(function(){if(!stopped)notify('orb-ready');});});"}
  } catch(e) { fail(); }
})();
</script></body></html>`;
}
