# Resultado do candidato —27/11/2026

Lote local concluído e revisado. **Aguardando aceite do candidato antes de commit/push.** Raiz/origin do showcase conferidos antes das operações Git; main preservada e index vazio. Nenhuma alteração remota ou nova release do aplicativo.

## Alterações

README orientado a produto, problema real e quatro perfis; galeria9 cenas; documentação de modelo/fluxos, arquitetura, segurança, integridade, resiliência e reprodução. Frontend de referência r9 com identidade própria,20 migrations, função de convite e testes públicos. Assets de runtime selecionados, sem copiar masters ou diretórios privados de evidência/operação. Nenhuma dependência nova adicionada ao produto.

## Verificações executadas no showcase

| Verificação | Resultado |
|---|---|
| npm run lint | PASS, incluindo scripts/testes mjs e frontend |
| npm run build | PASS, configuração placeholder loopback,9 precache |
| npm run test:unit |109 PASS puros/mock/estáticos |
| Supabase Docker próprio |20 migrations reproduzidas, projeto/labels/portas guardados |
| npm run test:local |17 PASS com Auth/PostgREST/RLS/RPC locais reais |
| npm run test:guard |PASS: sentinela preexistente preservada na execução recusada |
| npm run screenshots |9 cenas compiladas simuladas PASS, sem rede externa |
| npm run test:demo |5 checks dirigidos de mocks/páginas PASS |
| npm run test:build |5 checks sem fixtures PASS; primeiro SW nativo |
| npm run check:sanitize |PASS; conteúdo, UUIDs sintéticos, URLs, imagens, ignorados e index |
| Revisão independente |[APPROVE após correções](independent-review.md) |

[Unitários](unit-results.json) · [Integração](local-contracts.json) · [Guarda](guard-results.json) · [Galeria](visual-results.json) · [Mocks](demo-contracts.json) · [Build nativo](build-smoke.json) · [Sanitização](sanitization.json).

Os resultados não são somados como cobertura total. A integração não envia convites/e-mails externos, não é teste de carga nem suíte completa de autorização. As imagens simulam Auth/API/câmera/recibos e base cartográfica; não comprovam operação física. O smoke nativo não ensaia troca entre versões instaladas. Avisos de chunk grande/inlineDynamicImports permanecem conhecidos.

Falhas de preparação foram diagnosticadas: import relativo do loader, porta reservada no Windows, campo created_at extra no payload de teste, build anterior à mudança de porta, espera assíncrona de IndexedDB e janela curta inicial de SW. Correções ficaram no recorte/harness; o teste de SW passou em nova execução com espera explícita maior. Nenhuma falha intermediária foi contada como PASS.

## Sanitização e preservação

Sem credenciais/configuração produtiva, identificadores reais, documentos operacionais privados, logs/evidências privados, bundles produtivos ou arquivos de ambiente. `.env.example` só tem placeholders locais. `.runtime/actors.json` contém exclusivamente acesso sintético efêmero da stack local e permanece ignorado, assim como perfis do browser, diagnósticos, dist e caches Supabase. Dependências/cache/browser não foram submetidos a uma auditoria forense de todo conteúdo; não integram o conjunto a publicar.

[Preservação do fonte](source-preservation.json):133 fontes e artefatos r9/rollback conferidos por leitura externa, sem registrar caminhos, configuração ou contas privadas neste repositório. Nenhuma operação em produção. Docker já existente foi preservado; testes usaram somente a stack própria do showcase.

## Próximo passo

Revisar README, galeria e candidato local. Descrição/topics em [sugestão](../github-metadata.md), ainda não aplicados. Commit e push somente após aceite explícito; não há desenvolvimento adicional proposto.