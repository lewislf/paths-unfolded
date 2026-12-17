import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CURSO, T} from './dados.js';
import {scene} from './cena.js';
import {mulberry, rnd} from './pincel.js';
import {CORES, LAMPADAS, MAXL, uLampC, uLamps, uniformsComuns} from './luz.js';
import {dabFrag, dabVert} from './shaders.js';
import {add, ATRAVES, caixa, contaDabs, matBase, pintar, PRA_CIMA, QUAD} from './pincelada.js';
import {ALT} from './corredor.js';
import {desenhaLousa, LOUSA, LUZES_SALA, S, sx} from './sala.js';
import {carteiras, OBST, rotulo, SALA_M} from './carteiras.js';
import {COR_MEDALHA, monumento, NOME_MEDALHA} from './monumentos.js';

/* ---------- gente: Quaternius Universal Base Characters e Universal Animation Library (CC0), mesmo esqueleto ---------- */
const LD=new GLTFLoader();
const ARQ=['homem','mulher','sobrancelha-m','sobrancelha-f','cabelo-curto','cabelo-longo','cabelo-coque','raspado','raspado-f','barba'];
const [ANIM,...GL]=await Promise.all(['animacoes.glb',...ARQ.map(f=>f+'.gltf')].map(f=>LD.loadAsync('assets/modelos/'+f)));
const MOD=Object.fromEntries(ARQ.map((f,i)=>[f,GL[i]]));
const clipe=n=>ANIM.animations.find(c=>c.name==n);
const ZONAS={pele:[.88,.72,.52],camisa:[.5,.34,.19],calca:[.26,.17,.09],sapato:[.13,.09,.05],cabelo:[.2,.13,.07],olho:[.6,.42,.24]};
const zonaDe=n=>/Head|neck|hand|lowerarm|index|middle|pinky|ring|thumb/.test(n)?'pele':/foot|ball/.test(n)?'sapato':/pelvis|thigh|calf/.test(n)?'calca':'camisa';
// roupa e pele: no corpo, cada triângulo vai para a zona do osso que mais o puxa; cabelo e olhos têm cor própria
function porZona(m){
  if(!m.userData.corpo)return {[m.userData.cabelo?'cabelo':'olho']:null};
  const g=m.geometry,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,ix=g.index,out={},n=ix?ix.count:g.attributes.position.count,id=t=>ix?ix.getX(t):t;
  for(let t=0;t<n;t+=3){const q=id(t);let b=0,w=-1;for(let k=0;k<4;k++){const wk=sw.getComponent(q,k);if(wk>w){w=wk;b=si.getComponent(q,k)}}
    (out[zonaDe(m.skeleton.bones[b].name)]??=[]).push(q,id(t+1),id(t+2))}
  return out;
}
// uma pessoa de pé, com a altura pedida, pés no chão, olhando para +x; cabelo e sobrancelha religados no esqueleto dela
function pessoa(fem,alt,clip='Idle_Loop',t=.3,cabelos=[fem?'cabelo-longo':'cabelo-curto'],cabeca=1){
  const r=SkeletonUtils.clone(MOD[fem?'mulher':'homem'].scene),ossos={};r.traverse(o=>{if(o.isBone)ossos[o.name]=o});
  for(const [x,cab] of [...cabelos.map(c=>[MOD[c],true]),[MOD[fem?'sobrancelha-f':'sobrancelha-m'],true]])
    x.scene.traverse(m=>{if(!m.isSkinnedMesh)return;
      const c=new THREE.SkinnedMesh(m.geometry,m.material);c.userData.cabelo=cab;r.add(c);
      c.bind(new THREE.Skeleton(m.skeleton.bones.map(b=>ossos[b.name]),m.skeleton.boneInverses),m.bindMatrix)});
  const peles=[];r.traverse(m=>{if(m.isSkinnedMesh)peles.push(m)});
  const corpo=peles.reduce((a,b)=>a.geometry.attributes.position.count>b.geometry.attributes.position.count?a:b);corpo.userData.corpo=true;
  const mix=new THREE.AnimationMixer(r);mix.clipAction(clipe(clip)).play();mix.update(t);ossos.Head.scale.multiplyScalar(cabeca);r.updateMatrixWorld(true);
  const bx=new THREE.Box3().setFromObject(corpo,true),e=alt/(bx.max.y-bx.min.y);
  r.scale.setScalar(e);r.position.set(-(bx.min.x+bx.max.x)/2*e,-bx.min.y*e,-(bx.min.z+bx.max.z)/2*e);
  const g=new THREE.Group();g.rotation.y=Math.PI/2;g.add(r);g.updateMatrixWorld(true);
  return {g,r,mix,peles,corpo,osso:n=>ossos[n]};
}
/* aluno sentado: pose da animação de sentar, assada uma vez e pintada como objeto parado */
/* corpo de 20 anos: o modelo grátis é de super-herói; puxa cada vértice para o eixo dos ossos que o movem */
const AFINA={upperarm:.66,lowerarm:.78,thigh:.8,calf:.8,spine:.8,clavicle:.75,neck:.8,pelvis:.9};
const kDe=(n,f)=>{const c=Object.keys(AFINA).find(c=>n.startsWith(c));return c?1-(1-AFINA[c])*f:1};
function segmentos(ossos,ptDe,f){return ossos.map(b=>{const fi=b.children.filter(c=>c.isBone),c=fi.find(c=>/spine|neck|Head|lowerarm|hand|calf|foot/.test(c.name))||fi[0];
  return {A:ptDe(b),B:c&&ossos.includes(c)?ptDe(c):null,k:kDe(b.name,f)}})}
