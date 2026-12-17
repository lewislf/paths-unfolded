import * as THREE from 'three';
import {BRUSH} from './pincel.js';

/* ---------- luz: lâmpadas do teto, lidas por toda pincelada ---------- */
const LAMPADAS=[];               // vec4: posição + intensidade
const MAXL=104;  // corredor (até 26), sala (9) e professor (1) usam até 36; a maior turma (60 alunos) leva o resto
const uLamps={value:Array.from({length:MAXL},()=>new THREE.Vector4(0,-99,0,0))};
const uLampC={value:Array.from({length:MAXL},()=>new THREE.Vector4(1,1,1,.22))};   // cor da luz + quanto ela cai com a distância
const CORES=[];   // índice da lâmpada -> Vector4
const NIVEIS=[[.55,.06],[1,.16],[.3,.03]];   // [tamanho da pincelada, acaso do tom]: pouca, muita, quase nenhuma
const uPinc={value:new THREE.Vector2(...NIVEIS[0])};
const uniformsComuns={uBrush:{value:BRUSH},uLamps,uLampC,uPinc,uFog:{value:new THREE.Vector3(.055,.06,0)}};

const LIT_GLSL=`
uniform vec4 uLamps[${MAXL}]; uniform vec4 uLampC[${MAXL}];
vec3 gTinta;                                                // quanto as lâmpadas coloridas puxam a cor
float luzEm(vec3 p, vec3 n){
  float l=0.16+0.10*clamp(n.y,0.,1.); gTinta=vec3(0.);      // um pouco de céu de lado nenhum
  for(int i=0;i<${MAXL};i++){
    vec4 L=uLamps[i]; if(L.w<=0.) continue;
    vec4 C=uLampC[i]; vec3 d=L.xyz-p; float r2=dot(d,d);
    float f=L.w*max(dot(n,normalize(d)),0.)/(1.+r2*C.w);
    l+=f; gTinta+=f*(C.rgb-1.);
  }
  return l;
}
vec3 tinge(float c){ return max(vec3(0.),c*(1.+max(gTinta*.9,vec3(-.45)))); }`;

export {LAMPADAS, MAXL, uLamps, uLampC, CORES, NIVEIS, uPinc, uniformsComuns, LIT_GLSL};
