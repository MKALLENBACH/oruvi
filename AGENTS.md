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

### Instalação do Caveman no Codex

1. No início de cada tarefa da ORUVI no Codex, verifique se a skill `caveman` de `JuliusBrussee/caveman` está disponível entre as skills carregadas ou instalada nos diretórios de skills do usuário ou do projeto. Se já estiver instalada, reutilize-a sem reinstalar ou atualizar.
2. Se estiver ausente, instale a integração somente para o Codex no ambiente do usuário. Execute o comando abaixo com `npx` disponível. Para npm 12 ou superior, acrescente `--allow-git=root` logo após `npx`.

   ```sh
   npx -y github:JuliusBrussee/caveman#95227c7c981aa64e97c2398cb3d704e2612fe4b7 -- --only codex --minimal --non-interactive
   ```

3. Confirme a instalação pela presença da skill e use `$caveman` quando disponível. Se for necessário reiniciar a sessão, informe isso. Não altere dependências da ORUVI, não habilite proxies nem aprove hooks automaticamente. Não execute o instalador em CI, build ou produção.
4. Se a instalação estiver bloqueada ou falhar, informe o motivo brevemente e prossiga com as regras de chat acima. Não declare a instalação concluída sem confirmação.

### Comandos do usuário

- `CAVEMAN ON` ativa a comunicação concisa. Confirme apenas com “Caveman ON.”
- `CAVEMAN OFF` restaura a comunicação normal.
- `CAVEMAN ULTRA` aplica a máxima concisão sem omitir informações críticas.
- `DETALHAR` explica integralmente o último resultado. Retome o modo anterior na resposta seguinte.
