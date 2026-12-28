# TS-001-001 · Criar workspace e convenções

[EP-001](../EP-001.md) · MVP 0 · Core · Requisitos aprovados

Dependências · —

Inicializar pnpm e Turborepo na raiz sem criar produtos fictícios.

Tipo técnico · Prioridade alta · 3 SP · [Fluxo](../../../../standards/WORKFLOW.md)

Como desenvolvedor, quero uma raiz reproduzível para integrar o primeiro pacote sem perder os documentos existentes.

## Contrato e requisitos

- RN-001-001 · Manter apps, packages, docs e supabase. Declarar versão do gerenciador e lockfile na raiz.
- RNF-001-001 · Definir versão compatível de Node e pnpm, registrar pré-requisitos e comandos no README. Impedir publicação acidental da raiz.
- Fixar Node.js 24 LTS e versões exatas de pnpm e Turbo. Declarar a raiz privada, engines e packageManager. Rejeitar Node incompatível na instalação.
- Configurar pnpm-workspace.yaml para apps/* e packages/*, turbo.json e lockfile único. Preservar docs e supabase. Manter Android no Gradle.
- Configurar ESLint e Prettier com comandos de verificação sem escrita. Documentar versões e instalação com pnpm install --frozen-lockfile. Validar a descoberta com pacote temporário fora do checkout principal.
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

  Cenário: CT-001-009 · Node incompatível
    Dado Clone isolado com Node 22
    Quando Executar a instalação documentada
    Então Falha com indicação de Node 24 antes das tarefas de build

  Cenário: CT-001-010 · Descoberta do workspace
    Dado Cópia com pacote privado sintético em packages
    Quando Listar projetos via pnpm e plano de execução do Turbo
    Então Ambos reconhecem o pacote uma vez e a fixture não entra no commit

  Cenário: CT-001-011 · Integridade documental
    Dado Inventário dos documentos antes da instalação
    Quando Comparar arquivos após instalar e rodar check_docs.py
    Então Nenhum documento removido ou modificado pela instalação e links válidos
```

## Tarefas técnicas

- [ ] Criar os manifestos do workspace e configuração Turbo. Validar descoberta de pacotes.
- [ ] Automatizar todos os critérios e registrar a evidência.
- [ ] Atualizar instruções de reprodução e limitações.

Fora do escopo · Aplicativos, banco remoto e pipeline.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
