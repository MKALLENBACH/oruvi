# ORUVI Admin · US-002-001

O servidor Next.js controla a entrada e a rota `/painel`. A aplicação não tem cadastro, recuperação de senha por e-mail, concessão de perfis ou telas operacionais. Não publique o login no GitHub Pages. A validação inicial ocorre em localhost com contas sintéticas. O piloto em hospedagem externa depende de outra entrega.

## Execução isolada

Use as [ferramentas da raiz](../../README.md) e os [pré-requisitos da reconstrução PostgreSQL 17](../../supabase/README.md). Execute na raiz como usuário comum. Use um terminal sem variáveis PG* e sem credenciais de nuvem. Mantenha as portas de loopback 3427 e 3428 livres.

```sh
pnpm install --frozen-lockfile
pnpm test:admin
pnpm build:admin
pnpm test:admin:integration
```

A integração requer Chrome instalado. Em Windows, defina `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` com o caminho de chrome.exe. Em Linux o padrão é `/usr/bin/google-chrome`. Para salvar as nove capturas da entrada vazia, defina `ADMIN_SCREENSHOTS` com um diretório externo ao Git. O teste usa o build do painel com PostgreSQL temporário e um simulador HTTP do Auth restrito ao loopback. O simulador só é iniciado pela configuração do Playwright. Não há modo de demonstração na aplicação. A validação de relógio e respostas de indisponibilidade também usa dados sintéticos.

## Preparação do Auth em DEV

A [migração do Admin](../../supabase/migrations/20261229200017_admin_auth.sql) foi aplicada em DEV em 30/12/2026. O esquema privado `admin_auth`, as tabelas de estado e auditoria, RLS, o papel sem login `oruvi_admin_auth`, os índices e a função restrita de limpeza foram conferidos. O agendamento `oruvi-admin-retention` já está ativo no banco. Consulte as [evidências](../../docs/backlog/MVP-0/EP-002/US-002-001/IMPLEMENTATION-REPORT.md). Para conferir o estado, siga o [procedimento de destino e prévia](../../supabase/README.md). Não reaplique a migração ou o seed da #5.

O operador deve provisionar separadamente uma conexão de servidor sem privilégios administrativos que possa assumir apenas o papel de aplicação. O papel permite ler e atualizar estado e inserir auditoria. A leitura da auditoria fica com o responsável autorizado pelo banco. Nunca use a senha da conta do painel para essa conexão.

Antes do primeiro teste com o serviço, valide privacidade e confirme TOTP e os limites do Auth com o responsável. Use uma conta sintética já provisionada manualmente. Somente metadados definidos pelo administrador do Auth podem habilitar o acesso. Exija `app_metadata.oruvi_admin = true`. Para o segundo administrador autorizado a validar identidade, use também `app_metadata.oruvi_recovery = true`. A verificação específica de perfis e organizações das #15 e #16 segue fora desta história.

Configure as variáveis apenas no processo do servidor. Não use prefixo público, não registre valores e não os envie no chat.

| Variável | Finalidade |
|---|---|
| `APP_ENV`, `SUPABASE_URL`, `SUPABASE_PROJECT_REF` | Contrato de `@oruvi/config` para development. |
| `ADMIN_DEV_HOST`, `ADMIN_DEV_REF` | Política confiável independente, conferida no painel antes da configuração. |
| `ADMIN_ORIGIN` | Origem exata do navegador sem barra final. Para o desenvolvimento em loopback, use `http://127.0.0.1:3000`. HTTPS ativa cookies Secure com prefixo __Host-. |
| `ADMIN_DB_URL` | URI PostgreSQL direta, sem parâmetros, no host db do projeto autorizado, com TLS validado em DEV. A rede deve alcançar o endpoint direto. |
| `SUPABASE_PUBLISHABLE_KEY` | Chave publicável do mesmo projeto para o endpoint Auth. |
| `ADMIN_AUTH_SECRET` | Chave secreta do Auth usada exclusivamente no servidor para remover o fator perdido após a prova de recuperação. Restringir o acesso a essa chave. |
| `ADMIN_STATE_KEY` | Segredo aleatório de 32 bytes em hexadecimal sob custódia do servidor. Preservar para localizar e abrir o estado cifrado. Planejar rotação com migração antes de trocá-lo. |
| `ADMIN_PRIVACY_APPROVED` | Somente após validação de privacidade, o valor 1 libera a integração de desenvolvimento. |
| `ADMIN_TRUST_PROXY` | Somente use 1 atrás de proxy confiável que remova e substitua X-Real-IP com o IP observado e impeça acesso direto. Sem essa garantia, mantenha desativado e o IP ficará nulo. |

