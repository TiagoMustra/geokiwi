# Diário como convidado

A opção de convidado cria uma sessão anónima de Supabase Auth quando o
jogador escolhe jogar. O servidor aplica as mesmas regras do Diário,
incluindo uma tentativa por identidade por dia. A sessão fica guardada
separadamente no navegador. Não usa emails da conta, não importa o
resultado para o perfil pessoal e não altera a streak de uma conta
existente. Apagar o armazenamento ou mudar de navegador perde o acesso à
tentativa de convidado.

## Teste local

O provedor anónimo está ativado no `supabase/config.toml` da stack Docker.
Arranca o Supabase, a função e o Vite com a configuração pública local.
Abre o Diário sem iniciar sessão e escolhe **Jogar como convidado**.
Se não existir uma pergunta publicada nesse ambiente, carrega o preview
sintético com `node scripts/daily/seed-local-preview.mjs <ficheiro-preview>`.

## Preparação para produção

Sessões anónimas têm o papel Postgres `authenticated`, tal como contas
normais. O [SQL proposto](sql/daily-guest-account-scope-proposed.sql)
reserva o perfil, fotografias e gravação de progresso dos outros modos
para contas permanentes. O Diário mantém as permissões atuais e valida
a identidade de convidado no servidor.

Depois de aprovar e testar esse SQL, a publicação envolve ativar o
provedor anónimo no Supabase do GeoKiwi e publicar a função e o frontend.
Consultar [Supabase Auth · Anonymous Sign-Ins](https://supabase.com/docs/guides/auth/auth-anonymous)
para gestão de quotas e sessões.
