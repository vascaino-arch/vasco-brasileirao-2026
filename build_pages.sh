#!/usr/bin/env bash
set -euo pipefail
mkdir -p public
cp index.html ranking-cbf.json data.json extras.js match-preview.js historical-matches.json match-context.json match-context-fallback.json match-context-archive.json season-index.json manifest.webmanifest icon.svg sw.js public/
cp sao-januario-aerea.jpg public/
cp calendario-2027.svg contratos.html contratos.js contratos-2027.json public/
cp -r temporadas public/
node build_contracts.mjs public/contratos.html
test -s public/contratos.html
mkdir -p public/contratos
node -e 'const fs=require("fs");const html=fs.readFileSync("public/contratos.html","utf8");fs.writeFileSync("public/contratos/index.html",html.replace("<head>","<head><base href=\"/vasco-brasileirao-2026/\">"));'
touch public/.nojekyll
test -s public/contratos/index.html
cat > public/404.html <<'EOF'
<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Vascaíno 1898 — Página indisponível</title><style>body{font:16px/1.6 system-ui;background:#111317;color:#fff;padding:28px}a{color:#ff9ca6}</style></head><body><h1>Vascaíno 1898</h1><p>Este endereço está temporariamente indisponível.</p><p><a href="/vasco-brasileirao-2026/contratos/">Abrir Contratos pela rota alternativa</a></p><p><a href="/vasco-brasileirao-2026/">Voltar ao painel</a></p><script>if(location.pathname.toLowerCase().endsWith('/contratos.html')){location.replace('/vasco-brasileirao-2026/contratos/?recuperacao=1')}</script></body></html>
EOF
