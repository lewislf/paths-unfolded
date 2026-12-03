import * as THREE from 'three';
import {scene} from './cena.js';
import {rnd} from './pincel.js';
import {uLampC, uLamps, uniformsComuns} from './luz.js';
import {baseFrag, baseVert, dabFrag, dabVert} from './shaders.js';

/* ---------- a pincelada: um quad preso num ponto do mundo, deitado na superfície ---------- */
const matBase=pal=>new THREE.ShaderMaterial({vertexShader:baseVert,fragmentShader:baseFrag,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:2,
  uniforms:{uLamps,uLampC,uPal:{value:new THREE.Vector3(...pal)}}});
const QUAD=new THREE.PlaneGeometry(1,1);

/* espalha pinceladas sobre a geometria (no espaço local dela) */
function pintar(geoms, {pal=[.8,.55,.3], dens=70, tam=[.16,.3], veio=new THREE.Vector3(0,1,0), lift=.004, base=true}={}){
  const P=[],N=[],D=[],S=[],R=[];
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),e1=new THREE.Vector3(),e2=new THREE.Vector3();
  const grupoBase=new THREE.Group();
  for(const g0 of geoms){
    const g=g0.index?g0.toNonIndexed():g0, pos=g.attributes.position;
    for(let i=0;i<pos.count;i+=3){
      a.fromBufferAttribute(pos,i);b.fromBufferAttribute(pos,i+1);c.fromBufferAttribute(pos,i+2);
      e1.subVectors(b,a);e2.subVectors(c,a);n.crossVectors(e1,e2);const area=n.length()/2;if(area<1e-6)continue;n.normalize();
      let k=area*dens;k=Math.floor(k)+(rnd()<k%1?1:0);
      let dir=typeof veio=='function'?veio(n):veio; if(Math.abs(n.dot(dir))>.92)dir=Math.abs(n.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0);
      for(let j=0;j<k;j++){let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v}
        P.push(a.x+e1.x*u+e2.x*v,a.y+e1.y*u+e2.y*v,a.z+e1.z*u+e2.z*v);N.push(n.x,n.y,n.z);
        const ang=(rnd()-.5)*.5;D.push(dir.x+ang*n.z,dir.y,dir.z-ang*n.x);
        const s=.8+rnd()*.5;S.push(tam[0]*s,tam[1]*s);R.push(rnd(),rnd(),rnd(),rnd());}
    }
    if(base){ // subpintura: a forma lisa no tom de sombra, por baixo das pinceladas
      const m=new THREE.Mesh(g0,matBase(pal));
      grupoBase.add(m);
    }
  }
  const geo=new THREE.InstancedBufferGeometry();geo.setIndex(QUAD.index);geo.setAttribute('position',QUAD.attributes.position);
  geo.setAttribute('iPos',new THREE.InstancedBufferAttribute(new Float32Array(P),3));
  geo.setAttribute('iNrm',new THREE.InstancedBufferAttribute(new Float32Array(N),3));
  geo.setAttribute('iDir',new THREE.InstancedBufferAttribute(new Float32Array(D),3));
  geo.setAttribute('iSize',new THREE.InstancedBufferAttribute(new Float32Array(S),2));
  geo.setAttribute('iSeed',new THREE.InstancedBufferAttribute(new Float32Array(R),4));
  geo.instanceCount=P.length/3;
  const mat=new THREE.ShaderMaterial({vertexShader:dabVert,fragmentShader:dabFrag,side:THREE.DoubleSide,
    uniforms:{...uniformsComuns,uPal:{value:new THREE.Vector3(...pal)},uLift:{value:lift},uEsc:{value:1}}});
  const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;
  grupoBase.add(mesh);grupoBase.userData.n=P.length/3;
  return grupoBase;
}
// caixa já posicionada (geometria em coordenadas do pai)
function caixa(w,h,d,x,y,z,ry=0){const g=new THREE.BoxGeometry(w,h,d);g.rotateY(ry);g.translate(x,y,z);return g}
function plano(w,h,x,y,z,rx=0,ry=0){const g=new THREE.PlaneGeometry(w,h);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);return g}
const AO_LONGO=new THREE.Vector3(0,0,1), PRA_CIMA=new THREE.Vector3(0,1,0), ATRAVES=new THREE.Vector3(1,0,0);
let totalDabs=0;const contaDabs=n=>{totalDabs+=n};   // quantas pinceladas existem (o laço mostra)
const add=(o,pai=scene)=>{pai.add(o);contaDabs(o.userData.n||0);return o};

export {add, AO_LONGO, ATRAVES, caixa, contaDabs, matBase, pintar, plano, PRA_CIMA, QUAD, totalDabs};
