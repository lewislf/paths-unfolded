"""Gera fichas.json (o livro de cada aluno no jogo) a partir de ../coorte.csv,
../grafo/experiencias.json, ../grafo/grafo.json e ../permissoes.csv.

Os dados de todos aparecem. Nome nunca entra, e empresa vira descrição genérica
(GENERICO, de ../empresas-genericas.csv): uma fintech sai "fintech de pagamentos".
Rodar: python3 scripts/gerar-fichas.py           -> dados/fichas.json e dados/quadro.json
       python3 scripts/gerar-fichas.py --previa  -> dados/*-previa.json, tudo aberto (só para conferir local)"""
import csv, json, os, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # a raiz do repo; os dados brutos ficam um nível acima, fora do git
L = lambda *p: os.path.join(RAIZ, '..', *p)
DADOS = os.path.join(RAIZ, 'dados')
previa = '--previa' in sys.argv

coorte = list(csv.DictReader(open(L('coorte.csv'), encoding='utf-8')))
exp = json.load(open(L('grafo', 'experiencias.json'), encoding='utf-8'))
grafo = json.load(open(L('grafo', 'grafo.json'), encoding='utf-8'))
perm_csv = L('permissoes.csv')
if not os.path.exists(perm_csv):
    with open(perm_csv, 'w', encoding='utf-8') as f:
        f.write('codigo,permitiu\n' + ''.join(f"{r['codigo']},pendente\n" for r in coorte))
perm = {r['codigo']: r['permitiu'].strip().lower() == 'sim' for r in csv.DictReader(open(perm_csv, encoding='utf-8'))}
aberto = lambda c: True   # permissoes.csv não restringe mais: o que protege é tirar nome e empresa
if previa:
    _p = lambda n: ' '.join(w if w in ('de', 'da', 'do', 'dos', 'das', 'e') else w.capitalize() for w in n.lower().split())
    NOME = {r['codigo']: _p(r['nome'].replace('RAFAELAMARAL','RAFAEL AMARAL')) for r in csv.DictReader(open(L('chave.csv'), encoding='utf-8'))}
    LIVRO = {x['codigo']: x for x in json.load(open(L('livro-previa.json'), encoding='utf-8'))}
    FONTES = {}
    for f in csv.DictReader(open(L('fontes.csv'), encoding='utf-8')):
        FONTES.setdefault(f['codigo'], []).append({'variavel': f['variavel'], 'url': f['url']})

