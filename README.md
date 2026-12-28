# ORUVI
ORUVI — Digital Advertising & Mobility Platform

A ORUVI exibe campanhas em tablets voltados aos passageiros. O MVP 0 verifica a reprodução, a presença no banco traseiro e a conciliação de inserções mesmo quando a conexão cai.

**Estado atual** · Workspace, configuração de ambientes e rotina de Supabase local descartável. Ainda não há aplicação de produto ou infraestrutura remota provisionada.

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

O manifesto privado fixa as versões das ferramentas, incluindo Turbo 2.8.3. Mantenha somente o lockfile da raiz. Use nomes em inglês e pacotes privados sob `apps/*` e `packages/*`. O Android permanece no Gradle. A raiz ainda não possui aplicações executáveis. O Turbo descobre os pacotes à medida que ganham manifestos. Use `pnpm exec turbo run build --dry=json` para inspecionar o plano.

O ESLint verifica JavaScript. O Prettier verifica a formatação sem escrita e ignora o lockfile gerado, a documentação e os diretórios indicados em `.prettierignore`. Para documentos, use o validador Python.

### Reproduzir os cinco cenários

Para o teste negativo, mantenha Node 24 ativo e indique o executável real do Node 22 instalado separadamente, com nome `node` em seu diretório. Exemplo para shell POSIX com nvm e ambas as versões instaladas.

```sh
NODE22_BIN="$(nvm which 22)" pnpm test:workspace
```

O teste copia os caminhos registrados no Git para um diretório temporário. Inclua novos arquivos no índice antes de testar. A instalação congelada, as falhas induzidas e o pacote sintético são exercitados nessa cópia. Nenhum pacote de exemplo é publicado ou mantido no projeto.

## Configuração de ambiente · TS-001-002

O pacote privado `@oruvi/config` expõe TypeScript para consumidores do workspace. Passe a `loadPublicConfig` um único objeto de configuração por execução. Não mescle arquivos nem derive a política de autorização da URL recebida. O pacote não lê arquivos ou variáveis globais, não cria clientes e não abre conexões.

| APP_ENV | SUPABASE_URL | Política |
|---|---|---|
| local | http://127.0.0.1:54321 | HTTP ou HTTPS em localhost, 127.0.0.1 ou [::1], com porta opcional |
| staging | https://stage.example.invalid | HTTPS no host autorizado de homologação, porta padrão |
| production | https://prod.example.invalid | HTTPS no host autorizado de produção, porta padrão |

Os endereços remotos são fictícios. A implantação deve fornecer os nomes de hosts confiáveis separadamente, sem protocolo ou caminho. A ausência de autorização bloqueia o ambiente remoto. Não compartilhe o mesmo host entre homologação e produção. Não são aceitos credenciais embutidas, parâmetros, fragmentos ou caminhos além da raiz.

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

const policy = { staging: "stage.example.invalid", production: "prod.example.invalid" };
const source = { APP_ENV: "staging", SUPABASE_URL: "https://stage.example.invalid" };
const config = loadPublicConfig(source, policy);
```

O resultado imutável contém apenas APP_ENV e SUPABASE_URL normalizada. Mantenha credenciais privadas no servidor, fora do objeto público e do Git. Erros de validação informam o campo e a categoria `required`, `invalid` ou `unauthorized`. Evite registrar a entrada original. O teste mede as linhas de todos os fontes TypeScript em src, inclusive os não importados, exceto declarações de tipo. O limite mínimo é 80%.

## Supabase local descartável · TS-001-003

Use os pré-requisitos do workspace e `pnpm install --frozen-lockfile` na raiz. O lockfile instala a Supabase CLI 2.122.1. Use Docker Desktop com containers Linux ou Docker Engine local, com o cliente `docker` no PATH e acesso ao socket padrão (`/var/run/docker.sock` ou pipe `docker_engine` no Windows). O primeiro início baixa imagens. Reserve as portas padrão do Supabase, incluindo 54321 e 54322. Use uma máquina de desenvolvimento isolada, sem expor portas à rede.

Use um terminal limpo. Configure explicitamente os três valores abaixo. Em shell POSIX, use `export NOME=valor` para cada variável. Exemplo em PowerShell:

```powershell
$env:APP_ENV = "local"
$env:SUPABASE_URL = "http://127.0.0.1:54321"
$env:ORUVI_DISPOSABLE_PROJECT = "oruvi-disposable"
docker info
pnpm supabase:start
pnpm supabase:status
```

**A reconstrução apaga os dados locais de oruvi-disposable.** Reserve esse projeto exclusivamente para testes. Não execute em paralelo, nem reutilize o nome para uma base persistente. O script aceita apenas os valores acima, sem argumentos extras, variáveis PG*, DOCKER_*, DATABASE_URL, DB_URL ou outras SUPABASE_*. Copia a configuração, migrações e seed para um diretório temporário sem arquivos de vínculo ou .env. Antes de cada `db reset --local`, confere nome, rótulo de projeto, execução e porta publicada do container. A API não expõe o esquema oruvi_test. A tabela sintética usa RLS sem políticas para os clientes.

```sh
pnpm test:supabase
pnpm supabase:reset
pnpm test:supabase:integration
pnpm supabase:stop
```

O teste unitário independe do Docker. A integração requer a instância iniciada. Compara dois resets limpos por dump do esquema e por duas linhas ordenadas com UUIDs e valores fixos. Entre eles, insere SQL inválido apenas na cópia temporária, exige o nome da migração na falha e verifica que a tabela continua vazia. Em caso de interrupção, repita o reset antes de usar a base. O encerramento normal preserva o volume local.

Para diagnosticar, verifique `docker version`, `docker info`, `pnpm exec supabase --version`, `pnpm supabase:status` e `docker ps --filter name=supabase_db_oruvi-disposable --format "{{.Names}} {{.Status}} {{.Ports}}"`. Se faltar o daemon, inicie o Docker e aguarde a disponibilidade. Em caso de conflito, confira portas, identidade e estado do projeto antes de tentar novamente. Use apenas saídas sanitizadas nas evidências. A CLI direta pode mostrar chaves e URLs com credenciais.
