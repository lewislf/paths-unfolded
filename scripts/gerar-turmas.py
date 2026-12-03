"""Gera dados/turmas/<ano>.json (fichas e quadro) das outras turmas de Ciência da Computação,
a partir da varredura em ../turmas/<ano>/ (resultado.json, base.csv e notas.csv), que fica fora do git.

A versão pública só leva campos estruturados: desfecho, ingresso, saída, faixa de nota, se atua em TI,
setor, onde, pós e outra graduação, mais o que fatos() tira do texto livre por vocabulário fechado.
O texto livre em si cita laboratório, empresa, cidade e evento e reidentificaria a pessoa, então não entra. Nome também não.
Rodar: python3 scripts/gerar-turmas.py"""
import csv, json, os, re, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extras import frase, linha, medalhas, pais as pais_de
from troca_codigos import troca
MED = medalhas()
from collections import Counter

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = os.path.join(RAIZ, '..', 'turmas')
SAI = os.path.join(RAIZ, 'dados', 'turmas')
ANOS = ['2006', '2007', '2008', '2009', '2010', '2011', '2012', '2013', '2019', '2020', '2021']
os.makedirs(SAI, exist_ok=True)

DESF = {'Formado': 'formou', 'Sem evasão': 'ainda cursa'}   # o resto (evasão, reopção, transferência) é saída
SETOR = {'software': 'indústria de software', 'soft': 'indústria de software', 'outro_ti': 'outra área de TI',
         'financeiro': 'setor financeiro', 'fin': 'setor financeiro', 'publico': 'setor público', 'pub': 'setor público',
         'academia': 'academia', 'fora_de_ti': 'fora de TI', 'saude': 'fora de TI', 'proprio': 'negócio próprio'}
ORDEM_SETOR = ['indústria de software', 'outra área de TI', 'setor financeiro', 'setor público', 'negócio próprio', 'fora de TI', 'academia']
SI = 'sem informação'
CONF = {'A': 'alta', 'M': 'média', 'B': 'baixa'}

def pais(o):
    if o in ('exterior', 'EXT'): return 'exterior'
    return 'brasil' if o in ('ES', 'RJ', 'MG', 'SP', 'PR', 'BR', 'Brasil') else ''

def setor(p):
    s = p['setor']
    if s == 'outro': return 'outra área de TI' if p['ti'] == 'S' else 'fora de TI'
    return SETOR.get(s, SI)

def faixas(ano):   # quartil da nota de ingresso dentro da turma (só onde a lista pública com nota existe)
    f = os.path.join(T, ano, 'notas.csv')
    if not os.path.exists(f): return {}
    ns = list(csv.DictReader(open(f, encoding='utf-8')))   # já em ordem decrescente
    if len(ns) < 20: return {}   # com poucas notas (2020 tem 6), o quartil diria demais
    return {r['codigo']: f'Q{4 * i // len(ns) + 1}: {["entre as notas mais altas", "segundo quarto das notas", "terceiro quarto das notas", "entre as notas mais baixas"][4 * i // len(ns)]} da turma'
            for i, r in enumerate(ns)}

ONDE_SETOR = {'indústria de software': 'numa empresa de software', 'outra área de TI': 'em outra área de TI',
              'setor financeiro': 'no setor financeiro', 'setor público': 'no setor público', 'negócio próprio': 'num negócio próprio',
              'academia': 'na academia, com pesquisa ou pós-graduação', 'fora de TI': 'fora de TI'}
