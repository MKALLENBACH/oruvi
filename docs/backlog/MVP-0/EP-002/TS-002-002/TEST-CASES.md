# Testes propostos · TS-002-002

Registrar por perfil o resultado da página, da operação no servidor e da consulta sob RLS. Não confundir indisponibilidade com negação de acesso.

| ID | Preparação | Ação | Resultado esperado |
|---|---|---|---|
| CT-002-007 | um administrador ativo autorizado para o registro | ler o recurso de prova pela aplicação | retornar somente os campos permitidos e o registro esperado |
| CT-002-008 | um cliente anônimo | solicitar o recurso pelo servidor e pelo acesso de dados | negar no servidor e retornar zero dados protegidos no banco |
| CT-002-009 | um usuário autenticado sem permissão administrativa | solicitar a página e o recurso diretamente | negar o acesso nas duas superfícies sem conteúdo administrativo |
| CT-002-010 | uma conta sem vínculo ativo ou com perfil desconhecido | consultar o recurso protegido | negar por padrão, inclusive na consulta sob RLS |
| CT-002-011 | uma sessão aberta e uma permissão removida | consultar após o limite aprovado de revogação | negar novos acessos apesar da sessão anterior |
| CT-002-012 | um perfil comum e uma indicação de perfil diferente no formulário | processar a solicitação | usar o vínculo do servidor e manter a negativa sem alterar o perfil |

Execução pendente. Registrar versão, ambiente, resultado e evidência de cada caso em [REVIEW.md](REVIEW.md).
