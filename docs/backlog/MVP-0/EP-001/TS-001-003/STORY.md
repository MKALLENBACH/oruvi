# TS-001-003 · Configurar Supabase Cloud DEV

[EP-001](../EP-001.md) · MVP 0 · Core · Requisitos aprovados

Dependências · TS-001-002

Usar oruvi-dev com dados sintéticos sem exigir Docker na estação.

Tipo técnico · Prioridade alta · 5 SP · [ADR-001](../../../../architecture/ADR-001.md)

Como desenvolvedor, quero validar integrações em um projeto DEV isolado mesmo com uma estação de baixa capacidade.

## Contrato e requisitos

- RN-001-003 · Adicionar development ao @oruvi/config em um primeiro commit. Atualizar tipos, testes, exemplo fictício e README. Preservar local, staging e production e os testes da #4. Exigir HTTPS e hosts exclusivos para os três modos remotos.
- RNF-001-003 · Exigir APP_ENV=development, host e referência confiáveis exclusivos de DEV. Bloquear destino ambíguo, redirecionamento por parâmetros, reset remoto e exposição de segredos. Manter o modo local descartável separado.
- Fixar a CLI. Separar diagnóstico de leitura, prévia e aplicação autorizada de migrações. Documentar indisponibilidade e retomada sem fallback. PRs não aplicam SQL remoto.
- Criar migração mínima com RLS e seed sintético idempotente em esquema de teste isolado. Demonstrar acesso negado a cliente sem permissão. Não criar entidades comerciais.
- Fornecer comando de teste para a #6 comparar esquema e fixture em duas bases descartáveis independentes. Registrar separadamente testes de contrato, integração DEV e CI.

## Critérios de aceite

```gherkin
Funcionalidade: Desenvolvimento remoto seguro

  Cenário: CT-001-005 · DEV sem Docker
    Dado projeto DEV autorizado e dados sintéticos
    Quando validar a conexão sem Docker após migração revisada
    Então a consulta confirma a versão esperada e a fixture isolada sem revelar credenciais

  Cenário: CT-001-006 · Bloqueio de reset
    Dado qualquer destino remoto inclusive DEV
    Quando solicitar reset com executor espião
    Então a rotina recusa antes de conectar ou executar a CLI

  Cenário: CT-001-016 · Trabalho sem Docker
    Dado estação sem daemon Docker e parâmetros fictícios
    Quando executar testes de contrato e preparar a operação simulada
    Então os testes passam sem Docker nem dependência de rede

  Cenário: CT-001-017 · Migração inválida
    Dado SQL inválido somente em cópia descartável
    Quando executar migrações em isolamento
    Então o processo falha, identifica a migração e não carrega o seed

  Cenário: CT-001-018 · Seed repetível
    Dado esquema isolado e carga sintética conhecida
    Quando aplicar a carga duas vezes
    Então IDs, valores ordenados e contagem permanecem iguais ao esperado sem duplicatas

  Cenário: CT-001-019 · Destino incerto
    Dado host ou referência ausente, divergente ou de outro ambiente
    Quando solicitar operação DEV com executor espião
    Então a rotina recusa antes de acessar a rede sem fallback

  Cenário: CT-001-025 · Extensão de configuração
    Dado quatro fontes sintéticas e política independente
    Quando repetir CT-001-013 com development e trocar hosts entre os modos
    Então somente origens próprias passam e hosts compartilhados são rejeitados sem expor valores privados
```

## Tarefas técnicas

- [ ] Estender o contrato e automatizar os cenários.
- [ ] Preparar migração, carga, diagnóstico e instruções de execução.
- [ ] Registrar evidência de DEV e entregar o comando de reconstrução à #6.

Fora do escopo · Provisionar HML ou produção, ativar deploy automático ou usar dados reais.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