function afina(out,si,sw,seg){
  const p=new THREE.Vector3(),q=new THREE.Vector3(),r=new THREE.Vector3(),ab=new THREE.Vector3();
  for(let i=0;i<out.length/3;i++){p.fromArray(out,i*3);r.set(0,0,0);let ws=0;
    for(let k=0;k<4;k++){const w=sw.getComponent(i,k);if(!w)continue;const sg=seg[si.getComponent(i,k)];ws+=w;
      if(!sg.B||sg.k==1){r.addScaledVector(p,w);continue}
      ab.subVectors(sg.B,sg.A);const t=Math.max(0,Math.min(1,q.subVectors(p,sg.A).dot(ab)/ab.lengthSq()));
      q.copy(sg.A).addScaledVector(ab,t);r.addScaledVector(q.lerp(p,sg.k),w)}   // q+(p-q)k
    if(ws>0)r.divideScalar(ws).toArray(out,i*3)}
}
const rv=mulberry(77),um=a=>a[Math.floor(rv()*a.length)],tom=(p,f)=>p.map(v=>Math.min(1,v*f));
function variacao(fem){return {
  alt:fem?1.56+rv()*.14:1.66+rv()*.2, larg:.94+rv()*.12, magro:.8+rv()*.45, cabeca:1+rv()*.1, pele:.85+rv()*.2,
  cabelos:fem?um([['cabelo-longo'],['cabelo-coque'],['raspado-f'],['cabelo-longo','cabelo-coque']]):um([['cabelo-curto'],['raspado'],['cabelo-curto','barba'],['raspado','barba'],['cabelo-curto']]),
  camisa:um([[.5,.34,.19],[.4,.27,.15],[.32,.22,.12],[.58,.4,.22]]), calca:um([[.26,.17,.09],[.46,.33,.19],[.18,.12,.06]])};}
