import * as THREE from 'three';
import { U, WATER } from './glsl';
export interface Quality { name: string; dpr: number; samples: number; shafts: number; shaftDiv: number; bloom: boolean; ocean: number; fish: number; particles: number; props: number; shadows: boolean }
export const QUALITY: Record<'low' | 'medium' | 'high' | 'ultra', Quality> = {
  low: { name: 'Low', dpr: 0.9, samples: 0, shafts: 6, shaftDiv: 5, bloom: false, ocean: 0.6, fish: 0.4, particles: 350, props: 0.5, shadows: false }, medium: { name: 'Medium', dpr: 1.3, samples: 0, shafts: 9, shaftDiv: 4, bloom: true, ocean: 0.8, fish: 0.7, particles: 700, props: 0.75, shadows: false },
  high: { name: 'High', dpr: 1.7, samples: 4, shafts: 12, shaftDiv: 3, bloom: true, ocean: 1, fish: 1, particles: 1200, props: 1, shadows: true }, ultra: { name: 'Ultra', dpr: 2, samples: 4, shafts: 20, shaftDiv: 2, bloom: true, ocean: 1.3, fish: 1.4, particles: 2200, props: 1.2, shadows: true },
};
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
/** Scene goes to a linear half-float target; light shafts and glow are added; then lens, body effects and grading. */
export class Post {
  rt!: THREE.WebGLRenderTarget; sh!: THREE.WebGLRenderTarget; b1!: THREE.WebGLRenderTarget; b2!: THREE.WebGLRenderTarget; private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad: THREE.Mesh; private scene = new THREE.Scene();
  shaftM: THREE.ShaderMaterial; blurM: THREE.ShaderMaterial; outM: THREE.ShaderMaterial; q: Quality = QUALITY.medium;
  /** body and lens effects, all 0..1 */
  fx = { tunnel: 0, desat: 0, distort: 0, pulse: 0, black: 0, mask: 0, wet: 0, warm: 0, flash: 0, expo: 1, grain: 1, letter: 0, ca: 0, soft: 0 };
  constructor(private r: THREE.WebGLRenderer) {
    const mk = (fs: string, u: Record<string, THREE.IUniform>, d: Record<string, unknown> = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, defines: d as any });
    this.shaftM = mk(`${WATER} varying vec2 vUv; uniform sampler2D tD; uniform mat4 uInv; uniform vec2 uNF; uniform float uSeed;
      float ld(vec2 uv){ float z=texture2D(tD,uv).x*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
      void main(){ vec4 f=uInv*vec4(vUv*2.-1.,1.,1.); vec3 rd=normalize(f.xyz/f.w-cameraPosition); vec4 c=uInv*vec4(0.,0.,1.,1.); vec3 fw=normalize(c.xyz/c.w-cameraPosition); float dist=ld(vUv)/max(dot(rd,fw),.2); if(cameraPosition.y+rd.y*.09>uWL){ gl_FragColor=vec4(0.); return; }
        float mx=min(dist,46.); if(rd.y>0.) mx=min(mx,-cameraPosition.y/rd.y); float st=mx/float(STEPS); float j=fract(sin(dot(gl_FragCoord.xy+uSeed,vec2(12.9898,78.233)))*43758.5453); vec3 acc=vec3(0.); float cs=max(dot(rd,uSunW),0.); float ph=.05+.30*pow(cs,2.)+1.5*pow(cs,9.);
        for(int i=0;i<STEPS;i++){ float s=(float(i)+j)*st; vec3 p=cameraPosition+rd*s; float d=max(-p.y,0.); vec2 q=p.xz+uSunW.xz*(d/uSunW.y); float a=texture2D(uCaus,q*.021+vec2(uTime*.0035,uTime*.0022)).r*texture2D(uCaus,q*.047-vec2(uTime*.004,-uTime*.003)).r; float k=smoothstep(.055,.30,a)*1.7; acc+=k*exp(-uKd*d*.9)*exp(-uC*s*.75)*openness(p)*st*smoothstep(0.,2.5,s+1.5)*exp(-d*.012); }
        gl_FragColor=vec4(acc*(uScat+vec3(.04,.10,.10))*ph*.62*(1.-.8*smoothstep(.5,1.,uCloud))*uLight*smoothstep(.02,.35,uSunW.y-.6),1.); }`, { ...U, tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uNF: { value: new THREE.Vector2(0.05, 900) }, uSeed: { value: 0 } }, { STEPS: 10 });
    this.blurM = mk(`varying vec2 vUv; uniform sampler2D tI; uniform vec2 uT; uniform float uThr; void main(){ vec3 a=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) a+=min(texture2D(tI,vUv+vec2(float(x),float(y))*uT).rgb,vec3(12.)); a/=9.; gl_FragColor=vec4(max(a-uThr,0.),1.); }`, { tI: { value: null }, uT: { value: new THREE.Vector2() }, uThr: { value: 0 } });
    this.outM = mk(`varying vec2 vUv; uniform sampler2D tI,tS,tB,tC; uniform float uTime,uTunnel,uDesat,uDistort,uPulse,uBlack,uMask,uWet,uWarm,uFlash,uExpo,uGrain,uLetter,uCA,uAsp,uUnder,uSoft; uniform vec2 uST; 
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      vec3 sc(vec2 uv){ vec3 c=texture2D(tI,uv).rgb; c+=(texture2D(tS,uv).rgb*.4+texture2D(tS,uv+uST*vec2(1.,.6)).rgb*.2+texture2D(tS,uv-uST*vec2(1.,.6)).rgb*.2+texture2D(tS,uv+uST*vec2(-.6,1.)).rgb*.1+texture2D(tS,uv-uST*vec2(-.6,1.)).rgb*.1); return c; }
      void main(){ vec2 uv=vUv, c=uv-.5; float r2=dot(c*vec2(min(uAsp,1.6),1./max(uAsp,.62)),c*vec2(min(uAsp,1.6),1./max(uAsp,.62)));
        uv+=c*uPulse*-.018; float w=uDistort*.010; uv+=w*vec2(sin(uv.y*11.+uTime*2.1)+.5*sin(uv.y*23.-uTime*1.3),cos(uv.x*9.+uTime*1.7));
        if(uWet>.01){ vec2 q=vUv*vec2(3.*uAsp,2.2); q.y+=uTime*.12; vec2 n=texture2D(tC,q*.31).rg; uv+=(n-.3)*uWet*.05; } uv=clamp(uv,.001,.999);
        vec3 col; float ca=uCA*.010*r2; if(ca>.0004) col=vec3(sc(uv+c*ca).r,sc(uv).g,sc(uv-c*ca).b); else col=sc(uv);
        if(uSoft>.02){ vec3 s=vec3(0.); for(int i=0;i<6;i++){ float a=float(i)*1.047; s+=sc(uv+vec2(cos(a),sin(a)*uAsp)*.006*uSoft); } col=mix(col,s/6.,min(uSoft,1.)); }
        col+=texture2D(tB,uv).rgb*.11; col*=uExpo; float vg=1.-smoothstep(.12,.62,r2)*.42; col*=vg;
        { float lb=dot(col,vec3(.25,.60,.15)); col=max(mix(vec3(lb),col,.86),0.); } col=aces(col); float l=dot(col,vec3(.25,.62,.13)); col=mix(col,vec3(l)*vec3(.94,1.,1.05),uDesat); col=mix(col,col*vec3(1.08,.97,.86),uWarm); col=pow(col,vec3(1./2.2)); col=mix(col,col*col*(3.-2.*col),.22);
        float tn=smoothstep(mix(1.1,.02,uTunnel),mix(1.5,.34,uTunnel),r2*2.4+.0); col*=1.-tn*min(uTunnel*1.6,1.);
        if(uMask>.01){ vec2 m=(vUv-.5)*vec2(min(uAsp,2.1)/1.05,1.02); m.x=abs(m.x); float e=pow(pow(m.x/.96,4.5)+pow(abs(m.y+.02)/.555,4.5),.222); float k=smoothstep(.965,1.05,e); col=mix(col,vec3(.010,.013,.016)+.05*smoothstep(1.02,.985,e)*k,k*uMask); }
        col*=1.-uBlack; col+=uFlash*vec3(.55,.75,.8); float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5; col+=g*(.012+.012*uGrain); if(uLetter>.001) col*=step(uLetter*.11,vUv.y)*step(uLetter*.11,1.-vUv.y); gl_FragColor=vec4(col,1.); }`,
      { tI: { value: null }, tS: { value: null }, tB: { value: null }, tC: { value: null }, uST: { value: new THREE.Vector2() }, uTime: U.uTime, uAsp: { value: 1 }, uUnder: { value: 1 }, ...Object.fromEntries(['Tunnel', 'Desat', 'Distort', 'Pulse', 'Black', 'Mask', 'Wet', 'Warm', 'Flash', 'Expo', 'Grain', 'Letter', 'CA', 'Soft'].map((k) => ['u' + k, { value: 0 }])) });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.outM); this.quad.frustumCulled = false; this.scene.add(this.quad);
  }
  resize(w: number, h: number, q: Quality) {
    this.q = q; for (const t of [this.rt, this.sh, this.b1, this.b2]) t?.dispose(); const hf = THREE.HalfFloatType, o = { type: hf, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false } as const;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: hf, samples: q.samples, depthBuffer: true }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const d = (k: number) => [Math.max(8, Math.round(w / k)), Math.max(8, Math.round(h / k))] as const; this.sh = new THREE.WebGLRenderTarget(...d(q.shaftDiv), o); this.b1 = new THREE.WebGLRenderTarget(...d(6), o); this.b2 = new THREE.WebGLRenderTarget(...d(20), o); this.shaftM.defines.STEPS = q.shafts; this.shaftM.needsUpdate = true;
  }
  private pass(m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.scene, this.cam); }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); const f = this.fx, o = this.outM.uniforms, under = cam.position.y < U.uWL.value + 0.1;
    const s = this.shaftM.uniforms; s.tD.value = this.rt.depthTexture; (s.uInv.value as THREE.Matrix4).multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); s.uNF.value.set(cam.near, cam.far); s.uSeed.value = (s.uSeed.value + 7.31) % 97; (this.quad as any).onBeforeRender = () => {}; this.cam.position.copy(cam.position);
    // the full-screen camera carries the eye position so shared optics can read cameraPosition
    this.cam.updateMatrixWorld(); if (under) this.pass(this.shaftM, this.sh); else { r.setRenderTarget(this.sh); r.clear(); }
    if (this.q.bloom) { const b = this.blurM.uniforms; b.tI.value = this.rt.texture; b.uT.value.set(2 / this.rt.width, 2 / this.rt.height); b.uThr.value = 1.1; this.pass(this.blurM, this.b1); b.tI.value = this.b1.texture; b.uT.value.set(1.6 / this.b1.width, 1.6 / this.b1.height); b.uThr.value = 0; this.pass(this.blurM, this.b2); }
    o.tI.value = this.rt.texture; o.tS.value = this.sh.texture; o.tB.value = this.b2.texture; o.tC.value = U.uCaus.value; o.uST.value.set(1.2 / this.sh.width, 1.2 / this.sh.height); o.uAsp.value = cam.aspect;
    for (const [k, v] of Object.entries(f)) { const n = 'u' + (k === 'ca' ? 'CA' : k[0].toUpperCase() + k.slice(1)); if (o[n]) o[n].value = v; } this.pass(this.outM, null);
  }
}
