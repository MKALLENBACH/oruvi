# ORUVI
ORUVI — Digital Advertising & Mobility Platform

A ORUVI exibe campanhas em tablets voltados aos passageiros. O MVP 0 verifica a reprodução, a presença no banco traseiro e a conciliação de inserções mesmo quando a conexão cai.

**Estado atual** · Planejamento e documentação. Ainda não há aplicação executável, infraestrutura provisionada ou testes de produto concluídos.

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
