# Executar TS-001-003 · Configurar Supabase Cloud DEV

Leia AGENTS.md, o [épico](../EP-001.md), a [história](STORY.md), os [testes](TEST-CASES.md) e o [modelo compartilhado](../../../../prompts/IMPLEMENTATION.md). Confirme a prontidão e as dependências (TS-001-002).

Objetivo · Usar oruvi-dev com dados sintéticos sem exigir Docker na estação.

Leia a [ADR-001](../../../../architecture/ADR-001.md) e supabase/AGENTS.md. Compare a branch feat/ts-001-003-supabase-local com a main. Preserve o trabalho anterior e reutilize seletivamente a migração, o seed e os testes úteis. Não importe a exigência de Docker para DEV. Não reescreva nem exclua a branch antiga.

## Execução

1. Consulte [arquitetura](../../../../architecture/ARCHITECTURE.md), [regras](../../../../business-rules/README.md) e [fluxo](../../../../standards/WORKFLOW.md). Verifique a aprovação, as dependências integradas e o estado Ready for Development antes de iniciar. Se faltar algo, descreva o bloqueio.
2. Apresente o plano, arquivos afetados e riscos. Trabalhe em `feat/ts-001-003-supabase-dev` a partir da main atualizada. Preserve alterações alheias.
3. Implemente somente esta história e os contratos a seguir.

- RN-001-003 · Adicionar development ao @oruvi/config em um primeiro commit. Atualizar tipos, testes, exemplo fictício e README. Preservar local, staging e production e os testes da #4. Exigir HTTPS e hosts exclusivos para os três modos remotos.
- RNF-001-003 · Exigir APP_ENV=development, host e referência confiáveis exclusivos de DEV. Bloquear destino ambíguo, redirecionamento por parâmetros, reset remoto e exposição de segredos. Manter o modo local descartável separado.
- Fixar a CLI. Separar diagnóstico de leitura, prévia e aplicação autorizada de migrações. Documentar indisponibilidade e retomada sem fallback. PRs não aplicam SQL remoto.
- Criar migração mínima com RLS e seed sintético idempotente em esquema de teste isolado. Demonstrar acesso negado a cliente sem permissão. Não criar entidades comerciais.
- Fornecer comando de teste para a #6 comparar esquema e fixture em duas bases descartáveis independentes. Registrar separadamente testes de contrato, integração DEV e CI.

Não provisione projetos nem aplique SQL remoto nesta tarefa de implementação. Prepare instruções para o operador autorizado. Se faltar acesso a DEV, registre CT-001-005 como pendente e mantenha o PR em rascunho até obter evidência real.

4. Automatize e execute CT-001-005, CT-001-006, CT-001-016, CT-001-017, CT-001-018, CT-001-019 e CT-001-025 nos ambientes indicados. Use dados sintéticos. Rode `python3 scripts/check_docs.py` e os checks aplicáveis.
5. Preencha [relatório](IMPLEMENTATION-REPORT.md) com versões, comandos, resultados por CT, limitações e roteiro de homologação. Identifique testes não executados.
6. Prepare PR com Conventional Commits em inglês. Deixe revisão, QA e homologação para contextos independentes. Não aprove o próprio trabalho nem faça merge.
