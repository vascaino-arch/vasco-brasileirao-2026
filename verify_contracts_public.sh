#!/usr/bin/env bash
set -euo pipefail
base='https://vascaino-arch.github.io/vasco-brasileirao-2026'
curl -fLSs --retry 5 --retry-delay 3 --retry-all-errors --max-time 20 "$base/contratos.html" -o /tmp/contracts-public.html
grep -qF 'Contratos · Vascaíno 1898' /tmp/contracts-public.html
grep -qF 'id="contracts-embedded"' /tmp/contracts-public.html
grep -qF 'class="player"' /tmp/contracts-public.html
grep -qF 'id="foreigners-summary"' /tmp/contracts-public.html
grep -qF 'Retornos de empréstimo ao Vasco' /tmp/contracts-public.html
grep -qF 'Retorno de empréstimo para 2027' /tmp/contracts-public.html
grep -qF 'Benjamín Garré' /tmp/contracts-public.html
grep -qF 'Sforza' /tmp/contracts-public.html
foreign_count=$(node -e 'const d=require("./public/contratos-2027.json"); console.log(d.rows.filter(r=>r.nationalityCode && r.nationalityCode!=="BR" && r.end>"2026-12-31" && !r.exitAfter2026).length)')
grep -qF "<strong>${foreign_count}</strong>" /tmp/contracts-public.html
grep -qF 'Estrangeiros com vínculo para 2027' /tmp/contracts-public.html
grep -qF '<details class="panel sources-panel">' /tmp/contracts-public.html
grep -qF 'class="sources-toggle"' /tmp/contracts-public.html
grep -qF '.foreigner-card .foreigner-contract-end' /tmp/contracts-public.html
grep -qF '.foreigner-card .foreigner-contract-end{float:none;display:inline-block;margin:0;color:#ffd17a;font-weight:700}' /tmp/contracts-public.html
grep -qF '.foreigner-return{color:#68d391;font-weight:700}' /tmp/contracts-public.html
grep -qF '.foreigner-stat--returns strong{color:#68d391}' /tmp/contracts-public.html
grep -qF 'foreigner-stat--returns' /tmp/contracts-public.html
grep -qF 'foreigner-stat--limit' /tmp/contracts-public.html
grep -qF 'foreigner-stat--over' /tmp/contracts-public.html
grep -qF 'class="foreigner-year" data-year="2027"' /tmp/contracts-public.html
grep -qF 'class="contract-end foreigner-contract-end"' /tmp/contracts-public.html
grep -qF 'D.N.: 11/07/2000' /tmp/contracts-public.html
grep -qF 'Venc.: 31/12/2027' /tmp/contracts-public.html
grep -qF 'Juan Sforza' /tmp/contracts-public.html
grep -qF 'Loide Augusto' /tmp/contracts-public.html
grep -qF 'Saídas confirmadas ao fim de 2026' /tmp/contracts-public.html
curl -fLSs --retry 3 --max-time 20 "$base/contratos.js" -o /tmp/contracts-public.js
node --check /tmp/contracts-public.js
curl -fLSs --retry 3 --max-time 20 "$base/contratos-2027.json" -o /tmp/contracts-public.json
node -e 'const d=require("/tmp/contracts-public.json"); if(!Array.isArray(d.rows)||!d.rows.length)process.exit(1); console.log("Contratos públicos:",d.rows.length)'
for route in 'contratos.html' 'contratos/'; do
  for mode in normal fresh; do
    url="$base/$route"
    if [ "$mode" = fresh ]; then url="$url?verificacao=$GITHUB_SHA"; fi
    curl -fLSs --retry 5 --retry-delay 3 --retry-all-errors --max-time 20 -H 'Cache-Control: no-cache' "$url" -o /tmp/contracts-route.html
    grep -qF 'id="contracts-embedded"' /tmp/contracts-route.html
    grep -qF 'class="player"' /tmp/contracts-route.html
    echo "HTTP e conteúdo válidos: $url"
  done
done
echo "Página pública e rota alternativa de Contratos acessíveis."

# A página do Pages pode responder com HTML antigo, ainda estruturalmente válido.
# Confira também a base exata do commit implantado (JSON público e JSON embutido).
verified=0
for attempt in 1 2 3 4 5; do
  nonce="${GITHUB_SHA:-local}-${attempt}"
  if curl -fLSs --max-time 20 -H 'Cache-Control: no-cache' "$base/contratos-2027.json?verificacao=$nonce" -o /tmp/contracts-current.json &&
     curl -fLSs --max-time 20 -H 'Cache-Control: no-cache' "$base/contratos.html?verificacao=$nonce" -o /tmp/contracts-current.html &&
     node - <<'NODE'
const fs = require('node:fs');
const assert = require('node:assert/strict');
const expected = JSON.parse(fs.readFileSync('public/contratos-2027.json', 'utf8'));
const actual = JSON.parse(fs.readFileSync('/tmp/contracts-current.json', 'utf8'));
const html = fs.readFileSync('/tmp/contracts-current.html', 'utf8');
const embedded = html.match(/<script id="contracts-embedded" type="application\/json">([\s\S]*?)<\/script>/);
assert.ok(embedded, 'JSON de contratos ausente no HTML público');
assert.deepEqual(actual, expected, 'JSON público não coincide com a versão implantada');
assert.deepEqual(JSON.parse(embedded[1]), expected, 'HTML público não coincide com a versão implantada');
console.log('Base pública e HTML embutido conferidos integralmente:', expected.rows.length, 'registros');
NODE
  then
    verified=1
    break
  fi
  sleep 3
done
test "$verified" = 1
