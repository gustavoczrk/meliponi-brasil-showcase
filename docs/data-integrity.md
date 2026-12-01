# Integridade de dados

## Responsabilidades e períodos

Instalação (`alocacoes`) e adoção (`adocoes`) usam históricos distintos. Intervalos `[inicio,fim)` permitem encerrar um período e iniciar o seguinte no mesmo instante; checks e exclusões GiST impedem intervalos inválidos/sobreposição para a mesma colmeia. RPCs concentram as transições e seus bloqueios. FKs RESTRICT preservam históricos referenciados.

## Manejo e divisão

O banco valida autoria, empresa, colmeia, inatividade e janela do evento: até24 horas passadas e tolerância de10 minutos futuros. O timestamp de gravação é do servidor. Avaliações são independentes de ativa/inativa/manutenção. Campos condicionais têm validação e constraints; informações antigas desconhecidas permanecem NULL, sem backfill inventado.

`registrar_manejo` usa uma identidade estável. Repetição idêntica retorna a confirmação existente; conteúdo divergente com o mesmo ID é rejeitado. Divisão confirma uma filha por operação e preserva mãe, manejo de origem e tipo de caixa de nascimento. A mesma mãe pode gerar outras filhas em operações futuras.

## Cliente e indicadores

Um profile tem no máximo um vínculo de organização cliente. Histórico autorizado considera os períodos de adoção. Os seis indicadores são manuais e nullable: zero e ausência não são equivalentes. Referência/observação e revisão acompanham o conjunto; gravação concorrente com revisão antiga é rejeitada. Valores monetários preservam precisão textual no intercâmbio.

## Limites explícitos

`profiles.empresa_id` é vínculo lógico sem FK na cadeia atual; não confundir isso com inexistência de validação nas RPCs. Dados legados podem não ter todos os campos de formulário. CSV operacional exporta os registros carregados, até20; CSV de indicadores exporta os valores salvos da organização. Estes limites são preservados no showcase.

Ver [testes integrados](testing.md) para os casos efetivamente executados, incluindo negativas e idempotência. Não se assume que toda combinação possível tenha sido testada.