import * as THREE from 'three';
import {ANOS, CURSO, TURMA} from './dados.js';
import {scene} from './cena.js';
import {LAMPADAS} from './luz.js';
import {add, AO_LONGO, caixa, pintar, plano, PRA_CIMA} from './pincelada.js';

/* ---------- o corredor ---------- */
const LARG=4, ALT=3.2, COMP=15*Math.ceil(ANOS.length/2)+7, Z0=-COMP/2;   // cresce com o número de turmas: um par de portas a cada 15 m
add(pintar([plano(LARG,COMP,0,0,0,-Math.PI/2)],{pal:[.62,.44,.26],dens:70,tam:[.24,.44],veio:AO_LONGO}));   // piso
add(pintar([plano(LARG,COMP,0,ALT,0,Math.PI/2)],{pal:[.7,.52,.3],dens:28,tam:[.3,.5],veio:AO_LONGO}));      // teto
// paredes com o vão das portas: monta por pedaços
const PORTAS=[];const PAR=ANOS.indexOf(TURMA)%2;   // a sala fica do lado direito: a porta da turma de 2015 tem de cair nele
ANOS.forEach((ano,i)=>{const lado=i%2==PAR?1:-1, z=Z0+7+Math.floor(i/2)*15;   PORTAS.push({ano,lado,z})});   // portas a 15 m: cabe uma sala grande entre elas
for(const lado of [-1,1]){
  const zs=PORTAS.filter(p=>p.lado==lado).map(p=>p.z).sort((a,b)=>a-b);
  const pedacos=[];let ini=Z0;
  for(const z of zs){pedacos.push([ini,z-.6]);ini=z+.6}pedacos.push([ini,-Z0]);
  const gs=pedacos.map(([a,b])=>plano(b-a,ALT,lado*LARG/2,ALT/2,(a+b)/2,0,-lado*Math.PI/2));
  zs.forEach(z=>gs.push(plano(1.2,ALT-2.25,lado*LARG/2,2.25+(ALT-2.25)/2,z,0,-lado*Math.PI/2)));   // acima da porta
  add(pintar(gs,{pal:[.86,.66,.42],dens:62,tam:[.22,.4],veio:PRA_CIMA}));
  // rodapé escuro
  add(pintar([caixa(.06,.14,COMP,lado*(LARG/2-.03),.07,0)],{pal:[.35,.22,.1],dens:120,tam:[.06,.18],veio:AO_LONGO}));
}
// fundos do corredor
for(const s of [-1,1])add(pintar([plano(LARG,ALT,0,ALT/2,s*COMP/2,0,s>0?Math.PI:0)],{pal:[.5,.34,.2],dens:40,tam:[.25,.4]}));
// lâmpadas tubulares
for(let z=Z0+4;z<-Z0;z+=6.5){
  LAMPADAS.push(new THREE.Vector4(0,ALT-.15,z,1.15));
  add(pintar([caixa(.18,.05,1.3,0,ALT-.04,z)],{pal:[1,1,.95],dens:900,tam:[.05,.16],veio:AO_LONGO,base:false}));
}

/* placas de número e as portas */
function placaTexto(txt,w=256,h=128,fundo='#e9e6df',tinta='#1a1a1a',fonte='500 84px "Cormorant Garamond"'){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');
  g.fillStyle=fundo;g.fillRect(0,0,w,h);g.fillStyle=tinta;g.font=fonte;g.textAlign='center';g.textBaseline='middle';g.fillText(txt,w/2,h/2+4);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.NoColorSpace;return t;
}
const portaSala={};
for(const p of PORTAS){
  const x=p.lado*LARG/2, ry=-p.lado*Math.PI/2;
  // batentes
  add(pintar([caixa(.12,2.3,.12,0,1.15,-.6),caixa(.12,2.3,.12,0,1.15,.6),caixa(.12,.12,1.32,0,2.3,0)].map(g=>{g.translate(x,0,p.z);return g}),{pal:[.4,.26,.12],dens:260,tam:[.05,.16],veio:PRA_CIMA}));
  // folha da porta presa na dobradiça
  const piv=new THREE.Group();piv.position.set(x-p.lado*.02,0,p.z-.55);scene.add(piv);
  const folha=caixa(.05,2.2,1.1,0,1.1,.55);
  add(pintar([folha],{pal:[.5,.32,.16],dens:150,tam:[.08,.3],veio:PRA_CIMA}),piv);
  add(pintar([caixa(.08,.05,.05,-p.lado*.05,1.05,.98)],{pal:[.95,.8,.6],dens:3000,tam:[.02,.04],base:true}),piv); // maçaneta
  const placa=new THREE.Mesh(new THREE.PlaneGeometry(.56,.28),new THREE.MeshBasicMaterial({map:placaTexto(String(p.ano))}));
  placa.position.set(x-p.lado*.015,2.62,p.z);placa.rotation.y=ry;scene.add(placa);
  p.piv=piv;p.aberta=0;p.placa=placa;p.tex={[p.ano]:placa.material.map};
  if(p.ano==TURMA)Object.assign(portaSala,p);
}
// placa do curso perto de onde se nasce
{const fz=CURSO.nome.length>22?60:70;
 const t=placaTexto(`UFES  ·  ${CURSO.nome}`,1024,128,'#151515','#eee',`500 ${fz}px "Cormorant Garamond"`);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.32),new THREE.MeshBasicMaterial({map:t}));m.position.set(0,2.78,-1.2);scene.add(m);
 const m2=m.clone();m2.position.z=1.2;m2.rotation.y=Math.PI;scene.add(m2);}

