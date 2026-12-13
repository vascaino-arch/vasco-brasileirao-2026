# Radar 1898 V4 — publicação independente do Google (piloto)
Publicado em GitHub; não representa confirmação de implantação em produção.

## Operação
Worker V4 mantém o relay anterior por padrão. O Durable Object SQLite guarda histórico e reservas antes de enviar ao Telegram; a rotina independente consulta ge, UOL e Gazeta Esportiva, a cada minuto nominal. Os demais portais indexados continuam no Apps Script e seus candidatos seguem para o mesmo publicador após a ativação. NetVasco e SuperVasco excluídos. X/Instagram ainda não validados. Não usar dois publicadores ativos em paralelo.

## Implantação única
1. Confirmar Cloudflare Deployments: Ready para V4; plano Workers Free mantido. No Worker existente, Settings > Variables and secrets (runtime, não build), adicionar **TELEGRAM_BOT_TOKEN** e **TELEGRAM_CHAT_ID** como Secret, com os mesmos valores já existentes nas propriedades do Apps Script. Não compartilhar nem inserir em GitHub. Preservar CF_RELAY_SECRET e RADAR_ENDPOINT.
2. Copiar a URL do botão Visit (apenas raiz HTTPS radar-vascaino-1898.<subdomínio>.workers.dev). Adicionar a propriedade RADAR_CF_URL no Apps Script, sem /exec. O endereço é validado pelo código.
3. Atualizar INSTALACAO.gs no projeto existente com clasp push e update-deployment, preservando o ID de implantação. Atualizar a página do editor.
4. Executar diagnosticarPublicacaoCloudflare: deve indicar mode relay. Executar ativarPublicacaoCloudflare: valida getMe/getChat, migra histórico, troca a rota Google e só então ativa cron direto. Se a ativação falhar depois da troca de rota, repetir a função; não desativar manualmente a propriedade RADAR_PUBLISH_MODE.
5. Conferir logs da função e do Worker, fase independent. Verificar status dos três RSS, envio real e dedup. A checagem getMe/getChat não comprova permissão de publicação; validar um envio real ou uma mensagem explicitamente identificada de teste via testarTelegram. A primeira consulta direta considera notícias a partir da ativação; o Google continua sua janela anterior.
6. Painel continua a cada 15 min. Aplicar alterações via aplicarPainelRadar, que sincroniza pausa no coordenador.

## Limites e contingência
SQLite Durable Objects está disponível em Workers Free, sujeito a limites diários. Não mudar para Paid. Ver https://developers.cloudflare.com/durable-objects/platform/pricing/.
A nova rota evita dependência do Google para os três RSS diretos. Não é redundância integral: Google Notícias e demais portais indexados continuam dependentes do Google; o coordenador e Telegram são pontos compartilhados. Em falha do coordenador, o Apps Script não publica automaticamente por fora, para evitar duplicação. Uma entrega sem resposta permanece reservada no histórico; pode haver perda de um item para prevenir reenvio ambíguo. Histórico de até 180 registros e 48h, regras heurísticas.
Para voltar ao modo anterior, enquanto o coordenador estiver acessível, executar voltarPublicacaoGoogle. Congela o coordenador e importa seu histórico antes de trocar o publicador. Não remover a classe SQLite nem a migração de wrangler.toml. Se coordenador estiver inacessível, rollback seguro requer verificar o estado e suspender cron independente antes de qualquer publicação local. Não zerar histórico/cotas.
Testes simulados: 82 verificações de regras Apps Script, roteamento central, 10 testes de coordenação e 5 de cron independente/rollback. Não houve chamada real ao Telegram ou Google nesses testes. Validar a implantação e os limites reais.
