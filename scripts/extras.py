"""Medalha de olimpíada e país, para as fichas (gerar-turmas.py e gerar-fichas.py).
A medalha vem de ../turmas/olimpiadas/medalhas.tsv (cruza.py, fora do git); o país sai do texto da varredura."""
import csv, os, re
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NOME = {'ouro': 'medalha de ouro', 'prata': 'medalha de prata', 'bronze': 'medalha de bronze', 'honra': 'menção honrosa'}

def medalhas():
    f = os.path.join(RAIZ, '..', 'turmas', 'olimpiadas', 'medalhas.tsv')
    if not os.path.exists(f): return {}
    return {r['codigo']: {'cor': r['cor'], 'olimpiada': r['olimpiada']}   # sem o ano: o jogo não mostra
            for r in csv.DictReader(open(f, encoding='utf-8'), delimiter='\t', quoting=csv.QUOTE_NONE)}

def linha(m):   # ['Olimpíada', 'medalha de ouro na OBMEP 2006']
    return ['Olimpíada na escola', f"{NOME[m['cor']]} na {m['olimpiada']}" if m else 'nenhuma encontrada']

def frase(m):
    return f"Na escola, ganhou {NOME[m['cor']]} na {m['olimpiada']}." if m else ''

PAISES = [(r'EUA|Estados Unidos|Illinois', 'Estados Unidos'), (r'Pol[ôo]nia', 'Polônia'), (r'Reino Unido|Londres', 'Reino Unido'),
          (r'It[áa]lia', 'Itália'), (r'Holanda|Pa[íi]ses Baixos|Arnhem|Amersfoort', 'Países Baixos'), (r'Buenos Aires|Argentina', 'Argentina'),
          (r'Alemanha|Frankfurt|Berlim', 'Alemanha'), (r'Praga|Tch[ée]quia', 'Tchéquia'), (r'Irlanda', 'Irlanda'),
          (r'Canad[áa]|Montreal|Toronto', 'Canadá'), (r'Fran[çc]a|Paris', 'França'), (r'Portugal|Lisboa', 'Portugal')]
def pais(texto):   # '' quando o texto só diz o continente: aí o jogo mostra o globo
    return next((p for k, p in PAISES if re.search(k, texto)), '')
