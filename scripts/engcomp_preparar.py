"""Prepara a base local (fora do git) de Engenharia de Computação a partir do CSV de ingressantes.

Gera em ../eng-comp/:
  - <ano>/base.csv              (dados cadastrais + links dos PDFs)
  - codigos-publicos.csv        (mapeamento embaralhado EC-<ano>-<nn> -> A<kk> - <ano>)
  - resumo_preparo.json         (contagens sem nomes)

Os arquivos em ../eng-comp/ contêm nomes civis e NÃO devem entrar no repositório.
Rodar: python3 scripts/engcomp_preparar.py
"""
import csv, glob, json, os, random, re, unicodedata
from collections import defaultdict

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, '..', 'eng-comp')
CURSO = 'Engenharia de Computação – CT'

def acha_csv():
    cands = sorted(glob.glob(os.path.join(RAIZ, 'IngressantesPorCurso_*.csv')))
    if not cands:
        raise FileNotFoundError('CSV IngressantesPorCurso_*.csv não encontrado na raiz do repo.')
    return cands[0]

def norm_nome(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'\s+', ' ', s).strip()

def fmt_periodo(ano, per):
    ano = (ano or '').strip()
    per = (per or '').strip()
    if not ano:
        return ''
    if '1º' in per or per == '1':
        return f'{ano}/1'
    if '2º' in per or per == '2':
        return f'{ano}/2'
    if 'Verão' in per:
        return f'{ano}/V'
    return ano

def extrai_drive_id(url):
    url = (url or '').strip()
    if not url.startswith('http'):
        return ''
    m = re.search(r'/file/d/([a-zA-Z0-9_-]+)', url)
    if m:
        return m.group(1)
    m = re.search(r'[?&]id=([a-zA-Z0-9_-]+)', url)
    return m.group(1) if m else ''

def main():
    csv_path = acha_csv()
    os.makedirs(OUT, exist_ok=True)
    por_ano = defaultdict(list)
    with open(csv_path, encoding='utf-8-sig', newline='') as f:
        r = csv.DictReader(f)
        cols = r.fieldnames
        c_li, c_la, c_re, c_cr = cols[12], cols[13], cols[14], cols[15]
        for row in r:
            if row['NOME_CURSO'].strip() != CURSO:
                continue
            ano = row['ANO_INGRESSO'].strip()
            ano_ev = row['ANO_EVASAO'].strip()
            anomalia = ''
            if ano_ev and ano_ev.isdigit() and ano.isdigit() and int(ano_ev) < int(ano):
                anomalia = f'ano_evasao_invalido:{ano_ev}'
                ano_ev_limpo = ''
            else:
                ano_ev_limpo = ano_ev
            por_ano[ano].append({
                'nome': re.sub(r'\s+', ' ', row['NOME_CIVIL'].strip()),
                'nome_norm': norm_nome(row['NOME_CIVIL']),
                'sexo': row['SEXO'].strip(),
                'ingresso': fmt_periodo(ano, row['PERIODO_INGRESSO']),
                'forma_ingresso': row['FORMA_INGRESSO'].strip(),
                'saida': fmt_periodo(ano_ev_limpo, row['PERIODO_EVASAO']),
                'desfecho_ufes': row['FORMA_EVASAO'].strip(),
                'pesquisado': 'S' if row['PESQUISADO'].strip().upper() == 'S' else 'N',
                'url_linkedin': row[c_li].strip() if row[c_li].strip().startswith('http') else '',
                'url_lattes': row[c_la].strip() if row[c_la].strip().startswith('http') else '',
                'url_resumo': row[c_re].strip() if row[c_re].strip().startswith('http') else '',
                'url_crea': row[c_cr].strip() if row[c_cr].strip().startswith('http') else '',
                'id_linkedin': extrai_drive_id(row[c_li]),
                'id_lattes': extrai_drive_id(row[c_la]),
                'id_resumo': extrai_drive_id(row[c_re]),
                'id_crea': extrai_drive_id(row[c_cr]),
                'anomalia': anomalia,
            })

    cod_path = os.path.join(OUT, 'codigos-publicos.csv')
    rng = random.Random(20261217)
    codigos = []
    resumo = {'total': 0, 'anos': {}, 'pdfs_linkedin': 0, 'pdfs_lattes': 0, 'pdfs_resumo': 0, 'pdfs_crea': 0, 'pesquisados': 0, 'anomalias': 0}

    # preserva codigos-publicos.csv se já existir
    existentes = {}
    if os.path.exists(cod_path):
        with open(cod_path, encoding='utf-8') as f:
            existentes = {r['original']: r['publico'] for r in csv.DictReader(f)}

    for ano in sorted(por_ano):
        linhas = por_ano[ano]
        d = os.path.join(OUT, ano)
        os.makedirs(d, exist_ok=True)
        nums = list(range(1, len(linhas) + 1))
        rng.shuffle(nums)
        fieldnames = ['codigo', 'nome', 'nome_norm', 'sexo', 'ingresso', 'forma_ingresso',
                      'saida', 'desfecho_ufes', 'pesquisado', 'url_linkedin', 'url_lattes',
                      'url_resumo', 'url_crea', 'id_linkedin', 'id_lattes', 'id_resumo',
                      'id_crea', 'anomalia']
        with open(os.path.join(d, 'base.csv'), 'w', encoding='utf-8', newline='') as f:
            w = csv.DictWriter(f, fieldnames=fieldnames)
            w.writeheader()
            for i, item in enumerate(linhas, 1):
                orig = f'EC-{ano}-{i:02d}'
                pub = existentes.get(orig) or f'A{nums[i - 1]:02d} - {ano}'
                codigos.append({'original': orig, 'publico': pub})
                w.writerow({'codigo': orig, **item})
                resumo['total'] += 1
                resumo['pesquisados'] += item['pesquisado'] == 'S'
                resumo['pdfs_linkedin'] += bool(item['id_linkedin'])
                resumo['pdfs_lattes'] += bool(item['id_lattes'])
                resumo['pdfs_resumo'] += bool(item['id_resumo'])
                resumo['pdfs_crea'] += bool(item['id_crea'])
                resumo['anomalias'] += bool(item['anomalia'])
        resumo['anos'][ano] = {
            'n': len(linhas),
            'pesquisados': sum(x['pesquisado'] == 'S' for x in linhas),
            'pendentes': sum(x['pesquisado'] != 'S' for x in linhas),
        }

    with open(cod_path, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=['original', 'publico'])
        w.writeheader()
        w.writerows(codigos)

    with open(os.path.join(OUT, 'resumo_preparo.json'), 'w', encoding='utf-8') as f:
        json.dump(resumo, f, ensure_ascii=False, indent=2)

    print(json.dumps({k: v for k, v in resumo.items() if k != 'anos'}, ensure_ascii=False, indent=2))
    print(f'Geradas {len(resumo["anos"])} turmas em {OUT}')

if __name__ == '__main__':
    main()
