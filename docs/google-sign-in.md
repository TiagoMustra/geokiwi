# Login com Google no GeoKiwi

O botão usa o OAuth do Supabase Auth. A configuração do Google fica no
Supabase e a conta continua a usar o mesmo sistema de perfil, progresso e
streak. Com o mesmo email confirmado, o Supabase pode associar a identidade
Google à conta de email já existente.

## Configurar no Supabase real

1. Abre [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients).
   Configura o consentimento da app com o nome GeoKiwi e audiência externa.
   Em modo Testing, adiciona as contas que vão testar. Quando o fluxo estiver
   validado, publica o ecrã de consentimento para permitir o acesso ao público.
2. Cria um cliente OAuth do tipo **Web application**. Usa
   `https://geokiwi.pt` em **Authorized JavaScript origins** e
   `https://ngoldetzdfrbrsqpcwdv.supabase.co/auth/v1/callback` em
   **Authorized redirect URIs**.
3. No [Supabase → Auth Providers](https://supabase.com/dashboard/project/ngoldetzdfrbrsqpcwdv/auth/providers),
   abre **Google**, cola o Client ID e o Client Secret diretamente no painel
   e ativa o provedor.
4. Confirma que `https://geokiwi.pt/` está configurado como Site URL ou
   redirect permitido no Supabase. Se usares outro domínio do GeoKiwi,
   adiciona a origem e a URL de retorno exatas.

O Client Secret não pertence ao frontend, às variáveis VITE, ao Git nem ao
chat. O callback da Google aponta para Supabase Auth, que devolve o jogador
ao GeoKiwi. A integração só fica visível no site real depois da publicação
do frontend.

## Testar o Diário localmente

A stack local tem as suas próprias contas e streak. O acesso por email
continua disponível. Para testar Google contra essa stack, cria um cliente
OAuth separado e regista `http://127.0.0.1:56321/auth/v1/callback` na Google.
Em `supabase/config.toml`, inclui `http://127.0.0.1:5173/` nos redirects
permitidos e configura o provedor:

```toml
[auth.external.google]
enabled = true
client_id = "O_CLIENT_ID_LOCAL"
secret = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET)"
```

Define o segredo no ambiente local e reinicia a stack. Usa uma conta Google
de teste. O login local fica separado das contas do site real.

- [Configuração Google no Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
- [Ligação de identidades por email](https://supabase.com/docs/guides/auth/auth-identity-linking)
