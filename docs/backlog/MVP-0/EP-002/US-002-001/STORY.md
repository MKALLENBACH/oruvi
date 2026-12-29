# US-002-001 · Autenticar administrador

[EP-002](../EP-002.md) · MVP 0 · ORUVI Core · User Story · [#14](https://github.com/MKALLENBACH/oruvi/issues/14)

Refinement · Proposta de prioridade alta e 5 SP · Dependência TS-001-003 (#5)

## Objetivo

Como administrador da ORUVI, quero entrar e sair do painel para operar com uma sessão individual.

## Requisitos propostos

- RN-002-001 · Usar Supabase Auth em apps/admin com conta de teste previamente provisionada. Proteger a página inicial no servidor e impedir que a navegação revele conteúdo privado antes da validação. A primeira entrega usa uma página mínima sem dados de negócio.
- RNF-002-001 · Apresentar campos rotulados, foco visível, retorno de erro acessível e estado de envio sem submissão duplicada. Nunca registrar credenciais, cookies ou tokens.

## Decisões pendentes

Método de entrada e segundo fator, provisionamento inicial, duração da sessão e escopo do logout.

## Critérios propostos

```gherkin
Funcionalidade: Autenticar administrador

  Cenário: CT-002-001 · Entrada válida
    Dado uma conta administrativa sintética ativa
    Quando concluir a autenticação aprovada
    Então abrir o painel mínimo e identificar a sessão no servidor

  Cenário: CT-002-002 · Falha de entrada
    Dado uma conta desconhecida e outra com credencial incorreta
    Quando tentar entrar em cada caso
    Então exibir mensagem genérica equivalente e manter a sessão ausente

  Cenário: CT-002-003 · Rota privada
    Dado um navegador sem sessão
    Quando abrir diretamente uma rota privada
    Então encaminhar à entrada sem conteúdo administrativo na resposta

  Cenário: CT-002-004 · Encerramento
    Dado uma sessão ativa
    Quando sair, voltar no navegador e recarregar a rota
    Então exigir nova autenticação sem reapresentar dados privados

  Cenário: CT-002-005 · Sessão expirada
    Dado uma sessão sem renovação válida
    Quando solicitar a página protegida
    Então interromper o acesso e oferecer nova entrada

  Cenário: CT-002-006 · Serviço indisponível
    Dado o serviço de autenticação indisponível
    Quando enviar a solicitação de entrada
    Então informar falha temporária, permitir nova tentativa e manter o painel fechado
```

## Tarefas

- [ ] Aprovar as decisões, registrar os contratos e conferir a dependência.
- [ ] Implementar entrada, proteção da rota, estados de erro e saída no painel mínimo.
- [ ] Automatizar os cenários e anexar evidências sanitizadas para revisão e QA.

Fora do escopo · Cadastro público, recuperação de senha, gestão de usuários e telas operacionais.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
