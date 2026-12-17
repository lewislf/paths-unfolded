"""Gera dados/eng-comp/turmas/<ano>.json (fichas e quadro) de Engenharia de Computação,
a partir de ../eng-comp/<ano>/{base.csv,resultado.json} e ../eng-comp/codigos-publicos.csv
(todos fora do git).

A versão pública só leva campos estruturados e fatos extraídos por vocabulário fechado:
desfecho, ingresso, saída, se atua em TI, setor, onde, pós e outra graduação.
Nome civil, empresa, laboratório, cidade, evento, URL, e-mail e sexo real NÃO entram.
Rodar: python3 scripts/gerar-turmas-engcomp.py
"""
import csv, json, os, re, sys, unicodedata
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extras import frase, linha, medalhas, pais as pais_base

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = os.path.join(RAIZ, '..', 'eng-comp')
SAI = os.path.join(RAIZ, 'dados', 'eng-comp', 'turmas')
COD_CSV = os.path.join(T, 'codigos-publicos.csv')
ANOS = [str(a) for a in range(2005, 2027)]
os.makedirs(SAI, exist_ok=True)

MED = medalhas()
DESF = {'Formado': 'formou', 'Sem evasão': 'ainda cursa'}
SETOR = {
    'software': 'indústria de software', 'soft': 'indústria de software',
    'outro_ti': 'outra área de TI',
    'financeiro': 'setor financeiro', 'fin': 'setor financeiro',
    'publico': 'setor público', 'pub': 'setor público',
    'academia': 'academia',
    'fora_de_ti': 'fora de TI', 'saude': 'fora de TI', 'industria': 'fora de TI',
    'proprio': 'negócio próprio',
}
ORDEM_SETOR = ['indústria de software', 'outra área de TI', 'setor financeiro',
               'setor público', 'negócio próprio', 'fora de TI', 'academia']
SI = 'sem informação'
CONF = {'A': 'alta', 'M': 'média', 'B': 'baixa'}

PAISES_EXTRA = [
    (r'Espanha|Madrid|Barcelona', 'Espanha'),
    (r'Su[íi][çc]a|Zurich|Zurique|Genebra', 'Suíça'),
    (r'Su[ée]cia|Estocolmo|Stockholm', 'Suécia'),
    (r'Noruega|Oslo', 'Noruega'),
    (r'Dinamarca|Copenhag', 'Dinamarca'),
    (r'Finl[âa]ndia|Helsin', 'Finlândia'),
    (r'B[ée]lgica|Bruxelas', 'Bélgica'),
    (r'[ÁA]ustria|Viena', 'Áustria'),
    (r'Austr[áa]lia|Sydney|Melbourne|Brisbane', 'Austrália'),
    (r'Nova Zel[âa]ndia|Auckland', 'Nova Zelândia'),
    (r'Jap[ãa]o|T[óo]quio|Tokyo', 'Japão'),
    (r'Coreia do Sul|Seul|Seoul', 'Coreia do Sul'),
    (r'China|Xangai|Pequim|Shenzhen', 'China'),
    (r'Singapura|Cingapura|Singapore', 'Singapura'),
    (r'Emirados|Dubai|Abu Dhabi', 'Emirados Árabes'),
    (r'Israel|Tel Aviv', 'Israel'),
    (r'Chile|Santiago', 'Chile'),
    (r'Uruguai|Montevid', 'Uruguai'),
    (r'Col[ôo]mbia|Bogot', 'Colômbia'),
    (r'M[ée]xico|Monterrey', 'México'),
    (r'Est[ôo]nia|Tallinn', 'Estônia'),
    (r'Luxemburgo|Luxembourg', 'Luxemburgo'),
    (r'Esc[óo]cia|Edinburgh|Edimburgo', 'Reino Unido'),
    (r'United States|USA|New York|San Francisco|Seattle|California|Texas|Boston|Chicago', 'Estados Unidos'),
    (r'United Kingdom|England|London|Manchester|Cambridge|Oxford', 'Reino Unido'),
    (r'Germany|Munich|Munique|Berlin|Hamburg', 'Alemanha'),
    (r'Netherlands|Amsterdam|Rotterdam|Eindhoven', 'Países Baixos'),
    (r'Ireland|Dublin', 'Irlanda'),
    (r'Canada|Vancouver|Ottawa|Waterloo', 'Canadá'),
    (r'France|Lyon|Toulouse|Grenoble', 'França'),
    (r'Italy|Milan|Mil[ãa]o|Roma|Turim|Torino', 'Itália'),
    (r'Sweden', 'Suécia'),
    (r'Switzerland', 'Suíça'),
    (r'Spain', 'Espanha'),
    (r'Australia', 'Austrália'),
]

