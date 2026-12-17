import {somPorta} from './porta-som.js';
import * as THREE from 'three';
import {camera, canvas} from './cena.js';
import {NIVEIS, uPinc} from './luz.js';
import {ALT, LARG, PORTAS, portaSala, rotulaDe, Z0} from './corredor.js';
import {desenhaLousa, LOUSA, S, zp} from './sala.js';
import {acende, DOCS, heroi, membros, montaTurma} from './gente.js';
import {carregaTurma, CURSO, T, TURMA} from './dados.js';

/* ---------- controles ---------- */
const st={x:0,z:0,yaw:Math.PI,pitch:-.05,vel:0,primeira:false,dist:3.1,passo:0};
heroi.gr.position.set(0,0,0);
// #x,z,yaw,pitch,1 põe o jogador num ponto (útil para tirar fotos)
if(location.hash.length>1){const [x,z,y,p,f]=location.hash.slice(1).split(',').map(Number);Object.assign(st,{x,z,yaw:y,pitch:p,primeira:!!f});}
const tecla={};
const menuEl=()=>document.getElementById('menu');
addEventListener('keydown',e=>{if(!menuEl().hidden)return;tecla[e.code]=true;if(lendo)return;
  if(e.code=='KeyV')st.primeira=!st.primeira;
  if(e.code=='KeyP'){NIVEIS.push(NIVEIS.shift());uPinc.value.set(...NIVEIS[0])}
  if(e.code=='KeyH')dica.style.opacity=dica.style.opacity=='0'?'1':'0';});
addEventListener('keyup',e=>tecla[e.code]=false);
canvas.addEventListener('mousedown',e=>{if(e.button!==0||!menuEl().hidden)return;   // só o botão esquerdo
  if(document.pointerLockElement!==canvas)canvas.requestPointerLock();else if(alvoZona)acende(alvoZona.ch);else if(alvoLousa)viraLousa(alvoLousa)});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mousemove',e=>{if(document.pointerLockElement!==canvas||lendo)return;
  st.yaw-=e.movementX*.0022;st.pitch=Math.max(-1.2,Math.min(1.1,st.pitch-e.movementY*.0022))});
addEventListener('wheel',e=>{st.dist=Math.max(1.6,Math.min(5,st.dist+e.deltaY*.002))},{passive:true});
const dica=document.getElementById('dica'),aviso=document.getElementById('aviso');
let avisoAte=0;function avisa(t){aviso.textContent=t;aviso.style.opacity=1;avisoAte=performance.now()+2200}

/* o livro: pega o documento mirado, fica parado, vira páginas */
const pega=document.getElementById('pega'),livro=document.getElementById('livro'),pe=document.getElementById('pe'),pd=document.getElementById('pd');
const mira=new THREE.Raycaster(),centro=new THREE.Vector2();let alvoLousa=0,alvoZona=null,alvo=null,lendo=null,folha=0;
const esc=t=>String(t).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
const val=v=>typeof v=='object'?`<span class=tarja style="width:${v.tarja*.55}em"></span>`:esc(v);
function paginas(f){
  const capa=`<h1>${f.cod}</h1>`+(f.nome?`<div style="font-size:34px;margin:-6px 0 12px">${esc(f.nome)}</div>`:'')+`<div>Turma de ${f.turma||T.ano} · ${esc(CURSO.nome)} · UFES</div><div style="margin-top:26px;font-size:30px">${esc(f.desfecho)}</div>`+
    `<div style="margin-top:14px;color:#77736b">conferido em ${esc(f.verificado)}</div>`+(f.aberto?'':'<div class=carimbo>sem autorização: conteúdo tarjado</div>');
  return [capa,...f.paginas.map(p=>`<h2>${esc(p.titulo)}</h2>`+(p.texto||[]).map(t=>`<p class=txt>${esc(t)}</p>`).join('')+(p.linhas||[]).map(([a,b])=>`<div class="lin${p.miudo?' miudo':''}"><span>${val(a)}</span><span>${val(b)}</span></div>`).join(''))];
}
function mostraFolhas(){const ps=paginas(lendo.userData.ficha);folha=Math.max(0,Math.min(folha,Math.ceil(ps.length/2)-1));
  pe.innerHTML=(ps[folha*2]||'')+`<div class=num>${folha*2+1}</div>`;pd.innerHTML=(ps[folha*2+1]||'')+(ps[folha*2+1]?`<div class=num>${folha*2+2}</div>`:'');
  document.getElementById('ant').hidden=folha==0;document.getElementById('prox').hidden=folha>=Math.ceil(ps.length/2)-1;}
