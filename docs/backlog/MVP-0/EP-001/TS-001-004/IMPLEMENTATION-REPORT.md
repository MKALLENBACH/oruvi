# Relatório de implementação · TS-001-004

[Issue #6](https://github.com/MKALLENBACH/oruvi/issues/6) · branch `feat/ts-001-004-pr-checks` · base `edee42f` (PR #12). As dependências #3 e #4 estão concluídas. O PR #11 integrou a reconstrução da #5. O responsável atualizou o Projects e a #6 foi confirmada em In Progress.

## Correção de CT-001-026 após a revisão de `6828ac1`

A [revisão independente](REVIEW.md) identificou que duas estruturas iguais podiam perder a mesma restrição. A comparação entre as bases ainda passava porque a referência fixa só verificava as colunas de uma delas.

O [commit 6032d3a](https://github.com/MKALLENBACH/oruvi/commit/6032d3ab0add3b61623b0d4488d74fbea5298bcf) alterou somente `scripts/test_supabase.py`. Cada base deve ter as colunas esperadas, `PRIMARY KEY (id)` e `UNIQUE (value)`. A consulta combina `pg_constraint.contype` com a chave completa `conkey` e a coluna de `pg_attribute`. Os nomes das restrições e dos respectivos índices não entram na comparação. As bases continuam sendo comparadas entre si, inclusive quanto à carga ordenada, RLS e permissões.

### Evidência antes e depois

| Prova local no PostgreSQL 17.12 descartável | Antes | Depois |
|---|---|---|
| Reprodução da revisão com `python3 scripts/test_supabase.py` em diretório temporário, retirando apenas `unique` de `value` na cópia da migração | O script de `6828ac1` retornou 0 e o controle passou indevidamente. A asserção externa falhou. | O mesmo cenário retornou 1 com `SchemaMismatch: Missing UNIQUE(value)`. |
| Novo teste `missing_unique_regression()` com remoção da restrição em ambas as bases após a carga | Antes de implementar a validação, a regressão saiu com código 1 e `Both databases without UNIQUE(value) were accepted`. | A regressão conferiu que as duas cópias eram iguais e aceitou apenas o erro `Missing UNIQUE(value)`. O teste passou após confirmar a remoção do cluster. |

A reprodução foi executada sem mudar a migração e o seed versionados. A regressão permanente descobre o nome da restrição no catálogo de cada cópia para removê-la. Um erro de SQL, falha de limpeza ou divergência por outro motivo reprova o teste. Para repetir a regressão isolada a partir da raiz, use o ambiente descartável da [reconstrução](../../../../../supabase/README.md).

```sh
python3 -B -c "import sys;sys.path.insert(0,'scripts');from test_supabase import missing_unique_regression;missing_unique_regression()"
```

Em uma prova local complementar com migrações temporárias, a comparação aceitou nomes diferentes para as mesmas chaves. A troca da chave primária por `UNIQUE(id)` disparou `Missing PRIMARY KEY(id)`. A troca por uma chave composta `UNIQUE(value, id)` e a ausência de unicidade dispararam `Missing UNIQUE(value)`. O cluster e as cópias temporárias foram removidos.

### Regressão da correção

A [execução 52545550328](https://github.com/MKALLENBACH/oruvi/actions/runs/52545550328) passou nos cinco jobs do commit `6032d3a` e publicou cinco artefatos. O [job de reconstrução](https://github.com/MKALLENBACH/oruvi/actions/runs/52545550328/job/162574420276) confirmou o controle, a divergência de coluna, a ausência comum de UNIQUE e a limpeza dos três clusters. O [job de testes](https://github.com/MKALLENBACH/oruvi/actions/runs/52545550328/job/162574420275) preservou as regressões do workspace e as três coberturas.

| Verificação | Resultado |
|---|---|
| `pnpm install --frozen-lockfile`, `python3 scripts/check_docs.py`, `pnpm lint`, `pnpm format:check`, `pnpm typecheck` | Passaram localmente e na CI. |
| `pnpm test:config` | 25/25, 32/32 linhas (100%). |
| `pnpm test:supabase` | 10/10 offline, 287/306 linhas (93,79%). |
| `pnpm test:ci` | 6/6, 109/118 linhas (92,37%). |
| `pnpm test:workspace` | Cinco regressões e provas negativas da CI passaram localmente e no runner. |
| `pnpm test:supabase:rebuild` | Código 0 local e na CI. CT-001-017, CT-001-018 e os três cenários do CT-001-026 passaram em PostgreSQL 17.12. Limpeza confirmada nos três cenários. |
| `git diff --check` | Passou localmente. |

A cobertura é medida por suíte unitária. A reconstrução é uma integração real em bases descartáveis. O [REVIEW.md](REVIEW.md), a migração e o seed permanecem intactos. A correção aguarda nova revisão independente antes do QA.

## Implementação inicial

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

O [PR #13](https://github.com/MKALLENBACH/oruvi/pull/13) foi aberto em Draft. O runner Ubuntu 24.04 executou Node 24.24.0, pnpm 10.28.2, Python 3.12 e PostgreSQL 17.12. Os SHAs abaixo identificam a ponta da branch em cada evento. O resumo também identifica o checkout testado.

| Evento e SHA | Evidência real |
|---|---|
| Abertura · `092f71f` | [52536919794](https://github.com/MKALLENBACH/oruvi/actions/runs/52536919794) iniciou em Draft. Instalação e documentação passaram. A atualização do mesmo PR cancelou os jobs ainda ativos. |
| Atualização · `42013d2` | [52537069695](https://github.com/MKALLENBACH/oruvi/actions/runs/52537069695) falhou como previsto no CT-001-022. O manifesto divergente em cópia temporária causou ERR_PNPM_OUTDATED_LOCKFILE. Matriz ignorada e artefato de falha disponível. |
| Atualização · `ccfc3e5` | [52537268508](https://github.com/MKALLENBACH/oruvi/actions/runs/52537268508) falhou como previsto no CT-001-023. Em cópia temporária, ESLint identificou no-unused-vars. Prettier e typecheck passaram. Documentação, testes e reconstrução passaram independentemente. |
| Atualização · `dde1f6c` | [52537858053](https://github.com/MKALLENBACH/oruvi/actions/runs/52537858053) passou nos cinco jobs após a remoção das etapas de prova temporárias. Nenhum defeito de entrada foi versionado. |

- [Testes](https://github.com/MKALLENBACH/oruvi/actions/runs/52537858053/job/162547901066) confirmaram CT-001-008, 020, 021, 022 e 023 e as cinco regressões do workspace. Coberturas idênticas às locais. A inclusão de módulos sem importações foi comprovada separadamente em configuração, Supabase e CI.
- [Reconstrução](https://github.com/MKALLENBACH/oruvi/actions/runs/52537858053/job/162547901101) confirmou CT-001-017, 018 e 026 no executor descartável. A única diferença induzida foi a coluna extra. A limpeza foi confirmada tanto no controle como na divergência.
- CT-001-024 teve permissão explícita `contents: read` e metadados de leitura do GitHub. Os resumos registraram comandos, resultados, duração, cobertura e omissões. A inspeção dos ZIPs das execuções de falha e sucesso encontrou 1, 5 e 5 artefatos, respectivamente. Cada um continha um único Markdown com campos permitidos e retenção de 30 dias. Sem logs brutos, cópias do banco ou variáveis de ambiente.
- CT-001-007 passou na abertura e atualização do PR, com cancelamento observado no mesmo PR. Reabertura e concorrência com outro PR foram conferidas pelo contrato do workflow, sem evento real. O push na main continua pendente. O PR registra a execução do commit documental posterior.

## Homologação e limitações

1. Revisão independente deve conferir o diff, a permissão de leitura, os gatilhos e os caminhos de falha. QA deve repetir os critérios, abrir os resumos e inspecionar os artefatos e a expiração.
2. Acompanhar o cancelamento por PR e confirmar a independência em relação a outros PRs. A reconstrução depende da disponibilidade dos pacotes do PostgreSQL 17 no runner.
3. Após autorização humana e integração, registrar o primeiro push na main com SHA e execução antes de encerrar a história. A exigência de checks para merge pertence a outra atividade. Revisão, QA e homologação humana permanecem pendentes.