function alunoPintado(fem,v){
  const {g,r,peles,osso}=pessoa(fem,v.alt,'Sitting_Idle_Loop',.4+rv()*2,v.cabelos,v.cabeca);
  const pal={...ZONAS,pele:tom(ZONAS.pele,v.pele),camisa:v.camisa,calca:v.calca};
  const quadril=osso('pelvis').getWorldPosition(new THREE.Vector3()),desce=new THREE.Vector3(-quadril.x,.52-quadril.y,-quadril.z);
  const gr=new THREE.Group();
  for(const m of peles){
    const geo=m.geometry,pos=geo.attributes.position,out=new Float32Array(pos.count*3),p=new THREE.Vector3();
    for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i);m.applyBoneTransform(i,p);p.applyMatrix4(m.matrixWorld).toArray(out,i*3)}
    if(m.userData.corpo)afina(out,geo.attributes.skinIndex,geo.attributes.skinWeight,segmentos(m.skeleton.bones,b=>b.getWorldPosition(new THREE.Vector3()),v.magro));
    for(let i=0;i<pos.count;i++){out[i*3]=(out[i*3]+desce.x)*v.larg;out[i*3+1]+=desce.y;out[i*3+2]=(out[i*3+2]+desce.z)*v.larg}   // larg: mais estreito ou mais largo
    for(const [z,lista] of Object.entries(porZona(m))){
      const ng=new THREE.BufferGeometry();ng.setAttribute('position',new THREE.BufferAttribute(out,3));ng.setIndex(lista??geo.index);ng.computeVertexNormals();
      gr.add(pintar([ng],{pal:pal[z],dens:1700,tam:[.03,.06],veio:PRA_CIMA}))}
  }
  return gr;
}
const turma=[],DOCS=[];
function capaDoc(f){
  const cv=document.createElement('canvas');cv.width=420;cv.height=580;const g=cv.getContext('2d');
  g.fillStyle='#ece6d8';g.fillRect(0,0,420,580);g.strokeStyle='#1d1d1b';g.lineWidth=3;g.strokeRect(16,16,388,548);
  g.fillStyle='#1d1d1b';g.textAlign='center';
  let fs=120;g.font=`700 ${fs}px "Cabin Sketch"`;while(g.measureText(f.cod).width>360){fs-=4;g.font=`700 ${fs}px "Cabin Sketch"`}g.fillText(f.cod,210,190);   // A05 - 2015 numa linha só
  if(f.nome){g.font='30px "Patrick Hand"';g.fillText(f.nome,210,232)}
  g.font='34px "Patrick Hand"';g.fillText(`Turma de ${f.turma||T.ano}`,210,270);
  const sub=`${CURSO.nome} · UFES`;let sfs=34;g.font=`${sfs}px "Patrick Hand"`;while(g.measureText(sub).width>360){sfs-=2;g.font=`${sfs}px "Patrick Hand"`}g.fillText(sub,210,312);
  g.font='40px "Patrick Hand"';g.fillText(f.desfecho,210,400);
  if(!f.aberto){g.font='700 30px "Cabin Sketch"';g.save();g.translate(210,480);g.rotate(-.07);g.strokeRect(-150,-32,300,48);g.fillText('TARJADO',0,2);g.restore()}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;return t;
}
// uma luz pendurada sobre cada um, na cor do desfecho
const LUZ={formou:[.72,1,.72],evadiu:[1,.7,.7],cursa:[1,.95,.6]};
// 60 carteiras: enche da frente para o fundo, do meio para os lados
const ORDEM_LUG=carteiras.map((_,k)=>k).sort((a,b)=>Math.floor(b/10)-Math.floor(a/10)||Math.abs(a%10-4.5)-Math.abs(b%10-4.5));
let escritor=null, LBASE=0;   // LBASE: a primeira lâmpada da turma; as de antes (corredor, sala, professor) não mudam
const PECAS=[];   // tudo o que a turma põe na cena, para desmontar ao trocar de turma
const poe=o=>{scene.add(o);PECAS.push(o);return o};
function desmonta(){
  for(const o of PECAS){scene.remove(o);o.traverse(m=>{m.geometry?.dispose();for(const x of [m.material].flat())if(x){x.map?.dispose();x.dispose()}})}
  PECAS.length=0;turma.length=0;DOCS.length=0;escritor=null;LOUSA.sel=null;
}
/* monta a turma que está em T (dados.js): pinta cada aluno sentado, com luz, rótulo e documento na mesa */
function montaTurma(){
  desmonta();
  LAMPADAS.length=LBASE;CORES.length=LBASE;
  // senta por faixa de nota no ingresso: Q1 nas fileiras da frente, Q4 no fundo, quem não tem nota por último (a ordem dentro da faixa é a dos códigos)
  const faixa=a=>{for(const pg of T.fichas[a.cod].paginas)for(const [r,v] of pg.linhas||[])if(r=='Faixa de nota no ingresso'&&/^Q[1-4]/.test(v))return +v[1];return 5};
  const ordem=T.alunos.map((a,i)=>[a,i,faixa(a)]).sort((x,y)=>x[2]-y[2]||x[1]-y[1]).map(([a])=>a);
  const ie=ordem.findIndex(a=>a.desf=='cursa'), fila=ORDEM_LUG.slice();   // o primeiro que ainda cursa é o que escreve
  ordem.forEach((a,i)=>{
    const d=a.desf,viva=i==ie,k=fila.shift(),F=T.fichas[a.cod];
    const [x,z]=carteiras[k],fem=a.sexo=='F',v=variacao(fem),p=new THREE.Vector3(x-.18,0,z).applyMatrix4(SALA_M);
    const med=F.medalha,fig=viva?(escritor=alunoVivo(fem,v)).fig:alunoPintado(fem,v);
    fig.position.copy(p);fig.rotation.y=Math.PI/2;poe(fig);fig.updateMatrixWorld(true);contaDabs(fig.children.reduce((n,c)=>n+(c.userData.n||0),0));   // olham para o quadro
    const nm=F.nome,r=nm?rotulo(nm.split(' ').filter(w=>w.length>2).filter((w,i,l)=>i==0||i==l.length-1).join(' '),384):rotulo(a.cod,a.cod.length>4?256:128);r.position.set(p.x,1.8,p.z);poe(r);
    if(med){const hex='#'+COR_MEDALHA[med.cor].map(c=>Math.round(c*255).toString(16).padStart(2,'0')).join('');
      const e=rotulo(`${NOME_MEDALHA[med.cor]} · ${med.olimpiada}`,448,hex);e.scale.multiplyScalar(.7);e.position.set(p.x,1.68,p.z);poe(e)}
    if(med){   // a medalha deitada na mesa, no canto oposto ao do monumento, com a fita em laço
      const c=new THREE.Vector3(x+.55,.766,z-.2),M=SALA_M,R=.035,GIRO=0;
      const fita=a=>new THREE.BoxGeometry(.12,.004,.016).translate(.06,0,0).rotateY(a).translate(c.x+R*.8,c.y-.001,c.z).applyMatrix4(M);   // sai do topo da face (o lado longe de quem senta)
      // a face: sigla da olimpíada e o prêmio, gravados virados para quem está sentado (a pessoa olha para +x)
      const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d'),base={ouro:[232,192,74],prata:[201,204,211],bronze:[194,122,58],honra:[111,155,216]}[med.cor],hex=k=>`rgb(${base.map(v=>Math.round(v*k))})`;
      g.fillStyle=hex(1);g.beginPath();g.arc(128,128,126,0,7);g.fill();g.strokeStyle=hex(.6);g.lineWidth=10;g.beginPath();g.arc(128,128,112,0,7);g.stroke();
      g.fillStyle=hex(.35);g.textAlign='center';g.textBaseline='middle';g.font='700 58px "Cormorant Garamond"';g.fillText(med.olimpiada,128,98);
      const pr=NOME_MEDALHA[med.cor].toUpperCase().split(' ');g.font=`700 ${pr.length>1?34:46}px "Cormorant Garamond"`;pr.forEach((w,k)=>g.fillText(w,128,160+k*36-(pr.length-1)*14));
      const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;
      const borda=new THREE.MeshBasicMaterial({color:new THREE.Color(hex(.7))}),face=new THREE.MeshBasicMaterial({map:tx});
      poe(new THREE.Mesh(new THREE.CylinderGeometry(R,R,.006,32).rotateY(GIRO).translate(c.x,c.y,c.z).applyMatrix4(M),[borda,face,borda]));
      poe(pintar([fita(.22),fita(-.22)],{pal:[.9,.22,.18],dens:30000,tam:[.005,.012],veio:PRA_CIMA}));
    }
    if(F.pais_nome){const q=new THREE.Vector3(x+.6,.76,z+.33).applyMatrix4(SALA_M),m=monumento(F.pais_nome);m.scale.setScalar(1.7);m.position.copy(q);poe(m);   // miniatura do país no canto da mesa, com o nome gravado na base
      }   // miniatura do país no canto da mesa   // na versão do professor, o nome
    const c=LUZ[d],ly=2.45;
    const li=LAMPADAS.length;LAMPADAS.push(new THREE.Vector4(p.x,ly-.1,p.z,3.2));CORES[li]=new THREE.Vector4(...c,3.5);   // cai rápido: ilumina só quem está embaixo
    const fio=new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,ALT-ly),new THREE.MeshBasicMaterial({color:0x222222}));fio.position.set(p.x,(ALT+ly)/2,p.z);poe(fio);
    const cupula=new THREE.Mesh(new THREE.ConeGeometry(.16,.14,16,1,true),new THREE.MeshBasicMaterial({color:new THREE.Color(...c),side:THREE.DoubleSide}));
    cupula.position.set(p.x,ly,p.z);poe(cupula);
    // o documento: uma pasta na mesa, legível de perto; E pega para ler
    const dl=new THREE.Vector3(x+.42,.772,z);   // no centro da mesa
    if(viva)preparaEscritor(escritor,dl.clone().applyMatrix4(SALA_M),new THREE.Vector3(1,0,0).transformDirection(SALA_M));
    const doc=new THREE.Mesh(new THREE.BoxGeometry(.21,.012,.29).rotateY(-Math.PI/2).translate(dl.x,dl.y,dl.z).applyMatrix4(SALA_M),   // o texto fica de frente para quem está sentado
      [...Array(6)].map((_,f)=>f==2?new THREE.MeshBasicMaterial({map:capaDoc(F)}):new THREE.MeshBasicMaterial({color:0xcfc8b8})));
    doc.userData.ficha=F;poe(doc);DOCS.push(doc);
    turma.push({fig,fase:rnd()*6.28,cod:a.cod,li,cupula,cor:c});
  });
  if(LAMPADAS.length>MAXL)console.error("lâmpadas demais:",LAMPADAS.length,">",MAXL);
  for(let i=LBASE;i<MAXL;i++){if(i<LAMPADAS.length){uLamps.value[i].copy(LAMPADAS[i]);uLampC.value[i].copy(CORES[i])}else uLamps.value[i].set(0,-99,0,0)}
  acende(null);   // sala toda acesa e a lousa redesenhada com a turma nova
}
/* clique numa barra do quadro: acende só quem é daquela categoria, o resto apaga */
const DESF_ROT={formados:'formou',evadidos:'evadiu','ainda no curso':'cursa'};
function membros([tipo,val]){
  return T.alunos.filter(a=>{const c=T.fichas[a.cod].cat;   // cat só existe para quem está aberto: tarjado nunca acende por categoria
    if(tipo=='desf')return val=='ingressaram'||a.desf==DESF_ROT[val];
    if(!c)return false;
    if(tipo=='depois')return c.depois.includes(val);
    return c[tipo]==val}).map(a=>a.cod);
}
function acende(ch){
  const mesmo=ch&&LOUSA.sel&&LOUSA.sel.join()==ch.join();LOUSA.sel=ch&&!mesmo?ch:null;   // clicar de novo na mesma barra acende tudo
  const s=LOUSA.sel&&new Set(membros(LOUSA.sel)),z=s&&LOUSA.zonas.find(z=>z.ch.join()==LOUSA.sel.join());
  const rgb=z?[1,3,5].map(k=>parseInt(z.cor.slice(k,k+2),16)/255):null;   // a cor da barra escolhida
  for(const t of turma){const on=!s||s.has(t.cod),c=rgb&&on?rgb:t.cor;uLamps.value[t.li].w=on?LAMPADAS[t.li].w:0;
    uLampC.value[t.li].set(...c,CORES[t.li].w);t.cupula.material.color.setRGB(...(on?c:[.1,.1,.1]))}
  LUZES_SALA.forEach(i=>uLamps.value[i].w=LAMPADAS[i].w*(s?.2:1));   // a luz de teto baixa para o destaque aparecer
  desenhaLousa();return s?s.size:null;
}

