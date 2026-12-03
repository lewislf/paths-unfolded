import * as THREE from 'three';
import {n5, T, t5} from './dados.js';
import {scene} from './cena.js';
import {mulberry} from './pincel.js';
import {LAMPADAS} from './luz.js';
import {add, ATRAVES, caixa, pintar, plano, PRA_CIMA} from './pincelada.js';
import {ALT, LARG, portaSala} from './corredor.js';

/* ---------- a sala da turma ---------- */
// a porta fica na parede oposta ao quadro, junto da quina
const SX=27,SZ=15,zp=portaSala.z, S={x0:LARG/2,x1:LARG/2+SX,z0:zp-1.1,z1:zp-1.1+SZ};   // 27 x 15 m: 7 fileiras de 6; cresce para dentro, porque ao longo do corredor a próxima porta está a 15 m; a porta fica na quina do lado do quadro
const sx=(S.x0+S.x1)/2, sz=(S.z0+S.z1)/2;
add(pintar([plano(SX,SZ,sx,0,sz,-Math.PI/2)],{pal:[.6,.42,.24],dens:70,tam:[.22,.42],veio:ATRAVES}));
add(pintar([plano(SX,SZ,sx,ALT,sz,Math.PI/2)],{pal:[.7,.52,.3],dens:25,tam:[.3,.5]}));
{ // paredes da sala (a do corredor tem o vão)
  const gs=[plano(SX,ALT,sx,ALT/2,S.z0,0,0),plano(SX,ALT,sx,ALT/2,S.z1,0,Math.PI),plano(SZ,ALT,S.x1,ALT/2,sz,0,-Math.PI/2),
    plano(zp-.6-S.z0,ALT,S.x0+.01,ALT/2,(S.z0+zp-.6)/2,0,Math.PI/2),plano(S.z1-zp-.6,ALT,S.x0+.01,ALT/2,(zp+.6+S.z1)/2,0,Math.PI/2),plano(1.2,ALT-2.25,S.x0+.01,2.25+(ALT-2.25)/2,zp,0,Math.PI/2)];
  add(pintar(gs,{pal:[.84,.64,.4],dens:60,tam:[.22,.4],veio:PRA_CIMA}));
}
const LUZES_SALA=[];
for(const [lx,lz] of [-10.5,-3.5,3.5,10.5].flatMap(dx=>[-4,4].map(dz=>[sx+dx,sz+dz]))){
  LUZES_SALA.push(LAMPADAS.length);LAMPADAS.push(new THREE.Vector4(lx,ALT-.15,lz,.45));
  add(pintar([caixa(1.2,.05,.18,lx,ALT-.04,lz)],{pal:[1,1,.95],dens:900,tam:[.05,.16],veio:ATRAVES,base:false}));
}
LAMPADAS.push(new THREE.Vector4(sx,2.4,S.z0+1.2,.7));     // luz sobre o quadro

