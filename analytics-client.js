(() => {
  const config = window.vascainoAnalytics;
  if (!config?.endpoint || !window.isSecureContext) return;
  // Abertura anônima: conta o carregamento da página sem identificador, cookie ou localização.
  if (!navigator.webdriver) {
    fetch(new URL("/hit", config.endpoint), {
      method: "POST",
      body: "1",
      credentials: "omit",
      cache: "no-store",
      keepalive: true,
    }).catch(() => {});
  }
  const settings = "vascaino-metricas-v1";
  const browserKey = settings + "-navegador";
  const sessionKey = settings + "-sessao";
  const consentDuration = 30 * 86400000;
  const sessionDuration = 30 * 60000;
  try {
    localStorage.getItem(settings);
  } catch {
    return;
  }

  const box = document.createElement("section");
  box.setAttribute("aria-label", "Privacidade da medição de audiência");
  box.style.cssText = "max-width:75rem;margin:1rem auto;padding:1rem;color:#eee;background:#181a1e";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.textContent = "Privacidade e estatísticas";
  const details = document.createElement("div");
  const notice = document.createElement("p");
  notice.textContent = "Sem aceite, o portal conta apenas a abertura da página, sem identificador, cookie ou localização. Com seu aceite, o Vascaíno 1898 usa um identificador aleatório neste navegador para medir acessos, sessões e presença. " +
    (config.approximateLocation ? "O Cloudflare estima a cidade e o estado pela conexão. O painel guarda apenas o prefixo do IP e a localização aproximada. " : "") +
    "Os registros de audiência são mantidos por até 30 dias, além da rotina horária de limpeza. No plano gratuito, cópias de recuperação do Cloudflare podem conservar esses registros por mais sete dias. O total agrupado é mantido. " +
    "Alertas opcionais por Telegram informam apenas o horário de início da sessão. Você pode retirar o aceite aqui.";
  if (config.contact) {
    notice.textContent += " Para exercer seus direitos sobre esses dados, fale com a administração do Vascaíno 1898 em " + config.contact + ".";
  }
  const accept = document.createElement("button");
  accept.type = "button";
  accept.textContent = "Aceitar medição";
  const reject = document.createElement("button");
  reject.type = "button";
  reject.textContent = "Recusar medição";
  details.append(notice, accept, " ", reject);
  box.append(toggle, details);
  document.body.append(box);

  const hasConsent = () => Number(localStorage.getItem(settings)) > Date.now();
  details.hidden = localStorage.getItem(settings) === "recusado" || hasConsent();
  toggle.onclick = () => { details.hidden = !details.hidden; };
  let visitId;
  async function ping() {
    if (!hasConsent() || document.visibilityState !== "visible") return;
    try {
      const browser = localStorage.getItem(browserKey) || crypto.randomUUID();
      localStorage.setItem(browserKey, browser);
      const now = Date.now();
      let session = JSON.parse(localStorage.getItem(sessionKey) || "null");
      if (!session || now - session.at >= sessionDuration) {
        session = { id: crypto.randomUUID() };
      }
      session.at = now;
      localStorage.setItem(sessionKey, JSON.stringify(session));
      visitId ||= crypto.randomUUID();
      await fetch(new URL("/event", config.endpoint), {
        method: "POST",
        body: JSON.stringify({ browser, session: session.id, visit: visitId, geo: config.approximateLocation === true }),
        credentials: "omit",
        cache: "no-store",
      });
    } catch {
      // As estatísticas são independentes do funcionamento do portal.
    }
  }
  accept.onclick = () => {
    localStorage.setItem(settings, String(Date.now() + consentDuration));
    details.hidden = true;
    void ping();
  };
  reject.onclick = () => {
    localStorage.setItem(settings, "recusado");
    localStorage.removeItem(browserKey);
    localStorage.removeItem(sessionKey);
    visitId = undefined;
    details.hidden = true;
  };
  window.addEventListener("storage", event => {
    if (event.key === settings && !hasConsent()) visitId = undefined;
  });
  document.addEventListener("visibilitychange", ping);
  window.setInterval(ping, 60000);
  void ping();
})();
