# Testes · TS-001-002

> O PR #8 encerrou a #4 com três ambientes. A [ADR-001](../../../../architecture/ADR-001.md) amplia o contrato. Implementar e testar development na #5. Preservar o relatório histórico da #4.

| ID | Estado inicial | Ação | Resultado esperado |
|---|---|---|---|
| CT-001-003 | configuração sintética válida para local | carregar o ambiente | o validador retorna somente a configuração local |
| CT-001-004 | ambiente inválido e segredo fictício | validar a configuração | a validação falha sem registrar o segredo nem selecionar produção |
| CT-001-012 | APP_ENV local sem SUPABASE_URL | Validar o contrato | Recusa indicando o campo ausente sem tentar conexão |
| CT-001-013 | Quatro configurações fictícias distintas | Validar cada ambiente e trocar URLs entre eles | Somente combinações autorizadas passam e o retorno contém apenas campos do ambiente escolhido |
| CT-001-014 | Valor sentinela em entrada inválida e chave privada | Capturar exceções, saída padrão, erros e objeto público | Nenhuma saída expõe o valor sentinela ou a chave privada |
| CT-001-015 | APP_ENV ausente, vazio ou em branco | Inicializar configuração | Falha sem selecionar ambiente padrão nem iniciar clientes |

Execução pendente. Registrar versão, comando, resultado real e evidência em REVIEW.md.
