import * as THREE from 'three';

/* ---------- o pincel: 8 marcas feitas em código (cobertura, espessura, estria) ---------- */
function folhaDePincel(){
  // cada marca: corpo cheio, borda irregular, ponta arredondada e cauda que seca em cerdas
  const W=1024,H=512,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const g=cv.getContext('2d'),img=g.createImageData(W,H),d=img.data;
  const rnd=mulberry(7),ruido=(f,ph)=>Math.sin(f*1.7+ph)*.5+Math.sin(f*3.1+ph*2.3)*.3+Math.sin(f*7.3+ph*.7)*.2;
  for(let m=0;m<8;m++){
    const ox=(m%4)*256,oy=Math.floor(m/4)*256,ph=rnd()*50;
    const larg=.78+rnd()*.17,torto=(rnd()-.5)*.22,seca=.7+rnd()*.22;
    const cerdas=Array.from({length:40},()=>({u:rnd()*2-1,fim:seca+rnd()*(1-seca),f:.5+rnd()*.5}));
    for(let y=0;y<256;y++){const v=y/255;
      const w=larg*Math.pow(Math.sin(Math.PI*Math.min(1,v*1.08+.05)),.14)*(1+.07*ruido(v*9,ph));   // ponta chata, como pincel de cerda
      for(let x=0;x<256;x++){
        const u=x/255*2-1,uc=u-torto*(v-.5)*2,q=Math.abs(uc)/Math.max(w,.01);
        let cob=Math.min(1,Math.max(0,(1-q)*9));
        let cerda=0;for(const c of cerdas){const dd=Math.abs(uc-c.u*w);if(dd<.03)cerda=Math.max(cerda,c.f*(1-dd/.03)*(v<c.fim?1:0))}
        if(v>seca)cob*=cerda>.25?1:0;                      // a tinta acaba e sobram cerdas
        const esp=Math.max(0,1-q*q)*(.75+.25*cerda);
        const estria=Math.max(0,Math.min(1,ruido(uc*2.4,ph)*.9+.2));
        const i=((oy+y)*W+ox+x)*4;
        d[i]=cob*255;d[i+1]=esp*255;d[i+2]=estria*255;d[i+3]=255;
      }}
  }
  g.putImageData(img,0,0);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.NoColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;
  return t;
}
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rnd=mulberry(2015);
const BRUSH=folhaDePincel();

export {mulberry, rnd, BRUSH};