/* o paraninfo: em pé atrás da mesa, ao lado do quadro (sem tapar a lousa), explicando e apontando para ela */
const PROF=(()=>{
  const px=sx+4.9, pz=S.z0+1.0;
  add(pintar([caixa(1.5,.05,.75,px,.76,pz+.75),caixa(1.5,.68,.04,px,.38,pz+1.1),caixa(.04,.74,.7,px-.73,.37,pz+.75),caixa(.04,.74,.7,px+.73,.37,pz+.75)],
    {pal:[.5,.33,.17],dens:420,tam:[.04,.13],veio:ATRAVES}));   // mesa do professor, de frente para a turma
  OBST.push([px-.8,px+.8,pz-.35,pz+1.15]);
  const P=pessoa(false,1.76,'Idle_Loop',0,['cabelo-curto'],1.05);
  vestirVivo(P.peles,P.corpo,1.76,{...ZONAS,pele:tom(ZONAS.pele,.97),camisa:[.62,.72,.84],calca:[.58,.5,.38]});   // camisa azul-clara, calça cáqui
  const fig=new THREE.Group();fig.add(P.g);fig.position.set(px,0,pz);fig.rotation.y=-2.0;scene.add(fig);   // de frente para a turma, meio virado para o centro da sala
  P.mix.stopAllAction();P.mix.clipAction(clipe('Idle_Loop')).play();
  const r=rotulo('paraninfo',224);r.position.set(px,2.05,pz);scene.add(r);
  LAMPADAS.push(new THREE.Vector4(px-.2,2.4,pz+1.4,.55));CORES[LAMPADAS.length-1]=new THREE.Vector4(1,.9,.75,1.4);   // luz morna no rosto
  return {fig,mix:P.mix,cadeia:[P.osso('lowerarm_r'),P.osso('upperarm_r')],mao:P.osso('hand_r'),ombro:P.osso('upperarm_r'),cab:P.osso('Head'),esq:[P.osso('lowerarm_l'),P.osso('upperarm_l')],maoE:P.osso('hand_l'),
    dedos:['_l','_r'].flatMap(s=>['index','middle','ring','pinky'].flatMap(f=>[1,2,3].map(k=>P.osso(`${f}_0${k}${s}`)))).filter(Boolean)};
})();
LBASE=LAMPADAS.length;
LAMPADAS.forEach((L,i)=>{uLamps.value[i].copy(L);if(CORES[i])uLampC.value[i].copy(CORES[i])});