function abreLivro(d){lendo=d;folha=0;d.visible=false;st.vel=0;document.exitPointerLock();livro.style.display='grid';pega.style.opacity=0;dica.style.visibility='hidden';mostraFolhas()}
function fechaLivro(){lendo.visible=true;lendo=null;livro.style.display='none';dica.style.visibility='';canvas.requestPointerLock()?.catch?.(()=>{})}
addEventListener('keydown',e=>{
  if(!menuEl().hidden){if(e.code=='Escape')menuEl().hidden=true;return}
  if(lendo){
    if(e.code=='KeyE'||e.code=='Escape')fechaLivro();
    else if(e.code=='ArrowRight'||e.code=='KeyD'){folha++;mostraFolhas()}
    else if(e.code=='ArrowLeft'||e.code=='KeyA'){folha--;mostraFolhas()}
  }else if(e.code=='KeyE'&&alvo)abreLivro(alvo);
  else if(e.code=='KeyE'&&portaPerto)entra(portaPerto);
});
document.getElementById('ant').onclick=()=>{folha--;mostraFolhas()};document.getElementById('prox').onclick=()=>{folha++;mostraFolhas()};document.getElementById('devolve').onclick=()=>fechaLivro();
function procuraDoc(){
  achaPorta();
  mira.setFromCamera(centro,camera);mira.far=st.primeira?2.2:2.2+st.dist;
  const h=mira.intersectObjects(DOCS,false)[0];alvo=h?h.object:null;
  mira.far=60;const hq=alvo?null:mira.intersectObject(LOUSA.mesh,false)[0];alvoZona=hq?LOUSA.zonas.find(z=>z.hit(hq.uv.x*2048,(1-hq.uv.y)*1000)):null;alvoLousa=hq&&!alvoZona?(hq.uv.x<.5?(LOUSA.pag>0?-1:0):1):0;
  const nz=alvoZona&&membros(alvoZona.ch).length,acesa=alvoZona&&LOUSA.sel&&LOUSA.sel.join()==alvoZona.ch.join();
  pega.textContent=alvoZona&&!alvo?(acesa?'clique · acende a sala toda de novo':nz?`clique · acende só quem é "${alvoZona.ch[1]}" (${nz})`:'clique · ninguém com esse dado aberto para acender'):alvo?`E · ler o documento de ${alvo.userData.ficha.nome||alvo.userData.ficha.cod}`:alvoLousa?(alvoLousa<0?'clique · ‹ volta a página do quadro':LOUSA.pag==LOUSA.total-1?'clique · volta ao início do quadro ↺':'clique · passa a página do quadro ›'):'';
  if(!alvo&&!alvoLousa&&!alvoZona&&portaPerto)pega.textContent=`E · entrar na sala da turma de ${portaPerto.ano}`;
  pega.style.opacity=alvo||alvoLousa||alvoZona||portaPerto?1:0;
}

/* as portas: E perto de uma entra na sala daquela turma. Há uma sala só; ela é pintada com a turma escolhida
   na hora de entrar, e ao sair pela porta a pessoa volta ao corredor na frente da porta por onde entrou */
let portaPerto=null,entrando=false;
function achaPorta(){portaPerto=null;if(st.dentro||entrando)return;
  for(const p of PORTAS)if(Math.abs(st.z-p.z)<1.6&&Math.abs(st.x-p.lado*LARG/2)<1.7)portaPerto=p}