Execute `pnpm dev:admin` depois da configuração. Ausência de configuração interrompe o acesso. O servidor não alterna automaticamente entre DEV e o simulador.

## Controles e operação

- O servidor chama os endpoints de [Supabase Auth e TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp). A senha não é persistida. O QR é exibido durante a inscrição. O servidor valida a identidade no endpoint de usuário e exige AAL2 e o fator esperado. Os tokens são mantidos no estado cifrado da conta. O navegador recebe identificadores opacos em cookies HttpOnly e SameSite Strict.
- Uma tentativa vale dez minutos. Os dez códigos são exibidos somente na vinculação. Guarde-os fora do navegador. O servidor persiste apenas verificadores HMAC. O consumo de um código é definitivo antes de iniciar a troca no Auth. A revogação do conjunto anterior e das sessões acontece ao concluir o novo TOTP. Uma sessão que perder o fator no provedor pode ser recusada antes disso.
- Se o serviço ficar indisponível durante a troca, use **Retomar vinculação** no mesmo navegador. Se a página ou o servidor reiniciar, entre novamente no mesmo perfil, preservando os cookies. Dentro do prazo original é possível continuar com a prova já registrada. Leia o QR mais recente. Se o Auth já confirmou o novo fator, digite um novo TOTP desse autenticador para concluir.
- Cancelamento, expiração ou perda da tentativa exigem uma nova entrada e outro código válido. O código consumido nunca volta ao conjunto. Sem códigos restantes, use a recuperação assistida. Se o fator observado divergir do esperado, interrompa e solicite a conferência do responsável. Não altere dados ou fatores manualmente para forçar a retomada.
- Na perda total, selecione **Perdi o autenticador** e **Não tenho códigos de recuperação**. Informe a referência ao responsável por canal interno. Outro administrador autorizado deve conferir a identidade por canal independente segundo o procedimento da organização. A referência sozinha não comprova identidade. No painel, registre e-mail e referência e confirme ou recuse. O solicitante deve consultar a decisão e, se aprovada, vincular o novo fator. Não compartilhe códigos, QR, senha ou tokens.
- O relógio do servidor limita o acesso a 12 horas e a inatividade a 30 minutos. Eventos de interação atualizam atividade com limitação de frequência. Verificações passivas e renovação não prorrogam o prazo. Cada perfil de navegador com cookies próprios representa um dispositivo. O terceiro escolhe uma sessão para substituir se as duas vagas estiverem ocupadas. Sob bloqueio de linha por conta, o servidor revalida o acesso e aproveita uma vaga que tenha surgido. Se a lista mudar e continuar cheia, confira as novas opções antes de confirmar. A revogação no painel prevalece mesmo se o logout no provedor falhar.
- A cada cinco falhas, os intervalos são 1, 5, 15 e 60 minutos, mantendo o teto. A conclusão do segundo fator ou 24 horas sem falhas reinicia a progressão. O registro de auditoria inclui horário, referência de conta quando conhecida, resultado, classe do dispositivo, família do navegador e IP se confiável.
- O corte de expurgo é inclusivo em 4.320 horas. Se pg_cron já estiver disponível, a migração agenda a varredura a cada minuto. Há também varredura no início do uso do serviço e a cada minuto enquanto o processo estiver ativo. Antes de operação contínua, confirme o job no banco ou garanta um agendador persistente autorizado mesmo sem tráfego. A remoção física ocorre na próxima varredura. Não habilite extensões sem autorização.
