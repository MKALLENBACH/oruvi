# TS-001-003 · Inicializar Supabase local

[EP-001](../EP-001.md) · MVP 0 · Core · Refinement

Dependências propostas · TS-001-002

Subir uma base descartável com migrações e dados sintéticos.

Tipo técnico · Prioridade alta · Proposta para revisão

Como desenvolvedor, quero recriar o Supabase local para executar testes isolados.

## Contrato e requisitos

- RN-001-003 · Usar Docker e Supabase CLI localmente. Dados de teste devem ser sintéticos e repetíveis.
- RNF-001-003 · A rotina de reconstrução deve rejeitar destinos externos e exigir uma instância local descartável.
- Interface de usuário fora do escopo.

## Critérios de aceite

```gherkin
Funcionalidade: Reprodutibilidade local

  Cenário: CT-001-005 · Caminho esperado
    Dado instância local descartável identificada e vazia
    Quando aplicar as migrações e a carga de teste em duas bases locais limpas
    Então ambas produzem o mesmo esquema e os mesmos dados de teste

  Cenário: CT-001-006 · Proteção contra falha
    Dado destino configurado como remoto em teste simulado
    Quando solicitar a reconstrução
    Então a rotina recusa a operação antes de estabelecer conexão
```

## Tarefas técnicas

- [ ] Configurar ambiente local, migração mínima, seed e teste de reconstrução local. Documentar pré-requisitos.
- [ ] Automatizar os dois critérios e registrar a evidência.
- [ ] Atualizar instruções de reprodução e limitações.

Fora do escopo · Aplicação de migrations em ambientes remotos e dados reais.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
