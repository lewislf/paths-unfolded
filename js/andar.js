import {LARG, portaSala, Z0} from './corredor.js';
import {S, zp} from './sala.js';
import {OBST} from './carteiras.js';

/* ---------- onde se pode andar ---------- */
const R=.3;
const dentro=(x,z,[a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d;
const CORREDOR=[-LARG/2+R,LARG/2-R,Z0+R,-Z0-R], SALA=[S.x0+R,S.x1-R,S.z0+R,S.z1-R], VAO=[LARG/2-R-.1,S.x0+R+.1,zp-.6+R,zp+.6-R];
function livre(x,z){
  if(!(dentro(x,z,CORREDOR)||dentro(x,z,SALA)||(portaSala.aberta>.6&&dentro(x,z,VAO))))return false;
  return !OBST.some(([a,b,c,d])=>x>a-R&&x<b+R&&z>c-R&&z<d+R);
}

export {livre};