/* ---------- quem anda: a pessoa animada, com as pinceladas presas nos ossos ---------- */
function pintarPele(sm,{pal,dens,tam,escPose}){
  const g=sm.geometry,pos=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,ix=g.index;
  const esc=new THREE.Vector3().setFromMatrixScale(sm.matrixWorld).x;
  const P=[],N=[],D=[],S=[],RR=[],SI=[],SW=[],v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],e1=new THREE.Vector3(),e2=new THREE.Vector3(),n=new THREE.Vector3();
  const nt=ix?ix.count:pos.count;
  for(let t=0;t<nt;t+=3){
    const id=[0,1,2].map(k=>ix?ix.getX(t+k):t+k);id.forEach((q,k)=>v[k].fromBufferAttribute(pos,q));
    e1.subVectors(v[1],v[0]);e2.subVectors(v[2],v[0]);n.crossVectors(e1,e2);const area=n.length()/2*escPose*escPose;if(area<1e-9)continue;   n.normalize();   // área no tamanho em que aparece
    let k=area*dens;k=Math.floor(k)+(rnd()<k%1?1:0);
    let dir=new THREE.Vector3(0,1,0);if(Math.abs(n.y)>.92)dir.set(1,0,0);
    for(let j=0;j<k;j++){let u=rnd(),w=rnd();if(u+w>1){u=1-u;w=1-w}
      P.push(v[0].x+e1.x*u+e2.x*w,v[0].y+e1.y*u+e2.y*w,v[0].z+e1.z*u+e2.z*w);N.push(n.x,n.y,n.z);D.push(dir.x,dir.y,dir.z);
      const s=(.8+rnd()*.5)/esc;S.push(tam[0]*s,tam[1]*s);RR.push(rnd(),rnd(),rnd(),rnd());
      const q=id[(1-u-w)>=Math.max(u,w)?0:(u>=w?1:2)];            // vértice mais perto manda nos ossos
      SI.push(si.getX(q),si.getY(q),si.getZ(q),si.getW(q));SW.push(sw.getX(q),sw.getY(q),sw.getZ(q),sw.getW(q));}
  }
  const geo=new THREE.InstancedBufferGeometry();geo.setIndex(QUAD.index);geo.setAttribute('position',QUAD.attributes.position);
  const at=(nome,arr,k)=>geo.setAttribute(nome,new THREE.InstancedBufferAttribute(new Float32Array(arr),k));
  at('iPos',P,3);at('iNrm',N,3);at('iDir',D,3);at('iSize',S,2);at('iSeed',RR,4);at('skinIndex',SI,4);at('skinWeight',SW,4);
  geo.instanceCount=P.length/3;contaDabs(geo.instanceCount);
  const mat=new THREE.ShaderMaterial({vertexShader:dabVert,fragmentShader:dabFrag,side:THREE.DoubleSide,
    uniforms:{...uniformsComuns,uPal:{value:new THREE.Vector3(...pal)},uLift:{value:.004},uEsc:{value:1/esc}}});
  const m=new THREE.SkinnedMesh(geo,mat);m.bind(sm.skeleton,sm.bindMatrix);m.frustumCulled=false;
  m.boundingSphere=new THREE.Sphere(new THREE.Vector3(),100);m.boundingBox=new THREE.Box3(new THREE.Vector3(-100,-100,-100),new THREE.Vector3(100,100,100));   // o three tentaria medir o quad como se fosse a malha
  sm.add(m);
  sm.material=matBase(pal);
  sm.frustumCulled=false;
}
// afina o corpo na geometria de ligação e pinta pele e roupa presas aos ossos
function vestirVivo(peles,corpo,alt,pal=ZONAS,f=1){
  corpo.geometry=corpo.geometry.clone();const sk=corpo.skeleton,ib=corpo.bindMatrix.clone().invert(),pa=corpo.geometry.attributes.position,out=new Float32Array(pa.count*3),v=new THREE.Vector3();
  for(let i=0;i<pa.count;i++)v.fromBufferAttribute(pa,i).applyMatrix4(corpo.bindMatrix).toArray(out,i*3);
  afina(out,corpo.geometry.attributes.skinIndex,corpo.geometry.attributes.skinWeight,segmentos(sk.bones,b=>new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[sk.bones.indexOf(b)].clone().invert()),f));
  for(let i=0;i<pa.count;i++){v.fromArray(out,i*3).applyMatrix4(ib);pa.setXYZ(i,v.x,v.y,v.z)}
  corpo.geometry.computeVertexNormals();
  corpo.geometry.computeBoundingBox();const bb=corpo.geometry.boundingBox,escPose=alt/(bb.max.y-bb.min.y);   // a geometria de ligação tem outra escala que a do mundo
  for(const m of peles){
    for(const [z,lista] of Object.entries(porZona(m))){
      const geo=new THREE.BufferGeometry();for(const k of ['position','normal','skinIndex','skinWeight'])geo.setAttribute(k,m.geometry.attributes[k]);geo.setIndex(lista??m.geometry.index);
      const sm=new THREE.SkinnedMesh(geo,m.material);sm.position.copy(m.position);sm.quaternion.copy(m.quaternion);sm.scale.copy(m.scale);
      m.parent.add(sm);sm.bind(m.skeleton,m.bindMatrix);sm.updateMatrixWorld(true);
      pintarPele(sm,{pal:pal[z],dens:2600,tam:[.026,.055],escPose});
    }
    m.visible=false}
}
// CCD: gira cotovelo e ombro até a mão chegar no alvo
function alcanca(cadeia,ponta,alvo){
  const pb=new THREE.Vector3(),pe=new THREE.Vector3(),q=new THREE.Quaternion(),qw=new THREE.Quaternion(),qp=new THREE.Quaternion();
  for(let it=0;it<5;it++)for(const b of cadeia){
    b.getWorldPosition(pb);ponta.getWorldPosition(pe);
    q.setFromUnitVectors(pe.sub(pb).normalize(),alvo.clone().sub(pb).normalize());
    b.getWorldQuaternion(qw);b.parent.getWorldQuaternion(qp);
    b.quaternion.copy(qp.invert().multiply(q.multiply(qw)));b.updateMatrixWorld(true);
  }
}
// gira um osso em torno de um eixo do mundo
function giraMundo(b,eixo,ang){const qp=new THREE.Quaternion(),qw=new THREE.Quaternion();b.getWorldQuaternion(qw);b.parent.getWorldQuaternion(qp);
  b.quaternion.copy(qp.invert().multiply(new THREE.Quaternion().setFromAxisAngle(eixo,ang).multiply(qw)));b.updateMatrixWorld(true)}