# O texto livre da varredura não vai para o site: dele só saem estes fatos, por vocabulário fechado,
# e a frase é montada com palavras neutras de gênero. Laboratório, empresa, cidade, tema e evento ficam de fora.
FUNCAO = [   # (padrão, o que a pessoa faz); vale o primeiro que casar
    (r'(?<!foi )[Pp]rofess(?!ora substituta)|[Ee]ducador|docente', 'dá aula'),
    (r'[Pp]esquisador|[Pp]esquisa em|Doutorando|doutorado em andamento', 'faz pesquisa'),
    (r'[Cc]ientista de dados|[Gg]overnança de dados|[Ee]ngenh\w+ de (dados|machine learning|IA)|[Ee]ngenheiro sênior de IA|[Aa]nalista de dados|Analytics|\bBI\b|big data|MLOps', 'trabalha com dados ou inteligência artificial'),
    (r'DevOps|SRE|[Ii]nfraestrutura|DBA|incidentes|[Ss]uporte a aplica|confiabilidade', 'trabalha com infraestrutura e operação de TI'),
    (r'[Ss]egurança|ameaças', 'trabalha com segurança da informação'),
    (r'[Pp]roduct (manager|owner)|analista de negócios|[Aa]nalista técnico de negócios', 'trabalha com gestão de produto'),
    (r'[Aa]rquitet\w+ de (software|soluções|sistemas)|[Aa]rquiteto', 'trabalha com arquitetura de software'),
    (r'[Dd]esenvolv|[Ee]ngenh\w+ (de software|iOS|full stack)|Software (Engineer|Developer)|[Pp]rogramador|[Pp]rogramação|full stack|front-?end|Android|iOS|mobile|ABAP|\.NET|Java|[Cc]onsultor de sistemas', 'desenvolve software'),
    (r'[Aa]nalista (de|judiciário de) (sistemas|TI)|[Tt]écnico (em|de) (TI|informática|tecnologia)|[Aa]nalista de (métricas|automação|TI)|[Ee]specialista (sênior )?de TI', 'trabalha como analista ou técnico de TI'),
    (r'[Ee]ngenh\w+ (de produção|civil|de processos|mecânica)', 'trabalha com engenharia'),
    (r'[Pp]sicólog|[Ee]nfermeir|Medicina', 'trabalha na área da saúde'),
    (r'Direito|[Aa]dvoca|jurídic', 'trabalha na área jurídica'),
    (r'[Dd]esign|[Ff]otógraf|produção visual', 'trabalha com design ou imagem'),
    (r'[Ee]conomista|[Bb]ancário|[Aa]uditor|[Aa]dministrador|[Cc]onsultor financeiro|chargeback|[Cc]orretor', 'trabalha com negócios ou finanças'),
]
LIDERA = r'\bCTO\b|\bCEO\b|[Hh]ead|[Dd]iretor|[Gg]erente|[Cc]oordenador|[Tt]ech lead|Lead Software|[Ll]íder'
PROPRIO = r'[Ff]undador|[Cc]ofundador|[Ss]ócio|própria|próprio'
LAB = r'LabES|NEMO|LCAD|Labic|LabTAR|NINFA|[Ll]aboratório|iniciação científica|Fapesp|grupo da Ufes|Núcleo de'
PUB = r'[Aa]rtigo|IEEE|dblp|SBPO|SIBGRAPI|[Pp]ublica\w* (acadêmic|científic|em (revista|congresso|anais|periódico))|[Pp]ublicou|citações|OpenReview|patente|capítulo|[Ll]ivro sobre'
def fatos(t):
    f = next((v for k, v in FUNCAO if re.search(k, t)), '')
    est = ('fez doutorado' if re.search(r'Doutor |[Dd]outorado em (?!andamento)|doutorado em ciências|doutorado na', t) else
           'faz doutorado' if re.search(r'Doutorando|doutorado em andamento', t) else
           'faz mestrado' if re.search(r'Mestrando|[Bb]olsista de mestrado|inscrito no mestrado', t) else
           'fez mestrado' if re.search(r'[Mm]estre (em|pela)|[Mm]estrado|[Pp]ós-graduação em|dissertação|[Dd]issertação', t) else '')
    return f, bool(re.search(LIDERA, t)), bool(re.search(PROPRIO, t)), est, bool(re.search(LAB, t)), bool(re.search(PUB, t))

