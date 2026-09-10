# Testes

## Incluído no showcase

`tests/unit/manejoPayload.test.mjs` contém dois testes JavaScript puros, executados pelo Node Test Runner:

1. preserva payload atual, converte `created_at` legado em `ocorrido_em` e não muta a entrada;
2. rejeita payload offline sem timestamp de ocorrência válido.

Execute com:

```bash
npm test
npm run test:unit
```

Os dois scripts executam o mesmo arquivo. Em 04/09/2026, ambos passaram com 2/2 testes, assim como `npm run lint` e `npm run build`.

## Histórico do projeto de desenvolvimento

A última validação registrada no projeto-fonte reportou **85/85 testes passando localmente em 03/09/2026**. Esse número representa predominantemente testes de integração e autorização contra Supabase local; não são 85 testes de browser/E2E.

A suíte completa ainda não foi incorporada ao showcase porque depende de fixtures, `service_role`, Docker, Supabase Auth e reset controlado do banco. Esses materiais ficam para uma segunda etapa. Atualmente não existe CI versionado.

## Validação local das migrations

Em 04/09/2026, as 11 migrations públicas foram aplicadas na inicialização e reproduzidas por dois resets consecutivos de uma stack Supabase local descartável, sem seed ou dados de demonstração. Smoke checks confirmaram tabelas, RLS, policies, funções, triggers e constraints principais; isso não substitui a suíte de integração/autorização.

## Validações pendentes

- portar e executar a suíte de integração/autorização com fixtures sintéticas;
- acrescentar cobertura de componentes e fluxos de browser quando o escopo for definido.