def pais_nome(texto):
    p = pais_base(texto or '')
    if p:
        return p
    return next((nome for rx, nome in PAISES_EXTRA if re.search(rx, texto or '', re.I)), '')

def pais(o):
    o = (o or '').strip()
    if o.lower() in ('exterior', 'ext', 'fora'):
        return 'exterior'
    return 'brasil' if o.upper() in ('ES', 'RJ', 'MG', 'SP', 'PR', 'SC', 'RS', 'BA', 'DF', 'PE', 'CE', 'GO', 'AM', 'PA', 'BR', 'BRASIL', 'BRAZIL') else ''

def setor(p):
    s = (p.get('setor') or '').strip().lower()
    if s == 'outro':
        return 'outra área de TI' if p.get('ti') == 'S' else 'fora de TI'
    return SETOR.get(s, SI)

ONDE_SETOR = {
    'indústria de software': 'numa empresa de software',
    'outra área de TI': 'em outra área de TI',
    'setor financeiro': 'no setor financeiro',
    'setor público': 'no setor público',
    'negócio próprio': 'num negócio próprio',
    'academia': 'na academia, com pesquisa ou pós-graduação',
    'fora de TI': 'fora de TI',
}

# Vocabulário fechado: apenas fatos genéricos e neutros de gênero entram na ficha pública.
FUNCAO = [
    (r'(?<!foi )[Pp]rofess(?!ora substituta)|[Ee]ducador|docente', 'dá aula'),
    (r'[Pp]esquisador|[Pp]esquisa em|Doutorando|doutorado em andamento|Research', 'faz pesquisa'),
    (r'[Cc]ientista de dados|[Gg]overnança de dados|[Ee]ngenh\w+ de (dados|machine learning|IA)|[Ee]ngenheiro sênior de IA|[Aa]nalista de dados|Analytics|\bBI\b|big data|MLOps|Machine Learning|Data Scientist|Data Engineer|vis[ãa]o computacional|computer vision', 'trabalha com dados ou inteligência artificial'),
    (r'embarcad\w*|embedded|firmware|\bFPGA\b|microcontrolador|microeletr[ôo]nica|hardware|eletr[ôo]nic\w*|rob[óo]tica|automa[çc][ãa]o|\bIoT\b|\bCLP\b|mecatr[ôo]nica', 'trabalha com hardware, sistemas embarcados ou automação'),
    (r'DevOps|SRE|[Ii]nfraestrutura|DBA|incidentes|[Ss]uporte a aplica|confiabilidade|cloud|nuvem|redes|telecomunica[çc]', 'trabalha com infraestrutura, redes ou operação de TI'),
    (r'[Ss]egurança|cyber|ciber|ameaças|AppSec|InfoSec', 'trabalha com segurança da informação'),
    (r'[Pp]roduct (manager|owner)|gest[ãa]o de produto|analista de negócios|[Aa]nalista técnico de negócios|Scrum|Agile', 'trabalha com gestão de produto'),
    (r'[Aa]rquitet\w+ de (software|soluções|sistemas|nuvem|cloud)|Solutions? Architect|[Aa]rquiteto', 'trabalha com arquitetura de software'),
    (r'[Dd]esenvolv|[Ee]ngenh\w+ (de software|iOS|full stack|backend|back-end|frontend|front-end)|Software (Engineer|Developer)|[Pp]rogramador|[Pp]rogramação|full[- ]?stack|front-?end|back-?end|Android|iOS|mobile|ABAP|\.NET|Java|Python|QA\b|testes de software|[Cc]onsultor de sistemas', 'desenvolve software'),
    (r'[Aa]nalista (de|judiciário de) (sistemas|TI|suporte|tecnologia)|[Tt]écnico (em|de) (TI|informática|tecnologia)|[Aa]nalista de (métricas|automação|TI)|[Ee]specialista (sênior )?de TI|[Cc]onsultor de TI', 'trabalha como analista ou técnico de TI'),
    (r'[Ee]ngenheir[oa]s? (de produção|civil|de processos|mecânic\w*|elétric\w*|industrial|ambiental|de computação|de controle|de automação)', 'trabalha com engenharia'),
    (r'[Pp]sicólog|[Ee]nfermeir|Medicina|m[ée]dic[oa]|odontolog|fisioterap', 'trabalha na área da saúde'),
    (r'Direito|[Aa]dvoca|jurídic', 'trabalha na área jurídica'),
    (r'[Dd]esign|[Ff]otógraf|produção visual|UX|UI', 'trabalha com design ou imagem'),
    (r'[Ee]conomista|[Bb]ancário|[Aa]uditor|[Aa]dministrador|[Cc]onsultor financeiro|chargeback|[Cc]orretor|finan[çc]as|investimentos|mercado financeiro|comercial|vendas|marketing', 'trabalha com negócios ou finanças'),
]
LIDERA = r'\bCTO\b|\bCEO\b|\bCIO\b|\bVP\b|\bHead\b|[Dd]iretor|[Gg]erente|[Cc]oordenador|[Tt]ech [Ll]ead|Lead Software|Staff Engineer|Principal Engineer|[Ll]íder|Engineering Manager'
PROPRIO = r'[Ff]undador|[Cc]ofundador|co-?founder|founder|[Ss]ócio|própria|próprio|empreendedor'
LAB = r'LabES|NEMO|LCAD|Labic|LabTAR|NINFA|LAI|LPR|PET|NTI|CT Junior|CJr|NERDS|iniciação científica|PIBIC|PIBITI|Fapesp|FAPES|grupo da Ufes|Núcleo de|laboratório'
PUB = r'[Aa]rtigo|IEEE|ACM|dblp|SBPO|SIBGRAPI|SBRC|SBES|BRACIS|[Pp]ublica\w* (acadêmic|científic|em (revista|congresso|anais|periódico))|[Pp]ublicou|citações|OpenReview|patente|capítulo|[Ll]ivro sobre|arXiv|Springer|Elsevier'

