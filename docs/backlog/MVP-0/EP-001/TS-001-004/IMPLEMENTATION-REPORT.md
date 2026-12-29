# Relatório de implementação · TS-001-004

[Issue #6](https://github.com/MKALLENBACH/oruvi/issues/6) · branch `feat/ts-001-004-pr-checks` · base `edee42f` (PR #12). As dependências #3 e #4 estão concluídas. O PR #11 integrou a reconstrução da #5. O responsável atualizou o Projects e a #6 foi confirmada em In Progress.

## Implementação

- [Workflow](../../../../../.github/workflows/pr-checks.yml) e [executor](../../../../../scripts/ci.mjs) com instalação congelada, quatro jobs paralelos independentes, leitura de conteúdo, cancelamento por PR, resumo e evidências de 30 dias. Cada push na main tem grupo próprio.
- `package.json`, lockfile e configuração do Vitest com cobertura por suíte, inclusive arquivos sem importações. `.gitattributes` preserva LF nos arquivos verificados pelo Prettier em Windows e Linux.
- `scripts/ci.test.mjs`, `scripts/test_workspace.py` e `scripts/test_ci_fixtures.py` verificam o contrato e exercitam entradas inválidas somente em cópias temporárias.
- [Reconstrução da #5](../../../../../scripts/test_supabase.py) ampliada com divergência de colunas após uma carga válida e verificação de remoção após sucesso e erro. Migrações e seed permanecem intactos.
- [Reprodução local](../../../../../README.md#verificações-de-pr--ts-001-004) com versões, comandos e exclusões de cobertura.

## Execução local

Windows, Node 24.24.0, pnpm 10.28.2, Python 3.12.16, Node 22.22.0 para o teste de incompatibilidade, PostgreSQL 17.12 descartável e psycopg 3.2.13. Sem Docker, credenciais de nuvem ou acesso a bases existentes.

| CT | Evidência local |
|---|---|
| CT-001-007 | Instalação congelada, documentação, ESLint, Prettier e TypeScript passaram. O executor listou os comandos. Os testes do contrato conferiram eventos, cancelamento e dependências. |
| CT-001-008 | O validador identificou `broken-link.md` e o destino ausente na cópia. |
| CT-001-020 | TypeScript rejeitou `incompatible.ts` com TS2322. |
| CT-001-021 | Vitest rejeitou a asserção falsa e 4/6 linhas (66,66%). Aceitou 4/5 (80% exatos). Arquivo sem importação incluído. |
| CT-001-022 | A instalação congelada rejeitou a dependência ausente com ERR_PNPM_OUTDATED_LOCKFILE. Lockfile idêntico em bytes. O contrato simulou o bloqueio dos dependentes. |
| CT-001-023 | ESLint rejeitou variável sem uso e Prettier rejeitou a cópia mal formatada. Entradas intactas. A simulação preservou o erro e continuou os demais comandos. |
| CT-001-024 | Teste estático do YAML e execução do caminho de falha com resumo e artefato temporários. Sentinelas ausentes. |
| CT-001-026 | `pnpm test:supabase:rebuild` passou. CT-001-017 detectou 42601 sem seed. CT-001-018 confirmou idempotência, RLS e isolamento. Duas bases coincidiram no controle. A repetição rejeitou a coluna extra. Os dois clusters foram removidos. |

| Verificação | Resultado local | Linhas |
|---|---|---|
| `pnpm install --frozen-lockfile`, `python3 scripts/check_docs.py` | Passaram, 32 épicos e 53 histórias | — |
| `pnpm lint`, `pnpm format:check`, `pnpm typecheck` | Passaram após corrigir a importação de console e normalizar as quebras de linha | — |
| `pnpm test:workspace` | Cinco regressões e cenários negativos da CI passaram | — |
| `pnpm test:config` | 25/25 | 32/32 (100%) |
| `pnpm test:supabase` | 10/10, contratos offline | 287/306 (93,79%) |
| `pnpm test:ci` | 6/6 | 109/118 (92,37%) |

## GitHub Actions

Pendente de observação no PR em Draft. As simulações locais não comprovam a execução no GitHub.

## Homologação e limitações

1. Revisão independente deve conferir o diff, a permissão de leitura, os gatilhos e os caminhos de falha. QA deve repetir os critérios, abrir os resumos e inspecionar os artefatos e a expiração.
2. Acompanhar o cancelamento por PR e confirmar a independência em relação a outros PRs. A reconstrução depende da disponibilidade dos pacotes do PostgreSQL 17 no runner.
3. Após autorização humana e integração, registrar o primeiro push na main com SHA e execução antes de encerrar a história. A exigência de checks para merge pertence a outra atividade. Revisão, QA e homologação humana permanecem pendentes.
