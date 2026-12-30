# Relatório de implementação · US-002-001

[Issue #14](https://github.com/MKALLENBACH/oruvi/issues/14) · [PR #19 em Draft](https://github.com/MKALLENBACH/oruvi/pull/19) · EP-002 · MVP 0 · 13 SP

**Aguardando revisão independente, QA e homologação humana.** O código de aplicação testado está em [19d2654](https://github.com/MKALLENBACH/oruvi/commit/19d26547f84872b8703b4d7d4e6f336c6b713cf1). A aplicação da migração em DEV requer autorização separada.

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
