# Daily — dados, fama e associação

Esta entrega enriquece as três tabelas da fase 1. Não acrescenta migrations,
UI, gerador de desafios nem resultados diários. Nenhum filtro é ativado.

## Catálogo e fontes

528 entidades únicas: 197 países, 35 territórios e 296 novas cidades. Há 300
entidades com função de cidade: quatro já existem como país/território e são
reutilizadas, evitando duplicar QIDs. As capitais dos 197 países estão ligadas à
mesma entidade de cidade através de `capital_of` e `capital_city_ids` em attributes.
Os IDs e aliases anteriores, incluindo Kosovo 383 / xk / UNK, mantêm-se.

Fontes fixadas com checksum em `data/daily/phase2/manifest.json`; listas e
revisões em `data/curated/*.yaml`. Organizações usam listas oficiais e comparação
P463, com divergências no relatório. G20 conta 19 países, sem contar UE/UA como
países; Tratado da Antártida inclui todas as partes, não só consultivas.
Ex-URSS é histórico: a ausência de P463 atual não invalida a lista.

Línguas nacionais usam P37, excluindo declarações explicitamente regionais;
moedas P38; condução P1622. Valores originais Mledoze permanecem preservados.
História colonial tem definição explícita no YAML: só casos positivos revistos
são afirmados; ausência não significa nunca colonizado. P1365 é apenas evidência
candidata. Existem cinco exemplos positivos de exclaves; os restantes precisam
revisão. Não são inventados valores negativos para completar cobertura.

Linhas e hemisférios usam os polígonos Natural Earth, não o centro. As pequenas
ilhas são revistas separadamente: por exemplo, a geometria omite a ilha das Rolas;
o cruzamento do Equador em São Tomé fica desconhecido, em vez de falso.
Litoral de cidade é uma aproximação declarada: centro a até 20 km da costa;
18–22 km é incerto. Populações mantêm fonte/ano e podem ter limites urbanos
incomparáveis. Hong Kong e Saara Ocidental ainda têm ligações de capital a rever.

## Fama

`daily:fame` consulta artigos EN/PT/ES/FR por sitelinks do QID. Janela inicial:
novembro de 2024 a outubro de 2026, 24 meses completos. Média aparada: retirar
10% em cada extremo de cada série e somar os idiomas. Cache local ignorada em
`.tools/daily-cache`, user-agent identificado, intervalo e retries/backoff.

Fórmula: 0.5 log1p(pageviews) + 0.3 log1p(sitelinks) + 0.2 log1p(população).
Pesos ausentes são redistribuídos; normalização pelo máximo global para (0,1].
`log1p` permite zero observado. Erros HTTP não são convertidos em zero.
`fame_components` guarda séries, pesos, fontes e modelo; o snapshot guarda checksum
do catálogo. Reimportar entidades preserva fama. Ajustes usam
`data/curated/fame-overrides.yaml`, com motivo e data. Dois QIDs de cidade não têm
artigo nos quatro idiomas: zero observado de artigos, sinalizados para revisão.

## Associação

Bandeiras: rasterização dos SVGs locais com checksum e medição da área das cores.
Estrelas: máscaras explícitas em 18 bandeiras; os outros casos são desconhecidos,
não negativos. Associação = raiz quadrada da fração de área. Croácia ~0.029.
As máscaras não constituem um inventário completo de bandeiras com estrelas.

Gemini está preparado mas NÃO foi executado. Cada filtro recebe a lista completa
de matches=true num único pedido. JSON validado, IDs estranhos/duplicados/valores
inválidos rejeitados. Nunca decide validade. Resultados ficam `llm_draft`.
Cache por modelo+prompt, rate limit e orçamento diário configuráveis. Free tier
depende da disponibilidade e quotas da conta/modelo; confirmar antes de executar.

Quando houver chave, colocá-la em `.env.daily.remote` ignorado, nunca VITE_*:

```dotenv
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.8-flash
GEMINI_RPM=2
GEMINI_DAILY_REQUEST_LIMIT=20
```

Só `--run-llm` permite pedidos Gemini. Sem essa opção apenas prepara prompts,
reutiliza cache existente e calcula bandeiras. Correções em
`association-overrides.yaml`, com método manual/llm_reviewed, motivo e data.
Elegíveis apenas objective/manual/llm_reviewed; draft nunca é elegível.

## Comandos

```sh
pnpm daily:build:enrichment
pnpm daily:report:enrichment
pnpm daily:fame
pnpm daily:associations
pnpm daily:review
pnpm daily:test:local
pnpm daily:test:enrichment
```

O build usa snapshots locais; `daily:fetch:enrichment` atualiza fontes públicas
antes de reconstruir. Ambos os testes usam apenas Supabase local. O segundo
verifica catálogo, geometria, fama, bandeiras, validação JSON, idempotência,
preservação de correções, paridade REST/SQL e importação de fama/associações.

Importação REST com chave de serviço local ignorada: comandos da fase 1 com
`--write --target=remote`, depois `daily:fame` e `daily:associations` com as mesmas
opções. Alternativa: `daily:export:sql` gera DML em `.tools/` para ligação SQL de
confiança. Não executa SQL automaticamente. Exportação em blocos respeita limites
da integração. Não usar `supabase db push` sem reconciliar o histórico remoto:
a fase 1 foi aplicada pela integração e tem um timestamp remoto próprio.

## Relatórios

- `reports/daily-phase2.json`: cobertura, divergências, lacunas e contagem por filtro.
- `reports/daily-phase2-combinations.csv`: todas as combinações compatíveis,
  interseção e exclusões, incluindo as que não atingem o mínimo por tema.
- `reports/daily-fame.json`: top/bottom 30 países/cidades e 20 desvios de sinais.
- `reports/daily-association-review.csv`: associação vs fama e casos suspeitos.
- `reports/daily-overview.md`: resumo legível para revisão.

As contagens acima do mínimo são candidatas, não aprovação editorial. Casos
incompletos/duvidosos permanecem documentados e todos os filtros desativados.
