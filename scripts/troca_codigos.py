"""Troca o código da varredura pelo público (A05 - 2015) em tudo o que vai para o site: chaves, campo cod e texto."""
import csv, json, os, re
F = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'turmas', 'codigos-publicos.csv')

def troca(obj, prefixos):
    """prefixos: os originais que podem aparecer (ex.: ['2011-'] ou ['A']). Sem a tabela local, não publica."""
    m = {r['original']: r['publico'] for r in csv.DictReader(open(F, encoding='utf-8'))}
    m = {o: p for o, p in m.items() if any(o.startswith(x) for x in prefixos)}
    rx = re.compile(r'(?<![\w-])(' + '|'.join(sorted(map(re.escape, m), key=len, reverse=True)) + r')(?![\w-])')
    return json.loads(rx.sub(lambda g: m[g.group(1)], json.dumps(obj, ensure_ascii=False)))
