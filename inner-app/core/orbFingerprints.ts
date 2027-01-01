// Angle, latitude, curl and noise seed. Seed zero preserves the reference render.
export const fingerprints = [
  ['Original', 0, 0, 0, 0],
  ['Tide', -.42, -.21, .24, 1.2],
  ['Veil', 1.18, .31, -.38, 2.6],
  ['Drift', .19, .14, .58, 3.7],
  ['Crescent', 2.42, .54, -.18, 4.3],
  ['Ember', -.91, .06, -.72, 5.8],
  ['Halo', -.22, .36, .10, 6.1],
  ['Rift', 1.67, -.13, .19, 7.4],
  ['Mist', .76, -.39, -.47, 8.9],
  ['Current', -.12, .03, -.62, 9.3],
  ['Arc', -1.12, .53, .26, 10.5],
  ['Spiral', .59, .22, .95, 11.7],
  ['Dusk', 2.85, .34, -.32, 12.2],
] as const;

// A folded mineral vein follows the material through both poles. Keep the
// highlights and silhouette intact and let smaller wisps break up the fold.
export function fingerprintLight(guardian: boolean, ember = false) {
  // The spine is shared. A softer offset layer bends under the surface
  // of sapphire, breaks into dust in glass and shines through pits in copper.
  const detail = ember ? `
    float fissure=exp(-abs(fold+.012*thread)*91.);
    float vents=smoothstep(.36,.8,noise3(domain*24.+thread));
    glow*=.74+.49*vents;
    col+=depth*fissure*(.13+.39*vents)*vec3(1.,.38,.046);
  ` : guardian ? `
    float motes=smoothstep(.79,.96,noise3(domain*39.+cloud));
    col+=depth*haze*motes*vec3(.51,.42,.25);
    glow*=.94+.34*dust;
  ` : `
    float interior=exp(-abs(fold+.054*(1.-N.z)+.047*cloud+.023*dust)*19.);
    col+=depth*interior*vec3(.014,.054,.094)*(.84+cloud);
    glow*=.92;
  `;
  return `if(uPrint.w>0.0){
    vec3 stone=uView*N;
    float angle=uPrint.x+uPrint.z*stone.z*2.4;
    vec3 field=vec3(rotate2(stone.xy,angle),stone.z);
    vec3 domain=field*vec3(1.8,3.4,2.6)+vec3(uPrint.w,7.1,2.3);
    float cloud=noise3(domain)-.5;
    float dust=noise3(domain*3.7+cloud)-.5;
    float thread=noise3(domain*11.3+dust)-.5;
    float fold=field.y-uPrint.y+.36*cloud+.09*dust+.024*thread;
    float haze=exp(-abs(fold)*6.0);
    float strand=exp(-abs(fold)*44.0);
    float depth=smoothstep(.08,.62,N.z);
    float glow=depth*(haze*(.35+.31*dust)+strand*.39)*(.8+.54*thread+.48*cloud);
    vec3 mineral=${ember ? 'vec3(1.,.48,.095)' : guardian ? 'vec3(.87,.53,.23)' : 'vec3(.32,.68,.91)'};
    col*=1.0+depth*(cloud*.26-.14*haze);
    ${detail}
    if(uGrowth>0.0){
      float offset=.105+.066*sin(field.x*5.+uPrint.w)+.048*cloud;
      float side=sin(uPrint.w*2.3)>0.?1.:-1.;
      float branch=exp(-abs(fold+side*offset)*57.)*smoothstep(-.36,.26,dust+.48*cloud);
      float under=exp(-abs(fold-side*(offset*.85+.025*thread))*15.);
      float grains=smoothstep(.16,.44,thread+dust*.37);
      glow+=depth*branch*(.17+.24*uGrowth);
      glow+=depth*smoothstep(.25,.75,uGrowth)*(.105*under+.07*haze);
      glow+=depth*smoothstep(.5,1.,uGrowth)*(.29*grains*under+.16*strand);
    }
    col+=mineral*glow*(1.0-clamp(col,0.0,1.0));
  }`;
}

// Reserve small indices for named designs. Split a stable 32-bit seed into
// four independent controls with a narrow latitude so the vein stays visible.
export function isPersonalOrbSeed(value: number) {
  return Number.isInteger(value) && value >= 65536 && value < 2 ** 32;
}

export function personalFormation(seed: number) {
  if (!isPersonalOrbSeed(seed)) return null;
  const channel = (shift: number) => ((seed >>> shift) & 255) / 255;
  return [
    (channel(0) - .5) * Math.PI,
    (channel(8) - .5) * .88,
    (channel(16) - .5) * 1.48,
    1 + channel(24) * 24,
  ];
}

// Describe the resting pose. At the front of the sphere stone.z is 1,
// so the shader's rotation includes the full curl. Direction is axial.
export function describeFingerprint(index: number, material: 'inner' | 'guardian' | 'ember') {
  const preset = fingerprints[index];
  const values = personalFormation(index) ?? (preset && index !== 0 ? [preset[1], preset[2], preset[3]] : null);
  if (!values) return null;
  const [angle, latitude, curl] = values;
  const slope = Math.abs(Math.sin(angle + curl * 2.4));
  const direction = slope < .38 ? 'horizontally' : slope > .92 ? 'vertically' : 'diagonally';
  const path = Math.abs(curl) > .55 ? 'twists' : Math.abs(curl) > .24 ? 'curves' : 'runs';
  const position = Math.abs(latitude) < .16 ? 'near the center' : Math.abs(latitude) < .52 ? 'off center' : 'toward the rim';
  const feature = material === 'guardian' ? 'Gold dust' : material === 'ember' ? 'A copper seam' : 'A blue vein';
  return { feature, direction, path, position };
}
