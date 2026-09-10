# Integridade de dados

## Relações e histórico

O schema usa chaves estrangeiras e constraints para manter relações entre identidades, colmeias, manejos, clientes e adoções. A migration [preserve_hive_management_history](../supabase/migrations/20260828125103_preserve_hive_management_history.sql) troca a exclusão em cascata de manejos por `ON DELETE RESTRICT`, preservando histórico ligado à colmeia.

Em organizações cliente, `cliente_usuarios.profile_id` é único: um profile não pode pertencer simultaneamente a duas organizações. A exclusão de um cliente referenciado é restrita, enquanto a remoção da identidade elimina o membership correspondente.

## Adoções temporais

A migration [add_commercial_adoptions](../supabase/migrations/20260831200000_add_commercial_adoptions.sql) modela vigência com `tstzrange(inicio, fim, '[)')`:

- o início pertence ao intervalo e o fim não;
- `fim` deve ser posterior a `inicio`;
- uma constraint de exclusão GiST impede sobreposição de adoções para a mesma colmeia;
- `transferir_adocao` bloqueia a linha vigente com `FOR UPDATE`, encerra o intervalo anterior e insere o novo na mesma transação da chamada.

## Tempo do manejo

A migration [add_management_event_time](../supabase/migrations/20260901000000_add_management_event_time.sql) introduz `ocorrido_em`, exige o campo em novas inserções autorizadas e limita as colunas graváveis. O normalizador do frontend converte itens offline legados de `created_at` para `ocorrido_em` antes da sincronização.

## Limitações

`ocorrido_em` permanece anulável no schema para compatibilidade com registros anteriores. O baseline também documenta a ausência de chave estrangeira para `profiles.empresa_id` no estado observado. As migrations foram reproduzidas localmente duas vezes; o comportamento completo ainda precisa da suíte de integração.
