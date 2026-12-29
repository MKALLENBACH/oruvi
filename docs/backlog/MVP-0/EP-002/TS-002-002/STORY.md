# TS-002-002 · Restringir acesso por perfil

[EP-002](../EP-002.md) · MVP 0 · ORUVI Core · Technical Story · [#15](https://github.com/MKALLENBACH/oruvi/issues/15)

Backlog · Proposta de prioridade alta e 5 SP · Dependência US-002-001 (#14)

## Objetivo

Como responsável pela operação, quero limitar recursos administrativos a perfis autorizados para proteger os dados da ORUVI.

## Requisitos propostos

- RN-002-002 · Obter identidade da sessão validada e permissões de um vínculo confiável no servidor. Aplicar a matriz de acesso na rota, na operação de servidor e nas políticas RLS da tabela de prova. Negar por padrão e usar apenas registros sintéticos com vínculo de organização.
- RNF-002-002 · Separar autenticação de autorização. As respostas negadas e os logs devem omitir dados protegidos. Não incluir credenciais privilegiadas no cliente.

## Decisões pendentes

Quais perfis e operações fazem parte do piloto, quem atribui o perfil, alcance do administrador e prazo para efetivar revogação.

## Critérios propostos

```gherkin
Funcionalidade: Restringir acesso por perfil

  Cenário: CT-002-007 · Controle positivo
    Dado um administrador ativo autorizado para o registro
    Quando ler o recurso de prova pela aplicação
    Então retornar somente os campos permitidos e o registro esperado

  Cenário: CT-002-008 · Sem sessão
    Dado um cliente anônimo
    Quando solicitar o recurso pelo servidor e pelo acesso de dados
    Então negar no servidor e retornar zero dados protegidos no banco

  Cenário: CT-002-009 · Perfil comum
    Dado um usuário autenticado sem permissão administrativa
    Quando solicitar a página e o recurso diretamente
    Então negar o acesso nas duas superfícies sem conteúdo administrativo

  Cenário: CT-002-010 · Perfil ausente
    Dado uma conta sem vínculo ativo ou com perfil desconhecido
    Quando consultar o recurso protegido
    Então negar por padrão, inclusive na consulta sob RLS

  Cenário: CT-002-011 · Vínculo revogado
    Dado uma sessão aberta e uma permissão removida
    Quando consultar após o limite aprovado de revogação
    Então negar novos acessos apesar da sessão anterior

  Cenário: CT-002-012 · Origem do perfil
    Dado um perfil comum e uma indicação de perfil diferente no formulário
    Quando processar a solicitação
    Então usar o vínculo do servidor e manter a negativa sem alterar o perfil
```

## Tarefas

- [ ] Aprovar as decisões, registrar os contratos e conferir a dependência.
- [ ] Definir a matriz de acesso e aplicar as decisões no servidor e no banco.
- [ ] Automatizar os cenários e anexar evidências sanitizadas para revisão e QA.

Fora do escopo · Editor de permissões, telas comerciais, permissões de tablets e gestão de equipes.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
