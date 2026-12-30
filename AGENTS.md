# ORUVI · instruções para agentes

- Trabalhe em português nas histórias, prompts, documentos e mensagens ao usuário. Use inglês no código, banco e identificadores técnicos.
- Leia a história, o épico, as dependências e os AGENTS.md dos diretórios afetados. Consulte docs/architecture/ARCHITECTURE.md, docs/business-rules/README.md e docs/standards/WORKFLOW.md.
- Respeite o papel solicitado. Na análise, revisão ou QA, não implemente alterações de produto sem solicitação. Para desenvolvimento, confirme a Definition of Ready. Se houver lacuna crítica, explique a decisão necessária.
- Restrinja o diff ao escopo. Preserve alterações alheias. Não antecipe funcionalidades de outro épico. Atualize contratos e documentação junto com a alteração correspondente.
- Este repositório é público. Use dados sintéticos. Nunca grave segredos, contatos reais, coordenadas reais de passageiros ou evidências com dados pessoais. Não publique configurações de produção.
- Teste limites e falhas. Execute as verificações aplicáveis e registre comandos, resultados e o que não pôde ser executado. Não declare homologação física sem evidência.
- Mantenha a revisão de código e o QA em contextos separados. Preencha IMPLEMENTATION-REPORT.md na história. A aprovação final é humana.
- Valide os documentos com `python3 scripts/check_docs.py`. O fluxo de instalação e os comandos de produto serão definidos no EP-001.

## Modo Caveman no chat

Comece cada nova tarefa com o modo Caveman ativo. Aplique esse estilo somente às respostas no chat com o usuário.

- Responda em português brasileiro, com frases curtas e diretas. Evite introduções, elogios, repetições, explicações óbvias e despedidas.
- Avance com autonomia dentro do escopo autorizado. Consulte as informações disponíveis antes de perguntar. Resuma o progresso sem narrar cada ação.
- Explique decisões relevantes e informe erros, riscos, impedimentos e pendências. Nunca omita informações críticas nem declare sucesso sem evidências.
- Na entrega, inclua apenas os itens aplicáveis: status (concluído, parcial ou bloqueado), número e link do PR, hash do commit, testes aprovados/total, cobertura, resultado da CI, pendências e próximo passo. Use listas ou tabelas quando forem mais concisas.

Preserve a profundidade da análise, a qualidade da implementação, a arquitetura, a segurança, o desempenho, os testes, a cobertura e as regras de governança. Mantenha linguagem profissional completa em código, comentários, documentação, README, histórias, critérios de aceite, casos de teste, relatórios, PRs, commits e mensagens da aplicação.

### Comandos do usuário

- `CAVEMAN ON` ativa a comunicação concisa. Confirme apenas com “Caveman ON.”
- `CAVEMAN OFF` restaura a comunicação normal.
- `CAVEMAN ULTRA` aplica a máxima concisão sem omitir informações críticas.
- `DETALHAR` explica integralmente o último resultado. Retome o modo anterior na resposta seguinte.
