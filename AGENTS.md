# Projeto: jogo diário de geografia (estilo Krillion/Geogrid)

## Conceito
Cinco perguntas curtas. O jogador escreve uma entidade que cumpre os critérios.
Respostas menos comuns dão mais pontos.

## Regras do diário

- Cinco perguntas por dia, uma fácil, três médias e uma difícil. Cada tema
  aparece uma vez no máximo, incluindo os operandos das perguntas compostas.
- Até três perguntas sobre países e pelo menos duas sobre cidades, capitais ou
  territórios. O mínimo por tema é configurável e tem valor predefinido 15.
- Tipos permitidos: filtro simples, interseção de duas famílias diferentes e
  filtro com contexto regional. Factos negativos explícitos podem ser filtros
  normais. Um dado em falta não pode ser interpretado como falso.
- Cidades e capitais exigem região ou país. Territórios exigem administrador e
  um critério geográfico adicional. Territórios têm dados próprios.
- Mostrar um enunciado curto e o campo de resposta. Usar 500k, 1M, km² e outras
  unidades compactas quando aplicável.

## Catálogo editorial

O catálogo vigente é descrito em `data/curated/daily-scope.yaml` e
`filters/daily-editorial.yaml`. O gerador e a ativação por CLI respeitam esta
seleção. IDs anteriores ficam preservados e os filtros fora da seleção ficam
desativados na importação explícita. Filtros novos começam desativados.

Monumentos, subdivisões, montanhas, rios e lagos, ilhas partilhadas, mares e
estreitos, desertos e UNESCO aguardam deliberação. Parques nacionais,
aeroportos, pontes e exclusão como operação estão fora do modo.

## Raridade
- Validade das respostas vem SEMPRE de dados (Wikidata, Natural Earth, World Bank,
  CIA Factbook). Nunca de um LLM.
- Peso de cada resposta = (fama × associação_com_o_filtro)^alpha, alpha entre 1.5 e 2.
- fama: média logarítmica de 2-3 anos de pageviews da Wikipédia + sitelinks Wikidata + população.
- associação: estimativa 0-1 por (entidade, filtro), gerada em lote por LLM e revista à mão.
  Em filtros de bandeira, calcular objetivamente quando possível.
- p = peso / soma dos pesos das respostas válidas da pergunta.
- Pontos por tier ou -log(p), nunca a percentagem crua.
- Com jogadores: p_final = (K·p_est + n_resposta) / (K + n_total), K entre 10 e 15,
  mais um fator de correção por entidade a nível global.

## Stack e infraestrutura
- A base de dados já existe: Supabase (Postgres), já ligada à app. Este modo é MAIS UM
  MODO DE JOGO da app existente, não um projeto novo.
- Reutilizar tabelas existentes (países, cidades, etc.). Nunca alterar nem apagar tabelas
  ou colunas existentes sem aprovação explícita.
- Tudo o que for novo vai em migrations, com prefixo `daily_` nas tabelas novas.
- Tabelas novas com RLS ativado: leitura pública para o que a app consome,
  escrita apenas com service_role.
- Scripts de processamento pesado (fama, associação por LLM, geração de desafios)
  correm offline e escrevem no Supabase. A app só lê.
- A service_role key nunca entra no código da app nem é commitada. Fica em .env local.
- O desafio de cada dia é pré-gerado e guardado numa tabela (uma linha por data).

## Convenções
- Cada fase deve ter testes e um comando para a validar.
- Não avances para além da tarefa pedida.
- Antes de qualquer migration, mostra o SQL e espera confirmação.

## Daily — regras da fase 1
- `daily_entity_filters.matches` é sempre regenerado por script; nunca corrigir à mão.
- Correções manuais usam `override` JSONB com `value` booleano e `reason` não vazio.
  Regenerar matches preserva overrides; validade efetiva usa override quando existe.
- Fronteiras de países só contam vizinhos que também sejam países do catálogo.
  Guardar todas as fronteiras originais e sinalizar referências fora do catálogo.
- Tabelas novas deste modo usam `daily_`. Nesta fase só existem `daily_entities`,
  `daily_filters` e `daily_entity_filters`; matches são privados, só service_role.
- Filtros começam desativados; a primeira ativação congela a definição para sempre.
  Desativar não descongela. Outra regra exige outro ID.
- Rollbacks manuais ficam em `supabase/rollbacks/`, com o mesmo prefixo da migration,
  fora de `supabase/migrations/`, sem CASCADE e sem tocar nas tabelas anteriores.
- Testar primeiro em Supabase LOCAL. Na primeira falha de teste, parar e mostrar o erro;
  nunca aplicar no remoto antes dos testes passarem. Nunca fazer reset remoto.
- Comandos: `pnpm daily:test:local` e `pnpm daily:report` em `codigo/`.
- Não fazer commits sem autorização explícita do utilizador.

## Daily — fases 2–4
- Capitais são relações para as mesmas entidades de cidade; QID é único. Uma
  entidade país/território pode ter também a função city sem duplicação.
- Fontes curadas ficam em data/curated/*.yaml com data, definição e fontes;
  snapshots têm checksum. Desconhecido não é false/0/array vazio.
- matches continua regenerado por script; validade nunca é decidida por LLM.
- Reimportar catálogo preserva fama; regenerar matches preserva overrides e
  associações revistas quando válidas. Perda de dados revistos exige resolver a fonte.
- Fama guarda componentes, pesos redistribuídos, janela e model_version.
- Associação só é elegível com objective, manual ou llm_reviewed; estes dois últimos
  exigem reviewed_at. llm_draft nunca é usado para pontuação.
- Gemini só é executado com --run-llm; chave em .env.daily.remote ignorado.
- daily:test:enrichment valida localmente antes de importar no remoto.
- Fases 2–4 usam as três tabelas daily_* existentes, sem novo DDL. Rollback segue
  supabase/rollbacks/ e nunca é executado automaticamente no remoto.
