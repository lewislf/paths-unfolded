"""Busca dados públicos via `agent-reach web search` (backend Exa) para os alunos
de Engenharia de Computação sem PDF válido baixado (ou todos, com --todos).

Salva cache incremental por nome normalizado em ../eng-comp/web_cache/<sha1>.json
(retomável e deduplicado entre reingressos).
Rodar: python3 scripts/engcomp_buscar_exa.py [--workers 6] [--todos] [--anos 2005,2006]
"""
import argparse, concurrent.futures, csv, glob, hashlib, json, os, re, subprocess, threading, time, unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, '..', 'eng-comp')
CACHE_DIR = os.path.join(OUT, 'web_cache')
PDF_STATUS = os.path.join(OUT, 'pdfs', 'status.json')
os.makedirs(CACHE_DIR, exist_ok=True)

STOP = threading.Event()
LOCK = threading.Lock()
STATS = {'ok': 0, 'cached': 0, 'queries': 0, 'hits': 0, 'erros': 0, 'rate_limited': 0}

def norm(s):
    return re.sub(r'\s+', ' ', unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().upper()).strip()

def chave_nome(nome_norm):
    return hashlib.sha1(nome_norm.encode('utf-8')).hexdigest()[:16]

def tem_pdf_ok(row, pdf_st):
    for tipo in ('linkedin', 'lattes', 'resumo', 'crea'):
        did = row.get(f'id_{tipo}', '').strip()
        if did and pdf_st.get(did, {}).get('status') in ('ok', 'cached'):
            return True
    return False

def run_search(query, limit=5):
    if STOP.is_set():
        return None, 'stopped'
    for tent in range(3):
        try:
            proc = subprocess.run(
                ['agent-reach', 'web', 'search', query, '--limit', str(limit)],
                capture_output=True, text=True, timeout=30
            )
            with LOCK:
                STATS['queries'] += 1
            if proc.returncode != 0 and not proc.stdout.strip():
                time.sleep(1.5 * (tent + 1))
                continue
            data = json.loads(proc.stdout)
            if data.get('ok'):
                items = []
                for it in data.get('items') or []:
                    txt = (it.get('text') or '').strip()
                    if len(txt) > 2600:
                        txt = txt[:2600] + '…'
                    items.append({
                        'title': (it.get('title') or '')[:200],
                        'url': (it.get('url') or '')[:300],
                        'text': txt,
                    })
                return items, 'ok'
            err = data.get('error') or {}
            code = err.get('code', 'ERR')
            if code == 'RATE_LIMITED':
                with LOCK:
                    STATS['rate_limited'] += 1
                STOP.set()
                return None, 'rate_limited'
            if code == 'PLATFORM_BLOCKED':
                STOP.set()
                return None, 'blocked'
            if code in ('TIMEOUT', 'BUSY'):
                time.sleep(2 * (tent + 1))
                continue
            return [], code
        except Exception as e:
            if tent == 2:
                return [], f'exc:{type(e).__name__}'
            time.sleep(1.5 * (tent + 1))
    return [], 'timeout'

def relevancia(item, tokens_nome):
    blob = norm(f"{item['title']} {item['url']} {item['text'][:1200]}")
    if not tokens_nome:
        return 0
    # exige primeiro nome e último sobrenome (ou >=2 tokens relevantes)
    if tokens_nome[0] not in blob or tokens_nome[-1] not in blob:
        return 0
    score = 1
    if any(k in blob for k in ('UFES', 'UNIVERSIDADE FEDERAL DO ESPIRITO SANTO', 'ENGENHARIA DE COMPUTACAO', 'ENGENHARIA DA COMPUTACAO', 'VITORIA', 'ESPIRITO SANTO', 'VILA VELHA', 'SERRA', 'CARIACICA')):
        score += 2
    if any(d in blob for d in ('LINKEDIN.COM', 'ESCAVADOR.COM', 'LATTES.CNPQ', 'GITHUB.COM', 'ORCID.ORG', 'UFES.BR')):
        score += 1
    return score

