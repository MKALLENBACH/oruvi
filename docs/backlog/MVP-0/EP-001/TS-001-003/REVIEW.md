# Revisão independente · TS-001-003

PR #11 · revisão de acd9540 sobre baa5a88. Sem alteração remota de banco. O SQL é adequado à primeira aplicação controlada em DEV após prévia, revisão do destino e autorização humana. A integração CT-001-005 ainda não foi concluída.

## Achado de baixa severidade · prévia incompleta

Em scripts/supabase-dev.mjs, linhas 42–68, a prévia compara o histórico à presença da tabela. A primeira linha de supabase/migrations/20261228000100_create_test_fixture.sql exige também que o esquema não exista.

Reprodução em PostgreSQL 17.12 descartável: criar apenas o esquema oruvi_test, sem tabela nem histórico. A verificação de presença da tabela retorna falso. Com esses dados simulados, preview exibe uma versão pendente. Aplicar a migração na cópia gera SQLSTATE 42P06. A operação para sem sobrescrever o esquema, mas a prévia não avisa do conflito. Verificar também to_regnamespace antes da primeira migração e incluir um caso de regressão. Não remover o esquema automaticamente.

## Verificações reproduzidas

- Cópia Git local com os arquivos do PR, Linux, Node 24, pnpm 10.28.2 e PostgreSQL 17.12. Instalação congelada com scripts de instalação desativados.
- pnpm test:config · 25/25, 100% das linhas. pnpm test:supabase · 7/7, 93,75% das linhas. pnpm test:workspace · 5/5.
- pnpm test:supabase:rebuild · SQL inválido abortou antes do seed com 42601. Duas bases independentes produziram esquema e dados iguais. Carga repetida sem duplicatas. Acesso dos dois papéis de cliente negado e RLS verificada separadamente para anon.
- pnpm typecheck, pnpm lint, pnpm format:check e python3 scripts/check_docs.py passaram.
- DEV em São Paulo consultado em leitura. PostgreSQL 17.12, histórico vazio e esquema ausente. Não reproduzida nesta revisão a sessão OAuth do Codex ou a prévia da CLI vinculada.

## Pendências

Confirmar a referência aprovada e a prévia da CLI vinculada antes da aplicação. Preservar a versão 20261228000100 no histórico. O seed é uma operação separada. Verificar novamente histórico, RLS, permissões e os dois registros pelo CT-001-005. Não usar reset remoto. CI conjunta na #6.

QA independente e homologação humana pendentes.

## Revalidação independente · 8035e83

**Ressalva resolvida.** A comparação com fce3799 contém quatro arquivos. A migração e o seed foram preservados. Nenhum novo impedimento encontrado no escopo da correção.

- Executei o teste de esquema órfão contra a implementação anterior. O teste falhou porque a prévia não recusou a divergência. No commit 8035e83 o mesmo teste passou, inclusive com cobertura complementar para respostas incompletas e combinações inconsistentes.
- Executei a consulta extraída de runDev em transações somente leitura no PostgreSQL 17.12 descartável. Presença de esquema e tabela respectivamente: falso/falso em base vazia, verdadeiro/falso no esquema isolado e verdadeiro/verdadeiro após a migração. Reproduzi o erro 42P06 ao aplicar a migração diretamente na cópia com esquema isolado.
- Configuração 25/25 com 100% de linhas, scripts 10/10 com 93,79% de linhas e workspace 5/5. Reconstrução, falha de migração, repetição do seed, isolamento de clientes, RLS, tipagem, lint, formatação e validação documental passaram.
- Em DEV, consulta de leitura confirmou PostgreSQL 17.12, esquema e tabela ausentes e histórico vazio. Não executei a prévia da CLI vinculada, migração nem seed em DEV.

Revisão da correção concluída. Manter o PR em rascunho. Antes de escrever, obter autorização explícita para o projeto, versão e carga, confirmar o vínculo e a prévia da CLI. Preservar a versão 20261228000100. CT-001-005 remoto, QA e homologação seguem pendentes.
