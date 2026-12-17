"""Baixa os PDFs públicos do Google Drive listados em ../eng-comp/<ano>/base.csv
e extrai o texto com pdftotext para ../eng-comp/pdfs/<drive_id>.txt.

Não sobrescreve arquivos já baixados/extraídos (retomável).
Rodar: python3 scripts/engcomp_baixar_pdfs.py
"""
import concurrent.futures, csv, glob, json, os, subprocess, time, urllib.request, urllib.error

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, '..', 'eng-comp')
PDF_DIR = os.path.join(OUT, 'pdfs')
os.makedirs(PDF_DIR, exist_ok=True)

def coleta_ids():
    itens = {}
    for p in sorted(glob.glob(os.path.join(OUT, '20*', 'base.csv'))):
        with open(p, encoding='utf-8') as f:
            for r in csv.DictReader(f):
                for tipo in ('linkedin', 'lattes', 'resumo', 'crea'):
                    did = r.get(f'id_{tipo}', '').strip()
                    if did and did not in itens:
                        itens[did] = {'id': did, 'tipo': tipo, 'url': r.get(f'url_{tipo}', '')}
    return list(itens.values())

def baixar_um(item):
    did = item['id']
    pdf_path = os.path.join(PDF_DIR, f'{did}.pdf')
    txt_path = os.path.join(PDF_DIR, f'{did}.txt')
    if os.path.exists(txt_path) and os.path.getsize(txt_path) > 30:
        return did, 'cached', os.path.getsize(txt_path)

    url = f'https://drive.google.com/uc?export=download&id={did}'
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    for tent in range(3):
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                data = resp.read()
                ctype = resp.headers.get('Content-Type', '')
            if data[:4] != b'%PDF':
                # Drive às vezes retorna HTML (privado, login ou aviso de confirmação)
                if b'ServiceLogin' in data or b'accounts.google.com' in data or b'Access denied' in data:
                    return did, 'privado', 0
                return did, f'nao_pdf:{ctype[:30]}', len(data)
            with open(pdf_path, 'wb') as f:
                f.write(data)
            res = subprocess.run(['pdftotext', '-layout', pdf_path, txt_path], capture_output=True, text=True, timeout=20)
            if res.returncode != 0:
                return did, 'erro_pdftotext', 0
            sz = os.path.getsize(txt_path) if os.path.exists(txt_path) else 0
            return did, 'ok' if sz > 30 else 'vazio', sz
        except urllib.error.HTTPError as e:
            if e.code in (401, 403, 404):
                return did, f'http_{e.code}', 0
            time.sleep(1.5 * (tent + 1))
        except Exception as e:
            if tent == 2:
                return did, f'erro:{type(e).__name__}', 0
            time.sleep(1.5 * (tent + 1))
    return did, 'falha', 0

def main():
    itens = coleta_ids()
    print(f'Total de Drive IDs únicos: {len(itens)}')
    status = {}
    t0 = time.time()
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(baixar_um, it): it for it in itens}
        done = 0
        for fut in concurrent.futures.as_completed(futs):
            did, st, sz = fut.result()
            status[did] = {'status': st, 'bytes_txt': sz}
            done += 1
            if done % 50 == 0 or done == len(itens):
                print(f'  {done}/{len(itens)} ({time.time()-t0:.1f}s)')
    from collections import Counter
    cnt = Counter(v['status'] for v in status.values())
    with open(os.path.join(PDF_DIR, 'status.json'), 'w', encoding='utf-8') as f:
        json.dump(status, f, ensure_ascii=False, indent=2)
    print('Resumo:', dict(cnt))

if __name__ == '__main__':
    main()
