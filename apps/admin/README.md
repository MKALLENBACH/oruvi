# ORUVI Admin · US-002-001

O servidor Next.js controla a entrada e a rota `/painel`. A aplicação não tem cadastro, recuperação de senha por e-mail, concessão de perfis ou telas operacionais. Não publique o login no GitHub Pages. A validação local continua disponível. O responsável autorizou antecipar a preparação da homologação privada na Netlify, mantendo o Supabase DEV.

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

Antes do uso remoto, o operador autorizado deve provisionar um login PostgreSQL exclusivo, com `NOINHERIT`, sem privilégios administrativos, sem acesso direto às tabelas e com permissão para assumir apenas `oruvi_admin_auth`. Validar os privilégios efetivos do login fora e dentro da transação. O papel permite ler e atualizar estado e inserir auditoria. A leitura da auditoria fica com o responsável autorizado pelo banco. Nunca use a senha da conta do painel para essa conexão.

Antes do primeiro teste com o serviço, valide privacidade e confirme TOTP e os limites do Auth com o responsável. O operador deve preparar duas contas sintéticas com `app_metadata.oruvi_admin = true`. Apenas a segunda pode ter `app_metadata.oruvi_recovery = true` para validar a identidade do primeiro administrador. Use Google Authenticator. Somente metadados definidos pelo administrador do Auth podem habilitar o acesso. A verificação específica de perfis e organizações das #15 e #16 segue fora desta história.

Configure as variáveis apenas no processo do servidor. Não use prefixo público, não registre valores e não os envie no chat.

| Variável | Finalidade |
|---|---|
| `APP_ENV`, `SUPABASE_URL`, `SUPABASE_PROJECT_REF` | Contrato de `@oruvi/config` para development. |
| `ADMIN_DEV_HOST`, `ADMIN_DEV_REF` | Política confiável independente, conferida no painel antes da configuração. |
| `ADMIN_ORIGIN` | Em homologação, somente `https://oruvi-admin-dev.netlify.app`, sem barra final. Em loopback fora do ambiente serverless, use `http://127.0.0.1:3000`. HTTPS ativa cookies Secure com prefixo `__Host-`. |
| `ADMIN_DB_URL` | Segredo do servidor. URI PostgreSQL conforme os formatos abaixo, sem parâmetros, fragmentos ou múltiplos destinos. |
| `ADMIN_POOLER_HOST` | Obrigatória no modo transacional. Somente o hostname confirmado `aws-0-sa-east-1.pooler.supabase.com`, sem porta ou protocolo. |
| `SUPABASE_PUBLISHABLE_KEY` | Chave publicável do mesmo projeto para o endpoint Auth. |
| `ADMIN_AUTH_SECRET` | Chave secreta do Auth usada exclusivamente no servidor para remover o fator perdido após a prova de recuperação. Restringir o acesso a essa chave. |
| `ADMIN_STATE_KEY` | Segredo aleatório de 32 bytes em hexadecimal sob custódia do servidor. Preservar para localizar e abrir o estado cifrado. Planejar rotação com migração antes de trocá-lo. |
| `ADMIN_PRIVACY_APPROVED` | Somente após validação de privacidade, o valor 1 libera a integração de desenvolvimento. |
| `ADMIN_TRUST_PROXY` | Obrigatoriamente `0` em homologação. A aplicação ignora cabeçalhos de IP em DEV e grava IP nulo. A simulação de proxy confiável só existe em ambiente local. |

Execute `pnpm dev:admin` depois da configuração. Ausência de configuração interrompe o acesso. O servidor não alterna automaticamente entre DEV e o simulador.

## Conexões PostgreSQL

