# Executar TS-001-004 · Automatizar verificações de pull request

Leia AGENTS.md, o [épico](../EP-001.md), a [história](STORY.md), os [testes](TEST-CASES.md) e o [modelo compartilhado](../../../../prompts/IMPLEMENTATION.md). Confirme a prontidão e as dependências (TS-001-001, TS-001-002).

Objetivo · Executar validações de documentação e configuração em ambiente limpo.

Criar fluxo GitHub Actions, executar verificações em ambiente limpo e documentar reprodução local. Utilizar permissões mínimas de leitura e dados de teste, sem acesso a segredos de produção.

Exclua do escopo os seguintes itens. Deploy, publicação e alteração de proteção da branch.

## Execução

1. Consulte [arquitetura](../../../../architecture/ARCHITECTURE.md), [regras](../../../../business-rules/README.md) e [fluxo](../../../../standards/WORKFLOW.md). Verifique a aprovação, as dependências integradas e o estado Ready for Development antes de iniciar. Se faltar algo, descreva o bloqueio.
2. Apresente o plano, arquivos afetados e riscos. Trabalhe em `feat/ts-001-004-pr-checks` a partir da main atualizada. Preserve alterações alheias.
3. Implemente somente esta história e os contratos a seguir.

- Criar workflow GitHub Actions para pull_request com contents read, sem segredos ou deploy. Usar Node e pnpm da raiz, instalação congelada e Python compatível com check_docs.py.
- Executar verificação documental, ESLint, Prettier, typecheck e testes com cobertura mínima de 80% das linhas testáveis. Falha em qualquer comando torna o check vermelho. Não ocultar falhas nem alterar proteção da main.
- Documentar reprodução local. Exercitar erros em cópias temporárias sem commitar defeitos. Distinguir simulação local de execução real no GitHub. Executar os testes de contrato sem segredos de nuvem. Em job isolado, aplicar as migrações e o seed da #5 em duas bases novas do próprio runner. Comparar esquema e carga ordenada com a fixture conhecida. Remover recursos mesmo em falha. Não acessar DEV, HML ou produção.

- Siga as oito decisões da história e as verificações complementares de TEST-CASES.md. Use Node 24.x, pnpm 10.28.2, Python compatível e PostgreSQL 17. Execute python3 scripts/check_docs.py, pnpm lint, pnpm format:check, pnpm typecheck, pnpm test:workspace, pnpm test:config, pnpm test:supabase e, em job próprio, pnpm test:supabase:rebuild. Nunca execute os comandos de DEV na CI.
- Valide a instalação congelada antes dos jobs paralelos. Preserve falhas independentes. Configure cancelamento apenas para o mesmo PR e resumos com artefatos sanitizados por 30 dias. A proteção da main e a meta futura de 95% ficam fora da implementação.
- Amplie a prova de reconstrução da #5 com uma divergência controlada e limpeza comprovada em sucesso e falha. Verifique que o teste negativo falhou pela razão prevista. Não altere as migrações nem o seed versionado para provocar o erro.

4. Automatize e execute CT-001-007, CT-001-008, CT-001-020, CT-001-021, CT-001-022, CT-001-023, CT-001-024 e CT-001-026 em isolamento. Use dados sintéticos. Rode `python3 scripts/check_docs.py` e os checks aplicáveis.
5. Preencha [relatório](IMPLEMENTATION-REPORT.md) com versões, comandos, resultados por CT, limitações e roteiro de homologação. Identifique testes não executados.
6. Abra um PR em Draft com Conventional Commits em inglês. Deixe revisão, QA e homologação para contextos independentes. Registre os resultados reais do Actions no PR e deixe a execução de push na main pendente até o merge autorizado. Não aprove o próprio trabalho nem faça merge.
