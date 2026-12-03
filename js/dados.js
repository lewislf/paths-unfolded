/* dados: a turma que está na sala agora. A de 2015 vem do gerar-fichas.py (coorte.csv), as outras do gerar-turmas.py.
   A versão pública não traz nome nem sexo real */
const TURMA = 2015;   // a turma estudada a fundo (relatório e lousa completos)
const ANOS = [2006,2007,2008,2009,2010,2011,2012,2013,2015,2019,2020,2021];   // as portas do corredor: turmas com levantamento
let PREVIA=new URLSearchParams(location.search).has('previa');
const faixaAviso=(txt,cor)=>document.body.insertAdjacentHTML('beforeend',`<div style="position:fixed;top:10px;left:50%;transform:translateX(-50%);background:${cor};color:#fff;padding:6px 14px;border-radius:6px;font:16px sans-serif;z-index:9">${txt}</div>`);
async function carrega(nome){   // na prévia, sem o arquivo local (num clone do repo, por exemplo), cai na versão pública em vez de travar
  if(PREVIA){const r=await fetch('dados/'+nome+'-previa.json');if(r.ok)return r.json();PREVIA=false;faixaAviso(`${nome}-previa.json não existe aqui: rode scripts/gerar-fichas.py --previa. Mostrando a versão pública.`,'#6b5a12')}
  const r=await fetch('dados/'+nome+'.json');if(!r.ok)throw new Error(nome+'.json: '+r.status);return r.json()}
if(PREVIA)faixaAviso('versão local do professor: nomes e dados abertos, não publicar','#7a1f1f');
const DESF_TXT={'saiu do curso':'evadiu','formou':'formou','ainda cursa':'cursa'};

// a turma da sala; vazia até alguém entrar
const T={ano:null,fichas:{},quadro:null,alunos:[]};
async function carregaTurma(ano){
  const d=ano==TURMA?{fichas:await carrega('fichas'),quadro:await carrega('quadro')}
    :await fetch(`dados/turmas/${ano}.json`).then(r=>{if(!r.ok)throw new Error(ano+'.json: '+r.status);return r.json()});
  T.ano=ano;T.fichas=d.fichas;T.quadro=d.quadro;
  T.alunos=Object.keys(d.fichas).sort().map((cod,i)=>({cod,desf:DESF_TXT[d.fichas[cod].desfecho],
    sexo:PREVIA&&d.fichas[cod].sexo?d.fichas[cod].sexo:(i*7%20==3?'F':'M')}));   // na pública o boneco não segue o sexo real: com 2 alunas, ele identificaria as duas
}
const n5=v=>v<0?'<5':String(v), t5=v=>v<0?4.5:v;   // célula de 1 a 4 chega como -1 na pública: escreve "<5" e desenha de tamanho fixo

export {ANOS, TURMA, PREVIA, T, carregaTurma, n5, t5};

// as letras da lousa e das placas são desenhadas em canvas: as fontes precisam estar carregadas antes
await document.fonts.load('700 40px "Cabin Sketch"'); await document.fonts.load('40px "Patrick Hand"'); await document.fonts.load('500 40px "Cormorant Garamond"');
