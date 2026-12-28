# Relatório de implementação · TS-001-003

Branch `feat/ts-001-003-supabase-local`, base `5df3f39` da main. Requisitos aprovados. Dependência #4 encerrada e integrada no PR #8. Liberação confirmada pelo responsável e #5 em In Progress no Projects durante a implementação.

## Alterações

- `package.json` e `pnpm-lock.yaml` fixam Supabase CLI 2.122.1 e smol-toml 1.6.0.
- `supabase/config.toml`, migração e seed definem o projeto oruvi-disposable e uma tabela sintética fora dos esquemas da API, com RLS e sem políticas de acesso para clientes.
- `scripts/supabase-local.mjs` valida o destino e os metadados Docker, restringe os argumentos e executa a CLI em uma cópia sem vínculos ou arquivos de ambiente. `scripts/verify-supabase.mjs` confere os resets, a carga e a falha de migração. Testes unitários em `scripts/supabase-local.test.mjs`. Procedimento no [README](../../../../../README.md).

## Resultados do desenvolvimento

Windows, Node 24.24.0, pnpm 10.28.2, Python 3.12.16 e Node 22.22.0 para a regressão negativa. Nenhum recurso remoto do Supabase foi usado.

| Critério | Evidência |
|---|---|
| CT-001-005 | Pendente no Supabase. O teste compara dumps de oruvi_test após dois resets limpos, ignorando as chaves aleatórias de restrição do pg_dump. |
| CT-001-006 | Passou. Destinos externos, seletores e parâmetros ambíguos foram recusados antes da primeira chamada ao executor. |
| CT-001-016 | Passou. Com falha induzida, apenas docker info foi solicitado. Processo sem Docker terminou com código 1 e instrução para instalar ou iniciar o serviço. O ambiente real também interrompeu antes da migração. |
| CT-001-017 | Parcial. O teste unitário confirmou interrupção e diagnóstico restrito ao arquivo da migração. Pendente executar SQL inválido na cópia temporária via CLI e confirmar zero linhas após a falha. |
| CT-001-018 | Pendente no Supabase. O teste exige exatamente dois pares de UUID e valor, em ordem, nas duas reconstruções. A validação unitária rejeitou uma carga vazia. |
| CT-001-019 | Passou. Sem host ou identificador não houve execução. Nome de projeto divergente no rótulo, container parado e porta incorreta impediram o reset após inspeção local. |

- `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `python3 scripts/check_docs.py` e `git diff --cached --check` passaram.
- `pnpm test:supabase` passou em 6 testes, cobertura de 89,40% das linhas dos dois scripts, limite de 80%. `pnpm test:config` passou em 22 testes com 100% de linhas. `pnpm test:workspace` com NODE22_BIN passou nos cinco cenários.
- `pnpm format:check` indicou oito arquivos preexistentes com CRLF no checkout Windows. O mesmo comando passou em cópia do índice gerada com `git -c core.autocrlf=false checkout-index --all --prefix=<diretório-temporário>/`. Nenhum desses arquivos foi alterado.
- `docker version` indisponível. Há registro do serviço parado, sem executável instalado no caminho registrado, cliente no PATH ou pipe do daemon. `pnpm exec supabase --version` confirmou 2.122.1. `pnpm supabase:start` e `pnpm test:supabase:integration` terminaram com código 1 no pré-requisito Docker. Nenhuma execução de SQL pelo Supabase.

## Verificação SQL complementar

PostgreSQL 17.12 real em loopback, fora do Supabase. Executei `initdb`, `pg_ctl start` e um script Python temporário com Psycopg 3.2.13. Criei os papéis locais anon e authenticated e duas bases novas. Apliquei a migração e o seed em cada uma. As consultas a information_schema.columns e pg_constraint retornaram nas duas bases id UUID e value text obrigatórios, chave primária em id e unicidade em value. A consulta ordenada retornou exatamente os dois UUIDs e valores esperados. relrowsecurity ativo e has_schema_privilege para USAGE falso para ambos os papéis nas duas bases. Servidor encerrado com `pg_ctl stop` e bases temporárias removidas. A verificação não exercitou os resets da CLI nem a falha de migração.

## Homologação pendente

O responsável pelo ambiente deve disponibilizar Docker local com containers Linux. Em máquina isolada, seguir o README em checkout limpo, conferir as três variáveis e executar start, status, reset e o teste de integração. Reservar o projeto exclusivamente para dados descartáveis, sem operações concorrentes. Confirmar os três CTs de integração, repetir os testes de proteção, executar stop e registrar apenas evidências sanitizadas. A identificação presume confiança no daemon local. Revisão independente, QA e homologação humana permanecem pendentes.