// curvado sobre a folha, com a mão (e a pena) indo até o papel
function posaEscritor(E,t){
  E.ossos.forEach((b,i)=>b.quaternion.copy(E.base[i]));E.fig.updateMatrixWorld(true);   // parte sempre da mesma pose: nada se acumula
  [.1,.1,.08,.16,.22].forEach((a,i)=>giraMundo(E.costas[i],E.eixo,a));   // costas e pescoço para a frente, cabeça baixa
  alcanca(E.esquerda,E.maoE,E.apoio);                                        // a outra mão segura a folha
  // escrita simulada: a mão corre a linha da esquerda para a direita, sobe e desce a cada traço e volta ao começo
  const linha=((t*.045)%.11)-.055,traco=Math.sin(t*16);
  const a=E.pulso.clone().addScaledVector(E.lado,-linha).addScaledVector(E.frente,.006*traco).add(new THREE.Vector3(0,.007*Math.abs(traco),0));
  alcanca(E.cadeia,E.mao,a);
  // dedos fechados em volta da pena
  const pm=E.mao.getWorldPosition(new THREE.Vector3()),pd=E.dedos[3].getWorldPosition(new THREE.Vector3());
  const eixo=new THREE.Vector3().crossVectors(pd.sub(pm).normalize(),new THREE.Vector3(0,-1,0)).normalize();
  E.dedos.forEach(b=>giraMundo(b,eixo,.85));E.polegar.forEach(b=>giraMundo(b,eixo,.35));
}
function preparaEscritor(E,folha,frente){
  frente.y=0;frente.normalize();E.frente=frente;E.lado=new THREE.Vector3(0,1,0).cross(frente).normalize();E.eixo=E.lado.clone();   // eixo cima×frente: a cabeça vai para a frente
  // o centro da folha fica a ~60 cm de quem senta; se a frente apontar para longe dela, inverte
  const pf=E.fig.position.clone();if(folha.clone().sub(pf).dot(frente)<0){frente.negate();E.lado.negate();E.eixo.negate()}
  E.ponta=folha.clone().setY(.782).addScaledVector(E.lado,-.03);           // onde a pena toca o papel
  E.pulso=E.ponta.clone().add(new THREE.Vector3(0,.07,0)).addScaledVector(frente,-.05).addScaledVector(E.lado,-.04);   // o pulso fica acima e atrás da ponta
  E.apoio=folha.clone().setY(.8).addScaledVector(E.lado,.16).addScaledVector(frente,-.06);
  E.mix.update(0);E.ossos=[...E.costas,...E.cadeia,...E.esquerda,...E.dedos,...E.polegar];E.base=E.ossos.map(b=>b.quaternion.clone());posaEscritor(E,0);
  // pena: haste fina da ponta até acima da mão, com a pluma na metade de cima; presa ao osso da mão
  // a pena passa pela pinça entre polegar e indicador, já com os dedos fechados
  const pinca=E.dedos[1].getWorldPosition(new THREE.Vector3()).lerp(E.polegar[1].getWorldPosition(new THREE.Vector3()),.5);
  E.ponta=pinca.clone().add(new THREE.Vector3(0,-.07,0)).addScaledVector(frente,.03);
  const topo=pinca.clone().add(new THREE.Vector3(0,.15,0)).addScaledVector(frente,-.07).addScaledVector(E.lado,-.05);
  const eixoP=topo.clone().sub(E.ponta),len=eixoP.length(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),eixoP.clone().normalize());
  const haste=new THREE.CylinderGeometry(.004,.0015,len,6).translate(0,len/2,0);
  const pluma=new THREE.SphereGeometry(1,12,8).scale(.005,len*.4,.034).translate(0,len*.62,0);
  const tinta=new THREE.SphereGeometry(.0035,6,4);   // a ponta escura
  const inv=E.mao.matrixWorld.clone().invert(),M=new THREE.Matrix4().compose(E.ponta,q,new THREE.Vector3(1,1,1)),mm=inv.multiply(M);
  E.mao.add(new THREE.Mesh(haste.applyMatrix4(mm),new THREE.MeshBasicMaterial({color:0x1a1410})));
  E.mao.add(new THREE.Mesh(pluma.applyMatrix4(mm),new THREE.MeshBasicMaterial({color:0x8f8778,side:THREE.DoubleSide})));
  E.mao.add(new THREE.Mesh(tinta.applyMatrix4(mm),new THREE.MeshBasicMaterial({color:0x111111})));
}
/* quem ainda cursa: sentado de verdade (esqueleto vivo), com papel e lápis, escrevendo */
function alunoVivo(fem,v){
  const P=pessoa(fem,v.alt,'Sitting_Idle_Loop',1,v.cabelos,v.cabeca),fig=new THREE.Group();fig.add(P.g);
  const q=P.osso('pelvis').getWorldPosition(new THREE.Vector3());P.g.position.set(-q.x,.52-q.y,-q.z);fig.updateMatrixWorld(true);
  vestirVivo(P.peles,P.corpo,v.alt,{...ZONAS,pele:tom(ZONAS.pele,v.pele),camisa:v.camisa,calca:v.calca},v.magro);
  const hand=P.osso('hand_r');
  P.mix.existingAction(clipe('Sitting_Idle_Loop')).paused=true;   // pose parada: a mão fica sobre a folha
  return {fig,mix:P.mix,cadeia:[P.osso('lowerarm_r'),P.osso('upperarm_r')],mao:hand,esquerda:[P.osso('lowerarm_l'),P.osso('upperarm_l')],maoE:P.osso('hand_l'),dedos:['index','middle','ring','pinky'].flatMap(f=>[1,2,3].map(k=>P.osso(`${f}_0${k}_r`))),polegar:[P.osso('thumb_02_r'),P.osso('thumb_03_r')],costas:['spine_01','spine_02','spine_03','neck_01','Head'].map(P.osso)};
}
const heroi=(()=>{const {g,mix,peles,corpo}=pessoa(false,1.75);const gr=new THREE.Group();gr.add(g);scene.add(gr);gr.updateMatrixWorld(true);
  vestirVivo(peles,corpo,1.75);
  mix.stopAllAction();
  const acoes={idle:mix.clipAction(clipe('Idle_Loop')),walk:mix.clipAction(clipe('Walk_Loop')),run:mix.clipAction(clipe('Jog_Fwd_Loop'))};
  Object.values(acoes).forEach(a=>{a.play();a.setEffectiveWeight(0)});acoes.idle.setEffectiveWeight(1);
  return {gr,mix,acoes};})();

export {acende, alcanca, DOCS, escritor, heroi, membros, montaTurma, posaEscritor, PROF};
