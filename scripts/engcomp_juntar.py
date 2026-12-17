"""Junta os resultados individuais de PDF (../eng-comp/res_por_codigo/<codigo>.json)
e de busca web (../eng-comp/res_web/<sha1>.json) em ../eng-comp/<ano>/resultado.json.

Prioridade: PDF do Drive (quando situacao != 'nao') > busca web > nao.
Rodar: python3 scripts/engcomp_juntar.py
"""
import csv, glob, hashlib, json, os

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, '..', 'eng-comp')
PDF_RES = os.path.join(OUT, 'res_por_codigo')
WEB_RES = os.path.join(OUT, 'res_web')

def chave(nn):
    return hashlib.sha1(nn.encode('utf-8')).hexdigest()[:16]

def main():
    tot, com_pdf, com_web, sem = 0, 0, 0, 0
    for p in sorted(glob.glob(os.path.join(OUT, '20*', 'base.csv'))):
        ano = os.path.basename(os.path.dirname(p))
        lista = []
        for r in csv.DictReader(open(p, encoding='utf-8')):
            c = r['codigo']
            h = chave(r['nome_norm'])
            fp = os.path.join(PDF_RES, f'{c}.json')
            fw = os.path.join(WEB_RES, f'{h}.json')
            pdf_obj = json.load(open(fp, encoding='utf-8')) if os.path.exists(fp) else None
            web_obj = json.load(open(fw, encoding='utf-8')) if os.path.exists(fw) else None

            escolhido = None
            if pdf_obj and pdf_obj.get('situacao') in ('sim', 'parcial'):
                escolhido = dict(pdf_obj)
                com_pdf += 1
            elif web_obj and web_obj.get('situacao') in ('sim', 'parcial'):
                escolhido = dict(web_obj)
                com_web += 1
            elif pdf_obj:
                escolhido = dict(pdf_obj)
                sem += 1
            elif web_obj:
                escolhido = dict(web_obj)
                sem += 1
            else:
                escolhido = {
                    'codigo': c, 'situacao': 'nao', 'confianca': 'B', 'ti': '', 'setor': '',
                    'onde': '', 'pais': '', 'pos': False, 'outra_graduacao': False,
                    'texto_desidentificado': '', 'linha_do_tempo': [], 'fonte': 'nenhuma',
                }
                sem += 1
            escolhido['codigo'] = c
            escolhido['desfecho_ufes'] = r['desfecho_ufes']
            lista.append(escolhido)
            tot += 1
        with open(os.path.join(OUT, ano, 'resultado.json'), 'w', encoding='utf-8') as f:
            json.dump(lista, f, ensure_ascii=False, indent=1)
    print(f'Total={tot} | localizados_pdf={com_pdf} | localizados_web={com_web} | nao_encontrados={sem}')

if __name__ == '__main__':
    main()
