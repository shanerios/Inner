const fs=require('fs');const SR=48000,LEN=parseFloat(process.env.LEN||'75'),N=Math.floor(SR*LEN);
let seed=11;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;const uni=(a,b)=>a+(b-a)*rnd();
const st=()=>[new Float64Array(N),new Float64Array(N)];
const env=pts=>{const e=new Float64Array(N);let k=0;for(let i=0;i<N;i++){const t=i/SR;while(k<pts.length-2&&t>pts[k+1][0])k++;const[x0,y0]=pts[k],[x1,y1]=pts[k+1];e[i]=t<=x0?y0:t>=x1?y1:y0+(y1-y0)*(t-x0)/(x1-x0);}return e;};
function lp(x,f){const w=2*Math.PI*f/SR,c=Math.cos(w),al=Math.sin(w)/1.414,a0=1+al,b=[(1-c)/2,1-c,(1-c)/2];const y=new Float64Array(x.length);let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=(b[0]*x[i]+b[1]*x1+b[2]*x2+2*c*y1-(1-al)*y2)/a0;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v;}return y;}
function hp(x,f){const w=2*Math.PI*f/SR,c=Math.cos(w),al=Math.sin(w)/1.414,a0=1+al,b=[(1+c)/2,-(1+c),(1+c)/2];const y=new Float64Array(x.length);let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=(b[0]*x[i]+b[1]*x1+b[2]*x2+2*c*y1-(1-al)*y2)/a0;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v;}return y;}
function pink(n){const o=new Float64Array(n);let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;for(let i=0;i<n;i++){const w=uni(-1,1);b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;o[i]=b0+b1+b2+b3+b4+b5+b6+w*.5362;b6=w*.115926;}return o;}
const rms=x=>{let s=0;for(const v of x)s+=v*v;return Math.sqrt(s/x.length);};
// noise bed: pink, rolled off above ~600 Hz, independent in each ear (as measured in the references)
function bed(level){const out=st();for(let c=0;c<2;c++){let x=lp(lp(pink(N),650),1800);const r=rms(x);for(let i=0;i<N;i++)out[c][i]=x[i]/r*level;}return out;}
// binaural stack: carriers (Hz) with a beat offset applied to the right ear; the offset can move over time
function stack(carriers,beatEnv,gain,fade){const out=st();const e=env(fade);const ph=carriers.map(()=>rnd()*6.28);const pR=carriers.map(()=>0);
 for(let k=0;k<carriers.length;k++){let phL=ph[k],phR=ph[k];for(let i=0;i<N;i++){phL+=2*Math.PI*carriers[k]/SR;phR+=2*Math.PI*(carriers[k]+beatEnv[i])/SR;out[0][i]+=Math.sin(phL)*gain*e[i];out[1][i]+=Math.sin(phR)*gain*e[i];}}return out;}
// bright layer: slow bowed-glass swells in just ratios (4:5:6) with soft partials, plus a trace of air
function bright(base,gain){const out=st();const wet=st();
 const ratios=[1,1.25,1.5,2,2.5];let t0=3;
 for(let n=0;n<14;n++){const r=ratios[n%ratios.length],f=base*r*(n%3===2?1.5:1),dur=11+uni(0,4),pan=uni(-.7,.7),a=(pan+1)*Math.PI/4;
  const L=Math.floor(dur*SR);for(let i=0;i<L&&t0*SR+i<N;i++){const t=i/SR;const e=Math.min(1,t/3.2)*Math.exp(-Math.max(0,t-3.2)*0.42);
   const v=(Math.sin(2*Math.PI*f*t)+0.28*Math.sin(2*Math.PI*f*2*t+1)+0.10*Math.sin(2*Math.PI*f*3.01*t))*e*(1+0.05*Math.sin(2*Math.PI*0.23*t));
   const j=Math.floor(t0*SR)+i;out[0][j]+=v*gain*Math.cos(a);out[1][j]+=v*gain*Math.sin(a);wet[0][j]+=v*gain*0.8*Math.cos(a);wet[1][j]+=v*gain*0.8*Math.sin(a);}
  t0+=uni(4.2,5.6);}
 for(let c=0;c<2;c++){let air=hp(lp(pink(N),9000),3500);const r=rms(air);const e=env([[0,0],[10,1],[LEN-10,1],[LEN,0]]);for(let i=0;i<N;i++)out[c][i]+=air[i]/r*gain*0.07*e[i];}
 // soft reverb on the wet copy
 for(let c=0;c<2;c++){const o=new Float64Array(N);for(const base of [1557,1617,1491,1422,1277,1356]){const L=Math.round((base+c*29)*SR/44100)*3,buf=new Float64Array(L);let j=0,l=0;for(let n=0;n<N;n++){const y=buf[j];l=y*.7+l*.3;buf[j]=wet[c][n]+l*.9;o[n]+=y;j=(j+1)%L;}}for(let n=0;n<N;n++)out[c][n]+=o[n]*0.22;}
 return out;}
