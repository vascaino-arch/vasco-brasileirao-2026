# Radar 1898 — implantação V2 (sem contratar serviços pagos)

## Agora
1. Substituir o código inteiro pelo INSTALACAO.gs atualizado, salvar e executar ativarRadarV2. Não recriar projeto. A migração compacta FX_HEALTH_* em até oito propriedades, mantém resultados e todos os outros valores, e desliga FxEmbed inicialmente (84/84 falharam).
2. Conferir statusRadarV2 e Acionadores. Deve existir collect_ a cada minuto. A primeira leitura da ANRESF estabelece referência. Portais são consultados via RSS do Google Notícias; UOL/Vasco usam busca indexada de reserva. Não significa acesso direto a todas as matérias.
3. O acionador tem orçamento de 70 min/dia para respeitar a cota pessoal de 90 min/dia. Pode atrasar ou pausar. Não é garantia de 24h/1 min.

## Cloudflare Workers Free (opcional, não implantado)
Worker em cloudflare/worker.js, cron * * * * *. Mantém as buscas gerais e três grupos de portais em paralelo. Não consulta X nem Instagram. O plano Free tem 50 subrequests externos por invocação, CPU de 10 ms por cron; teste a execução real antes de confiar. Não ativar Workers Paid.
- No Apps Script, implantar nova versão como App da Web, executar como proprietário, acesso anônimo (se permitido pela conta). O endpoint recebe POST autenticado por segredos, mas é publicamente alcançável; não compartilhar tokens e revogar implantação se necessário.
- Configurar Worker via dashboard com código e cron. Secret bindings RADAR_ENDPOINT (URL /exec) e CF_RELAY_SECRET (valor gerado localmente na migração). Não publicar os segredos no GitHub.
- Habilitar ENABLE_CF_RELAY=true nas propriedades apenas quando pronto. Conferir logs e statusRadarV2. Se todos quatro grupos responderem, a rotação local é suspensa por 3 minutos; a busca geral local e ANRESF continuam. Se cair, a rotação local retorna. O histórico central é compartilhado.
- Parar o cron do Worker e definir ENABLE_CF_RELAY=false para desligar a integração. O projeto publicado do portal permanece intacto.

## Android — X e Instagram (opcional, não implantado)
MacroDroid: ativar notificações de todas as publicações dos perfis escolhidos no aplicativo X e posts/reels no Instagram. Conferir formato real das notificações antes de configurar as duas macros. Filtrar apenas notificações públicas com autor reconhecido; nunca encaminhar DMs, comentários privados, códigos, outras notificações ou conteúdo protegido. O celular deve estar conectado. A quantidade de alertas é limitada pelo serviço.
- Endpoint /exec acima. Segredos separados: X_PUSH_SECRET, IG_PUSH_SECRET. Não enviar valores por chat, nem publicar.
- X: JSON com secret, platform:"x", handle, kind:"post" ou "repost", public:true, text, url (se fornecido), published_at (opcional). Ativar ENABLE_X_PUSH=true depois de validar filtros.
- Instagram: JSON com platform:"instagram", secret, handle, kind:"post" ou "reel", public:true, text, url opcional, published_at opcional. Ativar ENABLE_IG_PUSH=true depois de validar filtros.
- Se faltar link direto, indicar que se trata de aviso, com link do perfil. Não inventar link nem autor. Requisições exigem JSON válido e campos corretamente escapados. Testar em canal privado. Se não for possível distinguir publicação pública de DM, não encaminhar.
- Google Alerts e IFTTT continuam opções complementares lentas e dependem de configuração individual, disponibilidade e cotas gratuitas. Não usar serviços pagos. FxEmbed desativado por padrão após diagnóstico real 82 HTTP 404 e 2 HTTP 500.
- Não há garantia gratuita de cobertura completa de X/Instagram. Mais hospedagem não concede autorização nem acesso às timelines.

## Verificação
28 verificações unitárias de regras aprovadas e migração simulada de 84 registros (20 propriedades após compactação no cenário simulado). A migração em conta real e os serviços externos ainda precisam de teste. O painel administrativo visual não está implementado.
