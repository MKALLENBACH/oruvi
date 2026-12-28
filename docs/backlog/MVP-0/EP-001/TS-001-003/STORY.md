# TS-001-003 · Inicializar Supabase local

[EP-001](../EP-001.md) · MVP 0 · Core · Requisitos aprovados

Dependências · TS-001-002

Subir uma base descartável com migrações e dados sintéticos.

Tipo técnico · Prioridade alta · 5 SP · [Fluxo](../../../../standards/WORKFLOW.md)

Como desenvolvedor, quero recriar o Supabase local para executar testes isolados.

## Contrato e requisitos

- RN-001-003 · Usar Docker e Supabase CLI localmente. Dados de teste devem ser sintéticos e repetíveis.
- RNF-001-003 · A rotina de reconstrução deve rejeitar destinos externos e exigir uma instância local descartável.
- Fixar a CLI do Supabase e documentar pré-requisitos Docker, inicialização, diagnóstico, reconstrução e encerramento. Criar migração e seed mínimos em esquema de teste isolado, sem entidades comerciais.
- Exigir APP_ENV local, destino loopback explícito, identificação da instância descartável do projeto e seleção local da CLI. Recusar parâmetros remotos ou ambíguos antes de conectar. Não aceitar um host local como prova suficiente de descartabilidade.
- Comparar esquema e dados sintéticos ordenados em duas bases limpas. Simular caminhos de falha sem atingir recursos externos. Omitir credenciais de toda evidência.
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

  Cenário: CT-001-016 · Docker indisponível
    Dado Serviço Docker simulado como indisponível
    Quando Iniciar ambiente
    Então Saída não zero com orientação de correção e sem migração

  Cenário: CT-001-017 · Migração inválida
    Dado Cópia descartável com SQL inválido
    Quando Executar reconstrução
    Então Falha identifica a migração e não executa a carga posterior

  Cenário: CT-001-018 · Carga determinística
    Dado Duas bases descartáveis reconstruídas
    Quando Comparar IDs, valores e contagens ordenados com fixture conhecida
    Então As duas correspondem à fixture não vazia e sem duplicatas

  Cenário: CT-001-019 · Destino incerto
    Dado Host ausente ou instância local sem identificação descartável
    Quando Acionar rotina com executor espião
    Então Nenhum comando destrutivo ou tentativa de conexão externa
```

## Tarefas técnicas

- [ ] Configurar ambiente local, migração mínima, seed e teste de reconstrução local. Documentar pré-requisitos.
- [ ] Automatizar todos os critérios e registrar a evidência.
- [ ] Atualizar instruções de reprodução e limitações.

Fora do escopo · Aplicação de migrations em ambientes remotos e dados reais.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
