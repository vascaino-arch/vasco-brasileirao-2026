# Radar 1898 V4.4

## Alterações
- Histórico central preserva até 700 caracteres do título; comparação de fatos utiliza o corpo disponível e evita duplicar trechos idênticos. As regras correspondentes foram atualizadas também em INSTALACAO.gs.
- Notificações sociais são identificadas como trechos recebidos; o link original ou o perfil da fonte permanece visível. O texto final respeita 4.096 unidades UTF-16 e preserva pares de emojis.
- /internal/radar/status, autenticado como antes, informa socialEvents.x e socialEvents.instagram: horário e resultado do último evento processado pelo coordenador. Não guarda texto de notificações nesses diagnósticos. Requisições barradas antes do coordenador, como segredo inválido ou JSON malformado, continuam identificáveis somente pela resposta HTTP.
- Repetição conhecida não consome cota, inclusive quando a cota já foi atingida. Pausa, evento inválido, limite diário, rejeição e entrega incerta ficam registrados.
- RSS direto com falha utiliza espera progressiva de 15 minutos até 4 horas, respeitando um Retry-After maior. Demais fontes continuam consultadas. O sucesso limpa a espera; o último horário de notícia conhecido é preservado.
- Painel e função de diagnóstico no INSTALACAO.gs mostram os eventos sociais, ciclo central e próxima tentativa. Esses campos no painel exigem atualização do projeto Apps Script; o deploy do Worker não atualiza Apps Script.
- CI executa o conjunto legado e os testes de integração simulados a cada alteração do Radar.

## Validação reproduzível
Node.js 22 ou superior:

```sh
node radar-1898/testes.cjs
node --test radar-1898/cloudflare/test.mjs
```

Conjunto legado: 88 verificações. Integração: 16 testes, com rede inteiramente simulada, cobrindo autenticação, X, Instagram, texto longo, links, duplicidade concorrente, evolução de notícia, pausas, cotas, entrega incerta/rejeitada e espera por fonte. Não enviam mensagens ao Telegram.

## Limites da validação
A deduplicação é heurística: não garante reconhecer toda paráfrase nem toda atualização. Histórico central continua limitado a 180 registros/48h; registros antigos com títulos curtos não são reconstruídos. O histórico Apps Script continua com o orçamento existente de nove blocos de 8 KB, podendo guardar menos registros longos.

Consulta externa em 13/12/2026, neste ambiente: ge e UOL responderam HTTP 200 com RSS; Gazeta respondeu HTTP 403. Isso não comprova comportamento no Cloudflare nem atualidade de todos os itens. Não houve troca de endereço nem tentativa de contornar recusa.

Ainda é necessária uma notificação pública real do piloto MacroDroid para validar captura no Android, identificação do autor, envio HTTP e entrega real. Não ampliar a captura antes desse teste. Publicação no GitHub não comprova implantação no Cloudflare.
