# X — alertas pelo Android (opcional)

Objetivo: receber as notificações oficiais de perfis escolhidos, sem consultar a API paga do X. Não garante cobertura integral. O celular precisa estar conectado e o X precisa efetivamente entregar as notificações.

1. Confirme os @ dos perfis no X. Siga e habilite o sino para todas as publicações desejadas.
2. Instale MacroDroid (ou Automate). Autorize acesso a notificações apenas se concordar com a permissão. Filtre estritamente o aplicativo X; nunca encaminhe notificações de outros aplicativos, DMs ou conteúdo privado.
3. No Apps Script, inclua XPush.gs e crie as propriedades X_HANDLES (lista separada por vírgulas, sem espaços ou com espaços) e X_PUSH_SECRET (segredo aleatório de pelo menos 32 caracteres). Não publique o segredo.
4. Implante o projeto como aplicativo da Web, executado como você, com acesso necessário para o Android chamar o endpoint (a disponibilidade varia conforme a conta). Use o endereço /exec. O endpoint é público se habilitada a opção de acesso anônimo; autenticação feita por segredo no corpo da requisição. Se não quiser expor um endpoint, não implante esta opção.
5. Crie uma macro com gatilho de notificação do aplicativo X, filtro de autor/perfil e ação HTTP POST, Content-Type: application/json. Mapeie os campos do aviso para o JSON abaixo; use serialização JSON segura para aspas e quebras de linha. A forma de obter o @ e o permalink varia com a versão do aplicativo. Não é possível prometer que esses dados estejam disponíveis na notificação.

```json
{"secret":"SEU_SEGREDO_LOCAL","handle":"perfil_verificado","text":"Texto de uma publicação sobre o Vasco","url":"https://x.com/perfil_verificado/status/123456789"}
```

O campo url é opcional: sem permalink, o alerta recebe indicação explícita de que se trata de notificação sem link da postagem, e o link é apenas o perfil. Não invente URL ou @. O campo published_at é opcional (ISO 8601); se ausente, o horário é o recebimento no servidor. Se não puder identificar o autor de modo confiável, não envie o aviso automaticamente.

6. Teste primeiro em canal privado, verifique o retorno JSON (ok:true) e confira se a mensagem chegou. Erros de processamento ou busy_retry não indicam entrega; configure nova tentativa com atraso quando suportado. Não habilite notificações de mensagens privadas.
7. Revogue a implantação ou apague X_PUSH_SECRET para desativar o recebimento. Se o segredo for exposto, substitua-o.

O script limita o envio a 150 alertas Android/dia e compartilha o histórico de deduplicação com o monitoramento RSS. Ainda não foi testado em um dispositivo real. A miniatura de uma publicação depende de o Telegram conseguir gerar a prévia; quando só há perfil, a miniatura do post não está disponível.
