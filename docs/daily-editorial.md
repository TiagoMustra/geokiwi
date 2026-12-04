# Diário · Seleção de temas

Cada pergunta mostra um enunciado curto, com a entidade e as condições juntas.
Os limites numéricos aparecem como `500k`, `1M`, `km²` ou na unidade adequada.
As perguntas já congeladas conservam o significado original quando são vistas
ou retomadas.

## Seleção e publicação

- Cinco perguntas por dia, uma fácil, três médias e uma difícil. Uma pergunta
  composta ocupa os seus dois temas.
- Máximo de três perguntas de países. Pelo menos duas de cidades, capitais
  ou territórios. Mínimo de 15 respostas por defeito.
- Interseções entre famílias diferentes. Cidades e capitais exigem contexto
  regional ou nacional. Territórios exigem administrador ou reino e um
  segundo filtro geográfico.
- O ficheiro `data/curated/daily-scope.yaml` retém os IDs anteriores que
  continuam elegíveis. `filters/daily-editorial.yaml` contém as definições
  novas. Todos os filtros novos ficam desligados. Ao importar com
  `--write`, os filtros fora da seleção são desativados sem eliminar os
  IDs, matches, associações ou desafios congelados.
- A elegibilidade editorial é distinta de uma publicação. O gerador real
  continua a exigir filtros ativos, fama e associações aprovadas. A
  simulação usa pontuação sintética.

## Dados

- As fronteiras terrestres usam os vizinhos soberanos já identificados no
  catálogo. Um vizinho específico é indicado no enunciado pelo nome.
- A densidade usa o top/bottom 20 entre países do catálogo com valor do
  Banco Mundial em 2023. População urbana, esperança de vida e PIB nominal
  per capita em USD usam o mesmo ano. O índice de desenvolvimento humano
  vem da série de 2023 do PNUD. Os dados e checksums estão em
  `data/daily/editorial/country-indicators-2023.json`.
- As capitais de países são as mesmas entidades que as cidades. Essa seleção
  filtra a relação `capital_of` por país. A maior cidade usa a comparação
  disponível no Natural Earth. O critério costeiro da capital usa 20 km
  até à linha de costa marítima. A população combina observações datadas do
  Wikidata com estimativas do Natural Earth para as cidades sem valor
  Wikidata e o indicador pode representar perímetros diferentes.
- As cidades portuárias usam a função marítima 1 do UN/LOCODE. A
  correspondência combina ISO2, nome ou alias e coordenadas a até 25 km.
  São 86 cidades confirmadas, das quais 31 na Ásia, 21 nas Américas e 16 na
  Europa passam o mínimo regional. As outras entradas ficam desconhecidas.
- Os filtros de organização desportiva referem-se às sedes designadas de
  edições concluídas. Os Jogos Olímpicos incluem verão e inverno e o
  Mundial refere-se à competição masculina sénior. Sedes históricas são
  associadas ao território atual onde se situam.
- Territórios têm atributos próprios. As Ilhas Faroé e a Gronelândia são
  associadas ao Reino da Dinamarca, e Aruba, Curaçau e Sint Maarten ao
  Reino dos Países Baixos. A livre associação das Ilhas Cook e de Niue
  não equivale a administração pela Nova Zelândia. Com o catálogo atual,
  nenhuma combinação de território por administrador chega a 15.

## Em revisão

A seleção guarda também critérios desejados para os quais ainda faltam
dados ou revisão. Estes ficam inelegíveis e desativados.

| Critério | Falta para o usar |
| --- | --- |
| Inglês, francês, espanhol, árabe, português e russo oficiais | Rever a cobertura das línguas nacionais e regionais. O filtro direto «inglês não é língua oficial» exige uma classificação confirmada. |
| Cores totais e símbolos de bandeiras | Rever o total incluindo pequenos elementos e cores fora da paleta atual. A estrela revista e os filtros de branco, preto e amarelo já existem. Os restantes símbolos e listas horizontais/verticais aguardam validação. |
| Costa por oceano/mar, altitude média de um país | Validar a interseção entre costa e região marítima e obter uma série comparável de altitude média. |
| Monarquias e repúblicas, casamento entre pessoas do mesmo sexo, liderança feminina, agências espaciais e proibição de álcool | Fixar definição, data e fonte país a país. |
| Grandes Prémios de Fórmula 1 e medalhas olímpicas | Verificar o histórico completo de sedes e a contagem por comité/país, incluindo as regras históricas. |
| Cidades que já foram capitais de outro país | Confirmar municípios, estados históricos e datas. |
| Mais ex-colónias e mais cidades por país | Aumentar a cobertura antes de usar as listas abaixo do mínimo. |

## Ver localmente

```sh
pnpm daily:report:enrichment
pnpm daily:generate --fixture --preview --from=2026-11-21 --to=2026-11-27 --seed=editorial-2026-11
```

Os relatórios de contagem, combinações e pontuação aparecem em
`.tools/daily-challenges/`. A pré-visualização isolada do cartão em
`.tools/daily-ui/index.html` usa o servidor Vite local e não altera as
tentativas na base de testes.

## Fontes

- [Banco Mundial · Indicadores](https://data.worldbank.org/indicator) e [PNUD · IDH](https://hdr.undp.org/data-center/human-development-index)
- [UNECE · UN/LOCODE](https://unlocode.unece.org/publications/) e [Natural Earth · Populated Places](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/)
- [Comité Olímpico Internacional · Jogos anteriores](https://www.olympics.com/ioc/documents/olympic-games/past-olympic-games-documents?displayAsWebViewlight=true) e [FIFA · Edições anteriores do Mundial](https://www.archives.fifa.com/fifa_world_cup)
