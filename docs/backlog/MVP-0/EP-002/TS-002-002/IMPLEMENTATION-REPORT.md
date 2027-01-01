# Relatório de implementação · TS-002-002

[Issue #15](https://github.com/MKALLENBACH/oruvi/issues/15) · [PR #22 em Draft](https://github.com/MKALLENBACH/oruvi/pull/22) · EP-002 · MVP 0 · 13 SP

**Migração aplicada e conferida em DEV. Provisionamento e homologação humana pendentes.** Base `1e5b823` de 31/12/2026 com o refinamento do PR #18 e a autenticação do PR #19. A #14 estava concluída e o responsável confirmou as 24 decisões e a passagem da #15 pela Definition of Ready. O [registro de revisão](REVIEW.md) permanece reservado ao revisor.

## Aplicação autorizada em DEV após a REV-003 · 01/01/2027

O responsável confirmou a aprovação independente da REV-003 e autorizou a reaplicação no projeto `oruvi-dev-sp`, região `sa-east-1`. O checkout limpo, a branch remota e o PR #22 em Draft coincidiam com [2bed7cd](https://github.com/MKALLENBACH/oruvi/commit/2bed7cdde3d5ba7a53366634bdcf40612191a8d9). O SHA-256 do [SQL aprovado](https://github.com/MKALLENBACH/oruvi/blob/2bed7cdde3d5ba7a53366634bdcf40612191a8d9/supabase/migrations/20261231155104_role_access.sql) conferiu com a revisão · `4855f552c448534916cc763d950ff5c86529218e937cec8556f075511e65632b`. O vínculo, a referência da integração oficial, a organização e o destino do pooler foram conferidos antes do envio.

| Verificação | Evidência em DEV |
|---|---|
| Supabase CLI 2.122.1 | `migration list --linked` encontrou as versões `20261228000100` e `20261229200017` aplicadas. `db push --linked --dry-run` listou exclusivamente `20261231155104_role_access.sql`. A prévia trouxe zero arquivos de papéis e zero seeds. |
| Aplicação | Após reconferir o plano, o vínculo, o commit e o arquivo, `db push --linked --yes` terminou com código 0. A CLI e a integração oficial confirmaram as três versões, incluindo `20261231155104` com nome `role_access`. Nova prévia vazia. O procedimento usou o histórico gerenciado pela CLI. |
| RLS e isolamento | As seis tabelas de `admin_access` têm RLS ativo. As três políticas de projeção delimitam leitura, atualização e inserção de auditoria. As consultas diretas de `anon` e `authenticated` ao esquema privado falharam com `42501`. O catálogo tem sete perfis. Pessoas, vínculos, recursos e eventos de acesso começaram vazios, com revisão do controle igual a zero. |
| Privilégios e funções | Nove funções com caminho de busca vazio. O runtime só pode executar `status`, `proof`, `decide` e `change_membership`. A projeção possui somente a coluna `tracking` para atualização e pode inserir auditoria. Ambos os papéis estão sem login, superusuário ou bypass de RLS. O runtime está isolado das tabelas e do bootstrap. O proprietário das rotinas de elegibilidade consegue consultar o Auth. |
| Integração SQL e limites | Na CLI vinculada, uma transação com rollback confirmou a recusa de provas sintéticas inválidas por `status`, `begin_proof` e `decide`, e ausência de perfis em `matches` sem ator. As rotinas com bloqueio compartilhado exigem uma transação que permita bloqueios. O operador recebeu `42501` ao tentar assumir o papel da aplicação. O catálogo confirmou que o operador não tem execução direta de `proof`. A prova positiva com o login técnico, a escrita autorizada e a auditoria de sucesso em DEV dependem do provisionamento. |
| Auditoria e retenção | Conferidos os quatro pontos de inserção de auditoria, o índice temporal e a política de inserção por ator. A função de expurgo cobre os dois históricos e preserva o limite de 4.320 horas. Um único job `oruvi-admin-retention` ativo a cada minuto executou com sucesso após a migração. Uma das execuções bem-sucedidas ocorreu em 01/01/2027 às 23h23 UTC. |
| Preservação da #14 | Antes e depois da aplicação, dois estados cifrados e cinco eventos de autenticação. RLS, duas políticas, concessões e isolamento da auditoria conferidos. Nova coluna `subject_id` UUID opcional e índice presentes. A contagem verifica continuidade dos registros. A homologação de login real continua pendente. |
| Integração remota | Após ajustar o PATH para pnpm 10.28.2 e renovar o OAuth do MCP restrito de leitura, `pnpm supabase:diagnose`, `pnpm supabase:preview` e `pnpm test:supabase:dev` passaram com código 0. PostgreSQL 17.12, transação somente leitura, três versões aplicadas e nenhuma pendência. CT-001-005 aprovado com os dois pares sintéticos originais, RLS e isolamento da fixture. O contrato também passou em modo de leitura pela CLI vinculada. |
| Contratos locais | `pnpm test:supabase` passou em 10/10, cobertura de 93,79%. `pnpm test:config` passou em 25/25, cobertura de 100%. |

**Provisionamento pendente.** As identidades administrativas 01 e 02 são distintas e passaram em `eligible(id,true)`, cada uma com exatamente um TOTP verificado. O banco ainda tem zero Super Admins. A entrada no painel com o controle da #15 exige vínculo explícito. O operador deve confirmar o UUID da conta 01 por canal independente e usar a chave original de estado em processo protegido para o bootstrap único e auditado. Com sessão AAL2 da conta 01 e confirmação TOTP nova, atribuir `super_admin` à conta 02 via `change`. Conferir o login independente de cada titular, o isolamento e a trilha de auditoria no [procedimento do Admin](../../../../../apps/admin/README.md#provisão-e-fronteira-de-confiança). A operação autorizada abrangeu a migração e as validações. A aprovação final cabe ao responsável humano.

## REV-003 · Operador sem superusuário e restauração da identidade

**Correção em [ccced15](https://github.com/MKALLENBACH/oruvi/commit/ccced15bf9a8648b1c8d02314fbc8c4da99c2965).** A [definição anterior](https://github.com/MKALLENBACH/oruvi/blob/3de21d05fd86290d6e58a9c2968cf06af0e197ca/supabase/migrations/20261231155104_role_access.sql#L265) fixava `oruvi.actor` na declaração de `admin_access.proof`. O operador restrito não podia definir esse parâmetro durante a criação da função. O teste anterior aplicava a migração como superusuário e não detectava a falha.

**RED.** Na base `3de21d0`, com o novo executor e antes de editar o SQL, `pnpm test:admin:integration` terminou com código 1 e `MigrationError: ('20261231155104_role_access.sql', '42501')`. O ensaio usou PostgreSQL 17.12 descartável, papel efetivo `NOSUPERUSER NOBYPASSRLS CREATEROLE` e permissão de criação no banco de teste. A tentativa histórica em DEV está registrada abaixo.

**Solução.** A única alteração no SQL está em [admin_access.proof](../../../../../supabase/migrations/20261231155104_role_access.sql#L264). A função mantém `SECURITY DEFINER`, caminho de busca vazio e o proprietário restrito. Ela guarda o contexto anterior com `current_setting('oruvi.actor', true)`, valida a identidade e usa `set_config` local à transação. As saídas antecipadas após definir o ator saem do bloco `project_rows` e passam pela restauração com `coalesce(prior_actor, '')`. Sem identidade válida, retorna antes de mudar o contexto. Exceções continuam propagando e o PostgreSQL reverte a instrução. As políticas RLS, os privilégios e as demais funções permaneceram idênticos.

**GREEN.** O mesmo comando passou no PostgreSQL 17.12. O [executor de integração](../../../../../scripts/test_admin.py) verifica o papel efetivo durante a aplicação, as opções da função e o proprietário da projeção. O [teste de acesso](../../../../../scripts/test_access.py) avalia o contexto antes do commit e entre transações.

| Prova | Resultado |
|---|---|
| Sucesso | Uma leitura sem contexto prévio deixou o ator vazio. Com identidade anterior definida, leitura e atualização restauraram o UUID anterior. |
| Saída antecipada | Alvo ausente, valor inválido e alvo fora do alcance resultaram em zero linhas e preservaram o ator anterior. |
| Exceção e rollback | Uma restrição temporária rejeitou a auditoria da leitura após a escrita. O chamador recebeu a violação da restrição esperada. O teste conferiu o ator após o rollback ao ponto de salvamento, o acompanhamento original e a contagem de auditoria. |
| Reutilização | Super Admin, Administrador e Suporte utilizaram a mesma conexão. O acesso externo e os campos indevidos permaneceram bloqueados, inclusive com contexto anterior de Super Admin. Outra transação começou sem ator efetivo. |

**Situação ao concluir a correção local, antes da reaplicação.** SHA-256 do arquivo corrigido no Git em `ccced15` · `4855f552c448534916cc763d950ff5c86529218e937cec8556f075511e65632b`. A versão segue pendente de aplicação em DEV. Não houve nova tentativa no Supabase Cloud, alteração de credenciais, deploy ou merge nesta correção.

O job `checks (rebuild)` executa a regressão em todas as chamadas de `pnpm test:admin:integration` pelo [executor da CI](../../../../../scripts/ci.mjs). A [execução do código corrigido](https://github.com/MKALLENBACH/oruvi/actions/runs/53210860201) passou nos cinco jobs. O [log da reconstrução](https://github.com/MKALLENBACH/oruvi/actions/runs/53210860201/job/164779275426) contém as duas verificações da REV-003, os seis cenários CT-002-007 a CT-002-012, a regressão da #14 e 16/16 testes de navegador. A [suíte de testes](https://github.com/MKALLENBACH/oruvi/actions/runs/53210860201/job/164779275364) aprovou 154/154 testes unitários e de contrato. O Admin cobriu 708/780 linhas (90,77%). A cobertura de linhas mede o código instrumentado. Os ensaios SQL comprovam o comportamento no banco descartável.

## Tentativa autorizada no Supabase DEV · 01/01/2027

O responsável informou a conclusão da revisão independente e autorizou exclusivamente a migração `20261231155104_role_access.sql` de [3de21d0](https://github.com/MKALLENBACH/oruvi/commit/3de21d05fd86290d6e58a9c2968cf06af0e197ca). O checkout estava limpo e coincidia com a branch remota e o PR #22 em Draft. O SHA-256 do arquivo local e do conteúdo versionado coincidiu com o registrado neste relatório.

| Verificação | Resultado observado |
|---|---|
| Destino e pré-requisitos | Organização oruvi, projeto oruvi-dev-sp, São Paulo, plano Free, PostgreSQL 17.12. Referência e pooler do vínculo conferidos com o projeto autorizado. A integração oficial confirmou a estrutura do Auth, as permissões de leitura do proprietário e a ausência de conflitos de nomes. |
| Supabase CLI 2.122.1 · `migration list --linked` | Versões locais e remotas `20261228000100` e `20261229200017` coincidentes. Somente `20261231155104` pendente. |
| `db push --linked --dry-run` | Apenas o arquivo autorizado. Nenhum seed ou arquivo separado de papéis. Vínculo, checkout, histórico e prévia conferidos novamente antes da aplicação. |
| `db push --linked --yes` | Uma tentativa. Falha SQLSTATE `42501` em 01/01/2027 às 21h06 UTC. O log do PostgreSQL identificou `permission denied to set parameter "oruvi.actor"` ao criar [admin_access.proof](../../../../../supabase/migrations/20261231155104_role_access.sql#L265). Nenhuma repetição da escrita. |
| Conferência após a falha | CLI e integração oficial confirmaram as duas versões anteriores e a mesma pendência. Ausentes o esquema `admin_access`, o papel `oruvi_access_projection` e a coluna `admin_auth.accounts.subject_id`. A prévia voltou a indicar exclusivamente o mesmo arquivo. |
| Preservação da #14 e da fixture | Antes e depois, dois estados cifrados e cinco eventos de auditoria. RLS, políticas e privilégios anteriores conferidos. A função de retenção anterior permaneceu sem referência a `admin_access`. Agendamento ativo com execução recente bem-sucedida. Os dois pares sintéticos da fixture conferem, com RLS e isolamento dos papéis públicos. Sem teste de login real nesta operação. |
| `pnpm supabase:diagnose`, `pnpm supabase:preview`, `pnpm test:supabase:dev` | Os três comandos encerraram com código 1. A sessão OAuth do MCP de leitura não disponibilizou as ferramentas. As conferências independentes acima usaram apenas consultas de leitura pela integração oficial e a CLI. O CT-001-005 não recebeu aprovação nesta execução. |
| RLS, permissões, funções e auditoria da #15 | Validação remota bloqueada pela ausência dos objetos. A CI anterior cobre o ambiente isolado. |
| Provisão | As contas sintéticas 01 e 02 correspondem a identidades distintas, elegíveis, cada uma com um TOTP verificado. Nenhum vínculo criado. A chave de estado está protegida na Netlify e indisponível ao processo local. Nenhum segredo, identificador pessoal ou verificador foi registrado. |

**Reprodução isolada.** Um PostgreSQL 17.12 descartável recebeu pré-requisitos mínimos sintéticos, sem seed. Sob um operador `NOSUPERUSER` com `CREATEROLE`, o SQL revisado reproduziu o mesmo `42501`. Uma função mínima com a cláusula `SET oruvi.actor = ''` reproduziu o erro isoladamente. O executor removeu o cluster. O ensaio anterior com superusuário não cobria essa restrição do operador.

**Próximos passos.** Corrigir a definição da função em desenvolvimento, preservando a validação da identidade, o isolamento e a restauração do contexto da projeção. Incluir regressão com operador sem superusuário e submeter o novo SQL à revisão e autorização antes de outra tentativa. Após a aplicação, revalidar o histórico, as políticas, os privilégios, as funções e a auditoria. Executar o bootstrap único da conta 01 por canal seguro com a chave original. A conta 01 deve então usar sessão AAL2 e novo desafio TOTP para atribuir explicitamente `super_admin` à conta 02 pela ação `change`. Confirmar acesso independente e auditoria antes de considerá-la contingência operacional.

Código em [c59fed6](https://github.com/MKALLENBACH/oruvi/commit/c59fed6a120d5ed4266a2326795f97305ca93b52), com correções e verificações adicionais em [8e3c00b](https://github.com/MKALLENBACH/oruvi/commit/8e3c00bb798c6c8a559a40f496f7c08fdd812094).

## Correções da revisão independente

Base revisada [d1bc4a0](https://github.com/MKALLENBACH/oruvi/commit/d1bc4a074b80bf095805088dd88436c2f9bb5c4d). Correções e testes no commit [6b46d3e](https://github.com/MKALLENBACH/oruvi/commit/6b46d3e7bbbbe1a2e48152b4c0646744ba5361e2). O `REVIEW.md` foi preservado. Os resultados abaixo são evidências de desenvolvimento para nova revisão.

### REV-001 · Alta · Último Super Admin

**RED.** Em `pnpm test:admin:integration` no PostgreSQL 17 descartável, o ensaio atribuiu um segundo vínculo e excluiu a identidade correspondente do Auth sintético. A remoção do único titular elegível retornou verdadeiro. A asserção falhou com `REV-001: missing Auth identity counted as the last administrator`. O controle anterior consultava somente as pessoas e os vínculos locais.

**Correção.** A migração proposta da #15 passou a consultar as tabelas gerenciadas do Auth em função privada, sem conceder acesso direto à aplicação. Bootstrap explícito, atribuição e reativação validam a identidade, confirmação de e-mail, presença de senha, tipo de conta, banimento, exclusão e o booleano administrativo em metadados do servidor. A prova e as permissões deixam de aceitar identidade inválida. A primeira vinculação por QR permanece possível. Para contar como contingência operacional também são obrigatórios pessoa e vínculo ativos e exatamente um TOTP verificado. A mutação, a verificação final e a auditoria continuam na mesma transação, sob a linha de controle.

**GREEN.** O mesmo ensaio passou. O teste recusou bootstrap e atribuição inelegíveis e protegeu o titular contra remoção, desativação, suspensão e troca de perfil. Cobriu também metadados editáveis ou malformados, ausência de TOTP, fator não verificado, tipo incorreto e dois TOTP verificados. As negativas não gravaram alterações bem-sucedidas. Com dois titulares elegíveis e duas remoções simultâneas, uma operação passou e outra foi recusada. Restou um titular ativo.

### REV-002 · Média · Admissão sem autorização

**RED.** Antes da correção, os dez testes selecionados falharam. Sem vínculo, o login avançava para TOTP ou inscrição. Após revogação, a verificação podia emitir `panel` ou `codes` e a escolha podia substituir um dispositivo. A API respondia 200 em negativas dessas etapas. Faltava a ação de saída após uma atualização negada.

```sh
pnpm --filter @oruvi/admin exec vitest run test/access.test.ts test/auth.test.ts test/ui.test.tsx -t 'TS-002-002 REV-002|handles a denied'
```

**Correção.** O servidor confere o vínculo após a senha e revalida a autorização depois do Auth, antes de admitir ou substituir o dispositivo. A consulta final compartilha o bloqueio da linha de controle até o fim da transação. A negativa descarta a tentativa, solicita revogação local do token dessa entrada e registra a recusa. O login sem vínculo não fornece desafio, sessão nem códigos. As negativas de `login`, `verify` e `choose` retornam 403. As páginas e a atualização recusada oferecem saída individual e global, sem dados do painel. As sessões existentes sobrevivem a mudanças de perfil e continuam sujeitas à revalidação.

**GREEN.** O mesmo comando passou em 10/10 casos. O ensaio HTTP e Chrome verificou contas sem vínculo, desativadas e suspensas, negativa durante MFA, duas sessões preservadas após troca de perfil e logout na tela de negativa. Restaurar o vínculo depois da saída não reabriu a sessão. O fluxo de desligamento e a regressão da #14 continuam cobertos.

**Arquivos.** [SQL pendente](../../../../../supabase/migrations/20261231155104_role_access.sql), [contrato do Auth no banco descartável](../../../../../scripts/test_supabase.py), [provas SQL e auditoria](../../../../../scripts/test_access.py), `apps/admin/src/{auth,access}.ts`, rota de autenticação, painel e telas da prova, testes de autenticação, API, SSR, interface e navegador, [procedimento operacional](../../../../../apps/admin/README.md#elegibilidade-e-contingência) e este relatório.

## Escopo e decisões

| Decisões | Implementação e limites |
|---|---|
| 1 a 10 | Catálogo v1 dos sete perfis, atribuições múltiplas, organização e cidades ou alcance nacional explícito. Um Super Admin inicial provisionado pelo operador em base isolada. A autenticação da #14 não atribui perfil. O desligamento preserva o histórico. Alterações e leituras da prova ficam auditadas. |
| 11 a 14 | União por linha somente após filtrar cada vínculo completo. Super Admin global auditado. A última autorização global ativa é protegida contra remoção, suspensão, troca de perfil ou desligamento concorrente. Controles indevidos ficam ocultos. Acesso direto sem autorização mostra negativa sem dados. |
| 15 a 18 | Novo desafio TOTP por alteração de acesso, com revalidação AAL2 e rejeição de confirmação recente. Prova sintética de consulta e alteração de acompanhamento. Autorizações temporárias, redistribuição manual de carteira, preservação de comissões na redistribuição, dados bancários e aprovação de repasses ficam para fluxos futuros. |
| 19 e 20 | Permissões separadas por operação na versão 1. Consultar não permite criar, editar ou aprovar. O recurso só admite consulta e atualização de `tracking`. Nenhum editor, perfil personalizado ou exceção individual. |
| 21 e 22 | Somente outro Super Admin ativo pode decidir recuperação assistida. O indicador legado da #14 não concede permissão. Sem segundo titular não há autodecisão. Permanecem a recuperação por código individual e a exigência de novo TOTP. Contingência testada com identidades e fatores sintéticos distintos. |
| 23 e 24 | A próxima requisição reconsulta os vínculos. Revisão de permissões invalida a projeção exibida, sem encerrar sessões válidas. Desativação muda a geração de acesso e invalida sessões e tentativas antigas, mesmo após reativação. Incluídas regressões da #14, EP-001, RLS, concorrência e auditoria. |

### Contratos e arquivos

- [Autorização](../../../../../apps/admin/src/access.ts), [autenticação](../../../../../apps/admin/src/auth.ts) e [persistência](../../../../../apps/admin/src/store.ts). O servidor valida identidade, dispositivo, prazo, MFA e vínculo. As contas envolvidas em desligamento ou recuperação são bloqueadas em ordem estável. O estado permanece cifrado. A revogação global no provedor é solicitada após o commit quando existe token disponível.
- [API](../../../../../apps/admin/app/api/auth/route.ts), [painel](../../../../../apps/admin/app/painel/page.tsx) e [prova](../../../../../apps/admin/app/painel/prova/page.tsx). Contratos estritos de entrada e saída. A rota SSR, a operação e o banco recusam alcance indevido. O componente de prova, o painel, o controle de sessão e os estilos compartilham a identidade da #14. Erros distinguem sessão expirada, acesso negado e serviço indisponível.
- [SQL proposto](../../../../../supabase/migrations/20261231155104_role_access.sql). O papel existente `oruvi_admin_auth` não recebe acesso direto às tabelas da prova. A função de projeção usa outro papel sem login, sujeito a RLS e autorizado a atualizar apenas a coluna de acompanhamento. O contexto é determinado pela função após validar uma prova do servidor. UUID, dado de formulário ou configuração de sessão SQL não substituem a prova. Mudanças concorrentes de vínculo são ordenadas por uma linha de controle.
- [Testes SQL](../../../../../scripts/test_access.py) e [executor descartável](../../../../../scripts/test_admin.py), testes Vitest, simulador do Auth e [fluxos de navegador](../../../../../apps/admin/test/access.e2e.ts). Atualizados o contrato simulado de histórico de migrações e a inspeção da função OpenNext. [Procedimento do Admin](../../../../../apps/admin/README.md#autorização-por-perfil) com bootstrap e operações. Não houve provisionamento de usuários reais, alteração da nuvem, deploy ou uso de Docker.

## Evidências RED/GREEN

1. Na base `1e5b823`, antes do código da #15, `pnpm --filter @oruvi/admin exec vitest run test/auth.test.ts -t 'CT-002-009|CT-002-011|CT-002-012'` falhou nos três casos. O operador sem vínculo manteve a decisão (`done`), a sessão sem vínculo recebeu `panel` e a alteração com TOTP ainda não existia (`expired`). Os três passaram após integrar a autorização.
2. O teste `internal dispatch` reproduziu uma atualização mista aceita pela chamada interna mesmo com a rota já protegida. A operação passou a validar o mesmo contrato estrito antes de atingir o banco. A entrada válida segue permitida.
3. O teste `stale actions` demonstrou que a ação de recuperação podia continuar visível depois da troca de perfil, embora a operação estivesse bloqueada. A nova revisão do vínculo faz a tela descartar a projeção anterior e reabrir o painel sem revogar o dispositivo.
4. A [primeira CI](https://github.com/MKALLENBACH/oruvi/actions/runs/52997477303) passou nos fluxos da #15 e detectou uma corrida no teste de retorno após logout da #14. A navegação manual interrompeu a navegação de expiração. O teste agora aguarda o formulário e verifica a ausência do painel antes de abrir a rota novamente. A regressão preserva o teste de recarga e a segunda sessão.

## Matriz efetivamente exercitada

A página foi servida pelo Next.js. A operação percorreu a API HTTP. O banco usou PostgreSQL 17 real, papel restrito e dados sintéticos. As três superfícies foram testadas para cada perfil. A identificação comum inclui referência, rótulo, cidade e organização.

| Perfil | Campos adicionais verificados | Atualiza acompanhamento | Página | API | RLS e projeção |
|---|---|---|---|---|---|
| Super Admin | Operação, diagnóstico e finanças, inclusive em outra organização | Sim | Passou | Passou | Passou |
| Administrador | Acompanhamento no alcance | Sim | Passou | Passou | Passou |
| Comercial | Contrato, situação do pagamento e comissão própria da carteira permitida | Não | Passou | Passou | Passou |
| Financeiro | Contrato, pagamento, comissão e repasse | Não | Passou | Passou | Passou |
| Operações | Acompanhamento no alcance | Sim | Passou | Passou | Passou |
| Suporte | Diagnóstico | Não | Passou | Passou | Passou |
| Auditor | Operação, diagnóstico e finanças, sem segredos | Não | Passou | Passou | Passou |

| Cenário | Evidência em ambiente isolado |
|---|---|
| CT-002-007 | Passou. Controle positivo não vazio nas duas organizações. Leitura individual e listagem, uma cidade, várias e alcance nacional. Comercial próprio e atribuído. Escrita permitida e leitura e alteração globais auditadas. |
| CT-002-008 | Passou. Página redirecionou sem sessão. API recusou consulta e alteração. Banco sem identidade não retornou linhas protegidas. Papéis públicos sem acesso à tabela. |
| CT-002-009 | Passou. Cliente sem atribuição, comissão alheia, repasse ao Comercial, escrita por Auditor e acesso externo negados. Papéis restritos não gerem acessos nem decidem recuperação. Contingência testada com recusa, aprovação, autodecisão impedida e novo TOTP obrigatório. |
| CT-002-010 | Passou. Sem vínculo, sem alcance, inativo, vínculo suspenso, perfil desconhecido e organização externa negados. Comercial em Canoas e Suporte em Porto Alegre não ampliaram a carteira. |
| CT-002-011 | Passou. Duas sessões perderam a operação retirada e mantiveram a permitida. Remoção total negou a próxima leitura. Desativação e reativação não restauraram sessões nem tentativa pendente. Dois comandos simultâneos de remoção deixaram exatamente um Super Admin ativo. Auditoria preservada. |
| CT-002-012 | Passou. Perfil, cidade, organização, titular, atribuição, valores e operações extras recusados. Sem atualização parcial. Ação de um vínculo não usa alcance de outro. Confirmação ausente, inválida, repetida ou usada no login recusada. TOTP novo autorizou a mudança. |

## Ambiente e regressão

Windows com Node.js 24.24.0, pnpm 10.28.2, Python 3.12.16, PostgreSQL 17.12, Chrome 159, Next.js 16.5.3, Vitest 4.1.7, Playwright 1.66.1 e Supabase CLI 2.122.1 para criar o arquivo. O simulador HTTP do Auth ficou restrito ao loopback. As verificações de sessão e TOTP não utilizaram contas ou dispositivos reais.

O [Actions em 6b46d3e](https://github.com/MKALLENBACH/oruvi/actions/runs/53044401112) passou nos cinco jobs. A [suíte de testes](https://github.com/MKALLENBACH/oruvi/actions/runs/53044401112/job/164251538864) registra os contadores de linhas e a [reconstrução](https://github.com/MKALLENBACH/oruvi/actions/runs/53044401112/job/164251538795) registra as provas de banco, navegador e OpenNext. A tabela usa os resultados do executor Linux da CI. A publicação deste relatório dispara nova execução nos [checks do PR](https://github.com/MKALLENBACH/oruvi/pull/22/checks).

| Comando na raiz | Resultado verificado |
|---|---|
| `pnpm install --frozen-lockfile`, `pnpm test:workspace` | Instalação reproduzível e verificações positivas e negativas do EP-001 na CI. |
| `pnpm test:config` | 25/25, 32/32 linhas (100%). |
| `pnpm test:supabase` | 10/10 contratos offline, 287/306 linhas (93,79%). |
| `pnpm test:ci` | 6/6, 116/125 linhas (92,80%). |
| `pnpm test:admin` | 113/113 no Vitest. 708/780 linhas (90,77% na CI, 90,76% no relatório truncado do Vitest). |
| `pnpm test:supabase:rebuild` | Duas bases, controle positivo, migração inválida, RLS e divergências de coluna e UNIQUE detectadas. Recursos descartados. |
| `pnpm build:admin`, `pnpm test:admin:netlify` | SSR e API empacotadas, inclusive a página da prova. Sem marcadores de segredo nos arquivos públicos. Sem publicação. |
| `pnpm test:admin:integration` | 16/16 no Chrome, incluindo os três fluxos da #14. PostgreSQL real descartável, papéis restritos, concorrência, recuperação interrompida, duas sessões, saída após suspensão, dispositivos e retenção passaram. |
| `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `git diff --check`, `python3 scripts/check_docs.py` | Passaram. 32 épicos e 53 histórias, grafo acíclico e links locais válidos. |

Os percentuais medem linhas das suítes unitárias com o limite de 80% em cada suíte. O banco, o Chrome e o empacotamento são provas de comportamento. A regressão da #14 inclui CT-002-001 a CT-002-006 e CT-002-019 a CT-002-024 sob as mesmas restrições de isolamento.

## Histórico anterior à reaplicação e limites

- SHA-256 do SQL pendente no Git em `6b46d3e` · `a461adac518e5bce9b2a5c15095a3c5222d9b77510fdf180c09f27b5ce82bb68`. A revisão altera somente a migração ainda não aplicada da #15. As migrações anteriores e o seed permanecem intactos.
- O PostgreSQL dos testes é real. As tabelas `auth.users` e `auth.mfa_factors` são representações sintéticas mínimas, criadas apenas pelo executor descartável. Antes de aplicar em DEV, conferir colunas e permissões de leitura do proprietário das rotinas sem conceder privilégios adicionais ao runtime. A proteção cobre as mutações da aplicação. Alterações diretas no provedor, inclusive remoção de fatores, exigem verificar a contingência previamente. O banco não comprova a posse física do autenticador.
- A migração cria o esquema e o papel de projeção, acrescenta `subject_id` ao estado da #14 e amplia a função de expurgo para o histórico de acesso. Mantém o agendamento anterior. A retenção inclusiva de 180 dias foi testada com rollback. A aplicação posterior em DEV está documentada no início deste relatório.
- Antes de autorizar aplicação, revisar privilégios efetivos, capacidade de criar e transferir a função para o papel sem login, conflitos de nomes, histórico e prévia. Planejar a transição antes de disponibilizar a nova aplicação. A ausência de vínculo bloqueia acesso, inclusive de contas preexistentes. O bootstrap único é explícito e auditado. A rotação da chave de estado exige migrar também os verificadores de acesso.
- O bloqueio de alterações administrativas é global. Avaliar contenção antes de ampliar o piloto. A revogação no Auth é externa à transação. Indisponibilidade do provedor não restaura acessos locais. Falta validar o fluxo real do Auth, os desafios TOTP em dispositivo físico e as permissões do ambiente gerenciado mediante autorização.

## Roteiro de homologação independente

1. Conferir o SHA e a migração. Em ambiente isolado, reconstruir e executar os comandos acima. Confirmar que apenas o operador provisiona o primeiro Super Admin.
2. Testar os sete perfis em duas organizações e cidades diferentes. Comparar página, resposta da API e projeção SQL. Conferir a ausência de conteúdo sensível e controles proibidos.
3. Repetir a retirada de vínculo com dois navegadores, testar alteração parcial, desligamento e reativação. Conferir que o histórico permaneceu e que uma tentativa antiga não abre sessão.
4. Exercitar troca de permissões com TOTP novo, duas remoções concorrentes e a contingência com outra identidade. Verificar a trilha de antes e depois sem capturar códigos ou credenciais.
5. Em base descartável, retirar a elegibilidade da segunda identidade no simulador. Tentar remover, suspender, desativar ou rebaixar o titular. Conferir a recusa e a ausência de alteração ou auditoria de sucesso. Repetir com a segunda identidade sem TOTP verificado.
6. Tentar entrar sem vínculo e revogar um vínculo entre a senha e o TOTP. Confirmar negativa sem criação de sessão. Conferir a saída na tela de acesso negado durante uma suspensão e verificar que a sessão encerrada permanece inválida após restaurar o vínculo.
7. Registrar revisão, QA e homologação em contextos independentes. Qualquer operação em nuvem exige autorização específica.
