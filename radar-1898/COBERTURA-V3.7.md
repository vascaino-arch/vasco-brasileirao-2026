# Radar 1898 — cobertura V3.7

## Fontes
Mantidas: ge, ESPN, UOL, Vasco oficial, Lance!, Estadão e O Globo.
Adicionadas por autorização do operador: Itatiaia, CNN Brasil, Gazeta Esportiva, Terra, Band, R7, O Dia e Super Rádio Tupi.
Excluídas: NetVasco e SuperVasco. ANRESF, Google Notícias e cadastro dos 84 perfis X e 5 Instagram preservados.
A nova busca utiliza os mesmos cinco grupos existentes no Apps Script, sem acrescentar uma requisição individual por portal a cada minuto. O grupo combinado pode ser truncado pelo indexador e pelo limite de leitura de 35 itens; não é garantia de cobertura individual em 60 segundos.
O Worker acrescenta o feed de Vasco anunciado pela própria Gazeta Esportiva em https://www.gazetaesportiva.com/feedrss/ (link https://www.gazetaesportiva.com/times/vasco/feed/). Disponibilidade e atualidade do XML ainda não confirmadas em produção. Não se presumem feeds diretos funcionais de CNN ou Itatiaia.
As regras de novidade editorial, exclusões e miniaturas continuam vigentes.

## Implantação
V3.7 inclui V3.6 (diagnóstico de cotas, filtros, entrega) e todas as alterações anteriores. Aplicar INSTALACAO.gs ao projeto existente com clasp push e update-deployment; manter ID do web app e gatilhos. Worker segue integração GitHub; receptor anterior ignora a nova chave gazeta, portanto validar depois de atualizar Apps Script. 82 verificações de regras Apps Script passaram; teste de sintaxe e cadastro de três grupos do Worker passou. A suíte Node completa não foi executada.

## Próxima migração — entrega independente, não habilitada
O relay atual depende do Apps Script para classificação, histórico e envio. Um erro de quota local pode silenciar uma parte da coleta, e indisponibilidade geral do Apps Script afeta toda a publicação. Não confundir divisão de coletores com redundância ponta a ponta.
Proposta: piloto Cloudflare Durable Object SQLite no plano Free como coordenador de entrega e registro persistente, com autenticação por segredo exclusivo e regras editoriais comuns. O Worker precisa interpretar os feeds e publicar diretamente no Telegram mesmo se Google estiver fora. A rota de Google deve enviar candidatos ao mesmo coordenador quando disponível. Antes da mudança, testar migração do histórico, atomicidade da reserva, expiração, idempotência e resultados incertos da API Telegram; não repetir POST sem evidência de rejeição. Não habilitar dois publicadores independentes sem histórico coordenado.
Se a coordenação estiver indisponível, uma rota de emergência requer política explícita de risco de duplicação ou fila; não prometer entrega exatamente uma vez diante de falhas de rede. Nenhum token deve ser commitado no repositório público; vincular segredos diretamente no painel do Worker existente, sem plano pago. Limites do Free precisam ser medidos em produção. Referência: https://developers.cloudflare.com/durable-objects/platform/limits/ .
X e Instagram permanecem pendentes de coleta autorizada e validada.
