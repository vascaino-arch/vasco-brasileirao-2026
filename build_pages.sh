#!/usr/bin/env bash
set -euo pipefail
mkdir -p public
cp index.html ranking-cbf.json data.json extras.js match-preview.js historical-matches.json match-context.json match-context-fallback.json match-context-archive.json season-index.json manifest.webmanifest icon.svg sw.js public/
cp sao-januario-aerea.jpg public/
cp calendario-2027.svg contratos.html contratos.js contratos-2027.json contratacoes-saf.json contratacoes-saf.js public/
cp radar-viagens.html radar-viagens-historico.json public/
cp analytics-client.js analytics-config.js public/
cp -r assets public/
test -s public/assets/ranking-tabela-basica-2027/ranking-tabela-basica-2027.png
test -s public/assets/ranking-tabela-basica-2027/ranking-tabela-basica-2027.xlsx
cp -r temporadas public/
# Mirror the exact FotMob PNGs used by the dashboard into the same Pages origin.
# No credentials, no third-party proxy, no changes to season data or live scores.
python3 - <<'PY'
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re, struct, time, urllib.request
src = '\n'.join(Path(p).read_text(encoding='utf-8') for p in ('index.html','match-preview.js','extras.js'))
ids = sorted(set(re.findall(r'https://images\.fotmob\.com/image_resources/logo/teamlogo/(\d+)\.png', src)))
out = Path('public/export-assets/fotmob')
out.mkdir(parents=True, exist_ok=True)
def download(i):
    url = f'https://images.fotmob.com/image_resources/logo/teamlogo/{i}.png'
    for attempt in range(3):
        try:
            request = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0','Accept':'image/png,image/*'})
            with urllib.request.urlopen(request, timeout=12) as response:
                data = response.read(2_000_001)
            if len(data) < 33 or len(data) > 2_000_000 or data[:8] != b'\x89PNG\r\n\x1a\n' or data[12:16] != b'IHDR':
                raise ValueError('invalid PNG')
            w,h = struct.unpack('>II', data[16:24])
            if not (0 < w <= 4096 and 0 < h <= 4096):
                raise ValueError('invalid dimensions')
            (out / f'{i}.png').write_bytes(data)
            return (i, True)
        except Exception as e:
            if attempt == 2: print(f'::warning::Escudo {i}: {e}')
            else: time.sleep(attempt+1)
    return (i, False)
with ThreadPoolExecutor(max_workers=8) as pool:
    results = list(pool.map(download, ids))
ok = sum(v for _,v in results)
print(f'Escudos PNG locais: {ok}/{len(ids)}')
if ok != len(ids):
    print('::warning::Alguns escudos não foram espelhados; a exportação tentará a origem verificada.')
PY
node build_contracts.mjs public/contratos.html
test -s public/contratos.html
test -s public/radar-viagens.html
mkdir -p public/contratos
node -e 'const fs=require("fs");const html=fs.readFileSync("public/contratos.html","utf8");fs.writeFileSync("public/contratos/index.html",html.replace("<head>","<head><base href=\"/vasco-brasileirao-2026/\">"));'
touch public/.nojekyll
test -s public/contratos/index.html
cat > public/404.html <<'EOF'
<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Vascaíno 1898 — Página indisponível</title><style>body{font:16px/1.6 system-ui;background:#111317;color:#fff;padding:28px}a{color:#ff9ca6}</style></head><body><h1>Vascaíno 1898</h1><p>Este endereço está temporariamente indisponível.</p><p><a href="/vasco-brasileirao-2026/contratos/">Abrir Contratos pela rota alternativa</a></p><p><a href="/vasco-brasileirao-2026/">Voltar ao painel</a></p><script>if(location.pathname.toLowerCase().endsWith('/contratos.html')){location.replace('/vasco-brasileirao-2026/contratos/?recuperacao=1')}</script></body></html>
EOF
