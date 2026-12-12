# Radar Vascaíno 1898 — v1 (experimental)

Sistema independente do portal, para publicar notícias em um canal Telegram. Não há API paga, não há IA paga, não exige PC ligado. Não é um serviço já implantado.

## Instalação

1. No Telegram, crie o canal Radar Vascaíno 1898 (privado para o piloto ou público, conforme preferir).
2. Em https://t.me/BotFather envie /newbot. Crie o bot e adicione-o ao canal como administrador com permissão de publicar.
3. Abra https://script.google.com/ e crie um projeto independente. Copie Code.gs integralmente para o editor. Se usar o complemento XPush.gs, crie um segundo arquivo de script e copie-o também.
4. Configurações do projeto > Propriedades do script: configure TELEGRAM_BOT_TOKEN (token do BotFather), TELEGRAM_CHAT_ID (@username do canal público ou ID numérico -100... do canal privado). Nunca coloque tokens em código, GitHub ou conversas.
5. Execute testarRegras, testarFontes e testarTelegram manualmente, autorize o projeto no Google e confira os logs e a mensagem de teste. Não prossiga se houver erro.
6. Execute instalarRadar. O acionador é nominalmente a cada minuto, não um SLA. pararRadar remove o acionador.
7. Primeira execução só envia itens publicados depois da instalação. Notícias sem data válida são descartadas. O histórico é interno ao script, não ao portal.

## Cobertura

- Google Notícias (busca geral): a cada execução.
- UOL: RSS direto documentado, a validar ao vivo.
- ge: Google Notícias por domínio; configure GE_RSS_URL somente se localizar e validar feed autorizado e atual.
- Vasco oficial: Google Notícias por domínio; configure VASCO_RSS_URL se houver feed autorizado.
- ESPN, NetVasco, SuperVasco e Lance!: busca Google Notícias combinada por domínios, em rodízio de quatro execuções.
- X: FxEmbed opcional e experimental. Só habilite após validar permissões/termos, disponibilidade e endereços. Configure ENABLE_X_FEEDS=true e X_HANDLES=handle1,handle2. Por padrão um perfil por execução em rodízio; X_FEEDS_PER_RUN permite 1 a 3, condicionados às permissões e limites. Com 20 perfis e lote de 3, cada um recebe consulta a cada ~7 execuções. Não é monitoramento completo ou em tempo real. O complemento de notificações Android é opcional. XBackups.gs acrescenta Google Alerts RSS e IFTTT via planilha, também opcionais. Veja X-REDUNDANCIA.md. Todas as rotas usam a lista X_HANDLES escolhida pelo operador; não há perfis pré-cadastrados.
- Não adivinhe perfis: confirme os @ diretamente no X antes de configurar.

Fontes indexadas podem demorar e o endereço exibido pode ser do Google Notícias (não um permalink direto do portal). O UOL publica catálogo em https://rss.uol.com.br/; FxEmbed documenta o RSS em https://docs.fxembed.com/guide/advanced/rss-atom-feeds/. Não coletamos páginas privadas ou contornamos bloqueios.

## Comportamento

Sete categorias solicitadas. Classificação por palavras-chave, não verificação editorial. Rumores/negociações são sinalizados; notícia jornalística não vira confirmação oficial. Duplicatas por URL e similaridade de títulos conservadora; pode falhar em equivalências semânticas e em atualizações na mesma URL. Histórico limitado aos 180 itens mais recentes. Links com prévia de mídia grande acima do texto quando o Telegram a disponibiliza; se o site não oferecer prévia, envia texto e link. Não baixamos ou republicamos imagens de terceiros.

## Custo, desempenho e limites

Google Apps Script pessoal: 90 minutos diários de execução de acionadores e 20.000 chamadas URL Fetch/dia, compartilhadas conforme a conta. https://developers.google.com/apps-script/guides/services/quotas
O script aplica orçamento local aproximado de 70 minutos de execução por dia UTC e limita envios por rodada. O relógio da cota do Google pode não coincidir com UTC. A execução poderá ser suspensa pelo Google ou pelo limite local. Consultas em paralelo, mas sem garantia de 1 minuto nem de gratuidade caso se usem outros serviços pagos. Nenhuma API paga é chamada pelo código.
Logs em Execuções no Apps Script. Testar fontes e medir atrasos antes de abrir o canal ao público. Revisar falsos positivos, falhas de feed, duplicações e cobertura X. Não integrado ao frontend do portal nesta versão.
