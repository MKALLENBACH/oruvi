# ORUVI · instruções para agentes

- Trabalhe em português nas histórias, prompts, documentos e mensagens ao usuário. Use inglês no código, banco e identificadores técnicos.
- Leia a história, o épico, as dependências e os AGENTS.md dos diretórios afetados. Consulte docs/architecture/ARCHITECTURE.md, docs/business-rules/README.md e docs/standards/WORKFLOW.md.
- Respeite o papel solicitado. Na análise, revisão ou QA, não implemente alterações de produto sem solicitação. Para desenvolvimento, confirme a Definition of Ready. Se houver lacuna crítica, explique a decisão necessária.
- Restrinja o diff ao escopo. Preserve alterações alheias. Não antecipe funcionalidades de outro épico. Atualize contratos e documentação junto com a alteração correspondente.
- Este repositório é público. Use dados sintéticos. Nunca grave segredos, contatos reais, coordenadas reais de passageiros ou evidências com dados pessoais. Não publique configurações de produção.
- Teste limites e falhas. Execute as verificações aplicáveis e registre comandos, resultados e o que não pôde ser executado. Não declare homologação física sem evidência.
- Mantenha a revisão de código e o QA em contextos separados. Preencha IMPLEMENTATION-REPORT.md na história. A aprovação final é humana.
- Valide os documentos com `python3 scripts/check_docs.py`. O fluxo de instalação e os comandos de produto serão definidos no EP-001.
