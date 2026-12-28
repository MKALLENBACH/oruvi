# TS-001-002 · Separar configurações de ambiente

> O PR #8 encerrou a #4 com três ambientes. A [ADR-001](../../../../architecture/ADR-001.md) amplia o contrato. Implementar e testar development na #5. Preservar o relatório histórico da #4.

[EP-001](../EP-001.md) · MVP 0 · Core · Requisitos aprovados

Dependências · TS-001-001

Distinguir local, desenvolvimento remoto, homologação e produção sem incluir valores reais.

Tipo técnico · Prioridade alta · 3 SP · [Fluxo](../../../../standards/WORKFLOW.md)

Como desenvolvedor, quero selecionar o ambiente de forma explícita para evitar conexão acidental com produção.

## Contrato e requisitos

- RN-001-002 · Permitir local, desenvolvimento remoto, homologação e produção. Não assumir produção quando faltar configuração.
- RNF-001-002 · Validar a configuração sem revelar segredos nos erros. Documentar nomes e exemplos fictícios.
- Criar pacote compartilhado de configuração TypeScript com Zod e testes Vitest. Exigir APP_ENV com valor local, development, staging ou production e SUPABASE_URL explícita. Aceitar apenas loopback em local e HTTPS de host autorizado do ambiente nos demais. Sem host autorizado, recusar. Não fazer chamadas de rede durante a validação.
- Selecionar uma única fonte por ambiente. Não mesclar credenciais entre ambientes. Retornar apenas campos previstos e separar valores privados do contrato público.
- Versionar .env.example com valores fictícios. Manter arquivos reais ignorados. Informar somente nomes de campos e categorias de erro. Aplicar o limite de cobertura do fluxo.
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

  Cenário: CT-001-012 · Campo ausente
    Dado APP_ENV local sem SUPABASE_URL
    Quando Validar o contrato
    Então Recusa indicando o campo ausente sem tentar conexão

  Cenário: CT-001-013 · Isolamento
    Dado Quatro configurações fictícias distintas
    Quando Validar cada ambiente e trocar URLs entre eles
    Então Somente combinações autorizadas passam e o retorno contém apenas campos do ambiente escolhido

  Cenário: CT-001-014 · Redação de erros
    Dado Valor sentinela em entrada inválida e chave privada
    Quando Capturar exceções, saída padrão, erros e objeto público
    Então Nenhuma saída expõe o valor sentinela ou a chave privada

  Cenário: CT-001-015 · Ambiente omitido
    Dado APP_ENV ausente, vazio ou em branco
    Quando Inicializar configuração
    Então Falha sem selecionar ambiente padrão nem iniciar clientes
```

## Tarefas técnicas

- [ ] Definir contrato de ambiente. Implementar validação e exemplos. Cobrir nomes inválidos e valores ausentes.
- [ ] Automatizar todos os critérios e registrar a evidência.
- [ ] Atualizar instruções de reprodução e limitações.

Fora do escopo · Provisionamento remoto e credenciais reais.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