def buscar_pessoa(p):
    if STOP.is_set():
        return
    h = chave_nome(p['nome_norm'])
    cpath = os.path.join(CACHE_DIR, f'{h}.json')
    if os.path.exists(cpath) and os.path.getsize(cpath) > 20:
        with LOCK:
            STATS['cached'] += 1
        return

    nome = p['nome']
    tokens = [t for t in p['nome_norm'].split() if len(t) > 2]
    vistos = set()
    itens = []
    queries_usadas = []

    def add_q(q, lim):
        queries_usadas.append(q)
        res, st = run_search(q, lim)
        if res is None:
            return st
        for it in res:
            u = it['url']
            if u and u not in vistos:
                vistos.add(u)
                it['score'] = relevancia(it, tokens)
                itens.append(it)
        return st

    # Q1: nome + UFES
    st = add_q(f'"{nome}" UFES', 5)
    if st == 'stopped' or st == 'blocked':
        return
    fortes = sum(1 for it in itens if it['score'] >= 3)

    # Q2: se poucos fortes, tenta curso / ES
    if fortes < 2 and not STOP.is_set():
        add_q(f'"{nome}" "Engenharia de Computação" OR "Engenharia da Computação" OR "Espírito Santo"', 5)
        fortes = sum(1 for it in itens if it['score'] >= 3)

    # Q3: se ainda 0 fortes, tenta plataformas profissionais/acadêmicas
    if fortes == 0 and not STOP.is_set():
        add_q(f'"{nome}" site:linkedin.com/in OR site:escavador.com OR site:lattes.cnpq.br', 4)

    itens.sort(key=lambda x: (-x['score'], -len(x['text'])))
    payload = {
        'nome_norm': p['nome_norm'],
        'codigos': p['codigos'],
        'queries': queries_usadas,
        'itens': itens[:10],
    }
    tmp = cpath + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False)
    os.replace(tmp, cpath)

    with LOCK:
        STATS['ok'] += 1
        if any(it['score'] >= 3 for it in itens):
            STATS['hits'] += 1

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--workers', type=int, default=6)
    ap.add_argument('--todos', action='store_true')
    ap.add_argument('--anos', default='')
    args = ap.parse_args()

    filtro_anos = set(a.strip() for a in args.anos.split(',') if a.strip())
    pdf_st = json.load(open(PDF_STATUS, encoding='utf-8')) if os.path.exists(PDF_STATUS) else {}

    pessoas = {}
    for p in sorted(glob.glob(os.path.join(OUT, '20*', 'base.csv'))):
        ano = os.path.basename(os.path.dirname(p))
        if filtro_anos and ano not in filtro_anos:
            continue
        with open(p, encoding='utf-8') as f:
            for r in csv.DictReader(f):
                if not args.todos and tem_pdf_ok(r, pdf_st):
                    continue
                nn = r['nome_norm']
                if nn not in pessoas:
                    pessoas[nn] = {'nome': r['nome'], 'nome_norm': nn, 'codigos': [], 'min_ano': ano}
                pessoas[nn]['codigos'].append(r['codigo'])
                if ano < pessoas[nn]['min_ano']:
                    pessoas[nn]['min_ano'] = ano

    # prioriza turmas mais antigas (2005 -> 2026)
    lista = sorted(pessoas.values(), key=lambda x: (x['min_ano'], x['nome_norm']))
    total = len(lista)
    print(f'Fila de busca Exa: {total} pessoas únicas (workers={args.workers})')

    t0 = time.time()
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = [ex.submit(buscar_pessoa, p) for p in lista]
        done = 0
        for fut in concurrent.futures.as_completed(futs):
            try:
                fut.result()
            except Exception as e:
                with LOCK:
                    STATS['erros'] += 1
            done += 1
            if done % 25 == 0 or done == total:
                dt = time.time() - t0
                print(f'  {done}/{total} | ok={STATS["ok"]} cached={STATS["cached"]} hits_fortes={STATS["hits"]} q={STATS["queries"]} rl={STATS["rate_limited"]} ({dt:.0f}s)', flush=True)

    print('Concluído:', STATS, 'stopped=' + str(STOP.is_set()))

if __name__ == '__main__':
    main()