import re
sys.path.insert(0, L('relatorio'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extras import frase, linha, medalhas
MED = medalhas()
PAIS_2015 = {'A05': 'Canadá', 'A18': 'Países Baixos'}   # dos textos de trajetória do relatório
from trajetorias import P as _TRAJ   # o texto desidentificado de cada pessoa, o mesmo do relatório
QUEM = {t[0]: re.sub(r'\s*\(ver nota \d+\)|\s*Confiança \w+\.', '', t[5]).strip() or 'Não foi encontrado em fonte pública.' for t in _TRAJ}
# quem o relatório não localizou (sem segundo sinal) não leva dado de depois do curso: o coorte.csv é mais antigo
NAO_LOC = {t[0] for t in _TRAJ if t[4].startswith('Não localizado')}
for r in coorte:
    if r['codigo'] in NAO_LOC:
        for k in ('setor_atual', 'cargo_categoria', 'pais_atual', 'pos_graduacao', 'concurso_publico', 'mudou_de_area', 'presenca_publica'):
            r[k] = 'nao_identificado'
        exp.pop(r['codigo'], None)
NOMES = {'nao_identificado': 'não identificado', 'nao_se_aplica': 'não se aplica', 'publica_federal': 'escola pública federal',
         'ic_ou_monitoria': 'iniciação científica ou monitoria', 'emprego': 'emprego', 'industria_software': 'indústria de software',
         'outro_ti': 'outra área de TI', 'setor_publico': 'setor público', 'financeiro': 'setor financeiro',
         'desenvolvimento': 'desenvolvimento', 'outro': 'outro', 'brasil': 'Brasil', 'exterior': 'exterior',
         'sim': 'sim', 'nao': 'não', 'imprensa': 'imprensa', 'nenhuma_identificada': 'nenhuma identificada',
         'palestra_ou_evento': 'palestra ou evento', 'mestrado': 'mestrado', 'doutorado': 'doutorado',
         'fora_de_ti': 'fora de TI', 'academia': 'academia', 'especializacao': 'especialização', 'pesquisa_docencia': 'pesquisa e docência',
         'dados': 'dados', 'estagio': 'estágio', 'Evasão': 'saiu do curso', 'Formado': 'formou', 'Sem evasão': 'ainda cursa'}
# faixa de nota: quartil dentro da turma, pela pontuação do vestibular na lista pública (../turmas/2015/notas.csv, já em ordem decrescente)
_NOTAS = [r['codigo'] for r in csv.DictReader(open(L('turmas', '2015', 'notas.csv'), encoding='utf-8'))]
for r in coorte:
    r['faixa_pontuacao'] = f"Q{4 * _NOTAS.index(r['codigo']) // len(_NOTAS) + 1}" if r['codigo'] in _NOTAS else 'nao_se_aplica'
NOMES.update({'Q1': 'Q1: entre as notas mais altas da turma', 'Q2': 'Q2: segundo quarto das notas da turma',
              'Q3': 'Q3: terceiro quarto das notas da turma', 'Q4': 'Q4: entre as notas mais baixas da turma',
              'nao_se_aplica': 'não se aplica (entrou sem vestibular)'})
txt = lambda v: NOMES.get(v, v) if v else '-'
GENERICO = {r['empresa']: r['descricao'] for r in csv.DictReader(open(L('empresas-genericas.csv'), encoding='utf-8'))}   # empresa -> descrição; fica fora do repo, que é público pelo Pages
emp = lambda e: e if previa else GENERICO[e]   # KeyError de propósito: empresa nova precisa de descrição antes de publicar
def pedacos(titulo, linhas, n, **extra):  # quebra lista longa em várias páginas
    return [{'titulo': titulo + (f' ({i // n + 1})' if len(linhas) > n else ''), 'linhas': linhas[i:i + n], **extra}
            for i in range(0, len(linhas), n)] or [{'titulo': titulo, 'linhas': [['nada registrado', '']], **extra}]
mes = lambda n: f'{(n - 1) % 12 + 1:02d}/{(n - 1) // 12}'  # mês serial = ano*12 + mês
TARJA = [9, 14, 7, 12, 16, 10, 8, 13]  # tamanhos fixos: a tarja não denuncia o tamanho do texto

pessoa = lambda x: x[:1] == 'A' and x[1:].isdigit()
ligacoes = {}
for l in grafo['links']:
    s, t = l['source'], l['target']
    if pessoa(s) and pessoa(t):
        r = {'orientador_tcc_comum': 'mesmo orientador de TCC', 'repos_publicos_commits_ambos': 'commits no mesmo repositório'}.get(l.get('tipo'))
        r = r or 'mesmo lugar de trabalho: ' + emp(l.get('rotulo', '').split(' (declarado')[0])
        ligacoes.setdefault(s, []).append((t, r))
        ligacoes.setdefault(t, []).append((s, r))

fichas = {}
for r in coorte:
    c, ok = r['codigo'], aberto(r['codigo'])
    n = [0]
    def v(valor):  # valor visível ou tarja
        n[0] += 1
        return txt(valor) if ok else {'tarja': TARJA[n[0] % len(TARJA)]}
    paginas = [
        {'titulo': 'No curso', 'linhas': [
            ['Ingresso', v(f"{r['ingresso']} · {r['forma_ingresso']}")], ['Saída', v(r['saida'] or 'ainda no curso')],
            ['Escola de origem', v(r['escola_tipo'])], ['Faixa de nota no ingresso', v(r['faixa_pontuacao'])],
            ['Trabalhou durante o curso', v(r['trabalho_durante_curso'])]]},
        {'titulo': 'Depois', 'linhas': [
            ['Pós-graduação', v(r['pos_graduacao'])], ['Setor', v(r['setor_atual'])], ['Cargo', v(r['cargo_categoria'])],
            ['País', v(r['pais_atual'])], ['Concurso público', v(r['concurso_publico'])], ['Mudou de área', v(r['mudou_de_area'])],
            ['Presença pública', v(r['presenca_publica'])]]},
    ]
    es = sorted(exp.get(c, []), key=lambda e: e['ini'])
    paginas.append({'titulo': 'Onde trabalhou', 'linhas': [[v(emp(e['empresa'])), v(f"{mes(e['ini'])} a {mes(e['fim'])}")] for e in es]
                    or ([[v(r['setor_atual']), 'atual, sem datas na fonte']] if r['setor_atual'] not in ('', 'nao_identificado')
                        else [['nada encontrado em fonte pública', '']])})   # o setor vem de fonte sem datas (portal de transparência, Lattes)
    lig = [[o, rot] for o, rot in sorted(set(ligacoes.get(c, [])))]
    paginas.append({'titulo': 'Na turma', 'linhas': [[o if ok and aberto(o) else v(o), rot if ok and aberto(o) else v(rot)] for o, rot in lig]
                    or [['nenhuma ligação encontrada', '']]})
    if not ok:  # fechada: sempre 3 linhas tarjadas, para o número de linhas não contar quantos empregos e ligações a pessoa tem
        for pg in paginas[3:5]:
            pg['linhas'] = [[v(None), v(None)] for _ in range(3)]
    paginas.insert(0, {'titulo': 'Quem é', 'texto': [QUEM[c]]})
    fichas[c] = {'cod': c, 'desfecho': txt(r['desfecho']), 'aberto': ok, 'paginas': paginas,
                 'verificado': r['verificado_em']}
    for pg in paginas:   # a mesma linha das outras salas
        if pg['titulo'] == 'No curso' and ok: pg['linhas'].append(linha(MED.get(c)))
    if ok and MED.get(c):   # medalha de olimpíada na escola (cruza.py); tarjado não leva
        fichas[c]['medalha'] = MED[c]; paginas[0]['texto'][0] += ' ' + frase(MED[c])
    if ok and r['pais_atual'] == 'exterior': fichas[c]['pais_nome'] = PAIS_2015.get(c, 'exterior')
    if ok and c in PAIS_2015:
        for pg in paginas:
            for l in pg.get('linhas', []):
                if l[0] == 'País' and l[1] == 'exterior': l[1] = PAIS_2015[c]
    if previa: fichas[c]['sexo'] = r['sexo']   # o sexo real só na versão local: na pública ele reidentificaria as alunas
    if ok:  # categoria com o mesmo rótulo do quadro, para acender só quem é daquela barra; tarjado não entra
        SI = 'sem informação'
        dep = [{'emprego': 'trabalhou durante o curso', 'estagio': 'trabalhou durante o curso', 'ic_ou_monitoria': 'IC ou monitoria no curso'}.get(r['trabalho_durante_curso']),
               {'especializacao': 'especialização', 'mestrado': 'mestrado', 'doutorado': 'doutorado'}.get(r['pos_graduacao']),
               'concurso público' if r['concurso_publico'] == 'sim' else None,
               'na imprensa ou em palestra' if r['presenca_publica'] in ('imprensa', 'palestra_ou_evento') else None,
               'mudou de área' if r['mudou_de_area'] == 'sim' else None]
        fichas[c]['cat'] = {
            'setor': {'industria_software': 'indústria de software', 'outro_ti': 'outra área de TI', 'financeiro': 'setor financeiro',
                      'setor_publico': 'setor público', 'fora_de_ti': 'fora de TI', 'academia': 'academia'}.get(r['setor_atual'], SI),
            'cargo': {'desenvolvimento': 'desenvolvimento', 'outro': 'outro', 'dados': 'dados', 'pesquisa_docencia': 'pesquisa e docência'}.get(r['cargo_categoria'], SI),
            'pais': {'brasil': 'no Brasil', 'exterior': 'no exterior'}.get(r['pais_atual'], SI),
            'saida': r['saida'][:4], 'depois': [d for d in dep if d]}
    if previa:  # versão local do professor: resumo, linha do tempo, evidências e fontes, sem linha "não identificado"
        fichas[c]['nome'] = NOME[c]
        for lin in paginas[4]['linhas']:
            if pessoa(lin[0]): lin[0] = f"{lin[0]} · {NOME[lin[0]]}"
        for pg in paginas[1:3]:
            pg['linhas'] = [l for l in pg['linhas'] if l[1] != 'não identificado'] or [['nada identificado em fonte pública', '']]
        lv = LIVRO.get(c, {})
        quem = [{'titulo': 'Quem é', 'texto': [lv.get('resumo', 'sem resumo')]}]
        tempo = pedacos('Linha do tempo', [[t['quando'], t['oque']] for t in lv.get('linha_do_tempo', [])], 9, miudo=True)
        achados = pedacos('O que foi encontrado', [[e['frase'], e['fonte']] for e in lv.get('evidencias', [])], 5, miudo=True)
        duvida = [{'titulo': 'Dúvidas e indícios', 'texto': [lv['duvidas']]}] if lv.get('duvidas', '').strip() else []
        fontes = pedacos('Fontes consultadas', [[f['variavel'], f['url']] for f in FONTES.get(c, [])], 7, miudo=True)
        fichas[c]['paginas'] = quem + tempo + paginas[1:] + (achados if lv.get('evidencias') else []) + duvida + (fontes if FONTES.get(c) else [])

# o quadro da sala: agregados de coorte.csv; na versão pública, célula de 1 a 4 vira -1 (o jogo escreve "<5")
from collections import Counter
SETOR = ['industria_software', 'outro_ti', 'financeiro', 'setor_publico', 'fora_de_ti', 'academia']
ROT_SETOR = ['indústria de software', 'outra área de TI', 'setor financeiro', 'setor público', 'fora de TI', 'academia']
CARGO, ROT_CARGO = ['desenvolvimento', 'outro', 'dados', 'pesquisa_docencia', 'infra', 'gestao'], ['desenvolvimento', 'outro', 'dados', 'pesquisa e docência', 'infraestrutura', 'gestão']
cnt = lambda col: Counter(r[col] for r in coorte)
m = lambda n: n   # células pequenas não se escondem mais: as fichas já mostram os dados de todos
des, pais = cnt('desfecho'), cnt('pais_atual')
def lista(col, chaves, rots, outros):
    c = cnt(col)
    linhas = [[rt, c[k]] for k, rt in zip(chaves, rots) if c[k]]
    return linhas + [['sem informação', m(len(coorte) - sum(c[k] for k in chaves))]]
anos = sorted({r['saida'][:4] for r in coorte if r['saida']})
dep = [('trabalhou durante o curso', lambda r: r['trabalho_durante_curso'] in ('emprego', 'estagio')),
       ('IC ou monitoria no curso', lambda r: r['trabalho_durante_curso'] == 'ic_ou_monitoria'),
       ('especialização', lambda r: r['pos_graduacao'] == 'especializacao'), ('mestrado', lambda r: r['pos_graduacao'] == 'mestrado'),
       ('doutorado', lambda r: r['pos_graduacao'] == 'doutorado'), ('concurso público', lambda r: r['concurso_publico'] == 'sim'),
       ('na imprensa ou em palestra', lambda r: r['presenca_publica'] in ('imprensa', 'palestra_ou_evento')),
       ('mudou de área', lambda r: r['mudou_de_area'] == 'sim')]
quadro = {'ingressantes': len(coorte), 'formados': m(des['Formado']), 'evadidos': m(des['Evasão']), 'vinculados': m(des['Sem evasão']),
          'brasil': m(pais['brasil']), 'exterior': m(pais['exterior']), 'semInfo': m(len(coorte) - pais['brasil'] - pais['exterior']),
          'saidas': [[a, m(sum(r['saida'][:4] == a and r['desfecho'] == 'Formado' for r in coorte)),
                      m(sum(r['saida'][:4] == a and r['desfecho'] == 'Evasão' for r in coorte))] for a in anos],
          'setores': lista('setor_atual', SETOR, ROT_SETOR, 'outros setores'), 'cargos': lista('cargo_categoria', CARGO, ROT_CARGO, 'outros cargos'),
          'depois': [[t, m(sum(map(f, coorte)))] for t, f in dep if sum(map(f, coorte))]}
json.dump(quadro, open(os.path.join(DADOS, 'quadro-previa.json' if previa else 'quadro.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

saida = os.path.join(DADOS, 'fichas-previa.json' if previa else 'fichas.json')
from troca_codigos import troca
fichas = troca(fichas, ['A'])   # código público sorteado (A17 - 2015), o mesmo do relatório: ver ../turmas/codigos.py
json.dump(fichas, open(saida, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(os.path.basename(saida), len(fichas), 'fichas,', sum(f['aberto'] for f in fichas.values()), 'abertas')
