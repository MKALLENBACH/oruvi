# Testes propostos · TS-002-002

Registrar por perfil o resultado da página, da operação no servidor e da consulta sob RLS. Não confundir indisponibilidade com negação de acesso.

| ID | Preparação | Ação | Resultado esperado |
|---|---|---|---|
| CT-002-007 | um administrador ativo autorizado para o registro | ler o recurso de prova pela aplicação | retornar somente os campos permitidos e o registro esperado |
| CT-002-008 | um cliente anônimo | solicitar o recurso pelo servidor e pelo acesso de dados | negar no servidor e retornar zero dados protegidos no banco |
| CT-002-009 | um usuário autenticado sem permissão administrativa | solicitar a página e o recurso diretamente | negar o acesso nas duas superfícies sem conteúdo administrativo |
| CT-002-010 | uma conta sem vínculo ativo ou com perfil desconhecido | consultar o recurso protegido | negar por padrão, inclusive na consulta sob RLS |
| CT-002-011 | uma sessão aberta e uma permissão removida | fazer a primeira requisição protegida após a revogação | negar novos acessos apesar da sessão anterior |
| CT-002-012 | um perfil comum e uma indicação de perfil diferente no formulário | processar a solicitação | usar o vínculo do servidor e manter a negativa sem alterar o perfil |

## Variações da matriz

- CT-002-007 · Testar cada perfil com contas sintéticas. Comercial vê cliente próprio e atribuído, valor contratual, situação do pagamento e comissão própria. Testar uma cidade, várias e alcance nacional. Usar também um controle positivo por organização.
- CT-002-008 · Confirmar a negativa na página, operação de servidor e banco sem sessão.
- CT-002-009 · Negar cliente não atribuído, comissão alheia, dados de repasse ao Comercial, cidade externa e escrita por Auditor isolado. Conferir acesso direto aos campos restritos. Impedir mudança de permissões por qualquer perfil sem Super Admin.
- CT-002-010 · Cobrir usuário inativo, ausência de alcance e organização externa mesmo com alcance nacional. Combinar Comercial em Canoas com Suporte em Porto Alegre e garantir que o segundo vínculo não amplie a carteira comercial.
- CT-002-011 · Remover o vínculo com duas sessões abertas. Conferir a negativa no próximo acesso de ambas. Desativar a conta, comprovar o encerramento global e a preservação do histórico. Conferir autor, horário, recurso, antes e depois sanitizados em cada alteração administrativa.
- CT-002-012 · Ignorar alegações de perfil, organização, carteira ou cidade enviadas pelo cliente. Conferir que nada foi alterado após cada negativa.

Execução pendente. Registrar versão, ambiente, resultado e evidência de cada caso em [REVIEW.md](REVIEW.md).
