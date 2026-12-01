# Segurança e autorização

Supabase Auth identifica a sessão. PostgreSQL decide autorização usando `auth.uid()`, papel e vínculos. Rotas e filtros React são UX, não a barreira de acesso aos dados. Esta documentação descreve mecanismos e testes delimitados; não é uma declaração de auditoria completa.

## Controles presentes

- Grants por tabela/coluna/função e RLS por identidade e organização.
- Criação e campos privilegiados de profiles protegidos; preparação de cliente e vínculo de equipe por operações controladas.
- Contexto administrativo explícito e owner revalidado pelas funções de operação.
- Cliente somente leitura, condicionado ao vínculo e organização ativa.
- Operações temporais com bloqueios e confirmação do estado anterior, evitando decisões sobre snapshots desatualizados.
- Manejo validado no banco: autor, equipe, colmeia, janela temporal, formulário e estado operacional.
- Divisão/manejo com ID estável, comparação de payload no retry e confirmação correspondente da filha.
- Indicadores por organização com revisão concorrente; CSV trata valores como dados e protege fórmulas em células textuais.

As20 migrations em `supabase/migrations/` contêm o modelo e os contratos. Funções definer têm limites explícitos, search_path e grants; funções invoker continuam sujeitas às políticas pertinentes. Um mecanismo não substitui os demais.

## Convites

`supabase/functions/invite-client-user/` inclui o handler e a entrada Deno. O handler valida origem, identidade admin, organização e transições; a credencial privilegiada é recebida apenas pelo runtime da função. Testes públicos do handler usam clientes mock. O teste integrado atual não envia convites nem homologa SMTP, links recebidos por usuários ou um provedor externo.

## Reprodução segura

`scripts/local-backend.mjs` exige API/DB loopback, portas próprias e label do container. O seed recusa atores fora do dataset esperado e não executa reset geral. Nunca apontar scripts de fixture para ambiente hospedado. O bootstrap é exclusivamente de teste local.

A demo simula sessão e API em origin próprio; isso não constitui teste de RLS. A execução integrada tem Auth/PostgREST/RPC reais locais. Configuração Auth permissiva do arquivo local não é recomendação para produção.

## Sanitização do repositório

O recorte não contém configurações operacionais, IDs de usuários reais, bundles produtivos, documentos/evidências privados, credenciais ou arquivos `.env`. `.env.example` contém apenas placeholders locais. `.runtime/` é ignorado e pode conter credenciais efêmeras do backend sintético e perfis do navegador de testes; nunca deve ser versionado.

A revisão verifica arquivos novos/modificados, ignorados, index, URLs, UUIDs literais, metadados PNG e saída compilada. Nenhuma lista com identificadores privados é publicada para realizar esse controle. Resultados finais estão em `docs/review/`.