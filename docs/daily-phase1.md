# Daily: fase 1

Esta fase acrescenta apenas o catálogo, filtros e correspondências. Não implementa
fama, LLM, desafios, resultados nem UI. Não altera os catálogos dos outros jogos.

## Dados e decisões

- Os 232 IDs continuam iguais: 197 `country` e 35 `territory`. `legacy_catalog`
  é `countries.json`; `legacy_id` é o ID anterior. Todos os aliases são preservados.
- Kosovo mantém `383`; `xk`/`UNK` são códigos locais, identificados como tal.
- Snapshots em `data/daily/snapshots/`: Mledoze fixado por commit e checksum;
  driving side via Wikidata P1622, não lista curada. O importador não faz downloads.
- O manifesto guarda origem, data de recolha, checksum, licença e consulta SPARQL.
  Recolha não significa ano de referência do atributo.
- Fronteiras originais são preservadas, incluindo GUF, MAC e GIB. Só vizinhos que
  são países do catálogo contam em `country_neighbor_count`. Não se convertem
  territórios em Estados administradores nem se juntam automaticamente à França/UK.
- Array vazio de fronteiras é válido. Campo ausente é desconhecido. Moeda vazia
  da Micronésia é `null`, com valor original preservado e lacuna reportada.
- Línguas são importadas sem correções silenciosas e marcadas `pending_review`.
  A classificação `bar` da Áustria é sinalizada. Não há filtros de língua oficial.
- Área é o valor reportado por Mledoze em km². A definição não é assumida igual
  a área terrestre ou ao indicador do World Bank; o filtro usa esta fonte declarada.
- Driving side só é preenchido quando a consulta atual do Wikidata devolve um
  único lado e uma identidade inequívoca. Ausência/conflito permanece `null`.
- Fama e versão do modelo permanecem `null`.

## Regras e correções

Os 52 filtros em `filters/countries.yaml` estão desativados. O idioma do nome é
fixo em cada definição (PT ou EN), independentemente do idioma futuro da UI.
Letras: minúsculas, sem acentos, espaços ou hífens. Várias palavras: separação
por whitespace; hífen não cria uma palavra adicional. Limiares de área e mínimo
de respostas por tema são dados YAML; não há mínimo 15 imposto em SQL.

`matches` é sempre regenerado pelo avaliador. Correções são feitas apenas em
`override`, por exemplo `{"value":false,"reason":"Justificação e fonte"}`.
A validade efetiva é `override.value` quando existe; caso contrário, `matches`.
O UPSERT das correspondências não inclui `override`, preservando-o. Inputs
desconhecidos não são convertidos em falsos; se uma linha anterior com override
deixar de ser calculável, o script para antes de modificar as correspondências.

Uma primeira ativação preenche `daily_filters.frozen_at`. Mesmo desativado depois,
o filtro não pode mudar de significado. Criar outro ID para outra regra.
`objective`/`llm_draft` não exigem revisão; `manual`/`llm_reviewed` exigem
`reviewed_at`. Esta fase não gera associações: ficam todas `null`.

## Segurança

`daily_entities` e `daily_filters` são públicos para SELECT. As correspondências
são privadas: `anon` e `authenticated` não têm acesso a `daily_entity_filters`.
Escrita exige `service_role`. Não colocar segredos em variáveis `VITE_*`, frontend,
reports, artefactos SQL ou Git. Importações remotas recusam outro hostname que
não seja `ngoldetzdfrbrsqpcwdv.supabase.co`.

## Comandos

```sh
pnpm install
pnpm daily:test:local
pnpm daily:report
```

`daily:test:local` arranca Supabase com Docker, repõe **apenas o projeto local
geokiwi-phase1**, aplica as migrations, verifica segurança/constraints,
compara schema/grants/policies/funções/dados existentes, testa importação duas
vezes, preservação de overrides e rollback. Para imediatamente na primeira falha.
Portas locais: API 56321 e Postgres 56322. Não usa reset no projeto remoto.

Importar com uma chave de serviço local (ficheiro ignorado `.env.daily.remote`):

```dotenv
DAILY_SUPABASE_URL=https://ngoldetzdfrbrsqpcwdv.supabase.co
SUPABASE_SERVICE_ROLE_KEY=
```

```sh
pnpm daily:import:entities --write --target=remote
pnpm daily:import:filters --write --target=remote
pnpm daily:matches --write --target=remote
```

Sem `--write`, os comandos só leem as fontes locais e produzem previews/reports.
Os scripts nunca ativam filtros e preservam o estado de ativação já existente.
O relatório completo é `reports/daily-phase1.json`. A escrita por REST usa batches;
uma interrupção não declara sucesso e a reexecução é idempotente.

## Rollback

`supabase/rollbacks/202611180001_daily_catalog.sql` é manual, destrutivo e está
fora de `migrations/`. Exportar dados antes. Faz DROP apenas dos objetos desta
fase, sem CASCADE; futuras dependências impedem um DROP acidental. Não é corrido
automaticamente em produção. O teste local verifica-o antes de reimportar.

Não executar os ficheiros de `supabase/tests/` na BD remota: contêm fixtures,
mesmo sendo terminados por ROLLBACK. Primeiro os testes locais; só depois aplicar
a migration aditiva e importar no projeto remoto.