/* o quadro de giz: várias páginas, passadas com um clique de longe (lado direito passa, esquerdo volta) */
const VERDE='#b8f0b8',VERM='#f5b3b3',AMAR='#f5eb9e',GIZ='#ecece6';
const LOUSA={cv:document.createElement('canvas'),pag:0,total:4};LOUSA.cv.width=2048;LOUSA.cv.height=1000;
const caixaZ=(x0,y0,x1,y1)=>(X,Y)=>X>=x0&&X<=x1&&Y>=y0&&Y<=y1;
const TONS=['#8fd3ff','#ffb870','#d1a3ff','#ff8fc8','#7ff0c8','#f5e36b','#a3b4ff','#ff9f8a'];   // giz colorido de quem for escolhido; a lâmpada acende na mesma cor
const escolhida=(tipo,val)=>LOUSA.sel&&LOUSA.sel[0]==tipo&&LOUSA.sel[1]==val;
function zona(tipo,val,hit,caixa,cor){LOUSA.zonas.push({ch:[tipo,val],hit,caixa,cor})}
function pintaBarra(g,x,y,w,h,cor){g.save();g.fillStyle=cor;g.globalAlpha=.75;g.fillRect(x,y,w,h);g.restore()}
function barrasGiz(g,itens,x,y,passo,esc,tipo){   // barras deitadas, hachuradas como giz; cada linha é clicável
  g.font='50px "Patrick Hand"';
  itens.forEach(([t,v,cor],i)=>{const yy=y+i*passo;
    const tom=cor||TONS[i%TONS.length],sel=tipo&&escolhida(tipo,t);
    if(tipo){const w=t5(v)*esc.px,cx=[x-10,yy-48,x+esc.rot+w+90,yy+26];zona(tipo,t,caixaZ(...cx),cx,tom)}g.fillStyle=g.strokeStyle=sel?tom:cor||GIZ;g.fillText(t,x,yy+12);
    const x0=x+esc.rot,w=t5(v)*esc.px;g.lineWidth=5;if(sel&&w)pintaBarra(g,x0,yy-34,w,52,tom);if(w){g.strokeRect(x0,yy-34,w,52);for(let k=0;k<w;k+=14){g.beginPath();g.moveTo(x0+k,yy+18);g.lineTo(x0+Math.min(w,k+22),yy-34);g.stroke()}}
    g.fillText(n5(v),x0+w+24,yy+12)});
  g.fillStyle=g.strokeStyle=GIZ;
}
function desenhaLousa(){
  const W=2048,H=1000,g=LOUSA.cv.getContext('2d'),rr=mulberry(31+LOUSA.pag);g.globalCompositeOperation='source-over';
  g.fillStyle='#232523';g.fillRect(0,0,W,H);LOUSA.zonas=[];
  for(let i=0;i<9000;i++){g.fillStyle=`rgba(255,255,255,${rr()*.035})`;g.fillRect(rr()*W,rr()*H,rr()*60,rr()*3)}   // giz apagado
  g.fillStyle=g.strokeStyle=GIZ;g.textBaseline='alphabetic';g.textAlign='left';
  const QUADRO=T.quadro;
  if(!QUADRO){if(LOUSA.tex)LOUSA.tex.needsUpdate=true;return}   // sala ainda vazia
  const titulo=t=>{g.font='700 96px "Cabin Sketch"';g.fillText(t,90,160);g.lineWidth=4;g.beginPath();g.moveTo(90,190);g.lineTo(1100,185);g.stroke()};
  if(LOUSA.pag==0){
    g.font='700 108px "Cabin Sketch"';g.fillText(`Turma de ${T.ano}`,90,170);
    g.font='54px "Patrick Hand"';g.fillText('Universidade Federal do Espírito Santo',96,250);g.fillText('Ciência da Computação',96,318);
    g.lineWidth=4;g.beginPath();g.moveTo(90,350);g.lineTo(1050,345);g.stroke();
    // giz colorido nas mesmas cores das lâmpadas: verde formou, vermelho saiu, amarelo ainda cursa
    barrasGiz(g,[['ingressaram',QUADRO.ingressantes],['formados',QUADRO.formados,VERDE],['evadidos',QUADRO.evadidos,VERM],['ainda no curso',QUADRO.vinculados,AMAR]],96,440,120,{rot:334,px:Math.min(15,700/QUADRO.ingressantes)},'desf');
    const cx=1390,cy=590,r=225,fat=QUADRO.exterior==null?[['no Brasil',QUADRO.brasil,'#b3d4f5'],['fora ou sem dado',QUADRO.semInfo,'#cfcfc8']]   // exterior pequeno vem fundido
      :[['no Brasil',QUADRO.brasil,'#b3d4f5'],['no exterior',QUADRO.exterior,'#dcc0f2'],['sem informação',QUADRO.semInfo,'#cfcfc8']],tot=fat.reduce((a,f)=>a+t5(f[1]),0);
    g.font='700 66px "Cabin Sketch"';g.fillText('Onde estão hoje',1180,250);
    let a0=-Math.PI/2;fat.forEach(([t,v,cor],i)=>{const a1=a0+t5(v)/tot*Math.PI*2;
      g.save();g.beginPath();g.moveTo(cx,cy);g.arc(cx,cy,r,a0,a1);g.closePath();g.fillStyle=cor;g.globalAlpha=LOUSA.sel&&LOUSA.sel[0]=='pais'&&!escolhida('pais',t)?.22:.78;g.fill();   // giz deitado: fatia cheia; com uma escolhida, as outras desbotam
      g.globalAlpha=1;g.strokeStyle='#232523';g.lineWidth=6;g.stroke();g.restore();
      const am=(a0+a1)/2,rt=t5(v)/tot<.15?r*.7:r*.58,tx=cx+Math.cos(am)*rt,ty=cy+Math.sin(am)*rt;
      g.fillStyle='#232523';g.textAlign='center';g.font='700 52px "Cabin Sketch"';g.fillText(n5(v),tx,ty-4);
      g.font='38px "Patrick Hand"';if(v>=0)g.fillText(`${Math.round(v/tot*100)}%`,tx,ty+38);g.textAlign='left';
      // legenda: quadradinho pintado e o nome
      const ly=470+i*90;g.fillStyle=cor;g.globalAlpha=.85;g.fillRect(1660,ly-34,44,44);g.globalAlpha=1;g.strokeStyle=cor;g.lineWidth=3;g.strokeRect(1660,ly-34,44,44);
      g.fillStyle=cor;g.font='44px "Patrick Hand"';g.fillText(t,1722,ly);
      const b0=a0,b1=a1,leg=[1650,ly-46,1722+g.measureText(t).width+12,ly+20];
      zona('pais',t,(X,Y)=>{if(caixaZ(...leg)(X,Y))return true;const dx=X-cx,dy=Y-cy;if(dx*dx+dy*dy>r*r)return false;let a=Math.atan2(dy,dx);if(a<b0)a+=Math.PI*2;return a<=b1},leg,cor);
      g.strokeStyle=cor;a0=a1});
    g.fillStyle=g.strokeStyle=GIZ;
  }else if(LOUSA.pag==1){
    titulo('Quando saíram');
    const anos=QUADRO.saidas,x0=170,base=820,col=Math.min(225,1780/Math.max(1,anos.length)),px=Math.min(48,520/Math.max(1,...anos.map(([,f,e])=>Math.max(t5(f),t5(e)))));
    g.lineWidth=4;g.beginPath();g.moveTo(x0-60,base);g.lineTo(x0+anos.length*col,base);g.stroke();
    const bw=Math.min(80,(col-30)/2.15),gap=bw*.15,par=2*bw+gap,fs=Math.min(50,col*.42);   // com muitos anos a coluna estreita: a barra encolhe junto e tudo fica centrado no ano
    g.textAlign='center';
    anos.forEach(([ano,f,e],i)=>{const x=x0+i*col+(col-par)/2-10,cx=x+par/2,cz=[x-10,base-Math.max(t5(f),t5(e))*px-80,x+par+10,base+80];const tom=TONS[i%TONS.length],sel=escolhida('saida',ano);zona('saida',ano,caixaZ(...cz),cz,tom);g.font=`${fs}px "Patrick Hand"`;g.fillStyle=sel?tom:GIZ;g.fillText(ano,cx,base+62);
      const so=!f||!e;[[f,VERDE,so?(par-bw)/2:0],[e,VERM,so?(par-bw)/2:bw+gap]].forEach(([v,cor,dx])=>{if(!v)return;   // ano com uma barra só: ela fica no meio do ano
        g.strokeStyle=g.fillStyle=cor;g.lineWidth=5;const h=t5(v)*px;if(sel)pintaBarra(g,x+dx,base-h,bw,h,tom);g.strokeRect(x+dx,base-h,bw,h);
        for(let k=0;k<h;k+=16){g.beginPath();g.moveTo(x+dx,base-k);g.lineTo(x+dx+bw,base-Math.min(h,k+30));g.stroke()}g.fillText(n5(v),x+dx+bw/2,base-h-16)})});
    g.textAlign='left';
    g.font='50px "Patrick Hand"';[[VERDE,'formou'],[VERM,'saiu'],[AMAR,`ainda no curso: ${n5(QUADRO.vinculados)}`]].forEach(([c,t],i)=>{g.fillStyle=c;g.globalAlpha=.85;g.fillRect(1240,128+i*66,40,40);g.globalAlpha=1;g.fillText(t,1298,163+i*66)});g.fillStyle=GIZ;
  }else if(LOUSA.pag==2){
    titulo('Onde trabalham hoje');
    const temCargo=QUADRO.cargos.length>0,maxS=Math.max(...QUADRO.setores.map(([,v])=>t5(v)));
    barrasGiz(g,QUADRO.setores,96,290,92,{rot:430,px:Math.min(28,(temCargo?600:1350)/maxS)},'setor');
    if(temCargo){g.font='700 60px "Cabin Sketch"';g.fillText('No cargo',1240,270);
    barrasGiz(g,QUADRO.cargos,1240,370,100,{rot:380,px:14},'cargo');}
  }else{
    titulo('Durante e depois do curso');
    barrasGiz(g,QUADRO.depois,96,290,86,{rot:640,px:Math.min(60,1150/Math.max(1,...QUADRO.depois.map(([,v])=>t5(v))))},'depois');
  }
  // setas de giz nas bordas e o número da página
  g.fillStyle=GIZ;g.font='700 120px "Cabin Sketch"';g.textAlign='center';g.globalAlpha=.7;if(LOUSA.pag>0)g.fillText('‹',40,560);g.fillText(LOUSA.pag==LOUSA.total-1?'↺':'›',W-40,560);g.globalAlpha=1;
  g.font='44px "Patrick Hand"';g.fillText(`${LOUSA.pag+1} / ${LOUSA.total}`,W-120,70);g.textAlign='left';
  // o giz não cobre tudo
  g.globalCompositeOperation='destination-out';for(let i=0;i<26000;i++){g.fillStyle=`rgba(0,0,0,${.3+rr()*.5})`;g.fillRect(rr()*W,rr()*H,1+rr()*2,1+rr()*2)}
  g.globalCompositeOperation='destination-over';g.fillStyle='#232523';g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over';
  if(LOUSA.tex)LOUSA.tex.needsUpdate=true;
}
desenhaLousa();LOUSA.tex=new THREE.CanvasTexture(LOUSA.cv);LOUSA.tex.colorSpace=THREE.NoColorSpace;LOUSA.tex.anisotropy=8;
{const q=new THREE.Mesh(new THREE.PlaneGeometry(6.2,3.03),new THREE.MeshBasicMaterial({map:LOUSA.tex}));
 const zq=S.z0+.03;q.position.set(sx,1.75,zq);scene.add(q);LOUSA.mesh=q;
 add(pintar([caixa(6.5,.1,.08,sx,.22,zq+.02),caixa(.12,3.3,.08,sx-3.16,1.75,zq+.02),caixa(.12,3.3,.08,sx+3.16,1.75,zq+.02),caixa(6.5,.12,.08,sx,3.3,zq+.02),caixa(6.2,.05,.16,sx,.22,zq+.08)],
   {pal:[.55,.36,.18],dens:300,tam:[.05,.16],veio:ATRAVES}));}

export {desenhaLousa, LOUSA, LUZES_SALA, S, sx, zp};
