const fs=require('fs'); const SR=8000, NF=1<<17; const names=process.argv.slice(2);
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<len/2;k++){const u=i+k,v=i+k+len/2;const xr=re[v]*cr-im[v]*ci,xi=re[v]*ci+im[v]*cr;re[v]=re[u]-xr;im[v]=im[u]-xi;re[u]+=xr;im[u]+=xi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}}
const hann=Float64Array.from({length:NF},(_,i)=>0.5-0.5*Math.cos(2*Math.PI*i/(NF-1)));
function spec(x,off,ch){const re=new Float64Array(NF),im=new Float64Array(NF);for(let i=0;i<NF;i++)re[i]=(x[(off+i)*2+ch]/32768)*hann[i];fft(re,im);const m=new Float64Array(NF/2);for(let i=0;i<NF/2;i++)m[i]=Math.hypot(re[i],im[i]);return m;}
const db=v=>20*Math.log10(v+1e-12), bin=f=>f*NF/SR, hz=b=>b*SR/NF;
function peaks(m,lo,hi,k){const out=[];const a=Math.floor(bin(lo)),b=Math.floor(bin(hi));
 // local noise floor: median of a 3 Hz neighbourhood
 for(let i=a+3;i<b;i++){if(m[i]>m[i-1]&&m[i]>=m[i+1]){const w=Math.round(bin(3));let s=[];for(let j=i-w;j<=i+w;j++)s.push(m[j]);s.sort((x,y)=>x-y);const med=s[s.length>>1];const prom=db(m[i])-db(med);if(prom>14){// parabolic interp
 const al=Math.log(m[i-1]+1e-12),be=Math.log(m[i]+1e-12),ga=Math.log(m[i+1]+1e-12);const p=0.5*(al-ga)/(al-2*be+ga);out.push({f:hz(i+p),db:db(m[i]),prom});}}}
 out.sort((x,y)=>y.prom-x.prom);return out.slice(0,k);}
for(const n of names){const buf=fs.readFileSync(n+'.raw');const x=new Int16Array(buf.buffer,buf.byteOffset,buf.length>>1);const total=x.length/2/SR;
 console.log(`\n===== ${n}  ${(total/60).toFixed(1)} min`);
 // long-term band energy and level over time
 const bands=[[20,250],[250,1000],[1000,4000]];const e=[0,0,0];let cnt=0;
 const avg=new Float64Array(NF/2);
 const step=Math.floor(120*SR);
 for(let off=0;off+NF<x.length/2;off+=step){const mL=spec(x,off,0),mR=spec(x,off,1);cnt++;for(let i=0;i<NF/2;i++)avg[i]+=(mL[i]**2+mR[i]**2)/2;}
 let tot=0;const be=[0,0,0,0];for(let i=1;i<NF/2;i++){const f=hz(i),p=avg[i];tot+=p;be[f<250?0:f<1000?1:f<2000?2:3]+=p;}
 console.log('energy share  <250Hz %'+(100*be[0]/tot).toFixed(0)+'  250-1k %'+(100*be[1]/tot).toFixed(0)+'  1-2k %'+(100*be[2]/tot).toFixed(0)+'  2-4k %'+(100*be[3]/tot).toFixed(0));
 // level envelope: RMS per 60 s, dBFS
 const env=[];for(let s=0;s+60<=total;s+=60){let p=0;const a=s*SR*2,b=(s+60)*SR*2;for(let i=a;i<b;i++)p+=(x[i]/32768)**2;env.push(db(Math.sqrt(p/(b-a))).toFixed(0));}
 console.log('RMS dBFS per minute: '+env.join(' '));
 // tones over time
 const marks=[0.08,0.3,0.55,0.8].map(r=>Math.floor(r*total*SR));
 for(const off of marks){if(off+NF>x.length/2)continue;const mL=spec(x,off,0),mR=spec(x,off,1);
  const pl=peaks(mL,40,1500,8).sort((a,b)=>a.f-b.f),pr=peaks(mR,40,1500,8).sort((a,b)=>a.f-b.f);
  console.log(`@${(off/SR/60).toFixed(1)}min  L: `+pl.map(p=>p.f.toFixed(1)).join(' ')+'\n            R: '+pr.map(p=>p.f.toFixed(1)).join(' '));
  const pairs=[];for(const a of pl)for(const b of pr){const d=Math.abs(a.f-b.f);if(d>0.3&&d<20&&Math.abs(db(1)-0)<1&&Math.abs(a.f-b.f)<20)pairs.push(`${a.f.toFixed(1)}/${b.f.toFixed(1)} (${d.toFixed(1)}Hz)`);}
  if(pairs.length)console.log('   L/R offsets: '+pairs.slice(0,8).join(', '));}
}
