# Testes e limites de evidência

## Executados neste showcase

- **109 testes públicos puros/mock**, em `tests/unit/`: payload, campos condicionais, fila/recuperação, apresentação de registros, estado admin, preferências de contexto, CSV/indicadores, política de atualização e handler de convite com doubles. Incluem checks estáticos de fontes; não são109 testes E2E nem109 casos de RLS real.
- **20 migrations reproduzidas** em uma stack Supabase Docker nova e isolada do showcase, sem usar o banco de outro projeto.
- **17 checks integrados**, em `tests/integration/contracts.local.test.mjs`: login Auth real local em cinco atores/quatro papéis, projeção anônima restrita, contexto/equipe admin, negativas de produtor/cliente, isolamento de empresa, cadastro admin, divisão/linhagem, retry idêntico/divergente, inatividade, exclusões temporais e revisão concorrente de indicadores.
- **Nove cenas compiladas**, em `scripts/capture.mjs`: componentes reais com Auth/API/câmera/recibos simulados, sem requests externos ou escrita de backend. Verificação de overflow, indicadores e ausência de erros de execução nas cenas capturadas. Não é auditoria completa de acessibilidade ou teste de aparelho físico.
- **Cinco checks do build sem fixtures**: login e navegação/POP em desktop/mobile e primeiro service worker nativo em loopback. Não cobrem troca de versões instaladas.
- **Cinco checks dirigidos da demo**: projeções de histórico/rastreio e páginas reais sem inventar manejos da filha. Simulação, não evidência de autorização.
- **Guarda de preservação local**: uma sentinela preexistente provocou recusa antes do cleanup e permaneceu intacta.
- Lint e build do próprio recorte. Avisos conhecidos do build: chunk grande e opção inlineDynamicImports depreciada; não significam garantia de desempenho.

Resultados e revisão do candidato em [review](review/). Os números representam esses recortes distintos e não devem ser somados como prova de qualidade total.

## Comandos reproduzíveis

`npm run test:unit`, `npm run lint`, `npm run build`, `npm run screenshots` e `npm run check:sanitize`. Para a integração, Docker e `npm run backend:start` antes de `npm run test:local`. [Instruções e efeitos](local-demo.md).

## Evidência histórica do projeto-fonte

O fonte possui MVP r9 publicado, com aceite visual, verificação pública por hashes e documentação operacional. Esse fato contextualiza o produto, mas seus relatórios privados, contas, logs, bundles e suítes completas não integram o showcase. Resultados de setembro do recorte antigo não foram reapresentados como cobertura atual. A demo visual não comprova operações produtivas.

O fluxo de publicação do fonte envolveu candidato aceito, congelamento, build, manifesto/hashes, revisão, upload manual e conferência pública de conteúdo/identidade/SW. Os17 arquivos do pacote incluíam16 conteúdos públicos e um `_headers` de configuração. Rodar os scripts deste repositório não reproduz esse deployment nem altera o produto.

## Limitações e falhas diagnosticadas

A suíte integrada é delimitada, sem ensaio completo de todas as permissões, envio de e-mail real, ataque adversarial, carga/escala ou longa operação. Os testes de política PWA são puros; não foi ensaiada aqui a troca de versões em aparelho instalado. A câmera da galeria é simulada.

Durante o porte: loader do teste admin precisou resolver um import relativo; uma faixa de portas estava reservada no Windows; o primeiro payload integrado tinha created_at extra e foi corrigido para o contrato real; a demo inicialmente apontava para o build anterior à correção de porta e foi reconstruída. Esses ajustes foram no recorte/harness, sem alteração do fonte privado ou de regras do produto. Falhas intermediárias não foram contadas como PASS.