const mixTo=(parts,name)=>{const m=st();for(const p of parts)for(let c=0;c<2;c++)for(let i=0;i<N;i++)m[c][i]+=p[c][i];
 const fade=env([[0,0],[2,1],[LEN-3,1],[LEN,0]]);let pk=0;for(let c=0;c<2;c++)for(let i=0;i<N;i++){m[c][i]*=fade[i];pk=Math.max(pk,Math.abs(m[c][i]));}if(process.env.PK)pk=parseFloat(process.env.PK);if(process.env.PK)pk=parseFloat(process.env.PK);console.log('pk',pk.toFixed(5));
 const d=Buffer.alloc(N*4);for(let i=0;i<N;i++)for(let c=0;c<2;c++)d.writeInt16LE(Math.round(m[c][i]/pk*0.8*32767),i*4+c*2);
 const h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+d.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(SR,24);h.writeUInt32LE(SR*4,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(d.length,40);fs.writeFileSync(name+'.wav',Buffer.concat([h,d]));};
const flat=v=>new Float64Array(N).fill(v);
const scaleBy=(p,e)=>{for(let c=0;c<2;c++)for(let i=0;i<N;i++)p[c][i]*=e[i];return p;};
// C3: a stronger arrival. A swell of glass and air rises for about nine seconds, the floor takes a short breath of quiet
// just before the step, then the stack steps up and the chord blooms into a wider space that settles.
const ARR=parseFloat(process.env.ARR||'30');
const reverbOf=(src,amt)=>{const out=st();for(let c=0;c<2;c++){const o=new Float64Array(N);for(const base of [1557,1617,1491,1422,1277,1356,1188,1116]){const L=Math.round((base+c*29)*SR/44100)*3,buf=new Float64Array(L);let j=0,l=0;for(let n=0;n<N;n++){const y=buf[j];l=y*.7+l*.3;buf[j]=src[c][n]+l*.9;o[n]+=y;j=(j+1)%L;}}for(let n=0;n<N;n++)out[c][n]=o[n]*amt;}return out;};
const TAIL=parseFloat(process.env.TAIL||'1');const K=parseFloat(process.env.K||'1');const swellEnv=env([[0,0],[ARR-9.5,0],[ARR-0.4,1],[ARR+0.9,0.42],[ARR+2.4,0.10*K],[ARR+6,0.05*K],[ARR+30,0.03*K],[LEN,0.02*K]]);
const chord=st();{[[880,0],[1100,1],[1320,2],[1760,3],[2200,4]].forEach(([f,k],idx)=>{[-0.3,0.3].forEach((d,c)=>{const g=[1,0.8,0.7,0.35,0.22][idx];let ph=uni(0,6.28);for(let i=0;i<N;i++){if(swellEnv[i]<0.001)continue;const t=i/SR;chord[c][i]+=(Math.sin(2*Math.PI*(f+d)*t+ph)+0.2*Math.sin(2*Math.PI*(f+d)*2*t))*g*swellEnv[i]*0.016;}});});}
const airSwell=st();for(let c=0;c<2;c++){const a=hp(lp(pink(N),7500),2200);const r=rms(a);const e=env([[0,0],[ARR-8,0],[ARR-0.3,1],[ARR+1.4,0.85],[ARR+4,0.58],[ARR+8,0.34],[ARR+13,0.16],[ARR+20,0.08*K],[ARR+35,0.05*K],[LEN,0.04*K]]);for(let i=0;i<N;i++)airSwell[c][i]=a[i]/r*0.034*parseFloat(process.env.AIR||'1')*e[i];}
const bloomIn=st();for(let c=0;c<2;c++)for(let i=0;i<N;i++)bloomIn[c][i]=chord[c][i]*0.45+airSwell[c][i]*1.5;
const bloom=reverbOf(bloomIn,0.9);
// the floor takes a breath: down about 5 dB for the second before the step, then back
const breath=env([[0,1],[ARR-1.6,1],[ARR-0.9,0.56],[ARR+0.1,0.56],[ARR+1.3,1],[LEN,1]]);
const CAR=(k,d)=>(process.env[k]||d).split(',').map(Number);const lowStack=stack(CAR('LOW','200,250,300'),flat(parseFloat(process.env.LOWB||'4')),0.0045,[[0,0],[5,1],[ARR,1],[ARR+6,0],[LEN,0]]);
const highStack=stack(CAR('HIGH','400,500,600'),flat(parseFloat(process.env.HIGHB||'10')),0.0052,[[0,0],[ARR,0],[ARR+6,1],[LEN-3,1],[LEN,0]]);
// Slow breathing on the glass and air layers: 4 s in, 8 s out (the same breath the engine's binaural layer uses), about 4 dB deep.
const DEPTH=parseFloat(process.env.DEPTH||'0.4');
const brMod=new Float64Array(N);for(let i=0;i<N;i++){const t=i/SR;const ramp=Math.min(1,Math.max(0,(t-6)/8));const p=(t%12)/12;const shape=p<1/3?0.5-0.5*Math.cos(Math.PI*p*3):0.5+0.5*Math.cos(Math.PI*(p-1/3)*1.5);brMod[i]=1-DEPTH*ramp*(1-shape);}
{let m=0,c=0;for(let i=14*SR;i<Math.floor((LEN-3)*SR);i++){m+=brMod[i];c++;}m/=c;for(let i=0;i<N;i++)brMod[i]=1+(brMod[i]-1)/m+(1/m-1)*Math.min(1,Math.max(0,(i/SR-6)/8));}
const glassDuck=env([[0,1],[ARR-4.5,1],[ARR-2.5,0.12],[ARR+9,0.12],[ARR+24,1],[LEN,1]]);
const glassLow=scaleBy(scaleBy(scaleBy(bright(440,0.024),brMod),glassDuck),env([[0,0],[4,1],[ARR-3,1],[ARR+4,0],[LEN,0]]));
const glassHigh=scaleBy(scaleBy(scaleBy(bright(880,0.036),brMod),glassDuck),env([[0,0],[ARR-1,0],[ARR+8,1],[LEN-3,1],[LEN,0]]));
const floor=scaleBy(bed(0.022),breath);
// ---- Mirror's signature: a glass note, answered by its own reflection ----
// The note is bowed in on the left and decays. The reflection is the same note flipped in time (it swells in instead of fading
// away, then is cut into the room) and flipped in space (it arrives on the right). Same pitch, so it is always consonant.
function motif(f,t0,noteLen,refStart,swellDur,bounceDur,gain,ansScale=1){
  const dry=st(),wet=st();
  // softer glass: fewer, quieter upper partials, and a slower, rounder attack
  const partials=[[1,1],[2,0.16],[3.01,0.05]];
  const nL=Math.floor(noteLen*SR);
  for(let i=0;i<nL&&Math.floor(t0*SR)+i<N;i++){const t=i/SR;const att=t<1.4?Math.pow(Math.sin(Math.PI*0.5*t/1.4),2):1;const e=att*Math.exp(-Math.max(0,t-1.4)*(parseFloat(process.env.ND||'5')/noteLen));let v=0;for(const [r,a] of partials)v+=a*Math.sin(2*Math.PI*f*r*t);v*=e*gain;
    const j=Math.floor(t0*SR)+i;const a=(-0.6+1)*Math.PI/4;dry[0][j]+=v*Math.cos(a);dry[1][j]+=v*Math.sin(a);wet[0][j]+=v*0.8*Math.cos(a);wet[1][j]+=v*0.8*Math.sin(a);}
  // the answer: swells in smoothly, peaks, then settles through shrinking bounces while its pitch wobbles and slowly comes to rest
  const total=swellDur+bounceDur,rL=Math.floor(total*SR),PB=0.62;
  const ph=partials.map(()=>0);
  for(let i=0;i<rL&&Math.floor(refStart*SR)+i<N;i++){const t=i/SR;let A,cents,pan;
    if(t<swellDur){const u=t/swellDur;A=Math.pow(0.5-0.5*Math.cos(Math.PI*u),1.6);cents=22*u*u;pan=0.6;}
    else{const s=t-swellDur;A=Math.exp(-s*1.0)*(0.62+0.38*Math.cos(2*Math.PI*s/PB));cents=22*Math.exp(-s*1.25)*Math.cos(2*Math.PI*s/PB);pan=0.6-0.22*(1-Math.exp(-s*0.9))*0+0.12*Math.exp(-s*0.8)*Math.sin(2*Math.PI*s/PB);}
    const taper=Math.min(1,(total-t)/0.6);
    const fm=Math.pow(2,cents/1200);let v=0;partials.forEach(([r,a],k)=>{ph[k]+=2*Math.PI*f*fm*r/SR;v+=a*Math.sin(ph[k]);});v*=A*taper*gain*0.9*ansScale;
    const j=Math.floor(refStart*SR)+i;const a=(pan+1)*Math.PI/4;dry[0][j]+=v*0.45*Math.cos(a);dry[1][j]+=v*0.45*Math.sin(a);wet[0][j]+=v*Math.cos(a);wet[1][j]+=v*Math.sin(a);}
  const rev=reverbOf(wet,0.95);for(let c=0;c<2;c++)for(let n=0;n<N;n++)dry[c][n]+=rev[c][n];
  return dry;}

// One voice that walks through the mirror: a warped, detuned approach that resolves clean at the crossing,
// then bounces around the stereo field. Bounces accelerate like a dropped ball, each a soft hump (no cut).
function walk(f,t0,gain,o={}){
  const BG=parseFloat(process.env.BG||'1');
  const BD=parseFloat(process.env.BDRY||'0.7'),BW=parseFloat(process.env.BWET||'1'),BF=parseFloat(process.env.BF||'0.35');
  const T1=o.T1??3.0,p0=o.p0??0.85,ratio=o.ratio??0.9,minP=o.minP??0.14,decay=o.decay??0.3,clean=!!o.clean,side=o.side??-1,dm=o.dry??0.7;
  const dry=st(),wet=st();
  const P2=parseFloat(process.env.P2||'0.16'),P3=parseFloat(process.env.P3||'0.05'),DR=parseFloat(process.env.DR||'1.5'),LP=parseFloat(process.env.LP||'0'),RLP=parseFloat(process.env.RLP||'0');
  const partials=[[1,1],[2,P2],[3.01,P3]];
  const lpc=LP>0?1-Math.exp(-2*Math.PI*LP/SR):1;let l1=[0,0],l2=[0,0];
  const rc=RLP>0?1-Math.exp(-2*Math.PI*RLP/SR):1;let w1=[0,0],w2=[0,0];
  const bt=[T1];let p=p0;while(p>minP){bt.push(bt[bt.length-1]+p);p*=ratio;}
  const tEnd=bt[bt.length-1],total=tEnd+1.2,rL=Math.floor(total*SR);
  const sm=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const ph=[0,1,2].map(()=>partials.map(()=>0));
  let bi=0;
  for(let i=0;i<rL;i++){
    const j=Math.floor(t0*SR)+i;if(j>=N)break;
    const t=i/SR;let A,d,cents,pan;
    if(t<T1){const u=t/T1;A=Math.pow(Math.sin(Math.PI/2*u),2);d=clean?0:1-sm((u-0.5)/0.5);
      cents=d*(35*Math.sin(2*Math.PI*1.1*t)+20*Math.sin(2*Math.PI*2.7*t));pan=side*0.55*(1-sm(u));}
    else{const s=t-T1;while(bi<bt.length-2&&t>=bt[bi+1])bi++;
      const span=(bt[Math.min(bi+1,bt.length-1)]-bt[bi])||1,u=Math.min(1,(t-bt[bi])/span),h=0.5+0.5*Math.cos(2*Math.PI*u);
      const taper=t>tEnd?Math.max(0,1-(t-tEnd)/1.2):1;
      A=Math.exp(-s*decay)*(BF+(1-BF)*h)*taper;d=0;cents=25*Math.exp(-s*0.8)*(h-0.5);
      pan=-side*0.75*Math.cos(Math.PI*(bi+u))*(0.4+0.6*Math.exp(-s*0.3))*sm(s/0.6);}
    const offs=[0,11,-13],wts=[1,0.6*d,0.6*d];let v=0;
    for(let k=0;k<3;k++){if(wts[k]<=0)continue;const fm=Math.pow(2,(cents+offs[k])/1200);
      partials.forEach(([r,a],q)=>{ph[k][q]+=2*Math.PI*f*fm*r/SR;v+=wts[k]*a*Math.sin(ph[k][q]);});}
    if(d>0){v=Math.tanh(v*(1+DR*d))/(1+0.6*d*(DR/1.5));}
    l1[0]+=lpc*(v-l1[0]);l2[0]+=lpc*(l1[0]-l2[0]);v=l2[0];
    v*=A*gain*(t<T1?1:1+(BG-1)*sm((t-T1)/1.5));const a=(pan+1)*Math.PI/4;
    const dmt=t<T1?dm:BD,wmt=t<T1?1:BW;dry[0][j]+=v*dmt*Math.cos(a);dry[1][j]+=v*dmt*Math.sin(a);wet[0][j]+=v*wmt*Math.cos(a);wet[1][j]+=v*wmt*Math.sin(a);}
  if(RLP>0)for(let c=0;c<2;c++){let x1=0,x2=0;for(let n=0;n<N;n++){x1+=rc*(wet[c][n]-x1);x2+=rc*(x1-x2);wet[c][n]=x2;}}
  const rev=reverbOf(wet,0.95);for(let c=0;c<2;c++)for(let n=0;n<N;n++)dry[c][n]+=rev[c][n];
  return dry;}
const SCENE=process.env.SCENE||'large';
if(SCENE==='d1'||SCENE==='d2'){
  const fade8=[[0,0],[8,1],[LEN-3,1],[LEN,0]];
  const times=[[14,660],[38,825],[62,990]];
  const duckPts=[[0,1]];times.forEach(([t])=>{duckPts.push([t-1.6,1],[t-0.8,0.6],[t+11,0.6],[t+13,1]);});duckPts.push([LEN,1]);
  const duck=env(duckPts);
  const steady=stack(CAR('LOW','220,275,330'),flat(parseFloat(process.env.LOWB||'3.5')),0.0045,fade8);
  const parts=[scaleBy(bed(0.022),duck),scaleBy(steady,duck)];
  const MG=parseFloat(process.env.MG||'0.044'),ev={660:1,825:2.07,990:0.65},sc={660:0.38,825:0.40,990:0.37};
  times.forEach(([t,f])=>{
    if(SCENE==='d2')parts.push(walk(f*parseFloat(process.env.OCT||'1'),t,MG*ev[f]*0.75,{}));
    else{parts.push(motif(f,t,4.2,t+2.8,2.2,4.2,MG*ev[f],0));parts.push(walk(f,t+2.8,MG*sc[f],{T1:2.2,clean:true,side:1,dry:0.45}));}
  });
  mixTo(parts,process.env.OUT||'D');
}else if(SCENE==='small'){
  // each event stands alone: the floor takes a breath, the note sounds and fades, then there is a gap, then the reflection swells in and is cut into the room
  const fade8=[[0,0],[8,1],[LEN-3,1],[LEN,0]];
  const times=[[14,660],[38,825],[62,990]];
  const duckPts=[[0,1]];times.forEach(([t])=>{duckPts.push([t-1.6,1],[t-0.8,0.6],[t+7.4,0.6],[t+9.2,1]);});duckPts.push([LEN,1]);
  const duck=env(duckPts);
  const steady=stack(CAR('LOW','220,275,330'),flat(parseFloat(process.env.LOWB||'3.5')),0.0045,fade8);
  const parts=[scaleBy(bed(0.022),duck),scaleBy(steady,duck)];
  const evenOut={660:1,825:2.07,990:0.65};times.forEach(([t,f])=>parts.push(motif(f,t,4.2,t+2.8,2.2,4.2,parseFloat(process.env.MG||'0.036')*evenOut[f],{660:0.38,825:0.40,990:0.37}[f]/evenOut[f])));
  mixTo(parts,process.env.OUT||'S1_mirror_small');
}else{
  // the full arrival (as C9b) with the motif as its tonal heart: the note before the rise, the reflection swelling into the bloom
  const cm=parseFloat(process.env.CH||'0.6');
  for(let c=0;c<2;c++)for(let n=0;n<N;n++){chord[c][n]*=cm;}
  const m=walk(330,ARR-parseFloat(process.env.T1||'4.5'),parseFloat(process.env.WG||'0.046'),{T1:parseFloat(process.env.T1||'4.5'),dry:0.7,decay:parseFloat(process.env.BDEC||'0.3')});
  mixTo([floor,scaleBy(lowStack,breath),scaleBy(highStack,breath),glassLow,glassHigh,chord,airSwell,bloom,m],process.env.OUT||'S2_mirror_large');
}
function breath0(){return env([[0,1],[LEN,1]]);}
