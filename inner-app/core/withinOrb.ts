import { emberSurface } from './emberOrb';
import { fingerprints, fingerprintLight, personalFormation } from './orbFingerprints';
import { LAB_ORB_ENGINE_SOURCE } from './labOrbEngineSource';

// Shared by Within and single-frame fingerprint previews. Surface normals travel from view
// to material space. The glint vertices travel through the inverse (transpose).
export function withinEngineSource(index = 0, ember = false, stage = 0) {
  const presets: number[][] = fingerprints.map(([, ...values]) => values);
  const personal = personalFormation(index);
  if (personal) index = presets.push(personal) - 1;
  const engine = ember
    ? LAB_ORB_ENGINE_SOURCE.replace('vec3 col=lighting(lp,length(lp));', emberSurface)
    : LAB_ORB_ENGINE_SOURCE;
  return `let growth=${personal && Number.isInteger(stage) && stage >= 0 && stage <= 4 ? stage / 4 : 0};const prints=${JSON.stringify(presets)};let printIndex=${Number.isInteger(index) && presets[index] ? index : 0};\n` + engine
    .replace('col*=uExposure;', fingerprintLight(false, ember).replaceAll('\n', ' ') + 'col*=uExposure;')
    .replace('col+=uTint*vec3(-.024', fingerprintLight(true).replaceAll('\n', ' ') + 'col+=uTint*vec3(-.024')
    .replaceAll('uniform float uSurfaceAngle;', 'uniform float uSurfaceAngle; uniform mat3 uView; uniform vec4 uPrint; uniform float uGrowth;')
    .replaceAll('rotateY(N,uSurfaceAngle)', 'uView*N')
    .replace('if(abs(uSurfaceAngle)<.0001 && abs(uLightAngle)<.0001)', 'if(false)')
    .replace('vec3 p=vec3(c*aFeature.x+s*aFeature.z,aFeature.y,-s*aFeature.x+c*aFeature.z);', 'vec3 p=aFeature.xyz*uView;')
    .replace('"uGrain","uTint"', '"uGrain","uTint","uPrint","uGrowth"')
    .replace('["uResolution","uRadius"', '["uView","uResolution","uRadius"')
    // Negative corrections fit the original face only. Fade them as it turns.
    .replace('negative ? (.72-.30*Math.min(1,Math.abs(Math.sin(surface/2))*3)) : 1', 'negative ? .72*Math.pow(Math.max(0,view[8]),6) : 1')
    .replace('gl.useProgram(shader.p);', 'gl.useProgram(shader.p);gl.uniformMatrix3fv(shader.uniforms.uView,false,view);gl.uniform4fv(shader.uniforms.uPrint,prints[printIndex]);gl.uniform1f(shader.uniforms.uGrowth,growth);');
}

// Runs inside the local WebView. Keep a unit quaternion across drags so the
// sphere can turn over either pole without locking or slowly changing shape.
export const WITHIN_CONTROLS = `
let q=[0,0,0,1],zoom=1,previous=null,frame=0,refine=0;
function turn(dx,dy){
  const angle=Math.hypot(dx,dy);
  if(!angle)return;
  const k=Math.sin(angle/2)/angle,a=-dy*k,b=-dx*k,d=Math.cos(angle/2);
  const [x,y,z,w]=q;
  const next=[w*a+x*d-z*b,w*b+y*d+z*a,z*d+x*b-y*a,w*d-x*a-y*b];
  const length=Math.hypot(...next);
  q=next.map(n=>n/length);
  const [i,j,l,r]=q;
  view.set([1-2*(j*j+l*l),2*(i*j+r*l),2*(i*l-r*j),
    2*(i*j-r*l),1-2*(i*i+l*l),2*(j*l+r*i),
    2*(i*l+r*j),2*(j*l-r*i),1-2*(i*i+j*j)]);
}
function render(size){
  if(stopped)return;
  try {
    if(canvas.width!==size){canvas.width=size;canvas.height=size;}
    const inner=pose.material==='inner';
    engine.draw({...pose,width:size,height:size,detail:inner?1.8:1,
      lightAngle:inner?view[6]*.55:0,exposure:inner?1+.12*view[7]:1});
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)fail();
  }catch(e){fail();}
}
function redraw(){
  if(stopped)return;
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;render(Math.min(448,pose.width));});
  clearTimeout(refine);
  refine=setTimeout(()=>{if(!stopped)render(pose.width);},150);
}
function magnify(value){
  zoom=Math.min(2.6,Math.max(1,value));
  canvas.style.transform='scale('+zoom*horizontal+','+zoom+')';
}
function read(touches){
  const p=touches[0],s=touches[1];
  return !p?null:{x:p.clientX,y:p.clientY,span:s?Math.hypot(p.clientX-s.clientX,p.clientY-s.clientY):0};
}
let closeSpan=0,closeRatio=1,leaving=false;
function touch(event){
  event.preventDefault();
  const point=read(event.touches);
  if(event.type==='touchstart'){
    if(!previous)notify('within-touch');
    closeSpan=event.touches.length===2 && zoom===1 ? point.span : 0;
    closeRatio=1;
  }
  if(event.type==='touchcancel'){
    if(closeSpan&&closeRatio<1)magnify(1);
    closeSpan=0;
  }
  if(event.type==='touchend'&&closeSpan&&event.touches.length<2){
    if(closeRatio<=.7&&!leaving){
      leaving=true;
      notify('within-close');
    }else if(closeRatio<1)magnify(1);
    closeSpan=0;
  }
  if(!point)notify('within-release');
  if(event.type==='touchmove'&&point&&previous){
    if(point.span&&previous.span){
      // A pinch that starts magnified only zooms out. A fresh pinch at rest exits.
      if(closeSpan){
        closeRatio=point.span/closeSpan;
        if(closeRatio>1.04)closeSpan=0;
        if(closeRatio<1){
          const scale=Math.max(.66,closeRatio);
          canvas.style.transform='scale('+scale*horizontal+','+scale+')';
        }else magnify(closeRatio);
      }else magnify(zoom*point.span/previous.span);
    }
    else if(!point.span&&!previous.span){
      const factor=Math.PI/(canvas.clientWidth*zoom);
      turn((point.x-previous.x)*factor,(point.y-previous.y)*factor);
      redraw();
    }
  }
  previous=point;
}
for(const type of ['touchstart','touchmove','touchend','touchcancel'])
  document.addEventListener(type,touch,{passive:false});
window.withinFingerprint=function(index,formation,stage){
  const nextGrowth=index===${fingerprints.length} && Number.isInteger(stage) && stage>=0 && stage<=4 ? stage/4 : 0;
  if(index===${fingerprints.length} && Array.isArray(formation) && formation.length===4 && formation.every(Number.isFinite)){
    prints[index]=formation;
  }
  if(Number.isInteger(index)&&prints[index]&&(index!==printIndex||growth!==nextGrowth)){
    growth=nextGrowth;
    printIndex=index;
    render(pose.width);
  }
};
window.withinControl=function(action){
  if(action==='reset'){q=[0,0,0,1];view.set([1,0,0,0,1,0,0,0,1]);magnify(1);redraw();}
  if(action==='left'||action==='right'){turn(action==='left'?-.55:.55,0);redraw();}
  if(action==='in'||action==='out')magnify(zoom*(action==='in'?1.35:1/1.35));
};
`;
