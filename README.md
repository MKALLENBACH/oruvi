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
