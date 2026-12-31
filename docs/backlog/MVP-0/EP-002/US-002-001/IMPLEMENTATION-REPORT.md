# Relatório de implementação · US-002-001

[Issue #14](https://github.com/MKALLENBACH/oruvi/issues/14) · [PR #19 em Draft](https://github.com/MKALLENBACH/oruvi/pull/19) · EP-002 · MVP 0 · 13 SP

## Preparação da homologação privada na Netlify · 30/12/2026

**Aguardando revisão independente.** O responsável aprovou antecipar a preparação do piloto privado após [5b10ec3](https://github.com/MKALLENBACH/oruvi/commit/5b10ec34be7af96b23f2db0c3526f196520aa8da). O Admin continua em development no mesmo Supabase DEV de São Paulo. A decisão permite preparar a hospedagem sem alterar a arquitetura de dados. Esta etapa não inclui publicação, homologação, configuração de credenciais ou mudanças no banco.

### Destino e controles

- Consultei apenas o projeto Netlify **oruvi-admin-dev**. O ID corresponde ao autorizado e a proteção exige login da equipe em todos os deploys. As oito variáveis declaradas estão presentes para o runtime. Conferi a origem, ambiente, host, referência e proxy desativado. A presença da chave publicável não comprova autenticação.
- O responsável confirmou o hostname do Shared Transaction Pooler na porta 6543. O servidor exige coincidência com o host aprovado, `ADMIN_POOLER_HOST` e a referência no sufixo do login técnico. O modo direto exige o host de banco da mesma referência e porta 5432. Ambos usam TLS `verify-full`, `prepare: false`, uma conexão por instância e limite de 5 s de ociosidade. Loopback isolado continua disponível.
- A função Node reutiliza o pool aquecido e não inicia expurgo. O único agendador em DEV continua sendo `oruvi-admin-retention` no pg_cron. Nenhum SQL ou agendamento mudou. As transações mantêm `SET LOCAL ROLE`, serialização por conta e gravação conjunta de estado e auditoria. Login técnico exclusivo e privilégios efetivos em DEV dependem do operador.
- O painel e a API usam renderização dinâmica e respostas sem cache. O servidor valida a origem canônica, usa cookies `__Host-`, Secure, HttpOnly e SameSite Strict e ignora IP informado por cabeçalhos em DEV. A interface visual e o registro de revisão foram preservados.
- O [procedimento do Admin](../../../../../apps/admin/README.md#homologação-privada-na-netlify) detalha configuração, deploy privado futuro, smoke test e rollback. A configuração OpenNext fica apenas em `apps/admin/netlify.toml`. Sem alteração na landing page, em outros projetos, no vínculo da main ou no Supabase remoto.

### Verificações desta etapa

| Verificação | Evidência |
|---|---|
| `pnpm test:admin` | 82/82. Cobertura de linhas 539/583 (92,45%). A validação de conexão usa URIs sintéticas. O teste serverless simula o driver e o despachante, verifica uma inicialização para dois pedidos, ausência de agendamento e de expurgo inicial, cookies, IP e falhas sanitizadas. |
| `pnpm build:admin` | Next.js 16.5.3 compilou a tela de entrada e marcou `/painel` e `/api/auth` como dinâmicos. |
| `pnpm test:admin:integration` | PostgreSQL 17 descartável com login NOINHERIT. Na mesma conexão, o papel e o acesso ao schema voltaram ao estado inicial após commit e rollback. O estado confirmado foi preservado. Passaram concorrência de sessões, consumo único, retomada em novo processo, contagem de falhas e corte de retenção. Três fluxos do Chrome passaram contra o servidor real e Auth HTTP simulado, incluindo cache e redirecionamento. |
| `pnpm test:config`, `pnpm test:supabase`, `pnpm test:ci` | 25/25 (100%), 10/10 (93,79%) e 6/6 (92,80%) respectivamente. |
| `pnpm test:workspace`, `pnpm test:supabase:rebuild` | Passou a instalação congelada em cópia descartável, com rejeição de lockfile desatualizado, versão de Node incompatível e defeitos de link, tipos, lint, formato e cobertura. A reconstrução temporária conferiu migração inválida, duas bases independentes, RLS e rejeição de coluna divergente ou falta de UNIQUE nas duas cópias. |
| `pnpm test:admin:netlify` | Passou no Windows com pnpm nativo. Os hooks oficiais do OpenNext 5.16.14 geraram a função Node com o painel e a API, sem pré-renderização dessas rotas. A saída pública continha JavaScript e não continha os nomes nem os valores sintéticos dos três segredos verificados. O teste validou o pacote, sem upload ou execução na Netlify. |
| `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `python3 scripts/check_docs.py`, `git diff --check` | Passaram. Corrigido o import de URL no arquivo de configuração após apontamento do lint. O verificador encontrou 32 épicos, 53 histórias, grafo acíclico e links locais válidos. |
| GitHub Actions | [Execução 52863776870 em 4d8cbd7](https://github.com/MKALLENBACH/oruvi/actions/runs/52863776870) concluída com sucesso nos cinco jobs. O [job de reconstrução](https://github.com/MKALLENBACH/oruvi/actions/runs/52863776870/job/163662793353) confirmou as duas divergências estruturais, os três fluxos do Chrome e o pacote OpenNext no Linux. O ajuste posterior no teste permite repetir a mesma verificação com pnpm nativo no Windows. O resultado do último SHA fica nos [checks do PR #19](https://github.com/MKALLENBACH/oruvi/pull/19/checks). |

### Regressão dos 12 critérios

Resultados em ambiente isolado com identidades sintéticas. Os testes de tempo usam relógio controlado. Nenhum destes resultados substitui o teste com o provedor real.

| Caso | Resultado |
|---|---|
| CT-002-001 | Passou. Entrada, MFA, painel, temas, tamanhos e acessibilidade automatizada. |
| CT-002-002 | Passou. Conta desconhecida e senha incorreta têm respostas equivalentes. |
| CT-002-003 | Passou. Acesso sem sessão redireciona sem expor painel. |
| CT-002-004 | Passou. Logout individual e global, voltar e recarregar. |
| CT-002-005 | Passou. Sessão expirada ou renovação recusada interrompem acesso. |
| CT-002-006 | Passou. Indisponibilidade e nova tentativa. |
| CT-002-019 | Passou. Inscrição, TOTP obrigatório, recuperação assistida e autônoma, interrupção e consumo concorrente. |
| CT-002-020 | Passou. Limite absoluto de 12 horas, inclusive com atividade. |
| CT-002-021 | Passou. Inatividade de 30 minutos, sem prorrogação passiva. |
| CT-002-022 | Passou. Duas sessões, escolha, vaga liberada e disputa concorrente. |
| CT-002-023 | Passou. Bloqueios progressivos, limites e reinício. |
| CT-002-024 | Passou. Auditoria restrita, IP nulo em DEV simulado, retenção de 180 dias no PostgreSQL descartável. |

### Pendências externas

A configuração para o pooler requer `ADMIN_POOLER_HOST`, `ADMIN_DB_URL`, `ADMIN_STATE_KEY` e `ADMIN_AUTH_SECRET`. Manter `ADMIN_PRIVACY_APPROVED` ausente até decisão humana explícita. Nenhuma dessas variáveis foi cadastrada. Preparar o login técnico restrito e duas contas sintéticas, com recuperação assistida autorizada para uma delas. Confirmar capacidade do pooler e limites de execução do plano Free. Após revisão e autorização separada, verificar TLS e permissões reais, controle da equipe, SSR e cookies na hospedagem, Auth com Google Authenticator, recuperação, renovação, revogação e acessibilidade física. QA e homologação humana seguem pendentes.

## Histórico anterior à preparação da Netlify

**Banco DEV atualizado. Integração real com Supabase Auth e TOTP pendente.** O responsável informou a aprovação independente de [bbefebd](https://github.com/MKALLENBACH/oruvi/commit/bbefebd9460075d3f3df668bc3fdbdfa1141f653) e autorizou expressamente a migração. O registro independente em `REVIEW.md` foi preservado. O PR permanece em Draft, aguardando QA e homologação humana.

## Aplicação em Supabase Cloud DEV · 30/12/2026

O checkout limpo do PR #19 correspondia ao commit revisado. O [SQL aplicado](../../../../../supabase/migrations/20261229200017_admin_auth.sql) coincidiu byte a byte com o arquivo versionado. SHA-256 `d3cef11a4221bc3c8aaa66fda61d9a1b9b3ca6059c38634402b499365f28ab55`.

| Etapa | Evidência sanitizada |
|---|---|
| Destino | Organização, referência, host e vínculo conferidos no único DEV autorizado, São Paulo (sa-east-1), Free e ativo. CLI 2.122.1. |
| Leitura | Após renovação do OAuth, `pnpm supabase:diagnose` confirmou PostgreSQL 17.12 e `transaction_read_only = on`. O MCP estava restrito ao projeto e ao grupo database. |
| Antes | `pnpm supabase:preview` e `pnpm exec supabase migration list --linked` confirmaram só `20261228000100` aplicada. Esquema e papel do Admin ausentes. Fixture com os dois pares sintéticos exatos. |
| Prévia CLI | `pnpm exec supabase db push --linked --dry-run` listou exclusivamente `20261229200017_admin_auth.sql`. Listas de seeds e arquivos de papéis vazias. |
| Aplicação | Após nova conferência do destino, SQL, agendador e prévia, `pnpm exec supabase db push --linked --yes` aplicou a única versão autorizada. Saída 0 às 14h05 UTC. |
| Depois | CLI e MCP confirmaram as duas versões em ordem, sem pendência. `pnpm supabase:preview` e `pnpm test:supabase:dev` passaram. CT-001-005 real em DEV, com os dois pares originais, RLS e isolamento preservados. |

### Estrutura e privilégios efetivos

Consultas somente leitura aos catálogos e às funções de verificação de privilégios confirmaram o esquema privado `admin_auth`, tabelas `accounts` e `audit` inicialmente vazias, colunas esperadas, dois CHECK validados, chave primária em `account_key` e índice de `event_at`, ambos válidos e prontos. RLS ativo nas duas tabelas. Políticas `server_state` e `server_append` restritas ao papel da aplicação.

| Papel | Esquema | accounts | audit | purge_expired() |
|---|---|---|---|---|
| PUBLIC | Sem concessões | Nenhuma | Nenhuma | Sem execução |
| anon, authenticated e service_role | Sem USAGE ou CREATE | Nenhuma | Nenhuma | Sem execução |
| oruvi_admin_auth | USAGE sem CREATE | SELECT, INSERT, UPDATE | INSERT | EXECUTE |

Sem concessões adicionais por coluna. O papel da aplicação não tem login, superusuário, bypass de RLS, criação de bancos ou papéis, replicação ou papéis herdados. A função SQL retorna void, usa SECURITY DEFINER e search_path vazio. O corpo conferido aplica o corte inclusivo de 4.320 horas. Nenhuma chamada manual de expurgo foi feita em DEV.

### Retenção e agendamento

O diagnóstico anterior indicava pg_cron desativado. A consulta em DEV encontrou a extensão 1.6.4 já instalada. A aplicação ficou interrompida até o responsável autorizar a conferência e o agendamento previsto no SQL. O processo agendador estava ativo, apontava para o banco correto e o nome estava livre. Nenhuma extensão foi habilitada.

A migração criou o job `oruvi-admin-retention` com frequência de um minuto. A conferência em `cron.job_run_details` registrou três sucessos consecutivos, às 14h06, 14h07 e 14h08 UTC, e zero falhas nessa amostra. A tabela estava vazia. O corte de 180 dias com registros sintéticos foi testado apenas em PostgreSQL descartável. Recomenda-se manter esse job como agendador principal, sem criar outro, e monitorar falhas ou ausência de execução por mais de dois intervalos. Conferir a retomada após eventual pausa do projeto.

### Regressão e próximos passos

- Após a aplicação, passaram `pnpm test:config` (25), `pnpm test:supabase` (10), `pnpm test:ci` (6) e `pnpm test:admin` (51). Cobertura por suíte de 100%, 93,79%, 92,74% e 500/562 linhas no Admin (88,96% no Vitest, 88,97% arredondado na CI). Lint, Prettier, TypeScript, `python3 scripts/check_docs.py` e `git diff --check` passaram. A regressão isolada de workspace, reconstrução e navegador pode ser consultada nos [checks do PR](https://github.com/MKALLENBACH/oruvi/pull/19/checks).
- O banco foi validado no Cloud. O Auth dos testes automatizados continua simulado. Não houve seed remoto, reset, alteração manual de histórico, provisionamento de usuários ou login de serviço, alteração das configurações de Auth, Docker, deploy ou merge.
- Para concluir a integração, validar privacidade e IP confiável, preparar a conexão restrita e segredos somente no servidor e disponibilizar duas contas sintéticas autorizadas conforme o [guia do Admin](../../../../../apps/admin/README.md). Confirmar a configuração TOTP e os limites do provedor. Homologar em localhost com DEV a leitura do QR, AAL2, renovação, troca interrompida do fator, recuperação assistida, seleção de dispositivos, revogação e auditoria.

---

## Histórico anterior à aplicação em DEV

As pendências de autorização descritas abaixo são históricas. A execução de 30/12/2026 está registrada acima.

## Correções após a revisão de a04bb4b

As duas ressalvas vieram do responsável na solicitação de correção. O arquivo de revisão independente permanece intacto. A entrega continua na mesma branch do PR #19 em Draft, com a issue #14 aberta.

### Reprodução e correção

O [commit de reprodução](https://github.com/MKALLENBACH/oruvi/commit/49b7e6d993a123c5fc4176989d2e0158d44507d0) acrescentou somente testes ao código revisado. O comando abaixo seleciona os casos de revisão. Na execução inicial havia oito testes novos e todos falharam. Repeti a seleção imediatamente após a correção e os mesmos oito passaram. Os testes antigos foram executados na regressão integral.

```sh
pnpm --filter @oruvi/admin exec vitest run test/auth.test.ts -t "REV-00" --reporter=verbose
```

| Cenário | RED em a04bb4b com testes novos | GREEN |
|---|---|---|
| REV-001 · Cancelamento após o QR | Outro código válido recebeu `denied` | Outro código iniciou nova vinculação. O usado continuou inválido. |
| REV-001 · Remoção indisponível | Próximo código recusado | Retomada na tentativa original ou nova prova com outro código. |
| REV-001 · Inscrição indisponível | Próximo código recusado | Nova inscrição possível sem exigir o fator já removido. |
| REV-001 · Expiração | Próximo código recusado | A tentativa expirada não confirma TOTP. Uma nova tentativa aceita outro código. |
| REV-001 · Reinício | Próximo código recusado após recarregar o estado | Os verificadores restantes sobrevivem ao reinício. |
| REV-001 · Sessão anterior durante falha de remoção | `expired` com fator anterior ainda válido | `panel` para a sessão anterior revalidada. A nova continua sem acesso. |
| REV-002 · A sai antes da escolha de C | `denied` | `panel` para C após revalidação, com B preservado. |
| REV-002 · Outra entrada ocupa a vaga | `denied` | `choose` com duas opções atuais e nova confirmação obrigatória. |

### REV-001 · Recuperação interrompida · Alta

A rotina apagava todos os verificadores e sessões antes de remover o fator e inscrever o substituto. Uma exceção tratada salvava a conta nesse estado. O rollback local também não poderia desfazer uma alteração já aceita pelo Auth.

1. O servidor valida senha, prova e dispositivo. Sob bloqueio de linha, consome somente o verificador informado ou registra a autorização assistida. Persiste a tentativa e o identificador aleatório da troca antes de qualquer alteração externa. Cancelar não devolve o código consumido.
2. Uma segunda transação readquire o bloqueio, confere a tentativa, o prazo original, a conta e o estado efetivo do Auth. Se a remoção já ocorreu, não a repete. A inscrição pendente da própria troca é identificada pelo nome aleatório. Um fator verificado desconhecido interrompe a operação.
3. Falha temporária permite retomar com a mesma prova de sessão e dispositivo dentro do prazo original de dez minutos. Depois de cancelamento, expiração ou perda do cookie, a recuperação exige nova prova com código remanescente ou assistência de outro administrador. Não se persiste QR, segredo TOTP ou código em claro.
4. A conclusão exige TOTP e confirmação de identidade, fator e AAL2. Só então a aplicação troca o conjunto de códigos, revoga as sessões anteriores e admite o novo dispositivo. Uma sessão anterior continua sujeita à revalidação normal e pode perder acesso se o Auth já removeu o fator. A confirmação remota com resposta perdida exige novo TOTP do fator reconhecido antes de finalizar.

### REV-002 · Seleção desatualizada · Média

A seleção procurava uma sessão que podia já ter saído. A correção valida a opção oferecida e a autenticação do solicitante, elimina sessões expiradas e recalcula a capacidade na mesma operação serializada. Se surgir uma vaga, o servidor admite o solicitante sem revogar outra sessão. Se duas sessões continuarem ativas e a lista mudar, renova as opções e a prova da tentativa. A tela limpa a seleção anterior e pede nova confirmação. Identificadores que não fizeram parte da lista oferecida seguem recusados.

### Impacto e nova revisão

**Sem mudança SQL.** O estado adicional utiliza o campo cifrado existente em `admin_auth.accounts`. A migração original da história permanece pendente de autorização. Não houve alteração de políticas ou objetos remotos.

Os arquivos de produto modificados são `apps/admin/src/auth.ts`, `apps/admin/src/provider.ts` e `apps/admin/app/login.tsx`. Os testes em `apps/admin/test` cobrem contrato, provedor, interface, simulador HTTP, navegador e PostgreSQL. O guia do Admin documenta o procedimento de retomada.

### Evidências da regressão em 7ba2b02

O [primeiro ciclo](https://github.com/MKALLENBACH/oruvi/actions/runs/52760380233) de `4d333fa` passou nos 51 testes do Admin e nas provas de PostgreSQL. Falhou no TypeScript e no build porque o tipo de resposta permitia uma fase interna. O navegador não iniciou naquele ciclo. A correção em [7ba2b02](https://github.com/MKALLENBACH/oruvi/commit/7ba2b02f4e200a6dca9f9c6fc4db0f4e1f9372f6) tornou explícitas as respostas públicas. Os [cinco jobs](https://github.com/MKALLENBACH/oruvi/actions/runs/52760793122) passaram na nova execução. A execução posterior, somente documental, fica nos [checks do PR](https://github.com/MKALLENBACH/oruvi/pull/19/checks).

| Verificação | Resultado |
|---|---|
| [Testes e cobertura](https://github.com/MKALLENBACH/oruvi/actions/runs/52760793122/job/163300906382) | Admin 51/51, 500/562 linhas (88,97%). Configuração 25/25 (100%). Contratos Supabase 10/10 (93,79%). CI 6/6 (92,74%). Workspace e testes negativos passaram. |
| [Integração PostgreSQL 17 descartável](https://github.com/MKALLENBACH/oruvi/actions/runs/52760793122/job/163300906596) | Após falha induzida na segunda transação, a primeira permaneceu confirmada. Outro cliente não pôde consumir o mesmo código. Um processo Node novo retomou a tentativa com o contexto sintético e concluiu a troca. Dois candidatos disputando uma vaga produziram uma admissão e uma nova seleção, preservando B. Os testes de reconstrução, RLS, isolamento, auditoria e concorrência anteriores passaram. |
| Build e Playwright | 3/3 fluxos em Chrome. O fluxo de autenticação incluiu logout durante a seleção, indisponibilidade durante a remoção, retomada, cancelamento após QR, rejeição do código consumido e nova vinculação com outro código. Supabase Auth foi simulado em loopback. |
| Qualidade | Instalação congelada, lint, Prettier, TypeScript, validação documental e verificação do diff passaram. Mantido o mínimo de 80% por suíte. |

No Windows, duas tentativas incompletas do Vitest excederam o prazo de inicialização do processo de interface. Após carregar o jsdom localmente, o comando original `pnpm test:admin` passou nos 51 testes, sem mudar limites ou asserções. Vitest exibiu 88,96% e o resumo da CI arredondou os mesmos 500/562 para 88,97%. Também passaram localmente `pnpm typecheck`, `pnpm lint` e `pnpm format:check`. A regressão completa usou os comandos da tabela da implementação inicial no GitHub Actions.

Na nova revisão independente, repetir as interrupções antes e depois de cada resposta externa, tentar reutilizar o código, retomar em novo processo e conferir a expiração original. Em três perfis, encerrar A enquanto C escolhe, repetir preenchendo a vaga com D e conferir quais sessões permanecem. Validar a reconciliação de fatores com o Auth real somente após autorização em DEV. Não houve aprovação própria, homologação, deploy ou merge.

---

## Histórico da implementação inicial em a04bb4b

As seções a seguir registram a entrega original, com o código de aplicação de [19d2654](https://github.com/MKALLENBACH/oruvi/commit/19d26547f84872b8703b4d7d4e6f336c6b713cf1). Para os resultados mais recentes, consulte as evidências de regressão acima.

## Base e escopo

O responsável pelo produto confirmou a aprovação e o estado Ready for Development. A dependência TS-001-003 estava integrada e a main continha o refinamento do [PR #17](https://github.com/MKALLENBACH/oruvi/pull/17). A branch `feat/us-002-001-admin-login` partiu de `6638642`. O desenvolvimento preservou o [arquivo de revisão](REVIEW.md), a migração e a carga da #5. Não houve alteração de banco ou configuração remota, reset, uso de Docker, deploy, publicação no Pages ou merge.

| Área | Arquivos e decisões |
|---|---|
| Interface | [apps/admin/app](../../../../../apps/admin/app) contém layout, tema, login, painel, proteção de rota, controle de sessão e API. [tablet.png](../../../../../apps/admin/public/tablet.png) adapta a foto da referência desktop. Identidade ORUVI Admin, Inter local, fundo grafite, ação #BDFF25, campos inicialmente vazios, foco visível e envio único. |
| Servidor | [auth.ts](../../../../../apps/admin/src/auth.ts) controla tentativas, sessões e recuperação. [provider.ts](../../../../../apps/admin/src/provider.ts) chama o Auth e verifica usuário, fator e AAL2. [server.ts](../../../../../apps/admin/src/server.ts) valida ambiente, cookies e metadados. [store.ts](../../../../../apps/admin/src/store.ts) serializa cada conta com bloqueio de linha e cifra o estado com AES-256-GCM. |
| Banco | [20261229200017_admin_auth.sql](../../../../../supabase/migrations/20261229200017_admin_auth.sql) cria esquema privado, papel sem login, tabelas de estado e auditoria, RLS, índice e função de expurgo. Não cria contas administrativas. |
| Testes | [apps/admin/test](../../../../../apps/admin/test), configurações Vitest e Playwright, [test_admin.py](../../../../../scripts/test_admin.py) e [supabase.test.mjs](../../../../../scripts/supabase.test.mjs). O histórico anterior continua válido com a migração nova pendente. |
| Workspace | Manifestos, lockfile, configurações de Next.js, TypeScript e PostCSS, arquivos de exclusão e atributos, [ci.mjs](../../../../../scripts/ci.mjs), [ci.test.mjs](../../../../../scripts/ci.test.mjs) e guias da [raiz](../../../../../README.md) e do [Admin](../../../../../apps/admin/README.md). Todos os checks do EP-001 foram preservados. |

## Contratos

- O servidor confere a conta provisionada manualmente pelo metadado administrativo do Auth, o segundo fator e a sessão antes de emitir conteúdo privado. Cookies HttpOnly e SameSite Strict contêm identificadores opacos. Em HTTPS também usam Secure e prefixo de host. Não há cadastro, envio de link de senha, gestão de usuários, perfis ou organizações. A opção de senha esquecida orienta procurar o responsável.
- A tentativa vale dez minutos. A vinculação apresenta QR e exige confirmação do TOTP para gerar dez códigos distintos. São exibidos uma vez e apenas os verificadores HMAC persistem. A recuperação com código ou validação assistida por outro administrador revoga as sessões e o conjunto antigo. É preciso confirmar o novo fator. A prova de identidade por canal independente cabe ao operador humano.
- Cada perfil de navegador identificado por cookie conta como dispositivo. A lista para substituição só contém identificador de escolha, rótulo e horário. Cada operação protegida consulta o estado no servidor. A interface verifica a sessão a cada 30 segundos e ao voltar à aba. Os avisos de interação têm intervalo mínimo de 15 segundos. O servidor usa a última atividade recebida, o que pode antecipar o bloqueio em alguns segundos. Renovação passiva não prolonga o prazo.
- A auditoria restringe leitura, exclui credenciais e usa IP somente de proxy confiável. O expurgo automático tem corte inclusivo de 4.320 horas e execução por minuto se pg_cron já estiver instalado. O processo do servidor também executa a limpeza ao iniciar o uso do serviço e a cada minuto enquanto estiver ativo. A remoção física ocorre na próxima varredura.

## Execução e evidências

Ambiente Windows, Node.js 24.24.0, pnpm 10.28.2, Python 3.12.16, psycopg 3.2.13, PostgreSQL 17.12, Next.js 16.5.3, TypeScript 5.9.3, Vitest 4.1.7 e Playwright 1.66.1 com Chrome. Node.js 22.22.0 foi usado no teste negativo de versão. Execute a partir da raiz seguindo a [preparação isolada](../../../../../apps/admin/README.md), sem credenciais de nuvem.

| Comando | Resultado | Cobertura de linhas na CI |
|---|---|---|
| `pnpm install --frozen-lockfile` | Passou | Não se aplica |
| `pnpm test:workspace` | Passou nos cinco cenários e nas falhas induzidas em cópia temporária | Não se aplica |
| `pnpm test:config` | 25 passaram | 32/32 · 100% |
| `pnpm test:supabase` | 10 passaram com transporte simulado | 287/306 · 93,79% |
| `pnpm test:ci` | 6 passaram | 115/124 · 92,74% |
| `pnpm test:admin` | 36 passaram | 435/494 · 88,06% |
| `pnpm test:supabase:rebuild` | CT-001-017, CT-001-018 e CT-001-026 passaram com reconstrução e limpeza de bases descartáveis | Não se aplica |
| `pnpm build:admin` | Build de produção local concluído | Não se aplica |
| `pnpm test:admin:integration` | PostgreSQL real descartável, concorrência, auditoria e três fluxos Playwright passaram | Não se aplica |
| `pnpm lint`, `pnpm format:check`, `pnpm typecheck` | ESLint do workspace para JavaScript, Prettier e compilador TypeScript passaram | Não se aplica |
| `python3 scripts/check_docs.py`, `git diff --check` | Passaram | Não se aplica |

O limite de 80% é por suíte de linhas. Para o Admin, o Vitest mede os fontes TS e TSX de app e src, inclusive arquivos sem importação. O Vitest local exibe 88,05% e a CI arredonda para 88,06% com os mesmos contadores. O banco e o Chrome rodam em processos de integração separados, sem contribuir para o percentual unitário.

A [primeira execução](https://github.com/MKALLENBACH/oruvi/actions/runs/52632983158) de `22220d0` detectou um vencimento fracionário no emissor de teste e uma disputa entre a resposta tardia de atividade e a saída explícita. A correção `a4d7b92` manteve a validação estrita, corrigiu o emissor e protegeu a saída. Os [cinco jobs](https://github.com/MKALLENBACH/oruvi/actions/runs/52633639989) passaram nessa revisão com 33 testes do Admin.

O commit `19d2654` estendeu o bloqueio de sessão à tela de códigos, aplicou o papel restrito na limpeza pelo servidor e ampliou os testes de expiração, revogação e terceiro navegador. Na primeira execução local simultânea ao build, um teste de interface excedeu cinco segundos. A repetição passou sem alteração de limite ou asserções. Os [cinco jobs da revisão de código](https://github.com/MKALLENBACH/oruvi/actions/runs/52636263172) passaram, incluindo [testes e cobertura](https://github.com/MKALLENBACH/oruvi/actions/runs/52636263172/job/162886864837) e [reconstrução e navegador](https://github.com/MKALLENBACH/oruvi/actions/runs/52636263172/job/162886864888). A execução do commit de documentação pode ser consultada nos [checks do PR](https://github.com/MKALLENBACH/oruvi/pull/19/checks).

## Resultados por cenário

Todos os resultados a seguir se referem ao ambiente isolado. O emissor em loopback simula respostas do Supabase Auth, inclusive QR e TOTP. O navegador, o servidor Next.js e o PostgreSQL da integração são reais. Não houve ensaio com o serviço Supabase Cloud.

| Cenário | Resultado e variações observadas |
|---|---|
| CT-002-001 | Passou. Entrada com MFA, identidade no servidor e painel mínimo. Nove combinações de formato e tema, tabulação, contorno de foco, campos vazios e ausência de corte na entrada. Axe verificou contraste, rótulos, nomes de botões, título e idioma. |
| CT-002-002 | Passou. Conta desconhecida e senha incorreta retornaram a mesma mensagem e não abriram sessão. |
| CT-002-003 | Passou. Acesso direto sem sessão redirecionou sem conteúdo do painel. Inscrição incompleta e escolha pendente também impediram a entrada. |
| CT-002-004 | Passou. Saída local preservou o outro navegador. Voltar e recarregar não restauraram a sessão. Saída global revogou ambas. Resposta tardia e falha simulada do provedor não desfizeram a revogação local. |
| CT-002-005 | Passou. Renovação recusada, token vencido, vencimento fracionário, AAL1 e identidade sem autorização foram rejeitados. A rota exigiu nova entrada. |
| CT-002-006 | Passou. HTTP 503 e falha de transporte simulados exibiram indisponibilidade temporária e permitiram repetir sem revelar erro interno. |
| CT-002-019 | Passou. QR, interrupção, omissão, TOTP incorreto e desafio expirado. Dez códigos distintos exibidos uma vez, sem reapresentação ao recarregar. Das duas recuperações concorrentes só uma prosseguiu. Validação assistida aceita e recusada, nova vinculação obrigatória e conjunto anterior inválido. Expiração e revogação também ocultam os códigos. |
| CT-002-020 | Passou. Com atividade e renovação simuladas, o servidor aceitou 12 h menos 1 ms e negou no limite e 1 ms depois. |
| CT-002-021 | Passou. Consultas passivas preservaram o limite de inatividade. Aceite em 30 min menos 1 ms, recusa no limite e 1 ms depois. Relógio controlado verificou o bloqueio da interface. |
| CT-002-022 | Passou. Sessões ocultas até o TOTP, escolhas sem tokens, cancelamento preservando ambas e substituição explícita. Concorrência em PostgreSQL manteve exatamente dois dispositivos ativos. |
| CT-002-023 | Passou. Falhas 4/5, 9/10, 14/15, 19/20 e 24/25 com esperas de 1, 5, 15, 60 e 60 min. Testes 1 ms antes, no limite e 1 ms depois. Senha isolada não reiniciou o nível. MFA completo e 24 h sem falhas reiniciaram em testes distintos. Cinco falhas simultâneas não perderam incrementos. |
| CT-002-024 | Passou. Eventos de sucesso, falha, saída e bloqueio com metadados sintéticos e sem segredos. Sem SELECT de auditoria para anon, authenticated ou login do serviço. A função SQL removeu eventos de 180 dias e mais antigos e preservou o evento 1 ms mais recente. O teste controlou os horários. A execução de pg_cron em DEV permanece pendente. |

## Comparação visual

As referências foram `Login ORUVI com cidade em movimento.png` e `ORUVI-Admin-Celular.png`. As nove capturas do Chrome foram entregues fora do repositório público. Use `ADMIN_SCREENSHOTS` para reproduzir as imagens. Desktop de 1586 × 992 com foto e slogan à esquerda. Tablet de 820 × 1180 e celular de 390 × 844 com uma coluna e sem foto. Capturas em escala 2×, nos temas claro, escuro e automático com preferência escura emulada. A foto é uma adaptação da referência. Os campos vazios e a ausência do reinício são intencionais. Não foi fornecido um protótipo específico para tablet.

## Pendências e roteiro de homologação humana

1. Revisar código e SQL independentemente. Conferir destino, conflitos de esquema, papel e agendamento. Após validação de privacidade e autorização expressa, aplicar somente a migração revisada em DEV. Não reaplicar a carga da #5.
2. Conferir as permissões mínimas, a origem, o proxy confiável para IP e o agendamento contínuo mesmo sem tráfego. Preparar credenciais apenas no servidor conforme o [guia do Admin](../../../../../apps/admin/README.md). Proteger a chave de estado e a chave privilegiada de remoção de fator. Rotação de estado exige planejamento. Nunca anexar segredos a evidências.
3. Com contas sintéticas provisionadas e um segundo administrador autorizado, validar no localhost conectado ao DEV a leitura do QR por aplicativo real, a confirmação TOTP, a renovação, a troca do fator e a revogação. Testar recusa e confirmação da identidade por canal independente. Interrupção durante a troca pode exigir nova assistência.
4. Repetir os testes de entrada, seleção e cancelamento em três perfis, saídas, relógios e progressão. Verificar auditoria e expurgo com o responsável autorizado. A verificação local usou dados controlados, sem esperar 180 dias reais.
5. Comparar as capturas com as referências, validar toque, teclado, leitor de tela e temas em aparelhos físicos. Registrar QA e decisão humana separadamente. Nenhuma homologação foi realizada pelo implementador.

## Diagnóstico de TLS no DEV privado em 31/12/2026

O POST de autenticação retornou 503. A função registrou `SELF_SIGNED_CERT_IN_CHAIN` na transação. O cliente do pooler passou a confiar na CA pública indicada em Database Settings, com validação da cadeia e do hostname. A conexão direta e a local foram preservadas.

Antes do ajuste, três verificações falharam. Depois, `pnpm test:admin` passou em 84 testes com 92,56% de cobertura de linhas. Passaram também `pnpm typecheck`, `pnpm lint` e `pnpm test:admin:netlify`. O resultado da validação de login e TOTP consta na seção de repetição do primeiro acesso.

## Vinculação no mesmo celular em 31/12/2026

O primeiro acesso e a revinculação oferecem abertura por otpauth no celular, QR e chave manual com cópia explícita. A chave fica apenas na resposta de vinculação e na memória da tela até a mudança de etapa. A cópia usa a área de transferência do aparelho. A confirmação de seis dígitos segue obrigatória. O fluxo com apenas QR é preservado se o provedor omitir a chave.

O teste de interface falhou antes do ajuste por ausência do botão. Depois, passaram os 85 testes do Admin (92,11% de linhas), tipagem, lint e build OpenNext. Em Chromium com respostas sintéticas, passaram os testes de QR, cópia, largura e cancelamento em 320, 390 e 1280 px. O TOTP real foi confirmado posteriormente. A abertura direta do app nativo no iPhone não foi confirmada separadamente.

## Repetição do primeiro acesso em 31/12/2026

O Auth real aceitou a senha e respondeu 422 com `mfa_factor_name_conflict` ao repetir uma vinculação interrompida. A outra conta concluiu o TOTP e chegou ao painel pelo Safari no iPhone.

Cada tentativa inicial agora tem um nome exclusivo. Depois de gerar a nova vinculação, o Admin descarta as tentativas anteriores de inscrição da conta. Falhas de criação do fator não contam como senha incorreta. Nenhum fator foi removido diretamente.

Os dois testes de regressão falharam antes e passaram após o ajuste. `pnpm test:admin` passou em 87 testes com cobertura de linhas de 92,16%. Passaram também `pnpm typecheck`, `pnpm lint`, `pnpm test:admin:netlify` e a simulação em Chromium com larguras de 320, 390 e 1280 px. O responsável repetiu o primeiro acesso interrompido em DEV e confirmou o sucesso. A consulta de conferência encontrou um fator TOTP verificado e um evento de sucesso em cada uma das duas contas sintéticas. A validação cobre o login e a vinculação inicial, sem atestar os demais cenários de recuperação e sessão.
