# Audiência e presença do Vascaíno 1898

O GitHub Pages serve o portal e o Cloudflare Worker vascaino1898-live cuida dos placares. A audiência usa um Worker próprio e um banco D1. A coleta só inicia após configurar o portal e o visitante aceitar a medição.

## Ativação

1. Na conta Cloudflare do portal, habilite o subdomínio workers.dev, instale Wrangler 4.36 ou posterior e autentique a CLI com `npx wrangler login`. A partir de `analytics/`, execute `npx wrangler d1 create vascaino1898-analytics` e copie o ID do banco para `wrangler.toml`.
2. Confira se `PORTAL_ORIGIN` corresponde à origem pública exata, sem o caminho. Use um `namespace_id` livre na conta para o limitador. Rode `npx wrangler d1 migrations apply vascaino1898-analytics --remote` e `npx wrangler deploy`.
3. Gere uma chave aleatória com pelo menos 32 caracteres, salve-a no seu gerenciador de senhas e configure-a com `npx wrangler secret put ADMIN_TOKEN`. Abra `https://<worker>/admin`. A página de login é pública. A API de dados requer a chave, mantida em memória até sair ou fechar a página.
4. Revise o aviso de privacidade, identifique nele o responsável e seu contato para direitos dos titulares. Em `analytics-config.js`, preencha `endpoint` com o URL HTTPS do novo Worker e `contact` com o contato público. Para registrar cidade, região e prefixo do IP, defina `GEO_ENABLED = "true"` no Worker e `approximateLocation: true` no portal. Publique a configuração pelo fluxo existente do Pages.
5. Em produção, use uma janela anônima para conferir o aceite, a recusa e a retirada. Verifique no admin o aumento de uma abertura ao recarregar, a estabilidade dos únicos no mesmo navegador e a queda da presença cerca de dois minutos após ocultar a última aba, mais até 30 segundos de atualização.

## Alertas opcionais

Crie um bot no BotFather, abra uma conversa privada com ele e obtenha o ID do chat pela API do Telegram em ambiente privado. Configure `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID` com `npx wrangler secret put NOME_DO_SEGREDO`. Ajuste `ALERTS_ENABLED = "true"`, publique o Worker e valide uma nova sessão. Para pausar, volte a opção para `"false"` e publique novamente.

Cada nova sessão elegível gera uma tentativa de envio com data e hora. A tentativa ocorre em segundo plano e falhas de entrega são contabilizadas no painel, sem reenvio. Use a conta Cloudflare para guardar os segredos. Mantenha chaves, respostas de diagnóstico que contenham dados e exportações fora do GitHub.

## Métricas e privacidade

- Aberturas anônimas (`/hit`) contam todo carregamento de página do portal, por dia de Brasília, sem aceite: nenhum identificador, cookie, IP ou localização é gravado, e navegadores automatizados (`navigator.webdriver`) não contam. Aplique `migrations/0002_aberturas_anonimas.sql` antes de publicar o Worker.
- Aberturas com aceite contabilizam carregamentos das páginas do portal que enviaram um evento com aceite. A navegação pelas abas internas da mesma página usa a abertura existente.
- Únicos estimam perfis de navegador com evento nos últimos 30 dias. Perfis, aparelhos e janelas privadas podem gerar identificadores diferentes. Presença conta perfis vistos há até dois minutos, com pulsos em abas visíveis a cada minuto.
- Uma sessão é retomada no mesmo navegador após navegação e renovada após 30 minutos sem pulso. O identificador aleatório fica no armazenamento local do navegador. O aceite expira em 30 dias. Recusar interrompe os pulsos e remove os identificadores locais. A presença anterior expira naturalmente.
- Quando ativada, a localização usa os metadados de rede do Cloudflare. VPNs e redes móveis podem alterar a região estimada. O banco recebe somente o prefixo IPv4 /24 ou IPv6 /48. O IP integral não é persistido pela aplicação. O Telegram recebe somente o horário.
- Dados de visitas ficam disponíveis por 30 dias desde o último pulso e dados de sessões por 30 dias desde o início. A limpeza ocorre a cada hora. O total agregado é preservado e o backup automático do D1 no Free permite recuperar dados por mais sete dias. Restrinja também o acesso ao banco e revise as condições de tratamento e transferência internacional do Cloudflare. Antes de ativar a coleta, o responsável deve confirmar o aviso, o fluxo para pedidos dos titulares e o prazo do tratamento.
- Workers Free e D1 Free atendem volumes pequenos. O plano tem 100 mil invocações de Worker, 100 mil linhas gravadas e 5 milhões de linhas lidas no D1 por dia, compartilhadas conforme os limites da conta. Pulsos e índices consomem gravações, e a consulta de únicos percorre a janela de 30 dias. Mantenha o plano gratuito para limitar os gastos e acompanhe o uso pelo console Cloudflare. Ao atingir a cota do backend, a coleta ou consulta pode falhar enquanto o portal continua independente. A origem e o limitador por prefixo reduzem abuso, mas o endpoint público produz métricas estimadas e pode receber tráfego automatizado.
- Para desativar a coleta, despublique o Worker de analytics ou retire o endpoint público da configuração do portal. Para pausar somente a localização, desative primeiro `GEO_ENABLED` no Worker e atualize o aviso público em seguida.

Referências · [Workers](https://developers.cloudflare.com/workers/platform/limits/) · [D1](https://developers.cloudflare.com/d1/platform/pricing/) · [Backups do D1](https://developers.cloudflare.com/d1/reference/time-travel/) · [Guia da ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_orientativo_cookies_e_protecao_de_dados_pessoais)
