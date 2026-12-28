# Testes · TS-001-003

| ID | Estado inicial | Ação | Resultado esperado |
|---|---|---|---|
| CT-001-005 | instância local descartável identificada e vazia | aplicar as migrações e a carga de teste em duas bases locais limpas | ambas produzem o mesmo esquema e os mesmos dados de teste |
| CT-001-006 | destino configurado como remoto em teste simulado | solicitar a reconstrução | a rotina recusa a operação antes de estabelecer conexão |
| CT-001-016 | Serviço Docker simulado como indisponível | Iniciar ambiente | Saída não zero com orientação de correção e sem migração |
| CT-001-017 | Cópia descartável com SQL inválido | Executar reconstrução | Falha identifica a migração e não executa a carga posterior |
| CT-001-018 | Duas bases descartáveis reconstruídas | Comparar IDs, valores e contagens ordenados com fixture conhecida | As duas correspondem à fixture não vazia e sem duplicatas |
| CT-001-019 | Host ausente ou instância local sem identificação descartável | Acionar rotina com executor espião | Nenhum comando destrutivo ou tentativa de conexão externa |

Execução pendente. Registrar versão, comando, resultado real e evidência em REVIEW.md.
