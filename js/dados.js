/* dados: o curso e a turma que está na sala agora.
   CComp 2015 vem do gerar-fichas.py (coorte.csv); as demais turmas vêm de dados/<curso>/turmas/<ano>.json.
   A versão pública não traz nome nem sexo real. */
const CURSOS = {
  ccomp: {
    id: 'ccomp',
    nome: 'Ciência da Computação',
    anos: [2006,2007,2008,2009,2010,2011,2012,2013,2015,2019,2020,2021],
    turma: 2015,
    base: 'dados',
    especial: 2015,
  },
  'eng-comp': {
    id: 'eng-comp',
    nome: 'Engenharia de Computação',
    anos: [2005,2006,2007,2008,2009,2010,2011,2012,2013,2014,2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026],
    turma: 2015,
    base: 'dados/eng-comp',
    especial: null,
  },
};
const _cid = new URLSearchParams(location.search).get('curso');
const CURSO = CURSOS[_cid] || CURSOS.ccomp;
const TURMA = CURSO.turma;   // porta-âncora da sala (em CComp, também a turma estudada a fundo)
const ANOS = CURSO.anos;     // as portas do corredor: turmas com levantamento
document.title = `Caminhos Revelados · ${CURSO.nome}`;
let PREVIA=new URLSearchParams(location.search).has('previa');
const faixaAviso=(txt,cor)=>document.body.insertAdjacentHTML('beforeend',`<div style="position:fixed;top:10px;left:50%;transform:translateX(-50%);background:${cor};color:#fff;padding:6px 14px;border-radius:6px;font:16px sans-serif;z-index:9">${txt}</div>`);
async function carrega(nome){   // na prévia, sem o arquivo local (num clone do repo, por exemplo), cai na versão pública em vez de travar
  if(PREVIA){const r=await fetch(`${CURSO.base}/${nome}-previa.json`);if(r.ok)return r.json();PREVIA=false;faixaAviso(`${nome}-previa.json não existe aqui: rode scripts/gerar-fichas.py --previa. Mostrando a versão pública.`,'#6b5a12')}
  const r=await fetch(`${CURSO.base}/${nome}.json`);if(!r.ok)throw new Error(nome+'.json: '+r.status);return r.json()}
if(PREVIA)faixaAviso('versão local do professor: nomes e dados abertos, não publicar','#7a1f1f');
const DESF_TXT={'saiu do curso':'evadiu','formou':'formou','ainda cursa':'cursa'};

// a turma da sala; vazia até alguém entrar
const T={ano:null,fichas:{},quadro:null,alunos:[]};
async function carregaTurma(ano){
  const d=ano==CURSO.especial?{fichas:await carrega('fichas'),quadro:await carrega('quadro')}
    :await fetch(`${CURSO.base}/turmas/${ano}.json`).then(r=>{if(!r.ok)throw new Error(ano+'.json: '+r.status);return r.json()});
  T.ano=ano;T.fichas=d.fichas;T.quadro=d.quadro;
  T.alunos=Object.keys(d.fichas).sort().map((cod,i)=>({cod,desf:DESF_TXT[d.fichas[cod].desfecho],
    sexo:PREVIA&&d.fichas[cod].sexo?d.fichas[cod].sexo:(i*7%20==3?'F':'M')}));   // na pública o boneco não segue o sexo real: com 2 alunas, ele identificaria as duas
}
const n5=v=>v<0?'<5':String(v), t5=v=>v<0?4.5:v;   // célula de 1 a 4 chega como -1 na pública: escreve "<5" e desenha de tamanho fixo

export {ANOS, CURSO, CURSOS, TURMA, PREVIA, T, carregaTurma, n5, t5};

// as letras da lousa e das placas são desenhadas em canvas: as fontes precisam estar carregadas antes
await document.fonts.load('700 40px "Cabin Sketch"'); await document.fonts.load('40px "Patrick Hand"'); await document.fonts.load('500 40px "Cormorant Garamond"');
