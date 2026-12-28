# TS-001-002 · Separar configurações de ambiente

[EP-001](../EP-001.md) · MVP 0 · Core · Refinement

Dependências propostas · TS-001-001

Distinguir local, homologação e produção sem incluir valores reais.

Tipo técnico · Prioridade alta · Proposta para revisão

Como desenvolvedor, quero selecionar o ambiente de forma explícita para evitar conexão acidental com produção.

## Contrato e requisitos

- RN-001-002 · Permitir local, homologação e produção. Não assumir produção quando faltar configuração.
- RNF-001-002 · Validar a configuração sem revelar segredos nos erros. Documentar nomes e exemplos fictícios.
- Interface de usuário fora do escopo.

## Critérios de aceite

```gherkin
Funcionalidade: Seleção de ambiente

  Cenário: CT-001-003 · Caminho esperado
    Dado configuração sintética válida para local
    Quando carregar o ambiente
    Então o validador retorna somente a configuração local

  Cenário: CT-001-004 · Proteção contra falha
    Dado ambiente inválido e segredo fictício
    Quando validar a configuração
    Então a validação falha sem registrar o segredo nem selecionar produção
```

## Tarefas técnicas

- [ ] Definir contrato de ambiente. Implementar validação e exemplos. Cobrir nomes inválidos e valores ausentes.
- [ ] Automatizar os dois critérios e registrar a evidência.
- [ ] Atualizar instruções de reprodução e limitações.

Fora do escopo · Provisionamento remoto e credenciais reais.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
