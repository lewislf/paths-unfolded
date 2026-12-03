import * as THREE from 'three';
import {camera, renderer, scene} from './cena.js';
import {mulberry} from './pincel.js';
import {totalDabs} from './pincelada.js';
import {LARG, portaSala} from './corredor.js';
import {alcanca, escritor, heroi, posaEscritor, PROF} from './gente.js';
import {livre} from './andar.js';
import {apagaAviso, lendo, posCamera, procuraDoc, sai, st, tecla} from './controles.js';
import './sala.js';
import './carteiras.js';
import './musica.js';

/* ---------- laço ---------- */
let t0=performance.now();
function tick(now){
  const dt=Math.min(.05,(now-t0)/1000);t0=now;
  const f=(tecla.KeyW?1:0)-(tecla.KeyS?1:0),l=(tecla.KeyA?1:0)-(tecla.KeyD?1:0);
  const corre=tecla.ShiftLeft||tecla.ShiftRight,alvoV=(f||l)&&!lendo?(corre?4.2:1.9):0;
  st.vel+= (alvoV-st.vel)*Math.min(1,dt*10);
  if((f||l)&&!lendo){
    const n=Math.hypot(f,l),vx=(Math.sin(st.yaw)*f+Math.cos(st.yaw)*l)/n,vz=(Math.cos(st.yaw)*f-Math.sin(st.yaw)*l)/n;
    const nx=st.x+vx*st.vel*dt,nz=st.z+vz*st.vel*dt;
    if(livre(nx,st.z))st.x=nx; if(livre(st.x,nz))st.z=nz;
    heroi.gr.rotation.y=Math.atan2(-vz,vx);   // a figura olha para +x
  }
  // parado, andando, correndo: mistura pelas velocidades
  const A=heroi.acoes,wAnda=Math.min(1,st.vel/1.9),wCorre=Math.max(0,Math.min(1,(st.vel-1.9)/2.3));
  A.idle.setEffectiveWeight(1-wAnda);A.walk.setEffectiveWeight(wAnda*(1-wCorre));A.run.setEffectiveWeight(wCorre);
  heroi.mix.update(dt);
  {const t=now/1000;PROF.mix.update(dt);PROF.fig.updateMatrixWorld(true);   // postura de quem conversa com a turma
   const o=PROF.ombro.getWorldPosition(new THREE.Vector3());
   const r=PROF.fig.rotation.y,f=new THREE.Vector3(Math.cos(r),0,-Math.sin(r)),d=new THREE.Vector3(-f.z,0,f.x);   // frente e direita dele
   PROF.dedos.forEach(b=>b.quaternion.slerp(new THREE.Quaternion(),.85));   // mãos abertas, nada de punho fechado
   PROF.cab.rotateX(.08*Math.sin(t*.8));   // acena de leve com a cabeça
   // a esquerda apoiada na mesa; a direita aberta ao lado, na altura da cintura, num gesto calmo
   alcanca(PROF.esq,PROF.maoE,PROF.fig.position.clone().addScaledVector(f,.45).addScaledVector(d,-.3).setY(.8));
   alcanca(PROF.cadeia,PROF.mao,o.addScaledVector(f,.22).addScaledVector(d,.3+.04*Math.sin(t*.9)).add(new THREE.Vector3(0,-.4+.06*Math.sin(t*1.6),0)))}
  if(escritor){const t=now/1000;   // rabisca: mão e antebraço em vaivém curto
    posaEscritor(escritor,t)}
  heroi.gr.position.set(st.x,0,st.z);
  // a porta da sala abre com alguém lá dentro (entrou com E); as do corredor ficam fechadas: E nelas leva para a sala
  {const p=portaSala,quer=st.dentro&&st.x<LARG/2+.9;   // abre só quando se chega perto dela por dentro; ao entrar, começa aberta e fecha atrás
  p.aberta=Math.max(0,Math.min(1,p.aberta+(quer?1:-1)*dt*1.6));
   p.piv.rotation.y=p.lado*p.aberta*Math.PI*.55;}
  sai();
  apagaAviso(now);
  // a turma respira
  // dentro da sala a câmera vai para os olhos; ao sair, volta ao que era
  const naSala=st.x>LARG/2+.25;
  if(naSala!==st.naSala){if(naSala){st.antes=st.primeira;st.primeira=true}else if(st.naSala!==undefined)st.primeira=st.antes;st.naSala=naSala}
  posCamera();
  if(!lendo)procuraDoc();
  renderer.render(scene,camera);
  baixaSePesado(now);
  requestAnimationFrame(tick);
}

/* máquina fraca: com lentidão contínua (média acima de 24 ms por quadro durante 2 s), desenha com menos pixels;
   com folga (abaixo de 18 ms por 4 s), volta a subir. Nunca abaixo de 75% da resolução cheia, e os primeiros 6 s
   não contam: compilar shader e pintar a turma pesam só no começo. Intervalo acima de 250 ms é aba em segundo
   plano, janela coberta ou a sala sendo montada, e também não conta. */
const PR_CHEIO=renderer.getPixelRatio();
let media=16,ant=0,lento=0,folga=0;
function baixaSePesado(now){
  const d=now-ant;ant=now;if(d>250||now<6000)return;
  media+=(d-media)*.05;const pr=renderer.getPixelRatio();
  lento=media>24?lento+d:0;folga=media<18?folga+d:0;
  const muda=k=>{renderer.setPixelRatio(k);renderer.setSize(innerWidth,innerHeight);lento=folga=0;media=17};
  if(lento>2000&&pr>PR_CHEIO*.76)muda(Math.max(PR_CHEIO*.75,pr*.9));
  else if(folga>4000&&pr<PR_CHEIO)muda(Math.min(PR_CHEIO,pr/.9));
}

/* trama da tela de pintura, uma vez */
{const cv=document.getElementById('tela');cv.width=innerWidth;cv.height=innerHeight;const g=cv.getContext('2d'),r=mulberry(3);
 const p=document.createElement('canvas');p.width=p.height=6;const pg=p.getContext('2d');
 pg.fillStyle='#fff';pg.fillRect(0,0,6,6);pg.fillStyle='#d8d8d8';pg.fillRect(0,0,6,1);pg.fillRect(0,0,1,6);pg.fillStyle='#ececec';pg.fillRect(3,0,1,6);
 g.fillStyle=g.createPattern(p,'repeat');g.fillRect(0,0,cv.width,cv.height);
 for(let i=0;i<cv.width*cv.height/90;i++){g.fillStyle=`rgba(0,0,0,${r()*.07})`;g.fillRect(r()*cv.width,r()*cv.height,1,1)}}

addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()});
console.log('pinceladas:',totalDabs);
window.__jogo={st,camera,totalDabs};
document.getElementById('carregando').style.opacity=0;setTimeout(()=>document.getElementById('carregando').remove(),900);
requestAnimationFrame(tick);
