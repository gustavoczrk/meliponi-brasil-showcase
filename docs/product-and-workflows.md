# Produto, fluxos e modelo conceitual

O produto organiza a operação de colmeias e o relacionamento com organizações que as adotam. Propriedade rural e organização cliente representam responsabilidades diferentes; uma troca comercial não implica movimentação física.

| Entidade | Responsabilidade |
|---|---|
| `auth.users` / `profiles` | Identidade de acesso e papel de negócio, respectivamente. |
| Profile empresa | Referência proprietária operacional. Produtores se vinculam por `empresa_id`. |
| `contextos_operacionais` | Contexto explícito da administração para o owner autorizado. |
| `colmeias` / `manejos` | Identificação, caixa, estado, avaliações e eventos de campo. |
| Linhagem | Mãe, manejo de divisão e caixa de nascimento da filha. |
| `propriedades` / `alocacoes` | Local físico e seus períodos. |
| `clientes` / `cliente_usuarios` / `adocoes` | Organização cliente, membros e períodos comerciais. |
| `cliente_indicadores` | Seis números manuais, referência, observação e revisão por organização. |

## Percurso administrativo

Selecionar contexto autorizado → cadastrar colmeia/caixa e QR → organizar equipe → registrar instalação → registrar adoção → preparar acesso cliente → manter indicadores. A mesma organização cliente pode consultar suas adoções sem receber permissão de escrita operacional.

## Campo

Início → Registrar manejo → QR e validação → avaliações e atos condicionais → salvar e aguardar confirmação. Em divisão, informar método e caixa da filha. Uma identidade de tentativa é preservada para recuperação; QR da filha é exibido após confirmação correspondente.

`Registros neste aparelho` distingue pendentes, confirmados e itens que exigem ação. Recibos locais não são o histórico completo do servidor. A timeline da colmeia mostra os registros carregados com acordeão, rótulos e gravidade.

## Consulta cliente

Acesso associado à organização → adoções e histórico autorizado → indicadores e CSV do último salvo. Os indicadores de impacto são declarações manuais da administração, não inferências a partir do número de colmeias.

## Dataset público

`fixtures/dataset.mjs` define6 atores sintéticos (quatro perfis),2 empresas,4 colmeias,3 manejos,2 propriedades,2 organizações cliente,3 períodos comerciais e3 físicos. HZ-001 é mãe de HZ-002. O Instituto Aurora adota duas colmeias; seu painel declara2 colmeias,12.000 indivíduos,1 multiplicação, R$1.450,75,2 famílias e80 alunos — todos números de demonstração, sem resultado real alegado.

A demo usa uma data fixa para capturas consistentes. O backend gera datas relativas ao preparo local; os mesmos atores, relações e valores de referência são usados. O bootstrap privilegiado de fixtures não é um fluxo de criação de administradores do produto.