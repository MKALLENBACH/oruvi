# Testes · TS-001-003

| ID | Estado inicial | Ação | Resultado esperado |
|---|---|---|---|
| CT-001-005 | projeto DEV autorizado e dados sintéticos | validar a conexão sem Docker após migração revisada | a consulta confirma a versão esperada e a fixture isolada sem revelar credenciais |
| CT-001-006 | qualquer destino remoto inclusive DEV | solicitar reset com executor espião | a rotina recusa antes de conectar ou executar a CLI |
| CT-001-016 | estação sem daemon Docker e parâmetros fictícios | executar testes de contrato e preparar a operação simulada | os testes passam sem Docker nem dependência de rede |
| CT-001-017 | SQL inválido somente em cópia descartável | executar migrações em isolamento | o processo falha, identifica a migração e não carrega o seed |
| CT-001-018 | esquema isolado e carga sintética conhecida | aplicar a carga duas vezes | IDs, valores ordenados e contagem permanecem iguais ao esperado sem duplicatas |
| CT-001-019 | host ou referência ausente, divergente ou de outro ambiente | solicitar operação DEV com executor espião | a rotina recusa antes de acessar a rede sem fallback |
| CT-001-025 | quatro fontes sintéticas e política independente | repetir CT-001-013 com development e trocar hosts entre os modos | somente origens próprias passam e hosts compartilhados são rejeitados sem expor valores privados |

Execução pendente. Separar evidências simuladas, de CI e de DEV. Registrar QA em REVIEW.md.
