# Arquitetura

## Visão geral

O frontend é uma aplicação React/Vite. Ele usa Supabase Auth para sessão e o cliente Supabase para consultas, comandos e RPCs. O PostgreSQL concentra o modelo relacional, a autorização por linha e as invariantes de dados. O PWA oferece instalação e suporte ao fluxo offline de manejos.

```text
React/PWA -> Supabase Auth e Data API -> PostgreSQL
                                         |-- grants e RLS
                                         |-- funções e triggers
                                         `-- chaves e constraints
```

## Identidade e organizações

- `auth.users` representa a identidade autenticada.
- `profiles` guarda papel, nome e vínculos operacionais; o trigger `on_auth_user_created` cria o perfil inicial.
- Uma empresa operadora é representada por um profile de papel `empresa`; produtores usam `profiles.empresa_id`.
- Uma organização cliente é uma entidade própria em `clientes`; `cliente_usuarios` liga um profile a no máximo uma organização cliente.
- `adocoes` liga uma colmeia a uma organização cliente durante um intervalo temporal.

Essa separação evita tratar conta autenticada e organização comercial como a mesma entidade. As evidências principais estão em [baseline](../supabase/migrations/20260827000000_v2_baseline_remote_observed.sql), [organizações cliente](../supabase/migrations/20260831130000_add_client_organizations.sql), [papel cliente](../supabase/migrations/20260831160000_add_client_user_role.sql) e [preparação de usuário cliente](../supabase/migrations/20260902120000_prepare_client_user.sql).

## Fluxos relevantes

- Login e recuperação de senha usam Supabase Auth; `AuthContext` carrega o profile para adaptar a interface.
- Empresas consultam suas colmeias e equipes; produtores registram manejos apenas para colmeias compatíveis com o vínculo de empresa segundo RLS.
- Administradores gerenciam organizações cliente e adoções por operações autorizadas no banco.
- O rastreio público usa uma RPC com retorno limitado, em vez de leitura anônima direta das tabelas.

## Limites atuais

Não há backend de aplicação separado, observabilidade ou CI. A migration baseline registra que `profiles.empresa_id` não possuía chave estrangeira no estado observado. As 11 migrations foram reproduzidas duas vezes em Supabase local descartável em 04/09/2026; os fluxos autenticados ainda precisam da suíte de integração.
