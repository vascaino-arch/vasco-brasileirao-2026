export function adminPage(headers) {
  const nonce = crypto.randomUUID();
  return new Response(`<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Audiência · Vascaíno 1898</title>
<style nonce="${nonce}">
  [hidden]{display:none!important}*{box-sizing:border-box}body{font:16px/1.55 system-ui;margin:0;background:#131418;color:#f5f3ef}
  main{max-width:980px;margin:auto;padding:2rem 1rem}h1{border-left:5px solid #ef5867;padding-left:1rem}
  form,dl{display:flex;gap:.75rem;flex-wrap:wrap;align-items:end}
  label{display:grid;gap:.25rem}input,button{font:inherit;padding:.5rem;border-radius:.25rem;border:1px solid #81828b}
  button{background:#f5f3ef;color:#17181b;cursor:pointer}
  dl div{background:#25262a;padding:1rem;flex:1;min-width:12rem}dd{margin:0;font-size:2rem}
  .table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;text-align:left}
  td,th{border-bottom:1px solid #65656b;padding:.55rem}
</style>
</head>
<body><main>
<h1>Audiência do Vascaíno 1898</h1>
<form id="login">
<label>Chave administrativa <input id="key" type="password" required minlength="32" maxlength="500" autocomplete="off"></label>
<button>Entrar</button>
</form>
<p id="status" role="status"></p>
<section id="dashboard" hidden aria-label="Métricas de audiência">
<button id="logout" type="button">Sair</button>
<dl>
<div><dt>Aberturas hoje</dt><dd id="opensToday"></dd></div>
<div><dt>Aberturas em 30 dias</dt><dd id="opens30"></dd></div>
<div><dt>Aberturas no total</dt><dd id="opensTotal"></dd></div>
<div><dt>Aberturas com aceite</dt><dd id="views"></dd></div>
<div><dt>Navegadores estimados em 30 dias</dt><dd id="unique"></dd></div>
<div><dt>Navegadores ativos nos últimos 2 min</dt><dd id="active"></dd></div>
</dl>
<p>As aberturas de hoje, de 30 dias e do total contam todo carregamento de página, sem identificar ninguém (dia de Brasília). Os demais números incluem só quem aceitou a medição. Um mesmo dispositivo pode aparecer em mais de um navegador.</p>
<p id="alerts"></p>
<h2>Sessões recentes</h2>
<div class="table-wrap"><table>
<thead><tr><th scope="col">Início (Brasília)</th><th scope="col">Cidade aproximada</th><th scope="col">UF/região</th><th scope="col">IP mascarado</th></tr></thead>
<tbody id="recent"></tbody></table></div>
</section>
</main>
<script nonce="${nonce}">
const el = id => document.getElementById(id);
const time = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" });
let token = "";
let pending;
function signOut() {
  token = "";
  pending?.abort();
  pending = undefined;
  el("login").hidden = false;
  el("dashboard").hidden = true;
  el("recent").replaceChildren();
  for (const id of ["opensToday", "opens30", "opensTotal", "views", "unique", "active", "alerts", "status"]) el(id).textContent = "";
}
async function refresh() {
  if (!token || pending || document.hidden) return;
  const controller = new AbortController();
  pending = controller;
  try {
    const result = await fetch("/admin/data", {
      headers: { Authorization: "Bearer " + token },
      signal: controller.signal,
    });
    if (result.status === 401) {
      signOut();
      el("status").textContent = "Chave inválida ou acesso desativado.";
      return;
    }
    if (!result.ok) throw Error();
    const data = await result.json();
    if (controller.signal.aborted) return;
    for (const id of ["opensToday", "opens30", "opensTotal", "views", "unique", "active"]) el(id).textContent = data[id].toLocaleString("pt-BR");
    el("alerts").textContent = (data.alertsEnabled ? "Alertas Telegram ativados" : "Alertas Telegram desativados") +
      " · Falhas de envio registradas: " + data.alertFailures.toLocaleString("pt-BR");
    el("recent").replaceChildren(...data.recent.map(session => {
      const row = document.createElement("tr");
      for (const value of [time.format(session.started), session.city, session.region, session.network]) {
        row.insertCell().textContent = value || "—";
      }
      return row;
    }));
    el("status").textContent = "Atualizado às " + time.format(Date.now());
    el("login").hidden = true;
    el("dashboard").hidden = false;
  } catch {
    if (!controller.signal.aborted) el("status").textContent = "Consulta indisponível. Nova tentativa em até 30 segundos.";
  } finally {
    if (pending === controller) pending = undefined;
  }
}
el("login").onsubmit = event => {
  event.preventDefault();
  signOut();
  token = el("key").value.trim();
  el("key").value = "";
  void refresh();
};
el("logout").onclick = signOut;
window.addEventListener("pagehide", signOut);
document.addEventListener("visibilitychange", refresh);
setInterval(refresh, 30000);
</script>
</body></html>`, {
    headers: {
      ...headers,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });
}
