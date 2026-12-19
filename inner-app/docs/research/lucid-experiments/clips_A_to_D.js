const fs=require('fs');const SR=48000,LEN=75,N=SR*LEN;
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
 for(let c=0;c<2;c++){let air=hp(lp(pink(N),9000),3500);const r=rms(air);const e=env([[0,0],[10,1],[65,1],[75,0]]);for(let i=0;i<N;i++)out[c][i]+=air[i]/r*gain*0.07*e[i];}
 // soft reverb on the wet copy
 for(let c=0;c<2;c++){const o=new Float64Array(N);for(const base of [1557,1617,1491,1422,1277,1356]){const L=Math.round((base+c*29)*SR/44100)*3,buf=new Float64Array(L);let j=0,l=0;for(let n=0;n<N;n++){const y=buf[j];l=y*.7+l*.3;buf[j]=wet[c][n]+l*.9;o[n]+=y;j=(j+1)%L;}}for(let n=0;n<N;n++)out[c][n]+=o[n]*0.22;}
 return out;}
const mixTo=(parts,name)=>{const m=st();for(const p of parts)for(let c=0;c<2;c++)for(let i=0;i<N;i++)m[c][i]+=p[c][i];
 const fade=env([[0,0],[2,1],[72,1],[75,0]]);let pk=0;for(let c=0;c<2;c++)for(let i=0;i<N;i++){m[c][i]*=fade[i];pk=Math.max(pk,Math.abs(m[c][i]));}
 const d=Buffer.alloc(N*4);for(let i=0;i<N;i++)for(let c=0;c<2;c++)d.writeInt16LE(Math.round(m[c][i]/pk*0.8*32767),i*4+c*2);
 const h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+d.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(SR,24);h.writeUInt32LE(SR*4,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(d.length,40);fs.writeFileSync(name+'.wav',Buffer.concat([h,d]));};
const flat=v=>new Float64Array(N).fill(v);
const B=bed(0.05);
const fade8=[[0,0],[8,1],[72,1],[75,0]];
// A: reference-like recipe: 4:5:6 stack, 4 Hz offset, buried in a rolled-off noise bed
mixTo([B,stack([200,250,300],flat(4),0.010,fade8)],'A_recipe_like');
// B: the same idea with the offset stepping 4 -> 10 Hz on a higher 4:5:6 stack (a long block change, smoothly crossed)
const step=env([[0,4],[30,4],[38,10],[75,10]]);
const stepStack=st();{const a=stack([200,250,300],flat(4),0.010,[[0,0],[8,1],[30,1],[38,0],[75,0]]),b=stack([400,500,600],flat(10),0.010,[[0,0],[30,0],[38,1],[72,1],[75,0]]);for(let c=0;c<2;c++)for(let i=0;i<N;i++)stepStack[c][i]=a[c][i]+b[c][i];}
mixTo([B,stepStack],'B_recipe_stepping');
// C: Lucid blend: the same quiet low stack underneath, a bright bowed-glass layer above
mixTo([bed(0.022),stack([200,250,300],flat(4),0.0045,fade8),bright(880,0.03)],'C_lucid_blend');
// D: bright layer alone, no binaural, as a control
mixTo([bed(0.012),bright(880,0.03)],'D_bright_only');