def fatos(t):
    t = t or ''
    f = next((v for k, v in FUNCAO if re.search(k, t)), '')
    est = ('fez doutorado' if re.search(r'Doutor |[Dd]outorado (em|pela|na|no|conclu)|Ph\.?D\b', t) else
           'faz doutorado' if re.search(r'Doutorando|doutorado em andamento|Ph\.?D\.? candidate', t, re.I) else
           'faz mestrado' if re.search(r'Mestrando|[Bb]olsista de mestrado|inscrito no mestrado|mestrado em andamento', t, re.I) else
           'fez mestrado' if re.search(r'[Mm]estre (em|pela)|[Mm]estrado|M\.?Sc\b|dissertação', t) else
           'fez especialização ou MBA' if re.search(r'\bMBA\b|[Ee]specializa[çc][ãa]o|pós-gradua[çc][ãa]o', t) else '')
    return f, bool(re.search(LIDERA, t)), bool(re.search(PROPRIO, t)), est, bool(re.search(LAB, t)), bool(re.search(PUB, t))

def resumo(p, b, desf, st, pa, achou):
    if desf == 'formou':
        curso = f"Formou-se em {b['saida'][:4]}." if b['saida'] else 'Formou-se no curso.'
    elif desf == 'ainda cursa':
        curso = 'Ainda está no curso.'
    else:
        curso = f"Saiu do curso em {b['saida']}." if b['saida'] else 'Saiu do curso.'
    if not achou:
        return curso + (' Não foi encontrado em fonte pública.' if desf == 'ainda cursa' else ' Depois disso, não foi encontrado em fonte pública.')
    onde = {'brasil': ', no Brasil', 'exterior': ', no exterior'}.get(pa, '')
    fz, lidera, proprio, est, lab, pub = fatos(p.get('texto_desidentificado', ''))
    if fz:
        hoje = f"Hoje {fz}" + (f", {ONDE_SETOR[st]}" if st in ONDE_SETOR and st not in ('fora de TI', 'academia') else '') + onde + '.'
    elif p.get('ti') == 'S':
        hoje = 'Hoje trabalha com TI' + (f", {ONDE_SETOR[st]}" if st in ONDE_SETOR and st != 'fora de TI' else '') + onde + '.'
    elif p.get('ti') == 'N':
        hoje = 'Hoje atua fora de TI' + (f", {ONDE_SETOR[st]}" if st in ('academia', 'setor público', 'negócio próprio') else '') + onde + '.'
    elif st in ONDE_SETOR:
        hoje = f"Aparece {ONDE_SETOR[st]}{onde}, sem confirmação do trabalho atual."
    else:
        hoje = 'O trabalho atual não foi identificado' + (f", mas está{onde[1:]}" if onde else '') + '.'
    est = est or ('fez ou faz pós-graduação' if p.get('pos') else '')
    extra = ' '.join(x for x in [
        'Ocupa cargo de liderança.' if lidera else '',
        'Tem empresa própria ou é sócio de uma.' if proprio else '',
        est[0].upper() + est[1:] + '.' if est else '',
        'Fez outra graduação.' if p.get('outra_graduacao') else '',
        'Na graduação, participou de laboratório ou projeto de pesquisa da Ufes.' if lab else '',
        'Tem trabalho acadêmico publicado.' if pub else '',
    ] if x)
    conf = ('Achado parcial, ' if p.get('situacao') == 'parcial' else 'Trajetória localizada, ') + f"com confiança {CONF.get(p.get('confianca'), 'baixa')} de que é a mesma pessoa."
    return ' '.join(x for x in [curso, hoje, extra, conf] if x)

