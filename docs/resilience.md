# Resiliência operacional

O fluxo do produtor separa leitura/formulário, confirmação e registros deste aparelho. O preenchimento não salvo, envio em andamento e confirmação incerta têm proteções de saída. A câmera é encerrada ao sair do scanner.

A tentativa é persistida localmente antes de a requisição atravessar a rede. Filas e recibos usam LocalForage/IndexedDB e filtragem por usuário. Falha permanente exige ação; confirmação perdida é recuperada com a mesma identidade, sem criar uma segunda divisão. O QR da filha depende de confirmação remota correspondente.

**Pendente não significa enviado.** Recibo local não é histórico completo do servidor. Não apagar armazenamento nem criar outra operação para substituir uma confirmação incerta.

## Atualização do aplicativo

`src/pwa/` preserva SW em espera e ativação coordenada. A versão e verificação ficam acessíveis por menu; atualização disponível recebe aviso. Formulários, filas e envios podem impedir a troca; múltiplas instâncias precisam ser coordenadas. Não há limpeza de dados como parte da atualização.

## Escopo offline

Offline não torna toda a aplicação disponível sem rede. Validação inicial do QR e consultas de servidor exigem conexão; filas e timestamps ainda precisam satisfazer as regras quando sincronizados.

A demo desabilita SW somente em seu harness, simula câmera/recibos e recusa envios. Ela demonstra apresentação e navegação, não sincronização real. Os testes puros cobrem política/fila com doubles; o backend local cobre contratos reais delimitados. Android físico, permissões do aparelho, câmera e transição entre versões instaladas não foram homologados por essas capturas.