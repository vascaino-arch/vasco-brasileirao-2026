# Portal multitemporadas — operação

- A página principal escolhe a temporada automaticamente às 00h de 10 de janeiro (America/Sao_Paulo).
- `data.json` permanece como arquivo de 2026; `temporadas/AAAA.json` guarda cada edição seguinte.
- A temporada 2027 começa como reserva, sem resultados fictícios. O importador só aceita dados da edição correspondente e 20 participantes, incluindo Vasco.
- GitHub Actions agenda a consulta a cada cinco minutos; a execução real pode atrasar. A classificação por rodada é esportiva, não incorpora punições ou todos os critérios oficiais.
- O Worker deve ser implantado separadamente no Cloudflare. Não basta publicar este repositório.

## Cloudflare
1. Copiar o conteúdo de `live-worker.js` da branch principal após aprovação da mudança para o Worker existente `vascaino1898-live`.
2. Manter o binding KV `LIVE_CACHE` e o Cron `* * * * *`.
3. Configurar `FOOTBALL_DATA_TOKEN` e `API_FOOTBALL_KEY` como secrets no Cloudflare. Não inserir valores no código. Rotacionar qualquer chave previamente exposta.
4. Verificar `/health?season=2026`, depois `/data.json?season=2026`; o cache agora usa chaves por ano. Consultar Observability se vazio ou com erro.
5. Durante partidas, testar placar, minuto, conflitos e fallback. Fora da janela, o cache recebe heartbeat a cada cinco minutos.
6. API-Football tem consultas limitadas a intervalos de 30 minutos durante jogos. Verificar o consumo agregado com GitHub Actions e outras aplicações. ESPN e football-data são consultados a cada minuto na janela de partidas, sujeitos à disponibilidade e latência das fontes.
7. O Worker atualiza o placar/status, não reconstrói por si só a classificação oficial. A tabela consolidada depende do importador agendado.

Não alterar o endereço atual nem excluir o repositório antigo antes dos testes de publicação e de fontes.