def passos(lt):
    out = []
    for s in lt or []:
        q, o = s.get('quando', ''), s.get('oque', '')
        if re.search(r'[Ss]aída do curso|[Ii]ngresso', o):
            continue
        ano = 'hoje' if re.match(r'[Aa]tual|[Hh]oje', q) else (re.findall(r'(?:19|20)\d\d', q) or [''])[0]
        if not ano and not re.match(r'[Ss]em data', q):
            continue
        ano = ano or 'sem data'
        fz, lidera, proprio, est, _, _ = fatos(o)
        oq = (est if re.search(r'[Mm]estrado|[Dd]outorado|[Mm]estre|[Dd]outor|\bMBA\b|[Ee]specializa', o) and est else
              'abriu empresa própria' if proprio and ano != 'hoje' else
              'fez outra graduação' if re.search(r'[Gg]radua\w+ em (?!Engenharia d[ae] Computa|Ci[êe]ncia da Computa)', o) and ano != 'hoje' else
              'passou em concurso público' if re.search(r'[Cc]oncurso|[Nn]omead|[Ee]mpossad', o) else
              ('em cargo de liderança, ' if lidera else '') + fz if fz else 'em cargo de liderança' if lidera else '')
        if oq and (not out or out[-1][1] != oq):
            out.append([ano, oq[0].upper() + oq[1:]])
    return out

def troca_codigos_ec(obj, mapa, prefixo):
    m = {o: p for o, p in mapa.items() if o.startswith(prefixo)}
    rx = re.compile(r'(?<![\w-])(' + '|'.join(sorted(map(re.escape, m), key=len, reverse=True)) + r')(?![\w-])')
    return json.loads(rx.sub(lambda g: m[g.group(1)], json.dumps(obj, ensure_ascii=False)))

def sem_acento(s):
    return unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().upper()

