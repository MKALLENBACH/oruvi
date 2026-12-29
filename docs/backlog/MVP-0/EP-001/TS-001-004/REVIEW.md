# Revisão independente · TS-001-004

## Revisão de d35bed1 · PR #13

**Correção necessária antes do QA. Severidade média · CT-001-026.**

Em `scripts/test_supabase.py`, linhas 128–131 e 177–186, o teste coleta as restrições e compara as duas bases entre si. Só as colunas são confrontadas nessa etapa com uma referência independente. Assim, uma alteração comum às duas bases pode eliminar a unicidade de `oruvi_test.fixture.value` sem reprovar a reconstrução.

Reprodução independente em PostgreSQL 17 descartável

1. Criar uma cópia temporária de scripts/test_supabase.py e da pasta supabase, mantendo a estrutura de diretórios.
2. Apenas na cópia da migração 20261228000100, trocar `value text not null unique` por `value text not null`.
3. Executar `python3 scripts/test_supabase.py` nessa cópia. Observei saída 0, controle aprovado e divergência de coluna rejeitada. Esperava falha por ausência de UNIQUE na referência.

Validar a chave primária de id e a unicidade de value contra o contrato esperado em cada base, sem depender dos nomes automáticos das restrições. Incluir regressão que remova UNIQUE nas duas cópias descartáveis, exija falha pela razão correta e confirme a limpeza. Preservar o controle positivo, a prova de divergência entre bases, a migração versionada e o seed.

## Evidências da revisão

- [Execução final](https://github.com/MKALLENBACH/oruvi/actions/runs/52538498470) com cinco jobs aprovados e cinco artefatos listados. Metadados conferidos, sem reinspeção dos arquivos compactados. Confirmei cancelamento de jobs em 52536919794, bloqueio após instalação em 52537069695 e falha isolada de qualidade em 52537268508.
- Instalação congelada, regressões do workspace, provas negativas de CI, documentação, lint, formatação, tipagem e reconstrução originais passaram localmente. Configuração 25/25 (100%), Supabase 10/10 (93,79%) e CI 6/6 (92,37%).
- Reabertura e concorrência entre PRs permanecem sem evidência de eventos reais nesta revisão. Conferir push na main após integração autorizada.

## Revalidação independente · 5bf5393

**Ressalva do CT-001-026 resolvida. Liberado para QA independente.**

- O diff desde 6828ac1 altera apenas scripts/test_supabase.py e o relatório. A migração e o seed foram preservados. Cada base válida passa pela verificação da chave primária e da unicidade antes da comparação final.
- Repeti a prova em PostgreSQL 17.12 descartável. Sem UNIQUE(value) nas duas bases, a versão anterior retornou 0 e a corrigida retornou 1 com Missing UNIQUE(value).
- Na versão corrigida, substituir a chave primária por unicidade simples retornou 1 com Missing PRIMARY KEY(id). Usar apenas UNIQUE(value,id) retornou 1 com Missing UNIQUE(value). A referência original e a restrição renomeada retornaram 0. Nenhum diretório de cluster restou nos seis cenários.
- Confirmei os cinco jobs aprovados na [execução de 5bf5393](https://github.com/MKALLENBACH/oruvi/actions/runs/52546734596). A reprodução local desta etapa concentrou-se na reconstrução. Reabertura e concorrência entre PRs seguem sem prova de eventos reais. Conferir o push na main após o merge autorizado.

QA pendente. Registrar por CT o resultado observado, evidência, ambiente e defeitos.

Homologação humana pendente. Registrar decisão e data.
