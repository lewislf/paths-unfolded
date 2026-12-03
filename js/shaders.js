import {LIT_GLSL} from './luz.js';

/* shaders da pincelada (dab) e da base pintada; usam a luz das lâmpadas (LIT_GLSL) */
const dabVert=`
attribute vec3 iPos; attribute vec3 iNrm; attribute vec3 iDir; attribute vec2 iSize; attribute vec4 iSeed;
uniform vec3 uPal; uniform float uLift; uniform float uEsc; uniform vec2 uPinc;
#include <skinning_pars_vertex>
varying vec2 vUv; varying vec3 vC1; varying vec3 vC2; varying float vFog;
${LIT_GLSL}
void main(){
  vec3 c0=iPos, n=normalize(iNrm), dr=iDir;
#ifdef USE_SKINNING
  // a pincelada vai junto com o osso do ponto onde foi presa
  mat4 sk=skinWeight.x*getBoneMatrix(skinIndex.x)+skinWeight.y*getBoneMatrix(skinIndex.y)+skinWeight.z*getBoneMatrix(skinIndex.z)+skinWeight.w*getBoneMatrix(skinIndex.w);
  sk=bindMatrixInverse*sk*bindMatrix;
  c0=(sk*vec4(c0,1.)).xyz; n=normalize((sk*vec4(n,0.)).xyz); dr=(sk*vec4(dr,0.)).xyz;
#endif
  vec3 t=normalize(dr-n*dot(dr,n)); vec3 b=cross(n,t);
  vec3 p=c0+n*(uLift+iSeed.x*0.006)*uEsc;                       // cada uma na sua altura: ordem fixa, nada pisca
  vec3 lp=p+(b*position.x*iSize.x+t*position.y*iSize.y)*uPinc.x;
  vec4 wp=modelMatrix*vec4(lp,1.);
  vec3 wc=(modelMatrix*vec4(c0,1.)).xyz, wn=normalize(mat3(modelMatrix)*n);
  float lit=luzEm(wc+wn*0.05,wn);
  // três misturas: luz, meio-tom, sombra; a pincelada escolhe uma, com um pouco de acaso
  float q=lit+(iSeed.y-.5)*uPinc.y;
  float c=q>.72?uPal.x:(q>.38?uPal.y:uPal.z);
  c=c*(0.95+iSeed.z*0.1)*min(1.2,0.72+lit*0.42);
  vC1=tinge(c); vC2=vC1*(iSeed.w>.5?1.18:.8);
  float cel=floor(iSeed.w*8.);
  vUv=vec2((mod(cel,4.)+position.x+.5)/4.,(floor(cel/4.)+position.y+.5)/2.);
  vec4 mv=viewMatrix*wp; vFog=1.-exp(-0.055*max(0.,-mv.z-3.));
  gl_Position=projectionMatrix*mv;
}`;
const dabFrag=`
uniform sampler2D uBrush;
varying vec2 vUv; varying vec3 vC1; varying vec3 vC2; varying float vFog;
void main(){
  vec4 s=texture2D(uBrush,vUv);
  if(s.r<.5) discard;                                         // opaca: nada de ordenar pela câmera
  float rake=clamp(.6+(-dFdx(s.g)+dFdy(s.g))*2.5,.35,1.1);   // luz rasante do alto à esquerda da tela
  vec3 col=mix(vC1,vC2,s.b*.6)*(.82+.25*rake);
  col=mix(col,vec3(.05),vFog);
  gl_FragColor=vec4(col,1.);
}`;
const baseVert=`
uniform vec3 uPal; varying vec3 vW; varying vec3 vN; varying float vFog;
#include <skinning_pars_vertex>
void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 wp=modelMatrix*vec4(transformed,1.); vW=wp.xyz; vN=normalize(mat3(modelMatrix)*objectNormal);
  vec4 mv=viewMatrix*wp; vFog=1.-exp(-0.055*max(0.,-mv.z-3.)); gl_Position=projectionMatrix*mv;
}`;
const baseFrag=`
uniform vec3 uPal; varying vec3 vW; varying vec3 vN; varying float vFog;
${LIT_GLSL}
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  float lit=luzEm(vW+n*.05,n);
  float c=mix(uPal.z,uPal.y,smoothstep(.2,.5,lit)); c=mix(c,uPal.x,smoothstep(.55,.9,lit));
  c*=min(1.2,.72+lit*.42);
  gl_FragColor=vec4(mix(tinge(c),vec3(.05),vFog),1.);
}`;

export {dabVert, dabFrag, baseVert, baseFrag};
