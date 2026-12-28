# Executar TS-001-004 · Automatizar verificações de pull request

Leia AGENTS.md, o [épico](../EP-001.md), a [história](STORY.md), os [testes](TEST-CASES.md) e o [modelo compartilhado](../../../../prompts/IMPLEMENTATION.md). Confirme a prontidão e as dependências (TS-001-001, TS-001-002).

Objetivo · Executar validações de documentação e configuração em ambiente limpo.

Criar fluxo GitHub Actions, executar verificações em ambiente limpo e documentar reprodução local. Utilizar permissões mínimas de leitura e dados de teste, sem acesso a segredos de produção.

Exclua do escopo os seguintes itens. Deploy, publicação e alteração de proteção da branch.

Execute CT-001-007 e CT-001-008 em ambiente isolado. Rode `python3 scripts/check_docs.py` desde a raiz. Registre resultados em IMPLEMENTATION-REPORT.md. Deixe revisão e QA para contextos separados.
