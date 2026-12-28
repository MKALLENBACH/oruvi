# Executar TS-001-002 · Separar configurações de ambiente

Leia AGENTS.md, o [épico](../EP-001.md), a [história](STORY.md), os [testes](TEST-CASES.md) e o [modelo compartilhado](../../../../prompts/IMPLEMENTATION.md). Confirme a prontidão e as dependências (TS-001-001).

Objetivo · Distinguir local, homologação e produção sem incluir valores reais.

Definir contrato de ambiente. Implementar validação e exemplos. Cobrir nomes inválidos e valores ausentes. Validar a configuração sem revelar segredos nos erros. Documentar nomes e exemplos fictícios.

Exclua do escopo os seguintes itens. Provisionamento remoto e credenciais reais.

## Execução

1. Consulte [arquitetura](../../../../architecture/ARCHITECTURE.md), [regras](../../../../business-rules/README.md) e [fluxo](../../../../standards/WORKFLOW.md). Verifique a aprovação, as dependências integradas e o estado Ready for Development antes de iniciar. Se faltar algo, descreva o bloqueio.
2. Apresente o plano, arquivos afetados e riscos. Trabalhe em `feat/ts-001-002-environment` a partir da main atualizada. Preserve alterações alheias.
3. Implemente somente esta história e os contratos a seguir.

- Criar pacote compartilhado de configuração TypeScript com Zod e testes Vitest. Exigir APP_ENV com valor local, staging ou production e SUPABASE_URL explícita. Aceitar apenas loopback em local e HTTPS de host autorizado do ambiente nos demais. Sem host autorizado, recusar. Não fazer chamadas de rede durante a validação.
- Selecionar uma única fonte por ambiente. Não mesclar credenciais entre ambientes. Retornar apenas campos previstos e separar valores privados do contrato público.
- Versionar .env.example com valores fictícios. Manter arquivos reais ignorados. Informar somente nomes de campos e categorias de erro. Aplicar o limite de cobertura do fluxo.

4. Automatize e execute CT-001-003, CT-001-004, CT-001-012, CT-001-013, CT-001-014, CT-001-015 em isolamento. Use dados sintéticos. Rode `python3 scripts/check_docs.py` e os checks aplicáveis.
5. Preencha [relatório](IMPLEMENTATION-REPORT.md) com versões, comandos, resultados por CT, limitações e roteiro de homologação. Identifique testes não executados.
6. Prepare PR com Conventional Commits em inglês. Deixe revisão, QA e homologação para contextos independentes. Não aprove o próprio trabalho nem faça merge.
