# Executar TS-001-002 · Separar configurações de ambiente

Leia AGENTS.md, o [épico](../EP-001.md), a [história](STORY.md), os [testes](TEST-CASES.md) e o [modelo compartilhado](../../../../prompts/IMPLEMENTATION.md). Confirme a prontidão e as dependências (TS-001-001).

Objetivo · Distinguir local, homologação e produção sem incluir valores reais.

Definir contrato de ambiente. Implementar validação e exemplos. Cobrir nomes inválidos e valores ausentes. Validar a configuração sem revelar segredos nos erros. Documentar nomes e exemplos fictícios.

Exclua do escopo os seguintes itens. Provisionamento remoto e credenciais reais.

Execute CT-001-003 e CT-001-004 em ambiente isolado. Rode `python3 scripts/check_docs.py` desde a raiz. Registre resultados em IMPLEMENTATION-REPORT.md. Deixe revisão e QA para contextos separados.
