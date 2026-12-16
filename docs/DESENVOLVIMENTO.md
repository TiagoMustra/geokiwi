# Desenvolver e publicar o GeoKiwi

O [repositório](https://github.com/TiagoMustra/geokiwi) guarda o código. O Cloudflare Pages serve [geokiwi.pt](https://geokiwi.pt). O Supabase suporta contas, sincronização de progresso, Diário e classificações. A integração na main e a publicação do site são operações separadas.

## Preparar o ambiente

Usa Node.js 22.13+ e a versão do pnpm indicada em `package.json`. Executa os comandos na raiz do repositório, a pasta que contém esse ficheiro. Num computador novo, começa por clonar o repositório.

```sh
git clone https://github.com/TiagoMustra/geokiwi.git
cd geokiwi
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Abre o endereço indicado pelo Vite. Para testar contas, configura em `.env.local` o URL e a chave pública do projeto de teste segundo [Supabase](SUPABASE.md). Sem configuração, o frontend pode arrancar em modo convidado. O convidado do Diário usa uma [sessão anónima própria](daily-guest.md).

O Vite inclui as variáveis VITE_* no código entregue ao navegador. Usa apenas valores públicos. O mapa de aproximação carrega [cartografia externa](physical-map.md). O armazenamento local depende do navegador e do domínio.

## Preparar um pull request

1. Confere a branch, as alterações locais e a versão remota com `git status -sb` e `git fetch origin`. Para começar trabalho novo com a árvore limpa, atualiza a main com `git pull --ff-only origin main` na própria main e cria uma branch descritiva, por exemplo `git switch -c fix/hover-perfil`.
2. Revê `git diff`. Seleciona apenas os ficheiros ou blocos do pedido com `git add -p` e adiciona ficheiros novos pelos respetivos caminhos. Confirma `git diff --cached` e `git diff --cached --check`.
3. Executa `pnpm test` e `pnpm build`. Com `pnpm preview`, testa a versão compilada em desktop e telemóvel. Se houver alterações locais de outras tarefas, repete os testes numa cópia isolada do commit a entregar.
4. Faz o commit, envia a branch com `git push -u origin HEAD` e abre um pull request para a main protegida. Confirma a revisão integrada no GitHub.

Credenciais, ficheiros de ambiente locais, node_modules, dist e releases ficam fora do Git. Preserva as licenças dos dados distribuídos.

## Publicar no Cloudflare Pages

O projeto Pages chama-se `geokiwi` e a branch de produção é `main`. Usa uma cópia limpa da versão integrada. Confirma que `git rev-parse HEAD` e `git rev-parse origin/main` coincidem após atualizar as referências. Verifica também os ficheiros ignorados que possam entrar no build, em especial a configuração de produção e o conteúdo de `public/`.

1. Confirma o ambiente público do Supabase e as opções de produção. Verifica que o prebuild reconhece as credenciais públicas. Um build em modo convidado pode terminar com sucesso e omitir as contas.
2. Executa `pnpm test`. Se necessário, autentica o Wrangler com `npm run cloudflare:login`.
3. Executa `npm run cloudflare:deploy`. O script recompila a pasta de trabalho e publica `dist/`. A opção de branch do Wrangler define o destino da publicação. O conteúdo enviado vem dos ficheiros locais. Para produzir apenas um ZIP, usa `npm run cloudflare:package`.
4. Confirma o resultado em [geokiwi.pt](https://geokiwi.pt). Compara os caminhos e o conteúdo dos ficheiros JS e CSS referenciados no HTML com o build enviado. Testa a página inicial e o fluxo alterado. Regista o commit, o endereço da publicação e as verificações realizadas.

As migrações e Edge Functions do Supabase têm um ciclo de publicação próprio. Confirma a compatibilidade antes de ativar funcionalidades dependentes do servidor.

## Referências

- [Banco de conhecimento geral](geoguru.md)
- [Diário e validação no servidor](daily-phases5-6.md)
- [Publicação direta no Pages](https://developers.cloudflare.com/pages/get-started/direct-upload/)
- [Configuração do Wrangler](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)
- [Domínios personalizados](https://developers.cloudflare.com/pages/configuration/custom-domains/)
