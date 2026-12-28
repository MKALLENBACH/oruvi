# Executar TS-001-001 · Criar workspace e convenções

Leia AGENTS.md, o [épico](../EP-001.md), a [história](STORY.md), os [testes](TEST-CASES.md) e o [modelo compartilhado](../../../../prompts/IMPLEMENTATION.md). Confirme a prontidão e as dependências (—).

Objetivo · Inicializar pnpm e Turborepo na raiz sem criar produtos fictícios.

Criar os manifestos do workspace e configuração Turbo. Validar descoberta de pacotes. Definir versão compatível de Node e pnpm, registrar pré-requisitos e comandos no README. Impedir publicação acidental da raiz.

Exclua do escopo os seguintes itens. Aplicativos, banco remoto e pipeline.

## Execução

1. Consulte [arquitetura](../../../../architecture/ARCHITECTURE.md), [regras](../../../../business-rules/README.md) e [fluxo](../../../../standards/WORKFLOW.md). Verifique a aprovação, as dependências integradas e o estado Ready for Development antes de iniciar. Se faltar algo, descreva o bloqueio.
2. Apresente o plano, arquivos afetados e riscos. Trabalhe em `feat/ts-001-001-workspace` a partir da main atualizada. Preserve alterações alheias.
3. Implemente somente esta história e os contratos a seguir.

- Fixar Node.js 24 LTS e versões exatas de pnpm e Turbo. Declarar a raiz privada, engines e packageManager. Rejeitar Node incompatível na instalação.
- Configurar pnpm-workspace.yaml para apps/* e packages/*, turbo.json e lockfile único. Preservar docs e supabase. Manter Android no Gradle.
- Configurar ESLint e Prettier com comandos de verificação sem escrita. Documentar versões e instalação com pnpm install --frozen-lockfile. Validar a descoberta com pacote temporário fora do checkout principal.

4. Automatize e execute CT-001-001, CT-001-002, CT-001-009, CT-001-010, CT-001-011 em isolamento. Use dados sintéticos. Rode `python3 scripts/check_docs.py` e os checks aplicáveis.
5. Preencha [relatório](IMPLEMENTATION-REPORT.md) com versões, comandos, resultados por CT, limitações e roteiro de homologação. Identifique testes não executados.
6. Prepare PR com Conventional Commits em inglês. Deixe revisão, QA e homologação para contextos independentes. Não aprove o próprio trabalho nem faça merge.