// no fim do corredor, depois da última turma: um quadro para quem ainda vai entrar, com os créditos embaixo
{const W=1536,H=900,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
 g.fillStyle='#1f2a22';g.fillRect(0,0,W,H);g.strokeStyle='#8a6a3a';g.lineWidth=26;g.strokeRect(13,13,W-26,H-26);
 g.textAlign='center';g.textBaseline='middle';
 g.font='700 110px "Cabin Sketch"';g.fillStyle='#f1ede2';g.fillText('A próxima porta',W/2,220);g.fillText('pode ser a da sua turma.',W/2,350);
 // créditos: pequenos e apagados, como anotação de giz no canto de baixo do quadro
 g.font='40px "Patrick Hand"';g.fillStyle='rgba(207,200,180,.75)';
 g.fillText('Caminhos Revelados · Luiz Coutinho (@lewislf) e Felipe Pedrini (@FeLiPeOLi7)',W/2,690);
 g.fillText('Computação e Sociedade · Ufes · prof. Saulo Bortolon e profa. Camila Zacche de Aguiar',W/2,750);
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;
 const m=new THREE.Mesh(new THREE.PlaneGeometry(3.6,2.11),new THREE.MeshBasicMaterial({map:t}));
 m.position.set(0,1.62,-Z0-.03);m.rotation.y=Math.PI;scene.add(m);}

// retrato de professor na parede esquerda, entre duas portas, logo à frente de onde se nasce
{const W=600,H=820,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
 g.fillStyle='#3b2412';g.fillRect(0,0,W,H);g.fillStyle='#7a5228';g.fillRect(22,22,W-44,H-44);g.fillStyle='#2a1a0d';g.fillRect(44,44,W-88,H-210);   // moldura e tela
 const fundo=g.createRadialGradient(W/2,300,40,W/2,330,380);fundo.addColorStop(0,'#8c7a5a');fundo.addColorStop(1,'#3a2f22');g.fillStyle=fundo;g.fillRect(54,54,W-108,H-230);
 g.fillStyle='#24252b';g.beginPath();g.moveTo(110,H-176);g.bezierCurveTo(130,470,210,450,W/2,445);g.bezierCurveTo(390,450,470,470,W-110,H-176);g.fill();   // ombros, paletó escuro
 g.fillStyle='#e8e2d2';g.beginPath();g.moveTo(W/2-38,452);g.lineTo(W/2,540);g.lineTo(W/2+38,452);g.fill();   // camisa
 g.fillStyle='#c9a27e';g.fillRect(W/2-32,380,64,80);g.beginPath();g.ellipse(W/2,300,92,116,0,0,Math.PI*2);g.fill();   // pescoço e rosto, sem traços: é um retrato genérico
 g.fillStyle='#5a5148';g.beginPath();g.ellipse(W/2,232,96,62,0,Math.PI,0);g.fill();   // cabelo
 const px=96,pw=W-2*px;g.fillStyle='#b8955a';g.fillRect(px,H-152,pw,116);g.strokeStyle='#6b5124';g.lineWidth=5;g.strokeRect(px,H-152,pw,116);   // plaquinha de latão
 g.textAlign='center';g.textBaseline='middle';g.fillStyle='#1c140a';
 const cabe=(txt,f0,peso)=>{let f=f0;do g.font=`${peso} ${f}px "Cormorant Garamond"`;while(g.measureText(txt).width>pw-50&&--f>12)};   // encolhe até caber na plaquinha, com folga
 cabe('Prof. Dr. Saulo Bortolon',44,600);g.fillText('Prof. Dr. Saulo Bortolon',W/2,H-114);
 cabe('na Ufes desde 1989',34,'italic 500');g.fillText('na Ufes desde 1989',W/2,H-70);
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;
 // foto de verdade só na cópia local: assets/local/ fica fora do git, então no site público continua o retrato genérico
 const foto=new Image();foto.onload=()=>{const x=54,y=54,w=W-108,h=H-230,k=Math.max(w/foto.width,h/foto.height);
   g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.drawImage(foto,x+w/2-foto.width*k/2,y+h/2-foto.height*k/2,foto.width*k,foto.height*k);g.restore();t.needsUpdate=true};
 foto.src='assets/local/saulo.jpg';
 const pares=[...new Set(PORTAS.map(p=>p.z))],meio=pares.slice(1).map((z,i)=>(z+pares[i])/2),zq=meio.reduce((a,b)=>Math.abs(b+6)<Math.abs(a+6)?b:a);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(.9,1.23),new THREE.MeshBasicMaterial({map:t}));
 m.position.set(-LARG/2+.03,1.65,zq);m.rotation.y=Math.PI/2;scene.add(m);}

/* Há uma sala só, presa na porta de 2015. Dentro da sala de outra turma, as placas que se veem pela porta
   são trocadas para as que essa turma teria em volta no corredor de verdade (de frente, a do mesmo par).
   A sala fica sempre à direita: se a porta real fica à esquerda, o corredor visto de dentro sai espelhado em z. */
function rotulaDe(ano){
  const ip=ANOS.indexOf(ano??TURMA), is=ANOS.indexOf(TURMA), real=PORTAS[ip], esp=real.lado==portaSala.lado?1:-1;
  for(const [k,p] of PORTAS.entries()){
    const dp=(Math.floor(k/2)-Math.floor(is/2))*esp, lado=p.lado==portaSala.lado?real.lado:-real.lado;
    const v=ano==null?p:PORTAS.find(q=>q.lado==lado&&q.z==real.z+dp*15), txt=v?String(v.ano):'';
    p.placa.material.map=p.tex[txt]??=placaTexto(txt);
  }
}
export {ALT, LARG, PORTAS, portaSala, rotulaDe, Z0};