const quadro=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));   // deixa a tela de espera aparecer antes de travar pintando
async function entra(p){
  if(entrando)return;entrando=true;st.vel=0;somPorta();
  const tela=document.createElement('div');tela.id='entrando';tela.textContent=`Misturando a tinta da turma de ${p.ano}`;document.body.append(tela);
  try{
    if(T.ano!==p.ano){await carregaTurma(p.ano);await quadro();montaTurma()}
    rotulaDe(p.ano);portaSala.aberta=1;Object.assign(st,{x:S.x0+1.1,z:zp,yaw:Math.PI/2,dentro:true,volta:{x:p.lado*(LARG/2-.9),z:p.z,yaw:-p.lado*Math.PI/2}});
  }catch(e){console.error(e);avisa(`Não consegui abrir a turma de ${p.ano}`)}
  finally{tela.style.opacity=0;setTimeout(()=>tela.remove(),500);entrando=false}
}
function sai(){if(!st.dentro||st.x>LARG/2-.35)return;   // passou da porta para o corredor
  rotulaDe(null);somPorta();Object.assign(st,{x:st.volta.x,z:st.volta.z,yaw:st.volta.yaw,dentro:false});}

/* câmera em terceira pessoa: recua até onde a parede deixa */
function posCamera(){
  const hx=st.x,hz=st.z,olhoY=1.62;
  if(st.primeira){camera.position.set(hx+Math.sin(st.yaw)*.12,olhoY,hz+Math.cos(st.yaw)*.12);}
  else{
    const dx=-Math.sin(st.yaw)*Math.cos(st.pitch),dz=-Math.cos(st.yaw)*Math.cos(st.pitch),dy=-Math.sin(st.pitch);
    let d=st.dist;for(;d>.5;d-=.1){const cx=hx+dx*d,cz=hz+dz*d;if(dentroCam(cx,cz))break}
    camera.position.set(hx+dx*d,Math.max(.3,Math.min(ALT-.15,olhoY+.15+dy*d)),hz+dz*d);
  }
  const fx=Math.sin(st.yaw)*Math.cos(st.pitch),fz=Math.cos(st.yaw)*Math.cos(st.pitch),fy=Math.sin(st.pitch);
  camera.lookAt(camera.position.x+fx,camera.position.y+fy,camera.position.z+fz);
  heroi.gr.visible=!st.primeira;
}
function dentroCam(x,z){const m=.15;
  return (x>-LARG/2+m&&x<LARG/2-m&&z>Z0+m&&z<-Z0-m)||(x>S.x0+m&&x<S.x1-m&&z>S.z0+m&&z<S.z1-m)||(portaSala.aberta>.6&&x>LARG/2-1&&x<S.x0+1&&Math.abs(z-zp)<.5)}

function viraLousa(d){if(d<0&&LOUSA.pag==0)return;LOUSA.pag=(LOUSA.pag+d)%LOUSA.total;if(LOUSA.sel)acende(null);else desenhaLousa()}   // na 1ª não volta; da última, passar leva ao início
function apagaAviso(now){if(avisoAte&&now>avisoAte){aviso.style.opacity=0;avisoAte=0}}
// parâmetros de conferência na URL
{const q=new URLSearchParams(location.search);if(['ler','lousa','acende','sala'].some(k=>q.has(k)))await entra(PORTAS.find(p=>p.ano==+(q.get('sala')||TURMA)));}   // ?sala=2009 entra direto
{const q=new URLSearchParams(location.search);if(q.has('ler')){abreLivro(DOCS.find(d=>d.userData.ficha.cod==q.get('ler')));folha=+(q.get('folha')||0);mostraFolhas()}}   // ?ler=2015-10&folha=1 abre direto (para conferir)
{const q=new URLSearchParams(location.search);if(q.has('lousa'))viraLousa(+q.get('lousa'));if(q.has('acende'))acende(q.get('acende').split(':'))}   // ?lousa=2&acende=cargo:desenvolvimento

export {apagaAviso, avisa, lendo, posCamera, procuraDoc, sai, st, tecla};
