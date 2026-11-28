# Vascaíno 1898 — portal multitemporadas

## Temporadas e histórico
- A página principal escolhe a temporada em destaque automaticamente às 00h de 10 de janeiro, no fuso `America/Sao_Paulo`.
- `data.json` preserva a temporada 2026; `temporadas/AAAA.json` guarda temporadas independentes.
- `season-index.json` lista somente temporadas com base de partidas validada. Atualmente, o pipeline valida 19 temporadas disputadas pelo Vasco na Série A: 2003–2008, 2010–2013, 2015, 2017–2020 e 2023–2026. A base de 2027 está preparada, sem resultados fictícios. Os anos em que o Vasco não disputou a Série A ficam fora do seletor.
- Fontes históricas: dataset Adão Duque para a maior parte das edições; dataset leeofernandes1980 para 2003 e 2020; openfootball para 2025. Cada partida conserva a indicação de fonte.
- Em 2003, uma partida foi atribuída à rodada 14 em vez da 15 por inferência: era o único confronto entre os dois clubes ausentes na 14ª rodada e a rodada 15 tinha uma partida excedente. A edição registra essa correção explicitamente.
- Classificações históricas são reconstruídas por pontos, vitórias, saldo e gols pró. Desempates residuais, punições e decisões disciplinares podem diferir da tabela oficial.

## Raio-X pré-jogo
- `match-preview.js` apresenta H2H do Brasileirão (até 10 jogos ou o máximo disponível), forma V/E/D, campanhas em casa e fora, gols por mando e probabilidade própria.
- A estimativa própria usa Poisson independente, com ataque/defesa por mando e suavização para amostras pequenas. Se não houver amostra, não publica percentual.
- UFMG publica probabilidades de campanha (título, Libertadores e rebaixamento), não uma probabilidade isolada de vitória na partida. O Gato Mestre/GE utiliza microdados de finalizações e xG; o modelo próprio não pretende replicá-lo.
- `sync_match_context.py` gera `match-context.json` com previsão API-Football, desfalques e comissão técnica. Cache: previsões ~1 hora, lesões ~4 horas, técnicos ~24 horas. Jogos desde a chegada do treinador são contados no Brasileirão, não em todas as competições. Falta de cobertura é sinalizada; nunca significa ausência confirmada.
- A chave `API_FOOTBALL_KEY` deve existir como GitHub Actions secret. Nunca registrar a chave em arquivos versionados.

## Atualização e publicação
- GitHub Actions agenda atualizações normais a cada cinco minutos; o início real do job pode atrasar.
- A interface consulta a base a cada cinco minutos fora da janela de jogo e a cada minuto quando houver partida ao vivo ou próxima do início.
- `historical-matches.json`, `match-context.json` e `season-index.json` são gerados/atualizados pelo workflow e publicados junto ao portal.
- O Worker do Cloudflare é um componente separado para placar/minuto ao vivo. O código de `live-worker.js` nesta branch ainda precisa ser implantado e validado no Worker `vascaino1898-live`; publicar GitHub Pages não implanta o Worker.

## Cloudflare
1. Após integrar a branch, revisar e implantar o conteúdo de `live-worker.js` no Worker `vascaino1898-live`.
2. Manter o binding KV `LIVE_CACHE` e o Cron `* * * * *`.
3. Configurar `FOOTBALL_DATA_TOKEN` e `API_FOOTBALL_KEY` como secrets no Cloudflare apenas se o Worker implantado realmente os utilizar. Não inserir valores no código.
4. Verificar `/health?season=2026` e `/data.json?season=2026`; consultar Observability se o cache estiver vazio.
5. Testar placar, minuto, status, conflitos entre fontes e contingência antes de considerar o modo ao vivo validado.

Não excluir o repositório antigo nem alterar o endereço público antes de concluir a integração e os testes de publicação.