def resumo(p, b, desf, st, pa, achou):   # o "Quem é" da ficha, montado só com os campos estruturados
    curso = {'formou': f"Formou-se em {b['saida'][:4]}.", 'ainda cursa': 'Ainda está no curso.'}.get(desf, f"Saiu do curso em {b['saida']}.")
    if not achou:
        return curso + (' Não foi encontrado em fonte pública.' if desf == 'ainda cursa' else ' Depois disso, não foi encontrado em fonte pública.')
    onde = {'brasil': ', no Brasil', 'exterior': ', no exterior'}.get(pa, '')
    fz, lidera, proprio, est, lab, pub = fatos(p['texto_desidentificado'])
    if fz: hoje = f"Hoje {fz}" + (f", {ONDE_SETOR[st]}" if st in ONDE_SETOR and st not in ('fora de TI', 'academia') else '') + onde + '.'
    elif p['ti'] == 'S': hoje = 'Hoje trabalha com TI' + (f", {ONDE_SETOR[st]}" if st in ONDE_SETOR and st != 'fora de TI' else '') + onde + '.'
    elif p['ti'] == 'N': hoje = 'Hoje atua fora de TI' + (f", {ONDE_SETOR[st]}" if st in ('academia', 'setor público', 'negócio próprio') else '') + onde + '.'
    elif st in ONDE_SETOR: hoje = f"Aparece {ONDE_SETOR[st]}{onde}, sem confirmação do trabalho atual."
    else: hoje = 'O trabalho atual não foi identificado' + (f", mas está{onde[1:]}" if onde else '') + '.'
    est = est or ('fez ou faz pós-graduação' if p['pos'] else '')
    extra = ' '.join(x for x in ['Ocupa cargo de liderança.' if lidera else '', 'Tem empresa própria ou é sócio de uma.' if proprio else '',
                                 est[0].upper() + est[1:] + '.' if est else '', 'Fez outra graduação.' if p['outra_graduacao'] else '',
                                 'Na graduação, participou de laboratório ou projeto de pesquisa da Ufes.' if lab else '',
                                 'Tem trabalho acadêmico publicado.' if pub else ''] if x)
    conf = ('Achado parcial, ' if p['situacao'] == 'parcial' else 'Trajetória localizada, ') + f"com confiança {CONF.get(p['confianca'], 'baixa')} de que é a mesma pessoa."
    return ' '.join(x for x in [curso, hoje, extra, conf] if x)

def passos(lt):   # linha do tempo da 2ª rodada, só com ano e o que fatos() reconhece: empresa, cidade e tema ficam de fora
    out = []
    for s in lt:
        q, o = s.get('quando', ''), s.get('oque', '')
        if re.search(r'[Ss]aída do curso|[Ii]ngresso', o): continue
        ano = 'hoje' if re.match(r'[Aa]tual|[Hh]oje', q) else (re.findall(r'(?:19|20)\d\d', q) or [''])[0]
        if not ano and not re.match(r'[Ss]em data', q): continue
        ano = ano or 'sem data'
        fz, lidera, proprio, est, _, _ = fatos(o)
        oq = (est if re.search(r'[Mm]estrado|[Dd]outorado|[Mm]estre|[Dd]outor', o) and est else
              'abriu empresa própria' if proprio and ano != 'hoje' else
              'fez outra graduação' if re.search(r'[Gg]radua\w+ em (?!Ci[êe]ncia da Computa)', o) and not re.search(r'Ufes', o) and ano != 'hoje' else
              'passou em concurso público' if re.search(r'[Cc]oncurso|[Nn]omead|[Ee]mpossad', o) else
              ('em cargo de liderança, ' if lidera else '') + fz if fz else 'em cargo de liderança' if lidera else '')
        if oq and (not out or out[-1][1] != oq): out.append([ano, oq[0].upper() + oq[1:]])
    return out

