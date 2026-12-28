# TS-001-001 · Criar workspace e convenções

[EP-001](../EP-001.md) · MVP 0 · Core · Refinement

Dependências propostas · —

Inicializar pnpm e Turborepo na raiz sem criar produtos fictícios.

Tipo técnico · Prioridade alta · Proposta para revisão

Como desenvolvedor, quero uma raiz reproduzível para integrar o primeiro pacote sem perder os documentos existentes.

## Contrato e requisitos

- RN-001-001 · Manter apps, packages, docs e supabase. Declarar versão do gerenciador e lockfile na raiz.
- RNF-001-001 · Definir versão compatível de Node e pnpm, registrar pré-requisitos e comandos no README. Impedir publicação acidental da raiz.
- Interface de usuário fora do escopo.

## Critérios de aceite

```gherkin
Funcionalidade: Instalação e diagnóstico locais

  Cenário: CT-001-001 · Caminho esperado
    Dado clone novo com versões documentadas
    Quando instalar com lockfile congelado e consultar o workspace
    Então a instalação conclui e o Git não mostra alteração em arquivos versionados

  Cenário: CT-001-002 · Proteção contra falha
    Dado manifesto alterado com dependência ausente do lockfile
    Quando repetir instalação congelada
    Então a instalação falha sem reescrever o lockfile
```

## Tarefas técnicas

- [ ] Criar os manifestos do workspace e configuração Turbo. Validar descoberta de pacotes.
- [ ] Automatizar os dois critérios e registrar a evidência.
- [ ] Atualizar instruções de reprodução e limitações.

Fora do escopo · Aplicativos, banco remoto e pipeline.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
