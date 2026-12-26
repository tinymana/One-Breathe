import * as THREE from 'three';
const base = (import.meta.env?.BASE_URL ?? './');
const tl = new THREE.TextureLoader();
export const loadTex = (n: string, srgb = false) => { const t = tl.load(`${base}tex/${n}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; };
export const TEX = {} as Record<'caustics' | 'water' | 'rock' | 'sand' | 'coral' | 'noise', THREE.Texture>;
export const v3 = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c);
/** Uniforms shared by every material in the scene, so one write relights the whole ocean. */
export const U = {
  uTime: { value: 0 }, uKd: { value: v3(0.33, 0.05, 0.025) }, uC: { value: v3(0.2, 0.1, 0.09) }, uScat: { value: v3(0.02, 0.35, 0.6) }, uSun: { value: v3(0.3, 0.8, -0.4) }, uSunW: { value: v3(0.2, 0.95, -0.2) }, uSunCol: { value: v3(1, 0.95, 0.85) },
  uSkyTop: { value: v3(0.12, 0.3, 0.62) }, uSkyHor: { value: v3(0.6, 0.72, 0.8) }, uSkyGlow: { value: v3(1, 0.7, 0.4) }, uCloud: { value: 0.3 }, uWave: { value: 0.3 }, uWL: { value: 0 }, uShaft: { value: new THREE.Vector4(0, 0, 0, 0) }, uLamp: { value: new THREE.Vector4(0, -999, 0, 0) }, uLampCol: { value: v3(1, 0.93, 0.8) },
  uCaus: { value: null as THREE.Texture | null }, uNoise: { value: null as THREE.Texture | null }, uWaterT: { value: null as THREE.Texture | null }, uCausAmt: { value: 1 }, uLight: { value: 1 }, uIndoor: { value: 0 },
};
export function loadTextures() { TEX.caustics = loadTex('caustics.webp'); TEX.water = loadTex('water.webp'); TEX.rock = loadTex('rock.webp'); TEX.sand = loadTex('sand.webp'); TEX.coral = loadTex('coral.webp'); TEX.noise = loadTex('noise.webp'); U.uCaus.value = TEX.caustics; U.uNoise.value = TEX.noise; U.uWaterT.value = TEX.water; }

/** Optics shared by surfaces, particles, sky and light shafts. Single scattering with exponential downwelling, in closed form. */
export const WATER = /* glsl */ `
uniform float uTime,uCloud,uWave,uWL,uCausAmt,uLight,uIndoor; uniform vec3 uKd,uC,uScat,uSun,uSunW,uSunCol,uSkyTop,uSkyHor,uSkyGlow,uLampCol; uniform vec4 uShaft,uLamp; uniform sampler2D uCaus,uNoise,uWaterT;
float openness(vec3 p){ if(uShaft.w<.5) return 1.; float d=max(-p.y,0.); vec2 q=p.xz+uSunW.xz*(d/uSunW.y)-uShaft.xy; vec2 q2=p.xz-uShaft.xy; float a=1.-smoothstep(uShaft.z*.75,uShaft.z*1.35+d*.12,length(q)); float b=1.-smoothstep(uShaft.z*.6,uShaft.z*1.6+d*.35,length(q2)); return .07+.5*a+.43*b; }
vec3 skyColor(vec3 rd){ float h=clamp(rd.y,0.,1.); vec3 c=mix(uSkyHor,uSkyTop,pow(h,.45)); float s=max(dot(rd,uSun),0.); c+=uSkyGlow*(.45*pow(s,6.)+.5*pow(s,40.))*(1.-.6*uCloud);
  if(uIndoor>.5) return mix(vec3(.55,.62,.66),vec3(.9,.95,1.),smoothstep(.2,.6,h)*(.6+.4*step(.5,fract(rd.x/max(h,.1)*2.)))) ;
  if(rd.y>.015){ vec2 p=rd.xz/(rd.y+.09)*.055+uTime*.0009; float n=texture2D(uNoise,p).r*.6+texture2D(uNoise,p*2.7+.3).g*.3+texture2D(uNoise,p*7.1).b*.14; float k=smoothstep(.80-uCloud*.52,1.02-uCloud*.42,n+.12)*smoothstep(.0,.16,rd.y); vec3 lit=mix(uSkyHor*1.05,uSkyGlow*.9+uSkyHor*.35,pow(s,3.)*.7+.12); c=mix(c,mix(lit,uSkyHor*.62,smoothstep(.75,1.15,n)),k*.85); }
  c+=uSunCol*(smoothstep(.99955,.9998,dot(rd,uSun))*38.+pow(s,900.)*5.)*(1.-.93*smoothstep(.6,.95,uCloud)); return c*uLight; }
vec3 inscatter(vec3 ro,vec3 rd,float d){ float dep=max(-ro.y,0.); vec3 k=max(uC-uKd*rd.y,vec3(.004)); vec3 L=uScat*uC*(1.-exp(-k*d))/k*exp(-uKd*dep); float cs=max(dot(rd,uSunW),0.); float up=rd.y*.5+.5;
  float ph=.34+1.25*up*up*up+ 1.5*pow(cs,7.)*exp(-dep*.010); return L*ph*uLight*mix(1.,openness(ro+rd*min(d,14.)),uShaft.w); }
vec3 waterFog(vec3 col,vec3 wp){ vec3 dv=wp-cameraPosition; float L=length(dv); vec3 rd=dv/max(L,1e-4); float s0=0.,s1=L; float cd=uWL-cameraPosition.y;
  if(cd<=0.){ if(wp.y>=uWL-.02){ float a=1.-exp(-L*.0011); return mix(col,uSkyHor*uLight*.9,a*(1.-uIndoor)); } s0=min(L,-cd/max(-rd.y,1e-3)); } else if(wp.y>0.) s1=min(L,cd/max(rd.y,1e-3));
  float len=max(s1-s0,0.); return col*exp(-uC*len)+inscatter(cameraPosition+rd*s0,rd,len); }
float caustic(vec3 p){ float d=max(-p.y,0.); vec2 q=p.xz+uSunW.xz*(d/uSunW.y); float b=min(d*.09,4.5); float a=min(texture2D(uCaus,q*.115+vec2(uTime*.021,uTime*.013),b).r,texture2D(uCaus,q*.087+vec2(-uTime*.017,uTime*.022)+.4,b).r); float k=exp(-d*.045)*uCausAmt; return mix(1.,a*a*7.5+.42,clamp(k,0.,1.)); }
vec3 downwell(vec3 p){ return exp(-uKd*vec3(.24,.92,.95)*max(-p.y,0.))*openness(p); }
`;
/** Injects water lighting and fog into any built-in lit or unlit three.js material. */
export function applyWater<T extends THREE.Material>(m: T, extra?: { uniforms?: Record<string, THREE.IUniform>; vertPars?: string; vert?: string; fragPars?: string; frag?: string; fragLate?: string; key?: string }): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, extra?.uniforms ?? {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec3 vRest; ${extra?.vertPars ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest=position; ${extra?.vert ?? ''}`)
      .replace('#include <fog_vertex>', `vec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nwp_=modelMatrix*wp_; vWP=wp_.xyz;\n#ifndef FLAT_WN\n#ifdef USE_INSTANCING\nvWN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);\n#else\nvWN=normalize(mat3(modelMatrix)*objectNormal);\n#endif\n#endif`);
    if (!s.vertexShader.includes('objectNormal=') && !s.vertexShader.includes('beginnormal_vertex')) s.vertexShader = '#define FLAT_WN\n' + s.vertexShader;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${WATER}\nvarying vec3 vWP; varying vec3 vWN; varying vec3 vRest; ${extra?.fragPars ?? ''}`)
      .replace(s.fragmentShader.includes('#include <normal_fragment_maps>') ? '#include <normal_fragment_maps>' : '#include <alphatest_fragment>', (x) => `${x}\n${extra?.frag ?? ''}`)
      .replace('#include <opaque_fragment>', `{ vec3 att=downwell(vWP);
#ifdef LIT_
 float cau=vWP.y<uWL?caustic(vWP):1.; float amb=vWP.y<uWL?1.:1.; outgoingLight=(reflectedLight.directDiffuse+reflectedLight.directSpecular)*cau*att*uLight+(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular)*att*mix(1.,cau,.22)*uLight+totalEmissiveRadiance;
 if(uLamp.w>.01){ vec3 lv=uLamp.xyz-vWP; float ld=length(lv); outgoingLight+=diffuseColor.rgb*uLampCol*uLamp.w*exp(-uC*ld)/(1.+ld*ld*.35)*(.25+.75*max(dot(normal,normalize((viewMatrix*vec4(lv,0.)).xyz)),0.)); }
#else
 outgoingLight*=att*uLight;
#endif
 ${extra?.fragLate ?? ''} }\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=waterFog(gl_FragColor.rgb,vWP);');
    if ((m as any).isMeshStandardMaterial || (m as any).isMeshLambertMaterial || (m as any).isMeshPhongMaterial) s.fragmentShader = '#define LIT_\n' + s.fragmentShader;
  };
  m.customProgramCacheKey = () => 'w' + (extra?.key ?? '0'); return m;
}
