# Relatório de implementação · TS-001-003

**CT-001-005 passou no Supabase Cloud DEV.** A migração autorizada foi registrada e a carga sintética foi verificada no projeto de desenvolvimento. QA independente e homologação humana seguem pendentes.

Branch `feat/ts-001-003-supabase-dev` sobre `baa5a88` (PR #10). Dependência #4 integrada no PR #8. Contrato de configuração em `4843a33`, implementação inicial em `c41a957` e correção em `8035e83`. A [revisão independente](REVIEW.md) registrada em `cddb581` confirmou a correção. O responsável autorizou expressamente a migração e o seed.

## Aplicação autorizada e integração real em DEV

O checkout limpo correspondia ao PR #11 em `cddb581`. O diff contra `8035e83` continha apenas o registro de revisão. O painel confirmou a organização e o projeto DEV autorizados, a região São Paulo (`sa-east-1`) e o plano Free. A referência do painel, a política do MCP e o vínculo da CLI coincidiam. A execução usou a Supabase CLI 2.122.1 e o MCP de leitura `supabase-oruvi-dev`.

| Etapa | Resultado observado |
|---|---|
| `pnpm supabase:diagnose` | PostgreSQL 17.12 e transação somente leitura. |
| `pnpm supabase:preview` antes da aplicação | Histórico vazio, esquema e tabela ausentes. Apenas `20261228000100_create_test_fixture.sql` pendente. |
| `pnpm exec supabase link --project-ref <referência-autorizada>` | Vínculo confirmado em `supabase/.temp/project-ref`. Nome do projeto e região do pooler conferidos. |
| `pnpm exec supabase migration list --linked` antes da aplicação | Versão `20261228000100` apenas na coluna local. |
| `pnpm exec supabase db push --linked --dry-run` | Uma única migração, a versão autorizada. Listas de seeds e papéis vazias. |
| `pnpm exec supabase db push --linked` | Código 0. A CLI aplicou apenas `20261228000100_create_test_fixture.sql`. |
| Histórico após a aplicação | `migration list --linked` exibiu a mesma versão local e remota. O MCP confirmou uma entrada, `20261228000100`, nome `create_test_fixture`. |
| Carga separada | A tabela tinha zero linhas. O editor SQL do mesmo projeto executou exclusivamente o [seed revisado](../../../../../supabase/seed.sql) e informou sucesso. |
| `pnpm supabase:preview` após a carga | Uma migração aplicada, nenhuma pendente. |
| `pnpm test:supabase:dev` | Código 0, `CT-001-005 OK`. Exatamente dois registros em ordem de UUID, com os IDs e valores sintéticos esperados (`alpha` e `beta`). |
| Conferência adicional via MCP | `transaction_read_only = on`, RLS ativo e zero políticas na tabela. Os dois papéis, `anon` e `authenticated`, estavam sem USAGE no esquema e sem SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES ou TRIGGER na tabela. Contagem total 2, pares correspondentes 2. |

A verificação de permissões em DEV consultou os catálogos e os privilégios efetivos em leitura. Os testes de recusa por troca de papel foram executados nas bases descartáveis durante a implementação.

## Escopo e reaproveitamento

- `packages/config/src/index.ts`, `packages/config/test/development.test.ts`, `.env.example` e [README](../../../../../README.md) cobrem os quatro seletores, hosts remotos distintos, HTTPS e correspondência entre referência, política e host DEV. Os 22 testes da TS-001-002 foram preservados.
- `scripts/supabase-dev.mjs` e `scripts/supabase-mcp.mjs` validam o alvo e consultam o MCP oficial via Codex com OAuth, em escopo de leitura e grupo database. Diagnóstico, prévia e verificação de integração são operações distintas. O [procedimento do operador](../../../../../supabase/README.md) trata de indisponibilidade, autorização e retomada.
- Do PR #9 (`fa03481`), aproveitei a versão da CLI em `package.json` e no lockfile, as seções de esquema e versão em `supabase/config.toml`, a [migração](../../../../../supabase/migrations/20261228000100_create_test_fixture.sql) com RLS e os UUIDs e valores do [seed](../../../../../supabase/seed.sql). Acrescentei revogação explícita na tabela e carga idempotente separada. O seed automático fica desabilitado.
- Adaptei os testes de recusa com executor espião de `scripts/supabase-local.test.mjs` para `scripts/supabase.test.mjs`. A comparação ordenada e a migração inválida em cópia, de `scripts/verify-supabase.mjs`, passaram para `scripts/test_supabase.py` com bases independentes. A branch anterior e o PR #9 permanecem preservados.

## Resultados por critério

| CT | Ambiente e resultado observado |
|---|---|
| CT-001-005 | **Passou em DEV** após a aplicação autorizada e a carga. O contrato simulado também rejeitou divergências de versão, histórico, RLS, privilégios e conteúdo. |
| CT-001-006 | Passou em teste unitário. Reset, aplicação e parâmetros extras foram recusados nos quatro ambientes com zero chamadas ao executor. |
| CT-001-016 | Passou offline com entradas sintéticas e transporte simulado. Diagnóstico, prévia, indisponibilidade e sanitização de erros exercitados sem rede nem Docker. |
| CT-001-017 | Passou em PostgreSQL 17.12 descartável. O executor interrompeu na cópia `99999999999999_invalid.sql`, identificou SQLSTATE 42601 e a tabela ficou com zero linhas. |
| CT-001-018 | Passou em duas bases PostgreSQL 17.12 novas do mesmo cluster temporário. Duas cargas em cada base produziram os dois pares de UUID e valor esperados em ordem. Colunas, restrições, relações, permissões, RLS e políticas coincidiram. |
| CT-001-019 | Passou com espiões. Ausência e troca de host, referência, ambiente e parâmetros de destino barraram a conexão. Registro MCP divergente bloqueou a inicialização e o transporte simulado rejeitou escopo efetivo indevido. |
| CT-001-025 | Passou em Vitest. Matriz dos quatro ambientes, colisões de host incluindo variação de caixa e ponto final, referência incorreta e retorno restrito a campos públicos. |

O teste descartável confirmou recusa de SELECT para anon e authenticated. Com concessões temporárias ao papel anon, RLS ocultou todas as linhas. A transação foi revertida e o cluster encerrado e removido. O teste usou PostgreSQL nativo, com papéis mínimos criados pelo teste. A execução no GitHub Actions e a validação conjunta com o CT-001-026 pertencem à #6.

## Comandos e evidências da implementação inicial

Windows, Node 24.24.0, pnpm 10.28.2, Node 22.22.0 para o teste negativo, Python 3.12.16, Psycopg 3.2.13, TypeScript 5.9.3, Vitest 4.1.7, Supabase CLI 2.122.1, Codex CLI 0.180.0-alpha.5.1.

- `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `python3 scripts/check_docs.py` e `git diff --check` passaram. A cópia de trabalho usou LF nos arquivos formatados.
- `pnpm test:workspace` com NODE22_BIN apontando para Node 22.22.0 passou nos cinco cenários da TS-001-001.
- `pnpm test:config` passou em 25 testes, incluindo os 22 anteriores, com 100% das linhas de src. `pnpm test:supabase` passou em sete testes com 93,75% das linhas dos dois módulos JS. Limite de 80% por suíte. Testes, declarações, configuração sem lógica e artefatos gerados ficam fora do denominador. SQL e o executor Python de integração foram exercitados separadamente.
- `pnpm test:supabase:rebuild` passou localmente com PostgreSQL 17 no PATH. O runner cria duas bases de controle e uma negativa em loopback. O procedimento de reprodução inclui o cliente Python fixado.
- Antes da autorização, `pnpm supabase:diagnose` e `pnpm supabase:preview` passaram. A primeira execução de `pnpm test:supabase:dev` saiu com código 1 por falta da migração. A execução posterior à carga está registrada na seção de integração real.

## Riscos e próximos passos para homologação

O endpoint restringe a referência. O catálogo de banco não confirma o nome exibido, organização, região ou plano. O responsável confere esses dados no painel antes de autorizar mudanças. O app-server do Codex é experimental e a rotina interrompe em caso de incompatibilidade, falha de rede ou divergência. A prévia compara versões e nomes disponíveis, sem verificar a equivalência do conteúdo SQL já aplicado.

1. QA independente deve reproduzir as verificações de leitura e avaliar as evidências em contexto próprio.
2. A #6 integra a reconstrução descartável na CI. A homologação final cabe ao responsável humano.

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

A revalidação independente de `8035e83` está registrada em `cddb581`. A etapa posterior de aplicação e validação em DEV concluiu o CT-001-005.
