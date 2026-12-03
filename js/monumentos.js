import * as THREE from 'three';
import {caixa, pintar, PRA_CIMA} from './pincelada.js';

/* miniaturas (uns 15 cm) do país onde a pessoa mora ou trabalha, para ficar no canto da carteira.
   Cada uma é feita de poucas peças, com a base em y=0 e centrada em x=z=0; quem chama posiciona. */
const cil=(rt,rb,h,y,lados=12,x=0,z=0)=>{const g=new THREE.CylinderGeometry(rt,rb,h,lados);g.translate(x,y+h/2,z);return g};
const cone=(r,h,y,lados=12)=>{const g=new THREE.ConeGeometry(r,h,lados);g.translate(0,y+h/2,0);return g};
const PEDRA=[.78,.7,.56], FERRO=[.42,.33,.24], VERDE=[.45,.68,.58], CINZA=[.72,.72,.7], BRANCO=[.92,.9,.86], TIJOLO=[.66,.38,.24];

const FEITIO={
  'França':()=>[[[cil(.004,.03,.09,0,4),cil(.004,.012,.07,.09,4)],FERRO]],                                    // Torre Eiffel
  'Reino Unido':()=>[[[caixa(.035,.13,.035,0,.065,0)],PEDRA],[[cone(.03,.04,.13,4)],FERRO],[[caixa(.037,.02,.037,0,.11,0)],BRANCO]],   // Big Ben
  'Estados Unidos':()=>[[[caixa(.04,.04,.04,0,.02,0)],PEDRA],[[cil(.012,.016,.08,.04),caixa(.006,.03,.006,.012,.135,0),cil(.012,.008,.015,.12)],VERDE]],   // Estátua da Liberdade
  'Canadá':()=>{   // folha de bordo, de pé
    const m=[[0,1],[.12,.78],[.25,.82],[.2,.5],[.42,.68],[.5,.6],[.48,.48],[.62,.5],[.55,.35],[.6,.28],[.35,.12],[.4,.02],[.05,.08],[.03,-.2]];
    const pts=[...m,...m.slice().reverse().map(([x,y])=>[-x,y])].map(([x,y])=>new THREE.Vector2(x*.07,(y+.2)*.07));
    const g=new THREE.ExtrudeGeometry(new THREE.Shape(pts),{depth:.006,bevelEnabled:false});g.translate(0,0,-.003);
    return [[[g],[1,.3,.22]]]},
  'Países Baixos':()=>{const pa=caixa(.004,.09,.012,0,0,0);const pas=[0,1,2,3].map(k=>pa.clone().rotateX(k*Math.PI/4).translate(.026,.11,0));
    return [[[cil(.016,.026,.1,0,8),cone(.02,.03,.1,8)],TIJOLO],[pas,BRANCO]]},                                    // moinho
  'Alemanha':()=>[[[-.03,-.01,.01,.03].map(x=>caixa(.008,.07,.008,x,.035,0)),PEDRA],[[caixa(.08,.018,.016,0,.079,0)],PEDRA],[[caixa(.02,.012,.01,0,.094,0)],VERDE]],   // Portão de Brandemburgo
  'Itália':()=>{const t=cil(.018,.018,.12,0,12);t.rotateZ(.09);return [[[t],BRANCO]]},                                 // Torre de Pisa
  'Argentina':()=>[[[cil(.006,.014,.14,0,4),cone(.007,.016,.14,4)],BRANCO]],                                      // Obelisco
  'Polônia':()=>[[[caixa(.05,.05,.05,0,.025,0),caixa(.034,.04,.034,0,.07,0),caixa(.02,.03,.02,0,.105,0)],PEDRA],[[cone(.006,.04,.12,4)],FERRO]],   // Palácio da Cultura
  'Tchéquia':()=>[[[caixa(.03,.1,.03,0,.05,0)],PEDRA],[[cone(.026,.05,.1,4)],FERRO],[[cone(.008,.03,.1,4).translate(.017,0,.017),cone(.008,.03,.1,4).translate(-.017,0,-.017)],FERRO]],   // torre gótica de Praga
  'Irlanda':()=>[[[cil(.016,.02,.11,0,10)],PEDRA],[[cone(.02,.035,.11,10)],FERRO]],                                // torre redonda
};
const GLOBO=()=>{const s=new THREE.SphereGeometry(.035,14,10);s.translate(0,.06,0);return [[[s],[.4,.6,.75]],[[cil(.004,.02,.025,0,10)],FERRO]]};

function pedestal(nome){   // base de madeira escura com o nome do país gravado nas quatro faces
  const cv=document.createElement('canvas');cv.width=512;cv.height=96;const g=cv.getContext('2d');
  g.fillStyle='#2b1f15';g.fillRect(0,0,512,96);g.strokeStyle='#5a4330';g.lineWidth=5;g.strokeRect(6,6,500,84);
  let f=66;g.font=`600 ${f}px "Cormorant Garamond"`;while(g.measureText(nome).width>470){f-=3;g.font=`600 ${f}px "Cormorant Garamond"`}
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#120c07';g.fillText(nome,257,52);g.fillStyle='#d8c08a';g.fillText(nome,256,50);   // sombra embaixo: parece entalhado
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  const lado=new THREE.MeshBasicMaterial({map:t}),topo=new THREE.MeshBasicMaterial({color:0x2b1f15});
  const m=new THREE.Mesh(new THREE.BoxGeometry(.13,.03,.13),[lado,lado,topo,topo,lado,lado]);m.position.y=.015;return m;
}
function monumento(pais,nome=pais=='exterior'?'no exterior':pais){
  const gr=new THREE.Group();
  gr.add(pedestal(nome));
  for(const [geoms,pal] of (FEITIO[pais]||GLOBO)())gr.add(pintar(geoms.map(g=>g.translate(0,.03,0)),{pal,dens:14000,tam:[.007,.013],veio:PRA_CIMA}));
  return gr;
}
const COR_MEDALHA={ouro:[1,.68,.05],prata:[.78,.82,.9],bronze:[.8,.42,.12],honra:[.35,.55,.85]};   // menção honrosa: azul, para não confundir com prata
const NOME_MEDALHA={ouro:'Ouro',prata:'Prata',bronze:'Bronze',honra:'Menção honrosa'};
export {COR_MEDALHA, monumento, NOME_MEDALHA};
