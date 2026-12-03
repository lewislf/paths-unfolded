import * as THREE from 'three';
import {add, ATRAVES, caixa, pintar} from './pincelada.js';
import {S} from './sala.js';

/* ---------- carteiras e a turma ---------- */
const OBST=[];  // caixas que bloqueiam no plano xz
const carteiras=[];
// sala local: lx vai do fundo (z1) até o quadro (z0); lz vai da parede da porta para dentro
const SALA_M=new THREE.Matrix4().makeTranslation(S.x0,0,S.z1).multiply(new THREE.Matrix4().makeRotationY(Math.PI/2));
for(let lin=0;lin<6;lin++)for(let col=0;col<10;col++){   // lin: do fundo para o quadro; col: as 10 fileiras (60 lugares: a maior turma tem 55)
  const x=2.0+lin*2.0, z=2.4+col*2.5; carteiras.push([x,z]);
  add(pintar([caixa(.62,.04,.95,x+.42,.74,z),caixa(.04,.72,.04,x+.15,.36,z-.42),caixa(.04,.72,.04,x+.15,.36,z+.42),caixa(.04,.72,.04,x+.7,.36,z-.42),caixa(.04,.72,.04,x+.7,.36,z+.42),
    caixa(.42,.04,.42,x-.18,.45,z),caixa(.04,.45,.42,x-.38,.68,z)].map(g=>g.applyMatrix4(SALA_M)),{pal:[.6,.4,.2],dens:420,tam:[.04,.13],veio:ATRAVES}));
  OBST.push([S.x0+z-.5,S.x0+z+.5,S.z1-x-.75,S.z1-x+.42]);
}
function rotulo(txt,w=128,cor='#f0f0ea'){
  const cv=document.createElement('canvas');cv.width=w;cv.height=64;const g=cv.getContext('2d');
  g.fillStyle=cor;g.font='44px "Patrick Hand"';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,w/2,34);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.NoColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false,transparent:true}));s.scale.set(.26*w/128,.13,1);return s;
}

export {carteiras, OBST, rotulo, SALA_M};