# Palavras comuns que por acaso podem aparecer em sobrenomes ou no texto fixo da ficha
STOP_NOMES = {
    'SILVA', 'SANTOS', 'COSTA', 'LIMA', 'PEREIRA', 'SOUZA', 'ALVES', 'REIS', 'CRUZ', 'DIAS', 'ROSA',
    'NETO', 'FILHO', 'JUNIOR', 'CAMPOS', 'GOMES', 'MOTA', 'LIMA', 'NEVES', 'PIRES', 'MELO', 'RAMOS',
    'CURSO', 'AREA', 'DADOS', 'FORA', 'MAIS', 'ALTA', 'BAIXA', 'HOJE', 'PAIS', 'BRASIL', 'PUBLICA',
    'PUBLICO', 'SETOR', 'FONTE', 'NAO', 'SIM', 'NENHUMA', 'AINDA', 'ESSA', 'ESTE', 'ESTA', 'MESMA',
    'PESSOA', 'OUTRA', 'TEM', 'FEZ', 'FAZ', 'COMO', 'PARA', 'PELA', 'PELO', 'SOBRE', 'ENTRE', 'ATUA',
    'TRAJETORIA', 'PARCIAL', 'MEDIA', 'CONFIANCA', 'INGRESSO', 'SAIDA', 'VESTIBULAR', 'SISU', 'UFES',
    'SOFTWARE', 'SISTEMAS', 'TRABALHA', 'EMPRESA', 'PROPRIA', 'PROPRIO', 'SOCIO', 'CARGO', 'LIDERANCA',
    'TECNICO', 'ANALISTA', 'ENGENHARIA', 'COMPUTACAO', 'PESQUISA', 'ACADEMIA', 'INDUSTRIA', 'FINANCEIRO',
    'NEGOCIO', 'ESCOLA', 'MEDALHA', 'LISTA', 'NOTA', 'FAIXA', 'REDE', 'REDES', 'HARDWARE', 'SAUDE',
    'DESIGN', 'IMAGEM', 'DIREITO', 'AULA', 'MESTRADO', 'DOUTORADO', 'GRADUACAO', 'PROJETO', 'AUTOMACAO',
    'TRANSFERENCIA', 'FACULTATIVA', 'REOPCAO', 'CONVENIO', 'NOVO', 'INTERNA', 'EXTERNA', 'JUDICIAL',
    'EXTERIOR', 'ESTADOS', 'UNIDOS', 'REINO', 'UNIDO', 'FRANCA', 'ALEMANHA', 'PORTUGAL', 'ESPANHA',
    'ITALIA', 'IRLANDA', 'CANADA', 'JAPAO', 'CHINA', 'SUECIA', 'SUICA', 'CHILE', 'ARGENTINA', 'POLONIA',
    'MARIA', 'MARCO', 'ABRIL', 'JUNHO', 'JULHO', 'MAIO', 'VERAO', 'DATA', 'SEXO', 'NOME',
}