Confira o projeto **oruvi-dev-sp** em São Paulo no painel e compare a referência e o host do Auth com a política de DEV. Para o [Shared Transaction Pooler](https://supabase.com/docs/guides/database/connecting-to-postgres), selecione **Connect → Transaction pooler**. O responsável confirmou o endpoint abaixo. Se ele mudar, pare e solicite revisão da lista permitida. Não deduza o endpoint a partir do pooler de sessão.

| Modo | Modelo de URI com marcadores |
|---|---|
| Transacional em DEV | `postgresql://<login>.<ref>:<senha-codificada>@aws-0-sa-east-1.pooler.supabase.com:6543/postgres` |
| Direto em DEV | `postgresql://<login>:<senha-codificada>@db.<ref>.supabase.co:5432/postgres` |
| Isolado local | `postgresql://<login>:<senha-codificada>@127.0.0.1:<porta>/<base>` com `APP_ENV=local` e Auth em loopback |

Codifique os caracteres reservados da senha uma vez. Em DEV use login técnico em minúsculas. A conexão direta aceita a porta padrão implícita. Não há troca automática de modo. A validação de TLS em DEV exige cadeia confiável e nome do servidor (`verify-full`). Corrija a confiança no certificado se necessário, sem desativar a validação. A aplicação não aceita opções na URI para substituir essa política.

O pooler usa a [Supabase Root 2021 CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) somente no cliente PostgreSQL do servidor. Antes de 26/04/2031 ou em caso de rotação, confira a CA em Database Settings, atualize o certificado em `src/config.ts` e confira a impressão SHA-256 no teste. O diagnóstico de indisponibilidade em DEV registra `ORUVI_DEV_FAILURE`, etapa e categoria fixa nos logs da função. Consulte apenas esses campos e preserve a mensagem genérica no navegador.

Cada instância reutiliza um pool de uma conexão em DEV, com 5 s para conexão e 5 s de ociosidade. O limite total aumenta com as instâncias simultâneas. Antes de ampliar o uso, confira a cota do pooler e a latência sob concorrência. O modo local preserva seis conexões. O driver desativa prepared statements em todos os modos. Cada operação usa `BEGIN`, `SET LOCAL ROLE oruvi_admin_auth`, bloqueio da linha por conta, estado e auditoria na mesma transação. O papel termina no commit ou rollback. As chamadas ao Auth continuam externas à transação PostgreSQL.

## Homologação privada na Netlify

Decisão aprovada para a US-002-001 após a revisão de `5b10ec3`. O piloto usa apenas **oruvi-admin-dev** no plano Free e o mesmo Supabase DEV. A antecipação abrange o ambiente de teste. A publicação depende de autorização separada. Mantenha a landing page, os demais projetos e o vínculo da main intactos.

1. **Conferir o destino.** Compare o nome e o ID do projeto com o inventário privado. Exija login da equipe em **todos** os deploys, inclusive rascunhos. Sem essa proteção, suspenda o procedimento. Trabalhe em checkout limpo do SHA aprovado, sem arquivos locais de segredos e sem deploy contínuo.
2. **Preparar o build.** No [monorepo](https://docs.netlify.com/build/configure-builds/monorepos/), mantenha a base na raiz e o diretório do pacote em `apps/admin`. O [netlify.toml do Admin](netlify.toml) usa Node 24.24.0, pnpm 10.28.2 da raiz, instalação congelada, `pnpm build:admin` e saída `apps/admin/.next`. A [integração oficial OpenNext](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) está fixada em `@netlify/plugin-nextjs` 5.16.14 para reproduzir o empacotamento na CI. Revise as atualizações do adaptador junto com Next.js. Não exporte HTML estático nem envie a pasta de saída manualmente.
3. **Conferir as variáveis.** Já cadastradas no projeto privado estão `APP_ENV`, `SUPABASE_URL`, `SUPABASE_PROJECT_REF`, `ADMIN_DEV_HOST`, `ADMIN_DEV_REF`, `ADMIN_ORIGIN`, `ADMIN_TRUST_PROXY` e `SUPABASE_PUBLISHABLE_KEY`. Pendentes para o pooler estão `ADMIN_POOLER_HOST`, `ADMIN_DB_URL`, `ADMIN_STATE_KEY` e `ADMIN_AUTH_SECRET`. A última é necessária para remover o fator perdido. Sem ela a recuperação fica indisponível. A quinta pendência é a aprovação humana de privacidade antes de definir `ADMIN_PRIVACY_APPROVED`. Mantenha o bloqueio até lá.
4. **Restringir os segredos.** Use os controles do projeto privado para disponibilizar valores apenas às funções do contexto autorizado, no menor escopo oferecido pelo plano. Se não puder isolar builds não confiáveis, não forneça segredos. Nunca use `NEXT_PUBLIC_`, TOML, argumentos de CLI, logs ou arquivos versionados. O IP nulo vale para a auditoria do Admin. Confira separadamente a política de logs dos provedores.
5. **Ensaiar sem publicar.** Em checkout limpo com Python 3.12, após instalar as dependências, execute `pnpm test:admin:netlify`. O teste chama os hooks de build do adaptador, verifica a função Node com SSR e API e procura marcadores sintéticos nos arquivos públicos. Requer que `apps/admin/.netlify` não exista. Remove apenas a saída temporária que criou. Use Linux para reproduzir a CI. No Windows, use o executável nativo do pnpm e habilite suporte a links simbólicos para o build standalone.
6. **Deploy privado futuro.** Somente após autorização, selecione exclusivamente o ID de DEV no ambiente isolado da [CLI da Netlify](https://cli.netlify.com/commands/deploy/). Confirme o destino e execute `netlify deploy --filter @oruvi/admin` na raiz para obter um rascunho protegido. Não use flags de produção nem vincule a main. Verifique o controle da equipe antes de abrir a tela. A URL temporária difere de `ADMIN_ORIGIN` e não serve para autenticação. Para o teste completo, o responsável precisa autorizar e ativar o artefato revisado na URL canônica privada de DEV. Se o destino ou a proteção divergir, interrompa.
7. **Smoke test.** Em janela anônima, confirme o bloqueio da equipe na raiz, em `/painel` e na API. Com login de equipe, confirme o redirecionamento sem sessão e a rejeição de POST de outra origem. Na URL privada, teste as duas contas, QR e TOTP, guarda dos dez códigos, recuperação assistida pela segunda conta, substituição de sessão e saídas individual e global. Confira cookies Secure, HttpOnly e SameSite Strict, respostas privadas sem cache, IP nulo, expurgo ativo e ausência de segredos nos assets. Registre somente resultados sanitizados. Não capture QR, códigos, cookies ou dados de contas.
8. **Rollback.** Interrompa os testes. Descarte o rascunho ou restaure o último artefato privado verificado no mesmo projeto. No primeiro deploy sem versão anterior, suspenda o acesso ao site. Preserve a proteção da equipe, a chave de estado, o banco e o agendamento. Revalide o bloqueio externo e as rotas privadas antes de retomar.

## Controles e operação

- O servidor chama os endpoints de [Supabase Auth e TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp). A senha não é persistida. O QR é exibido durante a inscrição. O servidor valida a identidade no endpoint de usuário e exige AAL2 e o fator esperado. Os tokens são mantidos no estado cifrado da conta. O navegador recebe identificadores opacos em cookies HttpOnly e SameSite Strict.
- Uma tentativa vale dez minutos. Os dez códigos são exibidos somente na vinculação. Guarde-os fora do navegador. O servidor persiste apenas verificadores HMAC. O consumo de um código é definitivo antes de iniciar a troca no Auth. A revogação do conjunto anterior e das sessões acontece ao concluir o novo TOTP. Uma sessão que perder o fator no provedor pode ser recusada antes disso.
- Se o serviço ficar indisponível durante a troca, use **Retomar vinculação** no mesmo navegador. Se a página ou o servidor reiniciar, entre novamente no mesmo perfil, preservando os cookies. Dentro do prazo original é possível continuar com a prova já registrada. Leia o QR mais recente. Se o Auth já confirmou o novo fator, digite um novo TOTP desse autenticador para concluir.
- Cancelamento, expiração ou perda da tentativa exigem uma nova entrada e outro código válido. O código consumido nunca volta ao conjunto. Sem códigos restantes, use a recuperação assistida. Se o fator observado divergir do esperado, interrompa e solicite a conferência do responsável. Não altere dados ou fatores manualmente para forçar a retomada.
- Na perda total, selecione **Perdi o autenticador** e **Não tenho códigos de recuperação**. Informe a referência ao responsável por canal interno. Outro administrador autorizado deve conferir a identidade por canal independente segundo o procedimento da organização. A referência sozinha não comprova identidade. No painel, registre e-mail e referência e confirme ou recuse. O solicitante deve consultar a decisão e, se aprovada, vincular o novo fator. Não compartilhe códigos, QR, senha ou tokens.
- O relógio do servidor limita o acesso a 12 horas e a inatividade a 30 minutos. Eventos de interação atualizam atividade com limitação de frequência. Verificações passivas e renovação não prorrogam o prazo. Cada perfil de navegador com cookies próprios representa um dispositivo. O terceiro escolhe uma sessão para substituir se as duas vagas estiverem ocupadas. Sob bloqueio de linha por conta, o servidor revalida o acesso e aproveita uma vaga que tenha surgido. Se a lista mudar e continuar cheia, confira as novas opções antes de confirmar. A revogação no painel prevalece mesmo se o logout no provedor falhar.
- A cada cinco falhas, os intervalos são 1, 5, 15 e 60 minutos, mantendo o teto. A conclusão do segundo fator ou 24 horas sem falhas reinicia a progressão. O registro de auditoria inclui horário, referência de conta quando conhecida, resultado, classe do dispositivo, família do navegador e IP se confiável.
- O corte de expurgo é inclusivo em 4.320 horas. Em DEV, somente o job existente `oruvi-admin-retention` do pg_cron executa a varredura a cada minuto. Monitore falhas ou interrupções no banco. O servidor não dispara expurgo ao iniciar ou por temporizador. O teste isolado exercita a função explicitamente dentro de uma transação descartável.
