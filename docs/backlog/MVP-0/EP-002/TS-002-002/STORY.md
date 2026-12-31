# TS-002-002 · Restringir acesso por perfil

[EP-002](../EP-002.md) · MVP 0 · ORUVI Core · Technical Story · [#15](https://github.com/MKALLENBACH/oruvi/issues/15)

Ready for Development · Prioridade alta · 13 SP · Dependência US-002-001 (#14) concluída

## Objetivo

Como responsável pela operação, quero limitar recursos administrativos a perfis autorizados para proteger os dados da ORUVI.

## Requisitos

- RN-002-002 · Obter identidade da sessão validada e permissões de um vínculo confiável no servidor. Aplicar a matriz de acesso na rota, na operação de servidor e nas políticas RLS da tabela de prova. Negar por padrão e usar apenas registros sintéticos com vínculo de organização.
- RNF-002-002 · Separar autenticação de autorização. As respostas negadas e os logs devem omitir dados protegidos. Não incluir credenciais privilegiadas no cliente.

## Decisões de produto aprovadas · 29/12/2026

| Perfil | Responsabilidade |
|---|---|
| Super Admin | Controle integral da ORUVI. Exclusividade para atribuir perfis e alterar permissões. |
| Administrador | Gestão operacional, sem gestão de permissões. |
| Comercial | Clientes próprios ou atribuídos pela administração, propostas e contratos. Visão financeira limitada ao valor dos contratos, situação de pagamento e comissões próprias. |
| Financeiro | Cobranças, repasses e pagamentos. |
| Operações | Campanhas, anúncios e dispositivos. |
| Suporte | Atendimento e diagnóstico. |
| Auditor | Somente leitura. |

- Iniciar o piloto com apenas o Super Admin ativo. Permitir múltiplos perfis por pessoa. As permissões vêm dos perfis. Exceções individuais ficam para evolução futura.
- Restringir o acesso a uma ou várias cidades ou conceder alcance nacional explícito. Acesso nacional amplia o alcance geográfico dentro das organizações autorizadas. Não concede vínculo com outra organização.
- Aplicar a revogação na primeira requisição protegida após a alteração, inclusive com sessão existente. No desligamento, desativar a conta, invalidar todas as sessões e preservar o histórico conforme os prazos de retenção.
- Auditar todas as alterações administrativas com responsável, horário, recurso e valores anteriores e posteriores permitidos. Omitir dados sensíveis, inclusive credenciais, tokens e códigos. As consultas entre empresas também exigem auditoria.

## Decisões 11 a 18 aprovadas

- Somar as permissões dos perfis ativos sem transferir o alcance de um vínculo para outro. Cada autorização deve ser satisfeita integralmente pelo mesmo vínculo.
- O Super Admin ativo tem alcance global em empresas, cidades e operações da ORUVI. Auditar consultas entre empresas, inclusive as de leitura. O alcance nacional dos demais perfis não concede essa exceção.
- Impedir que remoção, desativação ou perda de perfil deixe a ORUVI sem Super Admin ativo, inclusive sob concorrência.
- Ocultar funções sem permissão. Em tentativa direta por pessoa autenticada sem permissão, apresentar acesso negado sem revelar conteúdo protegido.
- Exigir nova confirmação TOTP para alterações de permissões, mudanças de dados bancários e aprovação de repasses. O login com MFA por si só não autoriza essas ações.
- Na prova, validar leitura e atualização de um campo de acompanhamento sintético, em cidades e organizações distintas. Não incluir criação nem exclusão.
- Para entregas futuras, prever permissões temporárias com expiração automática e redistribuição manual de carteira pelo Super Admin, preservando histórico e comissões adquiridas. Dados bancários e repasses terão a confirmação aplicada quando esses fluxos existirem.

## Decisões 19 a 24 aprovadas em 31/12/2026

19. Autorizar por funcionalidade e ação. Consultar, criar, alterar e aprovar são permissões distintas. A prova só permite consultar e atualizar o campo de acompanhamento.
20. Versionar os sete perfis predefinidos e suas permissões. Preparar a evolução do catálogo sem implementar editor, perfis personalizados ou exceções por pessoa.
21. Somente Super Admin ativo pode aprovar ou recusar recuperação assistida de outro administrador. Revalidar o vínculo na operação, inclusive em sessão aberta. O indicador de recuperação da #14 não basta. Proibir autoaprovação e manter a confirmação TOTP do solicitante.
22. Permitir um segundo Super Admin de contingência com identidade individual e MFA próprio. O piloto inicia com um Super Admin ativo. Não criar contas nem promover usuários reais nesta história. Sem outro Super Admin, a recuperação assistida do único titular fica indisponível. Preservar a recuperação por códigos individuais.
23. Reavaliar vínculos na primeira requisição protegida após a alteração. Manter a sessão em mudanças de permissão, respeitando os acessos restantes. Na desativação, invalidar todas as sessões e impedir a retomada de tentativas anteriores, inclusive após reativação.
24. Prioridade alta e estimativa de 13 SP, incluindo integração com #14, políticas RLS, concorrência, auditoria e regressão.

## Matriz técnica do recurso sintético

Esta matriz define o campo de acompanhamento operacional da prova. Não amplia as atribuições comerciais ou financeiras.

| Perfil | Consulta | Atualiza acompanhamento |
|---|---|---|
| Super Admin | Global auditada | Sim |
| Administrador | Operacional no alcance autorizado | Sim |
| Comercial | Carteira própria ou atribuída, com os limites financeiros aprovados | Não |
| Financeiro | Identificação e dados financeiros do vínculo | Não |
| Operações | Dados operacionais do vínculo | Sim |
| Suporte | Identificação e diagnóstico do vínculo | Não |
| Auditor | Leitura no vínculo, sem segredos | Não |

Negar os demais campos de escrita, inclusive mudança de organização, cidade, titular ou atribuição. Aplicar o mesmo controle em listagens e consultas individuais. A sessão validada pela #14 fornece a identidade, nunca um perfil implícito. A atribuição inicial do primeiro Super Admin deve usar provisionamento explícito e auditado em ambiente isolado. A existência de uma conta administrativa não concede esse perfil automaticamente.

## Contrato da prova de acesso

Usar registros sintéticos com organização, cidade, responsável, comercial atribuído e campos financeiros de teste. A autenticação da #14 identifica a pessoa. Para cada operação, verificar no servidor se existe um vínculo ativo que autorize, em conjunto, a ação, o recurso, os campos e o alcance. Não combinar o alcance de um perfil com as ações de outro. Ausência de vínculo ou de alcance válido resulta em recusa.

Aplicar políticas RLS à seleção de linhas. Limitar os campos também no acesso direto ao banco, por projeção autorizada e privilégios de coluna ou mecanismo equivalente. Impedir leitura da tabela completa por papéis sem essa permissão. O teste deve exercitar o papel real da aplicação.

Para a #16, testar separadamente contas restritas e a exceção global auditada. Usuários restritos não podem ler nem modificar registros de outra organização, inclusive por acesso direto. Não criar módulos comerciais ou telas de administração de usuários.

## Critérios de aceite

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
    Quando realizar a primeira requisição protegida após a revogação
    Então negar novos acessos apesar da sessão anterior

  Cenário: CT-002-012 · Origem do perfil
    Dado um perfil comum e uma indicação de perfil diferente no formulário
    Quando processar a solicitação
    Então usar o vínculo do servidor e manter a negativa sem alterar o perfil
```

## Tarefas

- [x] Aprovar operações da prova e combinações de perfis.
- [x] Confirmar a integração da #14 no commit 0334b20.
- [ ] Aplicar a matriz no servidor e no banco, incluindo a recuperação assistida da #14.
- [ ] Automatizar os cenários e anexar evidências sanitizadas para revisão e QA.

Fora do escopo · Editor de permissões, telas comerciais, permissões de tablets e gestão de equipes.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
