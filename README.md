# Meliponi Brasil

Plataforma de **gestão, rastreabilidade e acompanhamento socioambiental na meliponicultura**. Conecta o manejo de colmeias, as equipes de campo, os locais de instalação e as adoções ao acompanhamento de resultados por organizações cliente.

`React 19` · `Vite 8` · `Tailwind CSS 4` · `Supabase` · `PostgreSQL`

**MVP r9 publicado em produção em novembro de 2026.** Este repositório apresenta um recorte público sanitizado do produto, com dados sintéticos e execução independente da produção.

![Administração de colmeias e equipe com dados sintéticos](docs/images/hives-team.png)

## Problema de negócio

A operação precisa responder a perguntas diferentes: quem é dono da colmeia, onde ela está instalada, quem realiza o manejo e qual organização a adota. O Meliponi Brasil organiza essas responsabilidades e seus históricos, apoiando o trabalho em campo, a rastreabilidade das divisões e a consulta de indicadores socioambientais.

## Funcionalidades por perfil

| Perfil | Principais atividades |
|---|---|
| Administrador | Operação unificada por contexto proprietário; colmeias, caixa e QR; equipe; propriedades/alocações; adoções; acessos de clientes e indicadores manuais. |
| Empresa | Consulta da própria operação, colmeias, equipe e detalhes de manejo. |
| Produtor | Leitura de QR, manejo com campos condicionais, divisão e confirmação da filha; consulta dos registros preservados neste aparelho. |
| Cliente | Consulta da organização, adoções, histórico autorizado e seis indicadores com CSV, em uma área somente leitura. |

## Interface

A [galeria com nove cenas](docs/interface.md) apresenta os fluxos administrativos, o trabalho de campo e a experiência do cliente com um dataset sintético compartilhado.

![Indicadores manuais da organização cliente, com valores sintéticos](docs/images/client-indicators.png)

<img src="docs/images/producer-mobile.png" width="300" alt="Formulário mobile do produtor com câmera simulada e campos de manejo" />

## Regras de negócio e modelagem

- Instalação física e adoção comercial têm históricos separados, sem sobreposição de períodos para a mesma colmeia.
- O produtor atua por vínculo de equipe; não há atribuição individual por colmeia.
- Uma divisão confirma uma filha por operação; a mãe pode originar outras em operações futuras. Linhagem e caixa de nascimento permanecem protegidas.
- Colmeia inativa bloqueia novos manejos. Avaliações de saúde, alimento e postura são distintas do estado operacional.
- Os seis indicadores são informados manualmente por organização, com data de referência. Ausência de informação é diferente de zero.

[Fluxos e modelo conceitual](docs/product-and-workflows.md) · [Integridade de dados](docs/data-integrity.md).

## Arquitetura e stack

A interface React/PWA se comunica com Supabase Auth e PostgREST/RPCs. O PostgreSQL concentra o modelo relacional, a autorização e as transições de negócio. Leaflet, Recharts e LocalForage apoiam a visualização e a persistência local; scripts Node auxiliam a demonstração e os testes. [Arquitetura detalhada](docs/architecture.md).

## Segurança, autorização e integridade

Supabase Auth identifica a conta; grants, **Row Level Security (RLS)** e RPCs controlam o acesso aos dados. Constraints e triggers protegem as regras do modelo. A integridade temporal mantém os históricos físicos e comerciais, enquanto a **idempotência** permite recuperar manejos e divisões com a mesma identidade de tentativa. [Detalhes técnicos](docs/security-and-authorization.md).

## Resiliência operacional

O fluxo protege preenchimentos, filas e recibos por usuário, incluindo recuperação de confirmação incerta. **Pendente no aparelho não significa enviado.** O QR da filha depende de confirmação remota, e a atualização do PWA considera formulários, envios e outras instâncias abertas. [Funcionamento e limites](docs/resilience.md).

## Qualidade e validação

As verificações abaixo foram executadas neste showcase:

| Verificação | Resultado |
|---|---|
| Testes puros/mock | **109 aprovados**, cobrindo payloads, filas, CSV, indicadores, políticas de atualização e outros contratos do recorte. |
| Checks integrados | **17 aprovados**, com Auth, PostgREST, RLS e RPCs reais em Supabase local isolado. |
| Cadeia de migrations | **20 reproduzidas** em ambiente Docker próprio. |

O candidato também passou por lint, build, conferência visual, sanitização e revisão independente. A [documentação de testes](docs/testing.md) detalha cobertura, comandos e resultados.

No projeto-fonte, a publicação adotou candidato revisado, congelamento, manifesto/hashes e conferência pública dos artefatos servidos. Os resultados da tabela pertencem ao recorte público, sem incorporar contagens históricas da suíte privada.

## Execução local

```bash
npm ci
npm run build
npm run demo
```

Abra `http://127.0.0.1:59739/admin`. A **demonstração visual** funciona sem Docker, simula Auth, API, câmera e recibos e recusa comandos de escrita. A **execução integrada** utiliza um [backend Supabase Docker isolado](docs/local-demo.md), com autenticação e contratos de banco reais locais.

## Limitações conhecidas

- As validações têm escopo delimitado: não equivalem a auditoria integral, garantia de ausência de vulnerabilidades ou comprovação de escalabilidade e maturidade operacional de longo prazo.
- Câmera física, sincronização em aparelho, troca entre versões instaladas e entrega de convites/e-mails em serviços reais não foram homologadas neste recorte.
- O suporte offline se concentra na persistência e recuperação do manejo; a leitura/validação inicial do QR exige conexão.
- O CSV operacional contém até 20 registros carregados; o CSV de indicadores exporta o último conjunto salvo. Os indicadores socioambientais são declarações manuais, não medições automáticas de impacto.

[Cobertura e pendências](docs/testing.md).

## Documentação complementar

[Arquitetura](docs/architecture.md) · [Galeria](docs/interface.md) · [Modelo e fluxos](docs/product-and-workflows.md) · [Segurança](docs/security-and-authorization.md) · [Integridade](docs/data-integrity.md) · [Resiliência](docs/resilience.md) · [Ambiente local](docs/local-demo.md).