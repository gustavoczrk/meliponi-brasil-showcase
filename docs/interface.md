# Galeria da referência visual r9

Todas as imagens foram geradas localmente neste showcase com dados sintéticos coerentes. São componentes compilados da referência r9, com identidade própria do recorte. Auth, API, câmera e recibos estão simulados; a base cartográfica é ilustrativa/local. Nenhuma imagem comprova atividade real de usuários ou resultado de impacto.

## Dashboard administrativo

Duas empresas e quatro colmeias, três ativas; os mesmos registros aparecem nos outros módulos.

![Dashboard administrativo sintético](images/admin-dashboard.png)

## Colmeias e equipe

Contexto proprietário Operação Horizonte, caixa, estado e ações administrativas existentes.

![Colmeias e equipe](images/hives-team.png)

## Propriedades e alocações

Local físico separado da relação comercial; filtros, propriedades e colmeias do mesmo dataset.

![Propriedades e alocações](images/properties-allocations.png)

## Adoções

Instituto Aurora e Escola do Vale, com períodos comerciais independentes da instalação.

![Adoções](images/adoptions.png)

## Timeline da colmeia

Avaliações textuais, gravidade e atos condicionais; manejo mais recente expandido inicialmente.

![Timeline de manejos](images/hive-timeline.png)

## Origem da filha

HZ-002 tem origem em HZ-001, método Disco e identidade da divisão. A falta de manejos próprios da filha não é preenchida com registros inventados.

![Rastreabilidade mãe e filha](images/division-lineage.png)

## Produtor no celular

Formulário após leitura sintética e consulta separada aos recibos locais. Estes recibos reproduzem os campos realmente disponíveis; não recebem datas ou avaliações ausentes.

<img src="images/producer-mobile.png" width="330" alt="Formulário mobile de manejo com câmera simulada" />
<img src="images/producer-records-mobile.png" width="330" alt="Registros confirmados sintéticos neste aparelho" />

## Cliente e indicadores

Duas colmeias adotadas, valores manuais sintéticos e referência; não são cálculos automáticos de impacto.

![Indicadores da organização cliente](images/client-indicators.png)

## Reprodução

`npm run build` seguido de `npm run screenshots`. Capturas desktop1440px e mobile390px, sem controles de demonstração sobrepostos. PNGs revisados quanto a metadados e dados visíveis. [Resultados](review/visual-results.json). Instruções de ambiente em [Reprodução local](local-demo.md).