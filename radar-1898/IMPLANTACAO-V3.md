# Radar 1898 — V3 (12/12/2026)

## O que mudou
- 84 perfis X, 5 Instagram, 11 sites/agregadores. Meta 60 s, custo zero.
- Apps Script continua Google Notícias e ANRESF. As consultas indexadas não são desativadas quando o relay direto funciona.
- Cloudflare não consulta mais Google Notícias (HTTP 503 observado). Testa em paralelo RSS próprio de ge, UOL e NetVasco. URLs constam em catálogos públicos, mas a entrega atual ainda não foi confirmada. Não há scraping de paywall nem troca de IP para contornar bloqueios.
- Receptor autenticado direct-rss aceita apenas os domínios previstos. Datas ausentes/inválidas não geram notícia; status diferencia leitura de feed vazio e registra publicação mais recente.
- Painel administrativo inicial é uma planilha privada criada na conta Google proprietária. Permite editar/adicionar/remover/desativar os perfis, aplicar as listas e pausar. Atualização e aplicação são manuais. A pausa de publicação suspende envios sem fila garantida. Intervalo informado é meta, não agendamento individual. A aba de controle não permite contratar serviços. Ainda não há painel integrado ao portal público.
- Lista X registrada como referência: a rota de listas do RSSHub exige configuração de acesso ao X; não existe coletor gratuito validado. Não usar cookies de sessão em terceiros nem contornar controles do X. MacroDroid continua opcional e exige teste com notificação real e filtros de posts públicos. Google Alerts e IFTTT continuam complementares, não substitutos em tempo real.

## Aplicar sem recriar contas
1. Apps Script: substituir todo o código por INSTALACAO.gs desta versão, salvar. Propriedades, token e canal ficam preservados. Executar testarV3 e statusRadarV2. Atualizar a implantação existente do app da web (Gerenciar implantações > editar > nova versão > implantar), preservando a URL /exec. Não criar outro acionador.
2. Cloudflare: substituir worker.js pelo código desta versão, implantar; manter os dois segredos existentes. Se ENABLE_CF_RELAY=true estiver configurado e o plano for Free, restaurar um único cron * * * * *. Verificar logs phase:rss e phase:relay. Desativar o cron se todos os feeds estiverem indisponíveis. Nunca ativar Paid.
3. Apps Script: executar criarPainelRadar (autorizar acesso a planilhas). O log fornece a URL privada. Editar Perfis/Controle; executar aplicarPainelRadar para salvar e atualizarPainelRadar para atualizar Status. Não compartilhar a planilha com terceiros. Não há atualização automática da planilha no momento.
4. Testar entrega de notícia real, prévia, duplicatas, atraso e cotas antes de considerar a operação estável. Em especial: executar atualizarPainelRadar depois do teste Cloudflare.

## Validação
33 verificações locais das regras do Apps Script passaram; Worker teve smoke test de sintaxe, roteamento e RSS. Não foram realizados testes reais das novas rotas nas contas Cloudflare/Google. Nenhum segredo foi alterado ou publicado. O acionador anterior do Apps Script estava ativo segundo o último teste do usuário; a integração de redes sociais não está operacional. Não há compromisso de cobertura integral em 1 minuto nem execução contínua fora das cotas.

## Retorno
Se necessário, parar o cron do Worker e desligar ENABLE_CF_RELAY; preservar o gatilho Apps Script, ou usar pararRadar se o usuário desejar parar a coleta. O código anterior continua no histórico Git. Não alterar os Workers analytics/live do portal.
