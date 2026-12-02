# GeoKiwi Diário · fases 5 e 6

## Gerar e rever o calendário

Uma data UTC tem cinco perguntas: uma fácil, três médias e uma difícil.
O gerador classifica candidatos pelo maior valor de fama × associação das
respostas válidas. Faz a classificação dentro de cada tipo de entidade,
com os quartis externos para fácil e difícil e metade central para média.
A classificação é uma aproximação que poderá ser comparada com dados reais.

Cada dia tem até três perguntas de países e pelo menos duas de cidades ou
territórios. Cada tema só aparece uma vez, incluindo os dois temas de uma
pergunta composta. O mínimo da pergunta composta é o maior dos mínimos dos
filtros. O gerador tenta evitar filtros dos 14 dias anteriores e regista as
reutilizações necessárias para completar cada dia.

A associação das interseções usa a média geométrica das notas dos dois
filtros. Qualquer critério com dados desconhecidos fica fora dos matches daquele país ou cidade.
Cada resposta válida precisa de fama e de uma associação aprovada. Um override
positivo sem associação aprovada mantém a pergunta fora do calendário.

```sh
pnpm daily:test:generator
pnpm daily:generate --fixture --preview --from=2026-11-19 --to=2026-12-02 --seed=geokiwi-qa-v1
pnpm daily:filter --filter=name-en-length-6
```

O preview em `.tools/daily-challenges/` contém as respostas com raridade,
pontuação individual e mínimo, mediana, máximo e referência uniforme por
pergunta. A simulação usa aprovações e notas sintéticas e não pode emitir SQL
de publicação. O Git ignora `.tools/`.

O controlo editorial funciona por filtro. Com `--target=local`, a revisão lê a
base local. Sem alvo, usa os snapshots e rascunhos locais. A revisão inclui
top e bottom 10, lacunas e os casos com diferença fama/associação superior a
0,4. Para os rascunhos Gemini gerados no ficheiro local, a sequência é:

```sh
pnpm daily:filter --filter=name-en-length-6 --target=local --action=stage --write
pnpm daily:filter --filter=name-en-length-6 --target=local
pnpm daily:filter --filter=name-en-length-6 --target=local --action=approve --write
pnpm daily:filter --filter=name-en-length-6 --target=local --action=activate --write
pnpm daily:filter --filter=name-en-length-6 --target=local --action=deactivate --write
```

A aprovação promove em lote todos os rascunhos válidos a `llm_reviewed`.
A ativação é separada e exige cobertura aprovada completa. A introdução de
rascunhos preserva notas manuais e objetivas. As três ações de escrita e a
entrada de rascunhos chamam uma RPC reservada a service_role.

A geração real lê catálogo, filtros e histórico com `--target=local|remote`,
ou usa `--snapshot=<ficheiro>` num JSON com `entities`, `filters`, `matches`,
`themes` e `history`. Sem `--preview`, emite SQL privado para publicar as
perguntas e respostas numa única transação. Acrescentar `--replace-future`
gera um UPSERT explícito para datas estritamente futuras. O script, o SQL
de publicação e as duas tabelas verificam a data UTC. O dia atual e anteriores
ficam congelados. Nenhum SQL é executado pelo gerador.

## Pontos e raridade

A configuração inicial usa alpha 1,75, K 12 e cinco escalões fixos de
probabilidade absoluta, com limites inclusivos. K fica guardado para o futuro
cálculo com dados reais. O tamanho do conjunto não altera os limiares.

| Probabilidade estimada | Pontos |
| --- | ---: |
| Até 0,1% | 100 · One in a Krillion |
| Até 0,5% | 85 |
| Até 2% | 60 |
| Até 5% | 30 |
| Acima de 5% | 10 |

Uma resposta errada ou omitida recebe zero. A probabilidade e a configuração
ficam congeladas quando a data é publicada. O algoritmo por logaritmo
permanece disponível para configurações alternativas.

## Jogar e retomar

A aba Diário mostra a data UTC e a streak. A camada visual está separada do
controlo de estado em `src/daily` e usa os componentes e tema atuais.

A Edge Function valida a sessão e passa a identidade verificada à RPC
`submit_answer`, que só aceita chamadas do service_role. Cada envio ou
passagem grava definitivamente uma posição. Uma repetição devolve a primeira
resposta gravada nessa posição. Um envio simultâneo é serializado por jogador
e data. Na quinta posição a transação grava a conclusão e o resultado.
O estado é recuperado do servidor quando o jogador retoma.

As sugestões procuram todo o catálogo público do tipo da pergunta e não
consultam a validade. A validação procura aliases exatos normalizados no
snapshot privado da pergunta. Se dois candidatos válidos corresponderem ao
mesmo alias, a tentativa pede um nome qualificado e não bloqueia a posição.
O feedback de acerto mostra a entidade submetida, pontos e raridade estimada,
e abre o mapa quando há coordenadas. A partilha inclui data, total e os
cinco símbolos de resultado.

Depois da conclusão, a mesma conta pode ver cinco exemplos de cada extremo
por pergunta com as percentagens estimadas. A API devolve apenas esses
exemplos, além das próprias respostas do jogador.

## Migrations e verificação

- [Fase 5](../supabase/migrations/20261119141035_daily_challenges_phase5.sql)
- [Fase 6](../supabase/migrations/20261119141036_daily_answers_phase6.sql)

As migrations e a função `daily-game` estão no projeto Supabase GeoKiwi.
A suite de integração está em `supabase/tests/daily_game.sql` e corre apenas
no ambiente local. Usa fixtures dentro de uma transação que termina em
rollback, com testes de pontuação, retoma, reenvio, RLS e revisão de filtros.

```sh
pnpm exec supabase migration up
docker exec -i supabase_db_geokiwi-phase1 psql -U postgres -d postgres -X -v ON_ERROR_STOP=1 < supabase/tests/daily_game.sql
pnpm test
pnpm build
```

O comando `migration up` acima usa a stack local. Em produção, as migrations
foram instaladas pela integração e têm timestamps próprios no histórico
remoto. Antes de publicar dias reais, o catálogo precisa de filtros ativos
e associações revistas para pelo menos dois temas que não sejam de países.
