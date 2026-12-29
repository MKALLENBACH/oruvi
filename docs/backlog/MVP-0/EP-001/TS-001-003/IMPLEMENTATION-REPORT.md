# Relatório de implementação · TS-001-003

Branch `feat/ts-001-003-supabase-dev` sobre `baa5a88` (PR #10). Requisitos aprovados, dependência #4 integrada no PR #8 e #5 em In Progress durante a implementação. Primeiro commit `4843a33` para o contrato de configuração. Código, SQL e instruções verificados em `c41a957`. O aceite remoto do CT-001-005 depende de revisão e autorização.

## Escopo e reaproveitamento

- `packages/config/src/index.ts`, `packages/config/test/development.test.ts`, `.env.example` e [README](../../../../../README.md) cobrem os quatro seletores, hosts remotos distintos, HTTPS e correspondência entre referência, política e host DEV. Os 22 testes da TS-001-002 foram preservados.
- `scripts/supabase-dev.mjs` e `scripts/supabase-mcp.mjs` validam o alvo e consultam o MCP oficial via Codex com OAuth, em escopo de leitura e grupo database. Diagnóstico, prévia e verificação de integração são operações distintas. O [procedimento do operador](../../../../../supabase/README.md) trata de indisponibilidade, autorização e retomada.
- Do PR #9 (`fa03481`), aproveitei a versão da CLI em `package.json` e no lockfile, as seções de esquema e versão em `supabase/config.toml`, a [migração](../../../../../supabase/migrations/20261228000100_create_test_fixture.sql) com RLS e os UUIDs e valores do [seed](../../../../../supabase/seed.sql). Acrescentei revogação explícita na tabela e carga idempotente separada. O seed automático fica desabilitado.
- Adaptei os testes de recusa com executor espião de `scripts/supabase-local.test.mjs` para `scripts/supabase.test.mjs`. A comparação ordenada e a migração inválida em cópia, de `scripts/verify-supabase.mjs`, passaram para `scripts/test_supabase.py` com bases independentes. A branch anterior e o PR #9 permanecem preservados.

## Resultados por critério

| CT | Ambiente e resultado observado |
|---|---|
| CT-001-005 | **Pendente em DEV**. Diagnóstico real via MCP confirmou PostgreSQL 17.12 e transação somente leitura. Prévia com zero migrações aplicadas, tabela ausente e uma versão pendente, 20261228000100. `pnpm test:supabase:dev` saiu com código 1 antes da consulta às linhas. O contrato simulado passou para fixture válida e rejeitou divergências de versão, histórico, RLS, privilégios e conteúdo. |
| CT-001-006 | Passou em teste unitário. Reset, aplicação e parâmetros extras foram recusados nos quatro ambientes com zero chamadas ao executor. |
| CT-001-016 | Passou offline com entradas sintéticas e transporte simulado. Diagnóstico, prévia, indisponibilidade e sanitização de erros exercitados sem rede nem Docker. |
| CT-001-017 | Passou em PostgreSQL 17.12 descartável. O executor interrompeu na cópia `99999999999999_invalid.sql`, identificou SQLSTATE 42601 e a tabela ficou com zero linhas. |
| CT-001-018 | Passou em duas bases PostgreSQL 17.12 novas do mesmo cluster temporário. Duas cargas em cada base produziram os dois pares de UUID e valor esperados em ordem. Colunas, restrições, relações, permissões, RLS e políticas coincidiram. |
| CT-001-019 | Passou com espiões. Ausência e troca de host, referência, ambiente e parâmetros de destino barraram a conexão. Registro MCP divergente bloqueou a inicialização e o transporte simulado rejeitou escopo efetivo indevido. |
| CT-001-025 | Passou em Vitest. Matriz dos quatro ambientes, colisões de host incluindo variação de caixa e ponto final, referência incorreta e retorno restrito a campos públicos. |

O teste descartável confirmou recusa de SELECT para anon e authenticated. Com concessões temporárias ao papel anon, RLS ocultou todas as linhas. A transação foi revertida e o cluster encerrado e removido. O teste usou PostgreSQL nativo, com papéis mínimos criados pelo teste. A execução no GitHub Actions e a validação conjunta com o CT-001-026 pertencem à #6.

## Comandos e evidências

Windows, Node 24.24.0, pnpm 10.28.2, Node 22.22.0 para o teste negativo, Python 3.12.16, Psycopg 3.2.13, TypeScript 5.9.3, Vitest 4.1.7, Supabase CLI 2.122.1, Codex CLI 0.180.0-alpha.5.1.

- `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `python3 scripts/check_docs.py` e `git diff --check` passaram. A cópia de trabalho usou LF nos arquivos formatados.
- `pnpm test:workspace` com NODE22_BIN apontando para Node 22.22.0 passou nos cinco cenários da TS-001-001.
- `pnpm test:config` passou em 25 testes, incluindo os 22 anteriores, com 100% das linhas de src. `pnpm test:supabase` passou em sete testes com 93,75% das linhas dos dois módulos JS. Limite de 80% por suíte. Testes, declarações, configuração sem lógica e artefatos gerados ficam fora do denominador. SQL e o executor Python de integração foram exercitados separadamente.
- `pnpm test:supabase:rebuild` passou localmente com PostgreSQL 17 no PATH. O runner cria duas bases de controle e uma negativa em loopback. O procedimento de reprodução inclui o cliente Python fixado.
- `pnpm supabase:diagnose` e `pnpm supabase:preview` passaram com o MCP supabase-oruvi-dev. `pnpm test:supabase:dev` indicou a pendência descrita acima. A implementação não aplicou migração ou seed na nuvem. A prévia da CLI vinculada fica com o operador.

## Riscos e próximos passos para homologação

O endpoint restringe a referência. O catálogo de banco não confirma o nome exibido, organização, região ou plano. O responsável confere esses dados no painel antes de autorizar mudanças. O app-server do Codex é experimental e a rotina interrompe em caso de incompatibilidade, falha de rede ou divergência. A prévia compara versões e nomes disponíveis, sem verificar a equivalência do conteúdo SQL já aplicado.

1. Revisão independente do diff, do SQL, dos privilégios e da política. Reproduzir as suítes offline e a reconstrução em executor limpo.
2. O operador confere o destino, histórico e prévias conforme o procedimento, solicita autorização explícita e somente então aplica a migração e a carga autorizadas no DEV.
3. Repetir diagnóstico, prévia e CT-001-005. Registrar evidência sanitizada da fixture e do isolamento. Manter revisão, QA, integração na CI e homologação humana pendentes até validação em seus próprios contextos.

## Correção da ressalva do PR #11 · CT-001-005

A [revisão independente](REVIEW.md) registrada em `fce3799` identificou que a prévia tratava a ausência de `oruvi_test.fixture` e de histórico como suficiente para propor a primeira migração. Se apenas o esquema já existisse, `create schema oruvi_test` falharia com SQLSTATE `42P06` (`duplicate_schema`).

- `scripts/supabase-dev.mjs` consulta `to_regnamespace('oruvi_test')` e confirma a tabela comum com `to_regclass` e `pg_class.relkind`. A prévia e a verificação exigem que as duas presenças coincidam com o registro da versão `20261228000100` no histórico validado. Ambas devem estar ausentes antes da migração e presentes depois. A rotina interrompe diante de respostas ambíguas, incompletas ou divergentes.
- `scripts/supabase.test.mjs` atualiza as respostas simuladas, verifica o SQL enviado ao MCP e cobre as combinações de histórico, esquema e tabela, além de versões incorretas e dados faltantes.
- `supabase/README.md` documenta o bloqueio. Este `IMPLEMENTATION-REPORT.md` registra a reprodução e a regressão. A migração e o arquivo de revisão permanecem idênticos aos de `fce3799`.

### Reprodução antes e depois

Comando executado nas duas etapas em Node 24.24.0.

```sh
node --test --test-name-pattern='rejects an orphan schema' scripts/supabase.test.mjs
```

1. Antes da correção, somente o teste havia sido alterado sobre `fce3799`. Com esquema presente, tabela ausente e histórico vazio, a promessa foi resolvida em vez de rejeitada. O teste falhou com `AssertionError [ERR_ASSERTION]: Missing expected rejection.`, 0/1 e código 1.
2. Após a correção, a mesma entrada produziu `Divergência entre histórico e esquema.`. O mesmo teste passou, 1/1 e código 0.

### Regressão da correção

| Execução | Resultado |
|---|---|
| `pnpm test:supabase` | 10/10 offline. Cobertura de linhas de 93,79% no conjunto, 89,31% em supabase-dev.mjs e 98,64% em supabase-mcp.mjs. |
| `pnpm test:config` | 25/25, 100% das linhas. |
| `pnpm test:workspace` | 5/5, com Node 22.22.0 no cenário negativo. |
| `pnpm test:supabase:rebuild` | Passou em PostgreSQL 17.12 nativo e descartável. CT-001-017 com 42601 e zero linhas. CT-001-018 com duas bases independentes, seed repetível, RLS e isolamento. |
| `pnpm typecheck`, `pnpm lint`, `pnpm format:check` | Passaram. |
| `python3 scripts/check_docs.py`, `git diff --check` | Passaram. |

Em uma verificação local adicional, capturei o SELECT emitido por `runDev` e executei a consulta em transações de leitura em PostgreSQL 17.12 descartável. Os pares de presença (esquema, tabela) foram (falso, falso) em base vazia, (verdadeiro, falso) após criar apenas o esquema e (verdadeiro, verdadeiro) após aplicar a migração original em outra base. Na base com o esquema isolado, a migração original reproduziu `42P06`. O cluster temporário foi encerrado e removido.

Os resultados de DEV acima são da implementação inicial. Esta correção foi validada offline e em PostgreSQL descartável. A nova revisão independente e o CT-001-005 real após autorização e aplicação em DEV continuam pendentes.
