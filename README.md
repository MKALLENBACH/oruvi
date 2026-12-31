# ORUVI
ORUVI — Digital Advertising & Mobility Platform

A ORUVI exibe campanhas em tablets voltados aos passageiros. O MVP 0 verifica a reprodução, a presença no banco traseiro e a conciliação de inserções mesmo quando a conexão cai.

**Estado atual** · Workspace e Supabase Cloud DEV conforme a [ADR-001](docs/architecture/ADR-001.md). A migração do Admin foi aplicada em DEV. O responsável antecipou a [homologação privada na Netlify](apps/admin/README.md#homologação-privada-na-netlify) mantendo o mesmo DEV. O deploy e a validação real de Auth e TOTP continuam pendentes.

## Comece aqui

1. Consulte o [mapa dos 32 épicos](docs/backlog/README.md) e a [arquitetura](docs/architecture/ARCHITECTURE.md).
2. Confira as [regras de negócio](docs/business-rules/README.md) e o [fluxo de trabalho](docs/standards/WORKFLOW.md).
3. Revise a [primeira história técnica](docs/backlog/MVP-0/EP-001/TS-001-001/STORY.md) e seus [testes](docs/backlog/MVP-0/EP-001/TS-001-001/TEST-CASES.md).
4. Após a revisão de prontidão, use o [prompt de implementação](docs/backlog/MVP-0/EP-001/TS-001-001/PROMPT.md).

O [quadro de planejamento](docs/backlog/BOARD.csv) lista histórias, dependências, status inicial e caminho no repositório. O CSV é uma fotografia inicial para montar o GitHub Projects. Ele não sincroniza o quadro.

## Validação documental

Na raiz, execute `python3 scripts/check_docs.py` com Python 3.10 ou superior. A verificação cobre IDs, dependências, cobertura documental e links relativos. Não substitui testes de software.

## Repositório público

Use exemplos sintéticos. Mantenha fora do Git dados pessoais, relatórios internos, arquivos de clientes, credenciais, certificados e configurações reais dos ambientes.

## Workspace · TS-001-001

Use Git, Python 3.10+, Node.js 24.x (referência em `.nvmrc`) e pnpm 10.28.2. Com o Node 24 ativo, instale o pnpm com `npm install --global pnpm@10.28.2` se necessário. O primeiro download exige acesso ao registro npm. Execute da raiz.

```sh
node --version
pnpm --version
pnpm install --frozen-lockfile
pnpm list -r --depth -1
pnpm lint
pnpm format:check
python3 scripts/check_docs.py
```

O manifesto privado fixa as versões das ferramentas, incluindo Turbo 2.8.3. Mantenha somente o lockfile da raiz. Use nomes em inglês e pacotes privados sob `apps/*` e `packages/*`. O Android permanece no Gradle. O Turbo descobre os pacotes à medida que ganham manifestos. Use `pnpm exec turbo run build --dry=json` para inspecionar o plano.

O ESLint verifica JavaScript. O Prettier verifica a formatação sem escrita e ignora o lockfile gerado, a documentação e os diretórios indicados em `.prettierignore`. Para documentos, use o validador Python.

### Reproduzir os cinco cenários

Para o teste negativo, mantenha Node 24 ativo e indique o executável real do Node 22 instalado separadamente, com nome `node` em seu diretório. Exemplo para shell POSIX com nvm e ambas as versões instaladas.

```sh
NODE22_BIN="$(nvm which 22)" pnpm test:workspace
```

O teste copia os caminhos registrados no Git para um diretório temporário. Inclua novos arquivos no índice antes de testar. A instalação congelada, as falhas induzidas e o pacote sintético são exercitados nessa cópia. Nenhum pacote de exemplo é publicado ou mantido no projeto.

## Configuração de ambiente · TS-001-002 e TS-001-003

O pacote privado `@oruvi/config` expõe TypeScript para consumidores do workspace. Passe a `loadPublicConfig` um único objeto de configuração por execução. Não mescle arquivos nem derive a política de autorização da URL recebida. O pacote não lê arquivos ou variáveis globais, não cria clientes e não abre conexões.

| APP_ENV | SUPABASE_URL | Política |
|---|---|---|
| local | http://127.0.0.1:54321 | HTTP ou HTTPS em localhost, 127.0.0.1 ou [::1], com porta opcional |
| development | https://abcdefghijklmnopqrst.supabase.co | HTTPS no host DEV e SUPABASE_PROJECT_REF igual à referência autorizada |
| staging | https://stage.example.invalid | HTTPS no host autorizado de homologação, porta padrão |
| production | https://prod.example.invalid | HTTPS no host autorizado de produção, porta padrão |

Os endereços remotos são fictícios. Forneça os hosts confiáveis separadamente, sem protocolo ou caminho. O contrato exige APP_ENV e SUPABASE_URL explícitos e rejeita credenciais embutidas, parâmetros, fragmentos e caminhos além da raiz. Os hosts remotos autorizados devem ser distintos, inclusive quando varia apenas a caixa. Para DEV, confira também a referência independente no painel. Ela deve ter 20 letras minúsculas ou dígitos e coincidir com o subdomínio do host Supabase.

Para testar o exemplo local após a instalação, use Node 24 na raiz.

```sh
node --env-file=.env.example --input-type=module -e '
  import { loadPublicConfig } from "./packages/config/src/index.ts";
  loadPublicConfig(process.env);
'
pnpm typecheck
pnpm test:config
```

O Node dá precedência às variáveis já exportadas. Execute o exemplo em um shell sem APP_ENV e SUPABASE_URL preexistentes. Para testar homologação com uma fonte sintética em um consumidor TypeScript, use o contrato abaixo.

```ts
import { loadPublicConfig } from "@oruvi/config";

const policy = {
  development: "abcdefghijklmnopqrst.supabase.co",
  developmentRef: "abcdefghijklmnopqrst",
  staging: "stage.example.invalid",
  production: "prod.example.invalid",
};
const source = { APP_ENV: "staging", SUPABASE_URL: "https://stage.example.invalid" };
const config = loadPublicConfig(source, policy);
```

O resultado imutável contém apenas APP_ENV e SUPABASE_URL normalizada. Mantenha credenciais privadas no servidor, fora do objeto público e do Git. Erros de validação informam o campo e a categoria `required`, `invalid` ou `unauthorized`. Evite registrar a entrada original. O teste mede as linhas de todos os fontes TypeScript em src, inclusive os não importados, exceto declarações de tipo. O limite mínimo é 80%.

## Supabase Cloud DEV · TS-001-003

O desenvolvimento diário usa Supabase Cloud DEV. Docker local é opcional. Com a instalação congelada, execute `pnpm test:config` e `pnpm test:supabase` para testar os contratos offline. A [operação de DEV](supabase/README.md) explica a política de destino, o MCP de leitura, a prévia, a autorização humana e a recuperação em caso de indisponibilidade.

Com a política e o OAuth configurados, use `pnpm supabase:diagnose` e `pnpm supabase:preview`. Após a aplicação revisada da migração e da carga, use `pnpm test:supabase:dev`. Reserve `pnpm test:supabase:rebuild` para um executor com PostgreSQL 17 descartável.

## Verificações de PR · TS-001-004

O [workflow](.github/workflows/pr-checks.yml) roda na abertura, reabertura e atualização de PRs, inclusive Draft, e em cada push na main. Uma atualização cancela somente a execução anterior do mesmo PR. Confira o evento, o SHA da branch e o SHA testado no resumo de cada job. Em PR, o checkout inclui a integração proposta com a base.

Para reproduzir, use um checkout limpo, as versões de Node e pnpm da raiz e Python 3.12. Configure `NODE22_BIN` conforme a TS-001-001. Não carregue arquivos de ambiente, configurações de nuvem ou credenciais. A primeira instalação congelada libera quatro jobs independentes. Execute os grupos abaixo a partir da raiz. Cada grupo repete a instalação no próprio executor.

```sh
node scripts/ci.mjs install
node scripts/ci.mjs docs
node scripts/ci.mjs quality
node scripts/ci.mjs tests
# Somente em executor descartável preparado conforme supabase/README.md
node scripts/ci.mjs rebuild
```

| Grupo | Comandos depois de `pnpm install --frozen-lockfile` |
|---|---|
| docs | `python3 scripts/check_docs.py` |
| quality | `pnpm lint`, `pnpm format:check`, `pnpm typecheck` |
| tests | `pnpm test:workspace`, `pnpm test:config`, `pnpm test:supabase`, `pnpm test:ci`, `pnpm test:admin` |
| rebuild | `pnpm test:supabase:rebuild`, `pnpm build:admin`, `pnpm test:admin:integration` com [PostgreSQL 17 e psycopg](supabase/README.md) e [Chrome](apps/admin/README.md), `pnpm test:admin:netlify` em Linux sem deploy |

O teste do workspace induz erros em cópia temporária dos caminhos do índice. Inclua arquivos novos no índice antes da execução. O teste de reconstrução usa clusters próprios em loopback, compara a estrutura e a carga ordenada, repete com uma coluna extra na segunda base e verifica a limpeza em ambos os casos. Docker e acesso aos projetos Supabase são dispensáveis.

A cobertura mínima é 80% das linhas de **cada** suíte unitária. O Vitest inclui `packages/config/src/**/*.ts` exceto declarações e, na suíte do Admin, os arquivos TypeScript de `apps/admin/src` e `apps/admin/app`, incluindo TSX. O c8 inclui os módulos `scripts/supabase*.mjs` e `scripts/ci*.mjs` em suítes separadas. Arquivos sem importações contam. Testes, código gerado e configurações sem lógica ficam fora da métrica. As provas de instalação, documentação e integração são verificações de comportamento, sem percentual próprio. Falhas, ausência de métricas obrigatórias ou resultado abaixo do limite reprovam o job.

O resumo mostra comandos, resultados, duração e cobertura aplicável. Os artefatos `checks-*` retêm apenas essas métricas e a identificação da execução por 30 dias, inclusive em falhas com evidência disponível. Uma falha de instalação inicial impede os quatro jobs. Falhas posteriores preservam os resultados independentes. O fluxo usa apenas leitura de conteúdo e não altera as condições de merge.
