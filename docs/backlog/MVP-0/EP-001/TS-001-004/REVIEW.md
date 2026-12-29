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

QA pendente. Registrar por CT o resultado observado, evidência, ambiente e defeitos.

Homologação humana pendente. Registrar decisão e data.
