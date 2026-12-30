// Object-space pits break up the warm light at the crown and the lower rim.
// Reuse the Inner sphere, projection and material-space fingerprint.
export const emberSurface = `
  vec3 rock=uView*N;
  float crust=noise3(rock*4.6+vec3(3.1,8.7,1.4));
  float soot=noise3(rock*13.0+crust);
  float grit=noise3(rock*56.0+soot);
  float speck=noise3(rock*183.0);
  float relief=.36*crust+.28*soot+.21*grit+.15*speck;
  float fire=pow(max(0.,dot(N,normalize(vec3(.21,.47,.88)))),23.);
  float crown=pow(max(0.,dot(N,normalize(vec3(.33,.97,.04)))),6.);
  float base=pow(max(0.,dot(N,normalize(vec3(.12,-.92,.38)))),21.);
  float edge=pow(1.-N.z,2.);
  float heat=(.042+.13*max(0.,-N.y)+.88*fire+1.16*crown+.77*base+.36*edge)
             *max(.12,1.+2.3*(relief-.5)+.45*(speck-.5));
  heat+=smoothstep(.69,.84,relief)*.8+smoothstep(.8,.97,speck)*smoothstep(.52,.72,soot)*.64;
  float pores=smoothstep(.63,.87,grit+.15*(speck-.5));
  float inclusions=pores*smoothstep(.54,.76,soot)*(.5+.5*crust);
  heat=heat*(1.-.37*pores)+.34*inclusions;
  vec3 col=vec3(.025,.005,.009)+vec3(1.24,.31,.032)*heat*mix(.53,1.,smoothstep(.05,.56,heat));
  col+=vec3(.26,.42,.21)*smoothstep(.69,1.5,heat);
  col+=vec3(.19,.15,.19)*pow(max(0.,dot(N,normalize(vec3(-.4,.14,.9)))),95.)*grit;
  float glint=pow(max(0.,dot(N,normalize(vec3(.23,.44,.87)))),245.);
  col+=vec3(.68,.59,.37)*glint*(.32+grit);
  col+=vec3(.42,.14,.018)*inclusions;
  col+=vec3(.39,.39,.34)*crown*max(0.,relief);
`.replaceAll('\n', ' ');
