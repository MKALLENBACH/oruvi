# TS-001-004 · Automatizar verificações de pull request

[EP-001](../EP-001.md) · MVP 0 · Core · Requisitos aprovados

Dependências · TS-001-001, TS-001-002

Executar validações de documentação e configuração em ambiente limpo.

Tipo técnico · Prioridade alta · 3 SP · [Fluxo](../../../../standards/WORKFLOW.md)

Como revisor, quero validações em cada pull request para detectar mudanças inconsistentes antes da integração.

## Contrato e requisitos

- RN-001-004 · Executar testes documentais e de configuração em pull requests. Falha obrigatória deve bloquear o resultado verde.
- RNF-001-004 · Utilizar permissões mínimas de leitura e dados de teste, sem acesso a segredos de produção.
- Criar workflow GitHub Actions para pull_request com contents read, sem segredos ou deploy. Usar Node e pnpm da raiz, instalação congelada e Python compatível com check_docs.py.
- Executar verificação documental, ESLint, Prettier, typecheck e testes com cobertura mínima de 80% das linhas testáveis. Falha em qualquer comando torna o check vermelho. Não ocultar falhas nem alterar proteção da main.
- Documentar reprodução local. Exercitar erros em cópias temporárias sem commitar defeitos. Distinguir simulação local de execução real no GitHub. Não depender do Docker da TS-001-003.
- Interface de usuário fora do escopo.

## Critérios de aceite

```gherkin
Funcionalidade: Validação do pull request

  Cenário: CT-001-007 · Caminho esperado
    Dado branch de teste com documentação e configuração válidas
    Quando executar verificações do pull request
    Então as verificações passam e listam os comandos executados

  Cenário: CT-001-008 · Proteção contra falha
    Dado link interno inválido em uma cópia de teste
    Quando executar a mesma validação
    Então o processo falha e informa o arquivo afetado

  Cenário: CT-001-020 · Tipagem inválida
    Dado Fixture TypeScript com tipo incompatível
    Quando Executar typecheck
    Então Saída não zero identifica arquivo e erro

  Cenário: CT-001-021 · Falha unitária ou cobertura
    Dado Fixture com asserção falsa e variante com cobertura abaixo de 80%
    Quando Rodar testes em cada variante e em controle com 80% exatos
    Então Falha nas duas variantes e passa no limite com testes verdes

  Cenário: CT-001-022 · Lockfile divergente
    Dado Manifesto de cópia isolada divergente do lockfile
    Quando Instalar como na CI
    Então Falha antes dos checks dependentes e lockfile intacto

  Cenário: CT-001-023 · Estilo inválido
    Dado Cópias com infração de lint e de formatação separadas
    Quando Executar ESLint e Prettier em modo de verificação
    Então Cada verificador detecta sua infração e não modifica arquivos

  Cenário: CT-001-024 · Permissões mínimas
    Dado PR com dados sintéticos sem secrets configurados
    Quando Inspecionar permissões e executar workflow
    Então Checks válidos passam com leitura de conteúdo sem acesso a segredos de produção, escrita ou deploy
```

## Tarefas técnicas

- [ ] Criar fluxo GitHub Actions, executar verificações em ambiente limpo e documentar reprodução local.
- [ ] Automatizar todos os critérios e registrar a evidência.
- [ ] Atualizar instruções de reprodução e limitações.

Fora do escopo · Deploy, publicação e alteração de proteção da branch.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