for ano in ANOS:
    base = {r['codigo']: r for r in csv.DictReader(open(os.path.join(T, ano, 'base.csv'), encoding='utf-8'))}
    res = json.load(open(os.path.join(T, ano, 'resultado.json'), encoding='utf-8'))
    fx = faixas(ano)
    fichas = {}
    for p in res:
        c, b = p['codigo'], base[p['codigo']]
        achou = p['situacao'] != 'nao'
        desf = DESF.get(p['desfecho_ufes'], 'saiu do curso')
        ti = {'S': 'sim', 'N': 'não'}.get(p['ti'], 'não identificado') if achou else 'não identificado'
        st, pa = (setor(p), pais(p['onde'])) if achou else (SI, '')
        pos = 'sim' if p['pos'] else ('não identificado' if not achou else 'nenhuma encontrada')
        outra = 'sim' if p['outra_graduacao'] else ('não identificado' if not achou else 'nenhuma encontrada')
        quem = resumo(p, b, desf, st, pa, achou)
        m = MED.get(c)
        if m: quem += ' ' + frase(m)
        fichas[c] = {'cod': c, 'turma': int(ano), 'desfecho': desf, 'aberto': True, 'verificado': '12/2026',
                     'paginas': [
                         {'titulo': 'Quem é', 'texto': [quem]},
                         {'titulo': 'No curso', 'linhas': [['Ingresso', f"{b['ingresso']} · {b['forma_ingresso']}"],
                                                           ['Saída', b['saida'] if desf != 'ainda cursa' else 'ainda no curso'],
                                                           ['Faixa de nota no ingresso', fx.get(c, 'sem lista pública com nota')], linha(m)]},
                         {'titulo': 'Depois', 'linhas': [['Atua em TI', ti], ['Setor', st if achou else 'não identificado'],
                                                         ['País', {'brasil': 'Brasil', 'exterior': pais_de(p.get('pais', '') + ' ' + p['texto_desidentificado']) or 'exterior'}.get(pa, 'não identificado')],
                                                         ['Pós-graduação', pos], ['Outra graduação', outra]]}]
                                + ([{'titulo': 'Trajetória', 'linhas': tr}] if len(tr := passos(p.get('linha_do_tempo') or [])) > 1 and achou else []),
                     **({'medalha': m} if m else {}),
                     **({'pais_nome': pais_de(p.get('pais', '') + ' ' + p['texto_desidentificado']) or 'exterior'} if pa == 'exterior' else {}),
                     'cat': {'setor': st, 'cargo': SI, 'pais': {'brasil': 'no Brasil', 'exterior': 'no exterior'}.get(pa, SI),
                             'saida': b['saida'][:4] if desf != 'ainda cursa' else '',
                             'depois': [d for d, ok in (('pós-graduação', p['pos']), ('outra graduação', p['outra_graduacao']),
                                                        ('atua em TI', achou and p['ti'] == 'S')) if ok]}}
    cats = [f['cat'] for f in fichas.values()]
    d = Counter(f['desfecho'] for f in fichas.values())
    pc = Counter(c['pais'] for c in cats)
    sc = Counter(c['setor'] for c in cats)
    anos = sorted({f['cat']['saida'] for f in fichas.values() if f['cat']['saida']})
    quadro = {'ingressantes': len(fichas), 'formados': d['formou'], 'evadidos': d['saiu do curso'], 'vinculados': d['ainda cursa'],
              'brasil': pc['no Brasil'], 'exterior': pc['no exterior'], 'semInfo': pc[SI],
              'saidas': [[a, sum(f['cat']['saida'] == a and f['desfecho'] == 'formou' for f in fichas.values()),
                          sum(f['cat']['saida'] == a and f['desfecho'] == 'saiu do curso' for f in fichas.values())] for a in anos],
              'setores': [[s, sc[s]] for s in ORDEM_SETOR if sc[s]] + [[SI, sc[SI]]], 'cargos': [],
              'depois': [[t, sum(t in c['depois'] for c in cats)] for t in ('atua em TI', 'pós-graduação', 'outra graduação')]}
    # conferência: nada de nome nem de texto livre no que vai para o site
    texto = json.dumps({'fichas': fichas, 'quadro': quadro}, ensure_ascii=False)
    sem = lambda s: unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().upper()
    nomes = {w for r in base.values() for w in sem(r['nome']).split() if len(w) > 3}
    vaz = [w for w in nomes if re.search(r'\b' + w + r'\b', sem(texto))]
    assert not vaz, (ano, vaz)
    saida = {'fichas': fichas, 'quadro': quadro}
    saida = troca(saida, [ano + '-', 'B'] if ano == '2013' else [ano + '-'])   # código público sorteado (A05 - 2011), ver ../turmas/codigos.py
    json.dump(saida, open(os.path.join(SAI, ano + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(ano, len(fichas), 'fichas', dict(d), 'faixa de nota' if fx else '')
