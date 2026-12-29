# TS-002-003 · Provar isolamento de organizações

[EP-002](../EP-002.md) · MVP 0 · ORUVI Core · Technical Story · [#16](https://github.com/MKALLENBACH/oruvi/issues/16)

Backlog · Proposta de prioridade alta e 3 SP · Dependência TS-002-002 (#15)

## Objetivo

Como QA, quero demonstrar que cada organização acessa somente seus registros para detectar regressões de isolamento na CI.

## Requisitos propostos

- RN-002-003 · Preparar duas organizações sintéticas A e B, uma identidade restrita por organização e registros distinguíveis. Executar as provas com os papéis reais da aplicação em PostgreSQL descartável com RLS. Usar privilégios elevados somente na preparação e limpeza.
- RNF-002-003 · A prova deve falhar se o controle positivo não enxergar dados, se o papel utilizado ignorar RLS ou se houver dados externos. Executar sem acesso a ambientes persistentes.

## Decisões pendentes

Quais operações de escrita já existem no recurso de prova e se há perfis com acesso global a testar separadamente.

## Critérios propostos

```gherkin
Funcionalidade: Provar isolamento de organizações

  Cenário: CT-002-013 · Controle de leitura
    Dado A e B com um registro cada
    Quando consultar os registros próprios com cada identidade
    Então obter o registro correto nos dois sentidos sem conjuntos vazios

  Cenário: CT-002-014 · Listagem segregada
    Dado as duas organizações com dados
    Quando listar sem filtro de organização como A e depois B
    Então retornar exclusivamente os identificadores próprios em cada execução

  Cenário: CT-002-015 · Consulta cruzada
    Dado uma identidade de A e um registro de B
    Quando consultar o identificador externo e repetir no sentido inverso
    Então não retornar dados externos nem confirmar sua existência

  Cenário: CT-002-016 · Escrita cruzada
    Dado dados originais registrados e operações de escrita definidas na matriz
    Quando tentar cada operação sobre a outra organização nos dois sentidos
    Então recusar a alteração e comprovar que o estado persistido permaneceu intacto

  Cenário: CT-002-017 · Sem vínculo
    Dado uma conta autenticada sem organização
    Quando consultar a coleção de prova
    Então retornar zero registros das duas organizações

  Cenário: CT-002-018 · Repetibilidade
    Dado um executor descartável sem credenciais de nuvem
    Quando rodar duas vezes e induzir uma falha em cópia isolada
    Então obter dois controles verdes, detectar o erro e limpar os recursos em todos os caminhos
```

## Tarefas

- [ ] Aprovar as decisões, registrar os contratos e conferir a dependência.
- [ ] Automatizar a matriz de isolamento e integrar a execução descartável à CI.
- [ ] Automatizar os cenários e anexar evidências sanitizadas para revisão e QA.

Fora do escopo · Dados reais, mudanças de política em nuvem, relatórios de clientes e funcionalidades de negócio.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
