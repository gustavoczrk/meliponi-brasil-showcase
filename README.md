# Meliponi Brasil

Este repositório é uma vitrine técnica pública e sanitizada do projeto Meliponi Brasil. Ele reúne o frontend funcional e as migrations atuais, sem dados operacionais reais, credenciais ou vínculo com um projeto Supabase hospedado. O projeto-fonte permanece como referência funcional e visual; este recorte não representa um ambiente produtivo.

> **Status:** projeto em desenvolvimento. O frontend passa por lint, build e testes unitários locais, e as 11 migrations do showcase foram reproduzidas com sucesso em uma instância local descartável do Supabase. A suíte completa de autorização do projeto-fonte não está incluída neste recorte público.

## Interface

As capturas abaixo foram produzidas no ambiente local do showcase com dados exclusivamente sintéticos; nenhum dado operacional real foi incluído.

### Visão administrativa

Visão consolidada de organizações parceiras, colmeias cadastradas e atividade operacional.

![Dashboard administrativo com identidade visual, indicadores e mapa operacional](docs/images/admin-dashboard.png)

### Operação geográfica

Distribuição geográfica das colmeias ativas e relação de organizações acompanhadas pela administração.

![Mapa operacional das colmeias ativas e listagem de organizações parceiras](docs/images/admin-operational-map.png)

### Detalhes da colmeia

Contexto operacional da SC-001 com status, ações disponíveis, metadados e localização dos manejos.

![Detalhes da colmeia SC-001 com status, ações e visualização geoespacial](docs/images/hive-details.png)

### Histórico de campo

Histórico cronológico dos manejos, reunindo saúde, alimento, postura, observações e coordenadas registradas em campo.

![Timeline de manejos da colmeia SC-001 com indicadores e registros de campo](docs/images/hive-timeline.png)

### Experiência pública

Certificado público de origem com empresa operadora, status, total de manejos e última inspeção.

![Página pública de rastreabilidade da colmeia SC-001](docs/images/public-traceability.png)

## Problema de negócio

No trabalho de campo, equipes precisam acompanhar colmeias e registrar manejos mesmo quando a conexão é instável. A operação também precisa administrar períodos de adoção e oferecer rastreabilidade para organizações cliente e para o público.

Como administradores, empresas, produtores, clientes e visitantes usam o mesmo sistema em contextos diferentes, autenticação, autorização e separação de dados se tornaram partes importantes da evolução técnica da aplicação.

```mermaid
flowchart LR
  UI[React + PWA] --> API[Supabase Auth + API]
  API --> DB[(PostgreSQL)]
  DB --> RULES[Grants, RLS, funções, triggers e constraints]
```

## Pontos técnicos

- **Autenticação e contexto:** Supabase Auth estabelece a identidade da sessão; o banco combina `auth.uid()`, role e vínculos organizacionais para decidir o acesso.
- **Operação offline:** manejos de campo podem ser mantidos com `localforage` e sincronizados após normalização explícita do payload.
- **Identidade e modelagem:** `auth.users` representa a conta, `profiles` guarda o papel operacional e `clientes`/`cliente_usuarios` representam organizações cliente e seus membros.
- **Autorização:** grants limitam operações, RLS filtra linhas e funções/RPCs concentram transições; as rotas React organizam a interface, mas não autorizam acesso aos dados.
- **Integridade temporal:** adoções usam intervalos `[início, fim)`, constraint contra sobreposição e transferência transacional.

## Stack

React 19, Vite 8, Tailwind CSS 4, Supabase/PostgreSQL, React Router, Leaflet, Recharts, `localforage`, PWA/Workbox e Node Test Runner.

No projeto-fonte de desenvolvimento, em 03/09/2026, a suíte de integração/autorização registrou 85/85 testes passando; essa suíte completa ainda não está incluída neste showcase — veja [detalhes dos testes](docs/testing.md).

## Limitações conhecidas

- A cadeia de migrations e os fluxos centrais de Auth, RLS e RPC foram validados localmente; a suíte completa de integração do projeto-fonte permanece fora do recorte público.
- O showcase contém dois testes unitários puros; a suíte completa e CI ainda não foram incorporados.
- O repositório é um recorte sanitizado e não inclui fixtures, dados ou contexto operacional internos do projeto-fonte.

## Documentação

- [Arquitetura](docs/architecture.md)
- [Segurança e autorização](docs/security-and-authorization.md)
- [Testes](docs/testing.md)
- [Integridade de dados](docs/data-integrity.md)
