import * as THREE from 'three';
import { U, WATER } from './glsl';
import { WAVE_GLSL } from './waves';
/** Sea surface drawn from both sides, plus the sky / open-water dome. */
export class Ocean {
  group = new THREE.Group(); surface: THREE.Mesh; dome: THREE.Mesh; dropU = { value: 0 };
  constructor(detail = 1) {
    const rings = Math.round(64 * detail), seg = Math.round(96 * detail), pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= rings; i++) { const r = i === 0 ? 0 : 0.35 * Math.pow(1.135, i * (64 / rings)) + i * (64 / rings) * 0.12; for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ uniforms: U as any, transparent: true, side: THREE.DoubleSide, depthWrite: true,
      vertexShader: `uniform float uTime,uWave; varying vec3 vW; varying vec2 vG; ${WAVE_GLSL}
      void main(){ vec3 p=position; p.xz+=cameraPosition.xz; float r=length(position.xz); vec3 w=waveF(p.xz,uTime)*uWave*(1.-smoothstep(90.,320.,r)); p.y=w.x; vG=w.yz; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `${WATER} varying vec3 vW; varying vec2 vG;
      vec3 nrm(float d){ vec2 p=vW.xz; float t=uTime; float ab=step(uWL,cameraPosition.y); vec2 n=(texture2D(uWaterT,p*.031+vec2(t*.006,t*.004)).rg-.5)*mix(1.1,.18,ab)+(texture2D(uWaterT,p*.093+vec2(-t*.011,t*.009)).rg-.5)*.95+(texture2D(uWaterT,p*.31+vec2(t*.021,-t*.017)).rg-.5)*mix(.6,1.1,ab)*exp(-d*.02); n*=mix(.62,.34,smoothstep(4.,60.,d)*step(uWL,cameraPosition.y))*(.45+uWave*.9)*(uIndoor>.5?.55:1.); return normalize(vec3(-vG.x+n.x,1.,-vG.y+n.y)); }
      void main(){ vec3 dv=vW-cameraPosition; float d=length(dv); vec3 V=dv/d; vec3 N=nrm(d); bool below=cameraPosition.y<uWL; 
        if(below){ if(V.y<0.) V.y=-V.y*.2; vec3 n=-N; float ci=max(dot(-V,n),0.); vec3 R=refract(V,n,1.333); vec3 rf=reflect(V,n); rf.y=-abs(rf.y); vec3 dark=inscatter(vec3(0.,-.2,0.),rf,60.)*1.25; vec3 c;
          float win=smoothstep(.655,.70,ci); if(dot(R,R)<.5) win=0.;
          float fr=.02+.98*pow(1.-clamp((ci-.66)/.34,0.,1.),5.); vec3 sk=win>0.?skyColor(normalize(vec3(R.x,max(R.y,.02),R.z)))*vec3(.75,1.05,1.1)*1.6:vec3(0.); float op=openness(vec3(vW.x,-.1,vW.z)); 
          // sunlight breaking through crests outside the window
          float gl=pow(max(dot(normalize(V+N*.35),uSunW),0.),22.)*1.6; c=mix(dark+uScat*uLight*(.25+gl*2.4)*pow(texture2D(uWaterT,vW.xz*.05+uTime*.01).b,2.)*2.2,sk*(1.-fr)+dark*fr,win); if(uShaft.w>.5){ float o=1.-smoothstep(uShaft.z*.96,uShaft.z*1.04,length(vW.xz-uShaft.xy)); c=mix(dark*.10,c,o); }
          vec3 col=c*exp(-uC*d*.92)+inscatter(cameraPosition,V,d); gl_FragColor=vec4(col,1.); }
        else { float cv=max(dot(-V,N),0.02); float fr=.02+.98*pow(1.-cv,5.); vec3 rf=reflect(V,N); rf.y=abs(rf.y)+.01; vec3 rfl=skyColor(normalize(rf)); vec3 hv=normalize(uSun-V); float sp=pow(max(dot(N,hv),0.),420.)*9.; rfl+=uSunCol*sp*(1.-.9*uCloud)*uLight;
          float sss=pow(clamp(dot(V,-uSun)*.5+.5,0.,1.),2.)*clamp(vW.y*1.4+.25,0.,1.); vec3 body=uScat*(.50+.8*sss)*uLight*mix(vec3(1.),vec3(.7,1.,.95),sss); float op=uShaft.w>.5?1.-smoothstep(uShaft.z*.97,uShaft.z*1.03,length(vW.xz-uShaft.xy)):1.;
          float foam=smoothstep(.86,1.04,texture2D(uWaterT,vW.xz*.05+uTime*.01).b+vW.y*.35)*smoothstep(.35,.9,uWave)*.35; vec3 col=mix(body,rfl,fr)+foam*uLight*.35; float a=mix(mix(.52,.93,smoothstep(1.,26.,d)),1.,fr); col=mix(col,uSkyHor*uLight*.95,(1.-exp(-d*.0016))*(1.-uIndoor)); gl_FragColor=vec4(col,a*op); }
      }` });
    this.surface = new THREE.Mesh(g, m); this.surface.frustumCulled = false; this.surface.renderOrder = 5;
    const dm = new THREE.ShaderMaterial({ uniforms: U as any, side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `${WATER} varying vec3 vD; void main(){ vec3 rd=normalize(vD); float nearY=cameraPosition.y+rd.y*.09; vec3 c; if(nearY<uWL){ float d=rd.y>.002?min(-cameraPosition.y/rd.y,400.):400.; c=inscatter(cameraPosition,rd,max(d,.5)); } else c=rd.y<0.?inscatter(cameraPosition+rd*(max(cameraPosition.y,.02)/-rd.y),rd,400.):skyColor(rd); gl_FragColor=vec4(c,1.); }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), dm); this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.group.add(this.dome, this.surface);
  }
}
