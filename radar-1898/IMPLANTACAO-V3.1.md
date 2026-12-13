# V3.1 — implantação e publicação sem copiar código
Publicado em 12/12/2026. Todos os 100 registros preservados. Não há serviço pago contratado.

## Alterações
- Os cinco grupos indexados agora são consultados a cada disparo do Apps Script, em paralelo, sem rodízio de 4 min. Isso equivale a 7.200 requisições/dia apenas para esses grupos, em teoria. A ANRESF ainda é rotativa; a cota de execução de 70 min/dia permanece como proteção. Medir uso real antes de ajustar. Disparo de um minuto não significa publicação em um minuto.
- Status de cada grupo indexado e dos três feeds diretos no painel privado; deduplicação admite atualização material na mesma URL e reduz duplicatas entre fonte oficial e indexada.
- Prévia Telegram usa URL original; imagem depende da fonte e Telegram, não garantida. RSS direto é limitado a 3 MB no Worker.
- Testes locais: node radar-1898/testes.cjs (Node 22+). Não chamam APIs reais.

## Cloudflare — conectar o Worker existente ao GitHub (uma vez)
Fonte oficial: https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/
No Worker radar-vascaino-1898 (não analytics nem live), Settings > Build/Git integration, conectar apenas o repositório vascaino-arch/vasco-brasileirao-2026. Branch main. Root directory radar-1898/cloudflare. Build command vazio; deploy command npx wrangler deploy; limitar watch paths a radar-1898/cloudflare/**, se disponível. Desabilitar preview branches. Verificar nome do Worker e manter plano Free. A primeira implantação automática precisa ocorrer depois da atualização do receptor Apps Script. Conferir que os dois secrets existentes continuam e há um único cron. Não criar novo Worker. Se a interface não disponibilizar integração para o Worker existente, usar a implantação manual V3.
Após autorização inicial da integração, commits nessa pasta podem disparar implantação automaticamente. Não está conectado nem testado ainda.

## Apps Script
Fonte oficial: https://developers.google.com/apps-script/guides/clasp
Opção mais simples: atualização única pelo editor conforme IMPLANTACAO-V3.md.
Opção futura: clasp com OAuth do proprietário, preservando manifesto e implantação /exec existente. Não colocar credenciais em repositório, não autorizar tokens com acesso desnecessário. Não habilitar CI de implantação antes de revisar o manifesto atual e configurar com segurança os segredos. Não existe acesso direto a essa conta nesta sessão.
A atualização do receptor deve ocorrer antes de habilitar o Worker V3.1. Criar painel privado com criarPainelRadar, aplicarPainelRadar manualmente após editar. Monitorar logs e status, não confundir uma execução sem erros com cobertura das fontes.

## Pendências
- X e Instagram: nenhuma rota gratuita de leitura integral validada. A lista permanece apenas referência; MacroDroid não envia nada até validar notificações públicas.
- Feeds próprios ge, UOL e NetVasco: candidatos a validar em produção. Não assumir disponibilidade.
- Verificar limite diário real de execução, latência, prévia e deduplicação.
- Se a versão não funcionar, desligar cron do Worker e ENABLE_CF_RELAY; manter Apps Script em operação ou reimplantar versão anterior.
