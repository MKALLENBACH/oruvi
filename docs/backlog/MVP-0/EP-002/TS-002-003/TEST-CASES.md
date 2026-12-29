# Testes propostos · TS-002-003

Comparar os conjuntos exatos de IDs e o estado antes e depois. Separar preparação privilegiada das conexões usadas na prova.

| ID | Preparação | Ação | Resultado esperado |
|---|---|---|---|
| CT-002-013 | A e B com um registro cada | consultar os registros próprios com cada identidade | obter o registro correto nos dois sentidos sem conjuntos vazios |
| CT-002-014 | as duas organizações com dados | listar sem filtro de organização como A e depois B | retornar exclusivamente os identificadores próprios em cada execução |
| CT-002-015 | uma identidade de A e um registro de B | consultar o identificador externo e repetir no sentido inverso | não retornar dados externos nem confirmar sua existência |
| CT-002-016 | dados originais registrados e operações de escrita definidas na matriz | tentar cada operação sobre a outra organização nos dois sentidos | recusar a alteração e comprovar que o estado persistido permaneceu intacto |
| CT-002-017 | uma conta autenticada sem organização | consultar a coleção de prova | retornar zero registros das duas organizações |
| CT-002-018 | um executor descartável sem credenciais de nuvem | rodar duas vezes e induzir uma falha em cópia isolada | obter dois controles verdes, detectar o erro e limpar os recursos em todos os caminhos |

Execução pendente. Registrar versão, ambiente, resultado e evidência de cada caso em [REVIEW.md](REVIEW.md).
