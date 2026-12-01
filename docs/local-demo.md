# Reprodução local

Requisitos: Node24 (versão usada na validação), npm e dependências instaladas com `npm ci`. Para a galeria automatizada, Chromium ou Microsoft Edge instalado; `SHOWCASE_BROWSER` pode apontar para o executável. Nenhum arquivo do projeto-fonte é necessário.

## Demonstração visual — sem Docker

```bash
npm ci
npm run build
npm run demo
```

Abra `http://127.0.0.1:59739/admin`. Rotas disponíveis: `/admin/operacao`, `/admin/propriedades`, `/admin/adocoes`, `/admin/colmeias/d0000000-0000-4000-8000-000000000030`, `/cliente`, `/empresa/colmeias`, `/produtor`, `/produtor/registros` e `/produtor/scanner?scan=1`.

O perfil sintético é escolhido pela área. Em Colmeias e equipe, selecione Operação Horizonte. No scanner, `scan=1` oferece leitura/câmera simuladas. A demo contém somente leitura: salvar/executar comandos mostra recusa, não sucesso fictício. `?state=empty` mostra vazios; `?state=error` simula falha dos indicadores.

O servidor injeta fixtures antes da inicialização da aplicação compilada e usa base cartográfica ilustrativa local. Não há login real nem conexão com Supabase. Cada origin mantém somente os dados sintéticos do navegador de teste; não usar o origin do aplicativo real.

## Backend real local — Docker isolado

```bash
npm run backend:start
npm run test:local
npm run dev:local
```

A configuração usa projeto **meliponi-showcase-r9**, API57321, PostgreSQL57322, Studio57323 e caixa de e-mail local57324; analytics57327. A UI integrada inicia em `http://127.0.0.1:5173`. Containers/volumes têm o sufixo do projeto. Portas devem estar livres; no Windows, confira também reservas do sistema. Não mude para projeto hospedado nem reutilize o banco de outro projeto.

`backend:start` aplica a cadeia20 migrations ao criar a stack própria. Não executa reset. `test:local` usa credenciais locais da CLI em memória, exige label/alvo próprios e cria exclusivamente atores sintéticos. O bootstrap de profiles é privilegiado e local, sem alterar migrations ou permissões. Credenciais efêmeras dos atores ficam em `.runtime/actors.json`, ignorado; nunca publique esse arquivo. Elas permitem login manual dos e-mails `@example.test` no ambiente integrado.

O seed recusa um dataset Auth inesperado. Os testes removem somente a colmeia/manejo/filha criados para seus checks, preservando a base sintética. Não execute resets para resolver uma falha: inspecione o container/volume correto. A UI integrada permite mutações locais; alterações manuais podem mudar as expectativas dos testes.

```bash
npm run backend:stop
```

Encerra somente a stack própria e preserva volumes. Nenhum Docker local é necessário para build, testes puros ou demo simulada. Convite por função e entrega real de e-mail não fazem parte da validação integrada atual.

## Capturas e verificações

```bash
npm run test:unit
npm run lint
npm run build
npm run screenshots
npm run test:demo
npm run test:build
npm run check:sanitize
```

As capturas usam servidor em porta loopback efêmera e perfil de browser próprio em `.runtime/`; não abrem a sessão pessoal do navegador. A documentação da [galeria](interface.md) informa os cenários. Os comandos não fazem deploy, commit ou push.