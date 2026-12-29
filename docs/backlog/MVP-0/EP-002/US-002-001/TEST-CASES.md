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
| CT-002-019 | uma senha válida | omitir o TOTP ou apresentar código incorreto ou expirado | negar acesso ao painel e às operações protegidas |
| CT-002-020 | uma sessão continuamente ativa | atingir 12 horas desde a autenticação | exigir nova autenticação mesmo com token renovado |
| CT-002-021 | uma sessão com renovação automática sem interação | atingir 30 minutos sem atividade humana | bloquear a interface e negar novos acessos protegidos até nova autenticação |
| CT-002-022 | dois dispositivos com acesso ativo | concluir a tentativa de acesso em um terceiro | manter no máximo dois dispositivos autorizados conforme a regra a aprovar |
| CT-002-023 | uma conta sintética sem falhas anteriores | atingir cinco falhas e repetir os ciclos definidos | aplicar a progressão de 1, 5, 15 e 60 minutos sem expor se a conta existe |
| CT-002-024 | um conjunto de eventos de teste | simular sucesso, falha, saída e bloqueio | registrar eventos com IP, dispositivo e navegador sintéticos sem expor segredos e restringir a consulta |

Usar relógio controlado e testar imediatamente antes, no limite e após os prazos. Um protótipo visual não valida autenticação.

Execução pendente. Registrar versão, ambiente, resultado e evidência de cada caso em [REVIEW.md](REVIEW.md).
