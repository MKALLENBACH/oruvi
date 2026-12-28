# Fluxo de entrega

Documentação e prompts em português. Código e identificadores técnicos em inglês. Manter a especificação no Git e o status operacional no GitHub Projects. Em caso de divergência de requisito, pedir decisão de produto.

## Kanban

Backlog → Refinement → Ready for Development → In Progress → Code Review → Ready for QA → In QA → Done

Usar Blocked quando faltar uma dependência. Registrar causa, responsável e condição para retomar. Retornar a In Progress ao encontrar defeito impeditivo. A primeira revisão é humana antes de liberar desenvolvimento.

## Identificadores

EP-001 para épico, US-006-001 para história de usuário, TS-001-001 para técnica. RN, RNF e CT usam número do épico e sequência única nesse épico. BUG-001 e ADR-001 têm numeração global. Evitar renumerar registros já referenciados.

## Definition of Ready

- [ ] Objetivo definido
- [ ] Regras aprovadas
- [ ] Critérios de aceite definidos
- [ ] Dependências identificadas e avaliadas
- [ ] Requisitos técnicos definidos
- [ ] Contratos de dados definidos quando aplicável
- [ ] Fluxo de interface definido quando aplicável
- [ ] Cenários de teste identificados
- [ ] Nenhuma dúvida crítica pendente

## Definition of Done

- [ ] Implementação finalizada
- [ ] Critérios de aceite atendidos
- [ ] Testes unitários aplicáveis aprovados
- [ ] Integração aplicável aprovada
- [ ] Testes funcionais aprovados
- [ ] Tratamento de erros implementado
- [ ] Segurança revisada
- [ ] Código revisado em contexto independente
- [ ] Pipeline aprovado
- [ ] Documentação atualizada
- [ ] Homologação manual realizada
- [ ] Nenhum defeito crítico ou impeditivo aberto

## Execução assistida

1. Produto e arquitetura revisam STORY.md, dependências e testes. Cada história deve trazer PROMPT.md antes de entrar em desenvolvimento.
2. Em um contexto de implementação, executar o prompt da história e preencher IMPLEMENTATION-REPORT.md.
3. Em outro contexto, revisar o diff com o modelo de revisão e anotar achados em REVIEW.md.
4. Em um terceiro contexto, QA valida os critérios contra o comportamento e registra evidências sem dados reais. Não deduzir aprovação a partir do relatório do desenvolvedor.
5. O responsável pelo produto homologa e encerra. Falhas voltam para correção com um teste de regressão.

[Modelos de história](../templates/STORY.md) · [Análise](../prompts/ANALYSIS.md) · [Implementação](../prompts/IMPLEMENTATION.md) · [Revisão](../prompts/CODE-REVIEW.md) · [QA](../prompts/QA.md) · [Correção](../prompts/BUGFIX.md)

## Decisões do EP-001

- Uma branch de implementação por história, a partir da main atualizada. Use Conventional Commits em inglês e squash and merge após a aprovação humana.
- A main permanece sem proteção nesta etapa. Os checks sinalizam falhas. Cabe ao responsável impedir a integração com falhas. Não alterar regras de branch nem configurar merge automático.
- Node.js 24 LTS, pnpm, Turborepo, ESLint e Prettier. Fixar as versões compatíveis no repositório e reproduzi-las na CI.
- Exigir no mínimo 80% de cobertura de linhas do código testável nos testes unitários. Incluir arquivos testáveis não importados. Documentar exclusões de artefatos gerados, declarações e configuração sem lógica. Enquanto não houver código testável, registrar a inaplicabilidade. Cobrir cenários críticos mesmo acima do limite.
- Antes da TS-001-004, anexar os resultados dos comandos locais aplicáveis a cada PR. Validar o pipeline na TS-001-004 e repetir os checks integrados antes de encerrar o épico.
- Usar [Supabase Cloud DEV](../architecture/ADR-001.md) com dados sintéticos. Docker local é opcional. Bloquear reset remoto e manter os checks de PR sem credenciais de nuvem. Provisionar homologação antes do piloto integrado e produção antes da operação comercial, em entregas separadas.
