# Testes de aceite · US-002-001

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
| CT-002-022 | dois dispositivos com acesso ativo | concluir a tentativa de acesso em um terceiro | após autenticação completa, exigir a escolha da sessão a encerrar antes de liberar o novo dispositivo, mantendo no máximo dois ativos |
| CT-002-023 | uma conta sintética sem falhas anteriores | atingir cinco falhas e repetir os ciclos definidos | aplicar a progressão de 1, 5, 15 e 60 minutos sem expor se a conta existe |
| CT-002-024 | um conjunto de eventos de teste | simular sucesso, falha, saída e bloqueio | registrar eventos com IP, dispositivo e navegador sintéticos sem expor segredos e restringir a consulta |

Variações obrigatórias

- CT-002-001 · Conferir foco, rótulos, contraste e ausência de cortes nos três formatos de tela e modos de tema.
- CT-002-004 · Verificar a saída local com a outra sessão preservada e a saída global com ambas revogadas.
- CT-002-019 · Vincular por QR Code na primeira entrada. Interromper e tentar abrir rota privada. Confirmar TOTP e verificar 10 códigos distintos, exibidos uma vez, sem reapresentação ao recarregar. Simular dois consumos simultâneos do mesmo código e aceitar apenas um. Testar perda total com identidade validada e recusada. Exigir novo TOTP e invalidar os códigos antigos após troca.
- CT-002-022 · Ocultar sessões antes do segundo fator. Cancelar sem revogar sessões. Confirmar a substituição e testar concorrência sem ultrapassar duas sessões.
- CT-002-023 · Conferir falhas 4/5, 9/10, 14/15, 19/20 e 24/25, respeitando as esperas. Esperar bloqueios de 1, 5, 15, 60 e 60 minutos. Testar reinício após sucesso completo e após 24 horas sem falhas, em cenários separados. Senha correta sem MFA não reinicia o nível.
- CT-002-024 · Simular o limite de 180 dias e conferir a remoção automática de eventos vencidos e a preservação dos mais recentes.

Usar relógio controlado e testar imediatamente antes, no limite e após os prazos. Um protótipo visual não valida autenticação.

Execução pendente. Registrar versão, ambiente, resultado e evidência de cada caso em [REVIEW.md](REVIEW.md).
