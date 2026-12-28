# Executar TS-001-003 · Inicializar Supabase local

Leia AGENTS.md, o [épico](../EP-001.md), a [história](STORY.md), os [testes](TEST-CASES.md) e o [modelo compartilhado](../../../../prompts/IMPLEMENTATION.md). Confirme a prontidão e as dependências (TS-001-002).

Objetivo · Subir uma base descartável com migrações e dados sintéticos.

Configurar ambiente local, migração mínima, seed e teste de reconstrução local. Documentar pré-requisitos. A rotina de reconstrução deve rejeitar destinos externos e exigir uma instância local descartável.

Exclua do escopo os seguintes itens. Aplicação de migrations em ambientes remotos e dados reais.

## Execução

1. Consulte [arquitetura](../../../../architecture/ARCHITECTURE.md), [regras](../../../../business-rules/README.md) e [fluxo](../../../../standards/WORKFLOW.md). Verifique a aprovação, as dependências integradas e o estado Ready for Development antes de iniciar. Se faltar algo, descreva o bloqueio.
2. Apresente o plano, arquivos afetados e riscos. Trabalhe em `feat/ts-001-003-supabase-local` a partir da main atualizada. Preserve alterações alheias.
3. Implemente somente esta história e os contratos a seguir.

- Fixar a CLI do Supabase e documentar pré-requisitos Docker, inicialização, diagnóstico, reconstrução e encerramento. Criar migração e seed mínimos em esquema de teste isolado, sem entidades comerciais.
- Exigir APP_ENV local, destino loopback explícito, identificação da instância descartável do projeto e seleção local da CLI. Recusar parâmetros remotos ou ambíguos antes de conectar. Não aceitar um host local como prova suficiente de descartabilidade.
- Comparar esquema e dados sintéticos ordenados em duas bases limpas. Simular caminhos de falha sem atingir recursos externos. Omitir credenciais de toda evidência.

4. Automatize e execute CT-001-005, CT-001-006, CT-001-016, CT-001-017, CT-001-018, CT-001-019 em isolamento. Use dados sintéticos. Rode `python3 scripts/check_docs.py` e os checks aplicáveis.
5. Preencha [relatório](IMPLEMENTATION-REPORT.md) com versões, comandos, resultados por CT, limitações e roteiro de homologação. Identifique testes não executados.
6. Prepare PR com Conventional Commits em inglês. Deixe revisão, QA e homologação para contextos independentes. Não aprove o próprio trabalho nem faça merge.
