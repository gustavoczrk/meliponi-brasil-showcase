# Segurança e autorização

## Autenticação não é autorização

Supabase Auth autentica a conta e fornece `auth.uid()`. O papel e os vínculos usados para autorizar ações ficam no PostgreSQL. `ProtectedRoute.jsx` melhora navegação e apresentação, mas não é a barreira de acesso aos dados.

No banco, a decisão combina:

- grants de tabela, coluna e função;
- políticas RLS ligadas a `auth.uid()`, papel e organização;
- funções/RPCs com permissões explícitas;
- triggers e constraints para impedir estados inválidos.

## Controles evidenciados nas migrations

- [Criação de profiles](../supabase/migrations/20260828115910_harden_profile_creation.sql): remove `INSERT` de `anon` e `authenticated` e elimina políticas que permitiam criação manual. O trigger de Auth cria o profile padrão; promoções passam por fluxos controlados.
- [Criação de colmeias](../supabase/migrations/20260828122650_harden_hive_creation.sql): exige que a conta empresa seja dona da colmeia criada.
- [Redução de grants](../supabase/migrations/20260831113715_reduce_legacy_grants.sql): revoga privilégios amplos legados e defaults automáticos para `anon` e `authenticated`.
- [Isolamento organizacional](../supabase/migrations/20260831130000_add_client_organizations.sql): RLS e grants por coluna protegem organizações e memberships. As políticas de colmeias e manejos do [baseline](../supabase/migrations/20260827000000_v2_baseline_remote_observed.sql) filtram empresa e produtor.
- [Escopo de `row_security`](../supabase/migrations/20260901120000_scope_auth_user_role_row_security.sql): configura `row_security = off` apenas no contexto de `auth_user_role()`. RPCs invoker posteriores restauram `row_security = on` antes de comandos protegidos.
- [Preparação de usuário cliente](../supabase/migrations/20260902120000_prepare_client_user.sql): função invoker exclusiva para admin, valida estados possíveis e mantém profile e membership coerentes.

## Limitações

A configuração Auth permissiva em `supabase/config.toml` é apenas local. As migrations foram reproduzidas localmente, mas esta etapa não executou a suíte de autorização nem revisão adversarial. A RPC anônima de rastreio e os metadados que ela expõe devem continuar recebendo revisão conforme o produto evolui. Afirmações sobre autorização aqui descrevem mecanismos presentes no código, não uma garantia abrangente.
