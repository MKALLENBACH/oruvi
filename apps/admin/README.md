# ORUVI Admin · US-002-001 e TS-002-002

O servidor Next.js controla a entrada e as rotas `/painel` e `/painel/prova`. A aplicação não tem cadastro, recuperação de senha por e-mail, editor de perfis ou telas comerciais. Não publique o login no GitHub Pages. A validação local continua disponível. O responsável autorizou antecipar a preparação da homologação privada na Netlify, mantendo o Supabase DEV.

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

Antes do primeiro teste com o serviço, valide privacidade e confirme TOTP e os limites do Auth com o responsável. A #14 exige `app_metadata.oruvi_admin = true` na identidade verificada pelo provedor. A #15 exige também vínculo ativo. O indicador legado `oruvi_recovery` não autoriza decisões. O piloto começa com um Super Admin. Para testar a contingência, use outra identidade sintética com MFA próprio e conceda explicitamente o segundo vínculo. Use Google Authenticator.

## Autorização por perfil

A [migração da #15](../../supabase/migrations/20261231155104_role_access.sql) está **pendente de autorização e aplicação remota**. Não publique esta versão sobre a estrutura anterior. A migração cria o esquema privado `admin_access`, adiciona a referência de identidade a `admin_auth.accounts` e amplia o expurgo de 180 dias sem alterar o agendamento. Nenhuma conta, permissão pessoal ou linha de prova é criada automaticamente.

O catálogo v1 segue a [matriz aprovada](../../docs/backlog/MVP-0/EP-002/TS-002-002/STORY.md). Os vínculos ativos delimitam ação, organização, cidades ou alcance nacional. Um vínculo nacional não atravessa organizações. Apenas Super Admin é global. Cada linha e campo exige um vínculo completo. As projeções combinam somente os perfis válidos para aquela linha. A aplicação nunca retorna titular, comercial atribuído ou metadados de autorização. Valores monetários são inteiros em centavos.

### Provisão e fronteira de confiança

1. Em ambiente isolado, confirme a identidade UUID do primeiro responsável por procedimento independente. A função `admin_access.bootstrap` é de uso exclusivo do operador do banco, uma vez por instalação. Ela registra o operador, titular, vínculo, horário e perfil. O login técnico da aplicação não pode executá-la. A conta do Auth precisa existir antes da provisão. O primeiro acesso pode vincular o TOTP por QR Code.
2. O servidor calcula duas provas separadas por finalidade a partir da chave binária de estado e do UUID normalizado. A função `provisioningHashes` em [access.ts](src/access.ts) produz somente os verificadores para os parâmetros binários de bootstrap. Em futuras operações autorizadas, use parâmetros vinculados por canal de servidor protegido. Não imprima chaves, provas ou verificadores. Para rotacionar a chave de estado também será necessário migrar esses verificadores.
3. Para reproduzir a prova sem segredos reais, execute `pnpm build:admin` e `pnpm test:admin:integration`. O [ensaio isolado](../../scripts/test_access.py) reproduz o bootstrap, cria vínculos e registros sintéticos e usa o mesmo papel da aplicação. O teste depende do PostgreSQL descartável e de um simulador local do Auth. Não execute esse script contra a nuvem.
4. O papel `oruvi_admin_auth` usa funções restritas. Não pode selecionar a tabela de recursos nem modificar diretamente os vínculos. A função de projeção roda como `oruvi_access_projection`, sem login, sem propriedade da tabela e sem bypass de RLS. A própria função substitui o contexto de identidade e o restaura na saída. O único privilégio de atualização na tabela é na coluna `tracking`. O runtime precisa proteger seu processo e a chave de estado. Como na #14, a validação de MFA no provedor pertence ao servidor confiável.

### Elegibilidade e contingência

Antes da aplicação remota, confira a compatibilidade do esquema gerenciado com a consulta privada `admin_access.eligible`. O proprietário das rotinas deve conseguir ler as colunas referenciadas em `auth.users` e `auth.mfa_factors`. Mantenha o papel da aplicação sem acesso direto a essas tabelas e à função auxiliar. Se houver divergência de estrutura ou privilégios, interrompa a aplicação. Não altere o esquema do Auth.

Bootstrap, atribuição e reativação exigem uma identidade individual do Auth com e-mail confirmado, senha cadastrada e `app_metadata.oruvi_admin` booleano verdadeiro. Contas anônimas, exclusivas de SSO, banidas ou excluídas são inelegíveis. A verificação só usa a presença da senha no banco. A validação da credencial pertence ao Auth. Metadados editáveis pelo usuário e o estado local da #14 não concedem acesso.

Para substituir o titular, provisione a segunda identidade, atribua o perfil explicitamente e complete o primeiro acesso com seu próprio autenticador. Valide o acesso independente antes da troca. A proteção do último Super Admin considera apenas pessoas e vínculos ativos com identidade elegível e exatamente um TOTP verificado. A verificação ocorre na mesma transação da mudança de acesso. Exclusões, banimentos e remoções de fatores diretamente no Auth têm ciclo independente. Antes dessas operações, confira a contingência e transfira a responsabilidade pelo fluxo de perfis.

### Contrato de servidor

As ações usam `POST /api/auth`, JSON estrito, origem exata e os dois cookies da #14. A operação recebe a identidade da sessão validada com AAL2. Erros de recurso distinguem sessão ausente ou expirada (401), negativa (403) e indisponibilidade (503). A página SSR aceita apenas o filtro opcional `id` UUID. O acompanhamento sintético usa `pending` e `reviewed`. Listagem e consulta individual usam a mesma projeção.

Sem vínculo válido, o login recebe a mesma negativa genérica das credenciais recusadas. Nenhum desafio, QR ou cookie de admissão é emitido. As negativas de `login`, `verify` e `choose` usam HTTP 403. Após a validação do Auth, a aplicação reconsulta o vínculo sob bloqueio compartilhado antes de admitir ou substituir um dispositivo. A retirada de permissões preserva as sessões já válidas. A tela de acesso negado permite sair deste dispositivo ou de todos. O desligamento continua encerrando todas as sessões e tentativas.

| Ação | Entrada | Controle |
|---|---|---|
| `proof` | `resource` UUID opcional | Retorna as linhas permitidas e o indicador de edição. Sem acesso, não retorna linhas nem detalhes. |
| `track` | `resource`, `tracking` | Somente Super Admin, Administrador ou Operações com alcance. Alterações mistas são recusadas integralmente. |
| `change` | `code` e `change` | Somente Super Admin ativo, com novo desafio TOTP por operação. Código do login e confirmações recentes não podem ser repetidos. |
| `approve`, `deny` | E-mail e referência da tentativa | Somente outro Super Admin ativo. Conferir a identidade por canal independente. A aprovação ainda exige vinculação e TOTP do solicitante. |

O comando de mudança identifica o destinatário por `subject`. Para `kind=assign`, forneça `link` UUID, `profile`, `organization`, `cities` e `national`. O mesmo vínculo pode ser substituído sem mudar o destinatário. Use organização nula, lista vazia e alcance nacional falso para Super Admin. Nos demais perfis, use organização e lista não vazia de cidades ou alcance nacional explícito com lista vazia. Para `remove` e `suspend`, informe o vínculo. Para `disable` e `enable`, apenas o destinatário. Não há editor nem permissões individuais.

O servidor bloqueia as contas em ordem estável e reconsulta o vínculo em cada pedido. Alterar o perfil preserva as sessões. Desativar incrementa a geração de autorização, invalida sessões e tentativas anteriores e preserva o histórico. O servidor também solicita revogação global ao provedor após o commit quando dispõe de token. Falha externa não desfaz o bloqueio local. Um Super Admin sem segundo titular não pode decidir a própria recuperação. Seus códigos individuais permanecem disponíveis.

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