def main():
    mapa = {r['original']: r['publico'] for r in csv.DictReader(open(COD_CSV, encoding='utf-8'))}
    total_fichas = 0
    total_achados = 0
    for ano in ANOS:
        base_path = os.path.join(T, ano, 'base.csv')
        res_path = os.path.join(T, ano, 'resultado.json')
        if not os.path.exists(base_path):
            continue
        base = {r['codigo']: r for r in csv.DictReader(open(base_path, encoding='utf-8'))}
        res_list = json.load(open(res_path, encoding='utf-8')) if os.path.exists(res_path) else []
        res_map = {p['codigo']: p for p in res_list}

        fichas = {}
        for c, b in base.items():
            p = res_map.get(c) or {
                'codigo': c, 'desfecho_ufes': b['desfecho_ufes'], 'situacao': 'nao',
                'confianca': 'B', 'ti': '', 'setor': '', 'onde': '', 'pais': '',
                'pos': False, 'outra_graduacao': False, 'texto_desidentificado': '', 'linha_do_tempo': [],
            }
            achou_bruto = p.get('situacao') in ('sim', 'parcial')
            fz0, lid0, prop0, est0, lab0, pub0 = fatos(p.get('texto_desidentificado', '')) if achou_bruto else ('', False, False, '', False, False)
            tem_substancia = bool(
                p.get('ti') or p.get('setor') or p.get('pos') or p.get('outra_graduacao')
                or pais(p.get('onde')) == 'exterior' or fz0 or lid0 or prop0 or est0 or lab0 or pub0
            )
            achou = achou_bruto and tem_substancia
            if achou:
                total_achados += 1
            desf = DESF.get(b['desfecho_ufes'], 'saiu do curso')
            ti = {'S': 'sim', 'N': 'não'}.get(p.get('ti'), 'não identificado') if achou else 'não identificado'
            st, pa = (setor(p), pais(p.get('onde'))) if achou else (SI, '')
            pos_bool = bool(p.get('pos'))
            outra_bool = bool(p.get('outra_graduacao'))
            pos = 'sim' if pos_bool else ('não identificado' if not achou else 'nenhuma encontrada')
            outra = 'sim' if outra_bool else ('não identificado' if not achou else 'nenhuma encontrada')
            quem = resumo(p, b, desf, st, pa, achou)
            m = MED.get(c)
            if m:
                quem += ' ' + frase(m)
            pn = pais_nome((p.get('pais') or '') + ' ' + (p.get('texto_desidentificado') or '')) if pa == 'exterior' else ''
            saida_txt = 'ainda no curso' if desf == 'ainda cursa' else (b['saida'] or 'sem data')
            tr = passos(p.get('linha_do_tempo')) if achou else []
            fichas[c] = {
                'cod': c, 'turma': int(ano), 'desfecho': desf, 'aberto': True, 'verificado': '12/2026',
                'paginas': [
                    {'titulo': 'Quem é', 'texto': [quem]},
                    {'titulo': 'No curso', 'linhas': [
                        ['Ingresso', f"{b['ingresso']} · {b['forma_ingresso']}"],
                        ['Saída', saida_txt],
                        ['Faixa de nota no ingresso', 'sem lista pública com nota'],
                        linha(m),
                    ]},
                    {'titulo': 'Depois', 'linhas': [
                        ['Atua em TI', ti],
                        ['Setor', st if achou else 'não identificado'],
                        ['País', {'brasil': 'Brasil', 'exterior': pn or 'exterior'}.get(pa, 'não identificado')],
                        ['Pós-graduação', pos],
                        ['Outra graduação', outra],
                    ]},
                ] + ([{'titulo': 'Trajetória', 'linhas': tr}] if len(tr) > 1 else []),
                **({'medalha': m} if m else {}),
                **({'pais_nome': pn or 'exterior'} if pa == 'exterior' else {}),
                'cat': {
                    'setor': st, 'cargo': SI,
                    'pais': {'brasil': 'no Brasil', 'exterior': 'no exterior'}.get(pa, SI),
                    'saida': b['saida'][:4] if desf != 'ainda cursa' and b['saida'] else '',
                    'depois': [d for d, ok in (
                        ('pós-graduação', pos_bool),
                        ('outra graduação', outra_bool),
                        ('atua em TI', achou and p.get('ti') == 'S'),
                    ) if ok],
                },
            }

        cats = [f['cat'] for f in fichas.values()]
        d = Counter(f['desfecho'] for f in fichas.values())
        pc = Counter(c['pais'] for c in cats)
        sc = Counter(c['setor'] for c in cats)
        anos_saida = sorted({f['cat']['saida'] for f in fichas.values() if f['cat']['saida']})
        quadro = {
            'ingressantes': len(fichas),
            'formados': d['formou'],
            'evadidos': d['saiu do curso'],
            'vinculados': d['ainda cursa'],
            'brasil': pc['no Brasil'],
            'exterior': pc['no exterior'],
            'semInfo': pc[SI],
            'saidas': [[a,
                        sum(f['cat']['saida'] == a and f['desfecho'] == 'formou' for f in fichas.values()),
                        sum(f['cat']['saida'] == a and f['desfecho'] == 'saiu do curso' for f in fichas.values())]
                       for a in anos_saida],
            'setores': [[s, sc[s]] for s in ORDEM_SETOR if sc[s]] + [[SI, sc[SI]]],
            'cargos': [],
            'depois': [[t, sum(t in c['depois'] for c in cats)] for t in ('atua em TI', 'pós-graduação', 'outra graduação')],
        }

        # Validações de integridade
        assert quadro['formados'] + quadro['evadidos'] + quadro['vinculados'] == quadro['ingressantes'], ano
        assert quadro['brasil'] + quadro['exterior'] + quadro['semInfo'] == quadro['ingressantes'], ano
        assert sum(v for _, v in quadro['setores']) == quadro['ingressantes'], ano

        saida = troca_codigos_ec({'fichas': fichas, 'quadro': quadro}, mapa, f'EC-{ano}-')
        texto = json.dumps(saida, ensure_ascii=False)
        texto_up = sem_acento(texto)

        # Auditoria anti-vazamento
        assert not re.search(r'https?://|linkedin\.com|lattes\.cnpq|drive\.google|@', texto, re.I), f'URL/email vazou em {ano}'
        assert '"sexo"' not in texto, f'sexo vazou em {ano}'
        nomes = {w for r in base.values() for w in sem_acento(r['nome']).split() if len(w) > 3 and w not in STOP_NOMES}
        vaz = [w for w in nomes if re.search(r'\b' + re.escape(w) + r'\b', texto_up)]
        assert not vaz, (ano, vaz)

        with open(os.path.join(SAI, f'{ano}.json'), 'w', encoding='utf-8') as f:
            json.dump(saida, f, ensure_ascii=False, indent=1)
        total_fichas += len(fichas)
        loc = sum(1 for c in base if (res_map.get(c) or {}).get('situacao') in ('sim', 'parcial'))
        print(f'{ano}: {len(fichas):2d} fichas | loc={loc:2d} | {dict(d)}')
    print(f'TOTAL: {total_fichas} fichas, {total_achados} localizados/parciais')

if __name__ == '__main__':
    main()
