# Testes propostos · US-002-001

Usar contas sintéticas e simulação de falha do serviço. Conferir navegação, resposta do servidor e ausência de dados privados no conteúdo inicial.

| ID | Preparação | Ação | Resultado esperado |
|---|---|---|---|
| CT-002-001 | uma conta administrativa sintética ativa | concluir a autenticação aprovada | abrir o painel mínimo e identificar a sessão no servidor |
| CT-002-002 | uma conta desconhecida e outra com credencial incorreta | tentar entrar em cada caso | exibir mensagem genérica equivalente e manter a sessão ausente |
| CT-002-003 | um navegador sem sessão | abrir diretamente uma rota privada | encaminhar à entrada sem conteúdo administrativo na resposta |
| CT-002-004 | uma sessão ativa | sair, voltar no navegador e recarregar a rota | exigir nova autenticação sem reapresentar dados privados |
| CT-002-005 | uma sessão sem renovação válida | solicitar a página protegida | interromper o acesso e oferecer nova entrada |
| CT-002-006 | o serviço de autenticação indisponível | enviar a solicitação de entrada | informar falha temporária, permitir nova tentativa e manter o painel fechado |

Execução pendente. Registrar versão, ambiente, resultado e evidência de cada caso em [REVIEW.md](REVIEW.md).
