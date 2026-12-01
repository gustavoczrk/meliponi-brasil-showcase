# Arquitetura

O showcase preserva as áreas admin, empresa, produtor e cliente da referência r9. Rotas e navegação estão em `src/App.jsx`. Componentes/tokens são compartilhados; as responsabilidades por perfil continuam diferentes.

```mermaid
flowchart LR
  UI[Browser React e PWA] --> AUTH[Supabase Auth]
  UI --> API[PostgREST e RPCs]
  AUTH --> DB[(PostgreSQL)]
  API --> DB
  UI --> LOCAL[IndexedDB: fila e recibos]
  DB --> RULES[Grants, RLS, constraints e triggers]
```

Não há servidor Node/Express de produto nem ORM. A função `invite-client-user` é uma integração Supabase/Deno; credencial administrativa fica no runtime seguro, nunca no frontend. `scripts/` contém ferramentas locais.

## Módulos

- `src/pages/admin/AdminOperacao.jsx`: contexto explícito, colmeias, estado e equipe.
- `AdminPropriedades.jsx` e `AdminAdocoes.jsx`: operações físicas e comerciais independentes.
- `ClienteIndicadores.jsx` e `AdminClienteIndicadores.jsx`: consulta, edição revisada e CSV manual por organização.
- `ManejoFields`, `ManejoTimeline` e `ColmeiaOrigem`: formulário, leitura e linhagem.
- `ProdutorSession`, `ProdutorScanner` e `ProdutorRegistros`: operação atual separada dos registros deste aparelho.
- `src/pwa/`: política e proteções de atualização; `src/utils/offlineManejos.js`: fila e recuperação.

## Dois modos locais

1. **Demo visual:** serve o build com injeção de fixtures, câmera e sessão sintéticas e base cartográfica ilustrativa local. SW desabilitado somente na fixture. Nenhuma chamada ao backend ou escrita real. O HTML injetado pertence ao servidor de demonstração, não ao build comum.
2. **Backend integrado:** stack Supabase Docker própria,20 migrations, Auth real local e PostgREST/RPC/RLS. `npm run dev:local` injeta configuração da stack em memória. Nenhum arquivo privado é necessário.

O build comum tem identificação `showcase-r9`, distinta do artefato operacional. Ele contém somente configuração placeholder loopback; não é um pacote produtivo e não é uma nova release do produto.