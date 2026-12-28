# Relatório de implementação · TS-001-001

Implementação na branch `feat/ts-001-001-workspace`, baseada na main `7b59fa2`. Revisão independente, QA e homologação humana pendentes.

## Entrega

Raiz privada, definição de versões e engines, workspace pnpm, lockfile, plano de build do Turbo, configuração de ESLint e Prettier, instruções no README e suíte isolada em scripts/test_workspace.py. A pasta packages permanece vazia de produtos. Android continua fora do workspace JavaScript.

## Evidências do desenvolvedor

Linux, Git 2.56.1, Python 3.12.16, Node 24.24.0, pnpm 10.28.2, Turbo 2.8.3, ESLint 10.17.0 e Prettier 3.8.1. Node 22.22.0 no teste negativo.

- `pnpm install --frozen-lockfile`, `pnpm lint` e `pnpm format:check` concluíram com sucesso.
- `python3 scripts/check_docs.py` validou 32 épicos, 53 histórias, o grafo e os links internos.
- `pnpm test:workspace` com NODE22_BIN definido passou nos cinco casos abaixo.

| Caso | Observação |
|---|---|
| CT-001-001 | Instalação congelada e listagem concluídas em cópia limpa sem diff versionado. |
| CT-001-002 | Dependência ausente do lockfile gerou ERR_PNPM_OUTDATED_LOCKFILE e o arquivo permaneceu idêntico. |
| CT-001-009 | Node 22 foi recusado com ERR_PNPM_UNSUPPORTED_ENGINE. |
| CT-001-010 | pnpm e o plano JSON do Turbo encontraram @oruvi/probe exatamente uma vez em cópia temporária. |
| CT-001-011 | Validação documental aprovada e diretórios documentais preservados. |

## Limites e homologação

A clonagem HTTPS direta falhou na verificação do certificado. A suíte usou uma cópia dos arquivos do repositório em Git temporário, com cache de dependências disponível. Não houve teste em Windows ou macOS. Não há código de produto testável para cobertura unitária nesta entrega.

Na revisão, obter a branch em checkout limpo e seguir a seção Workspace do [README](../../../../../README.md). Confirmar cinco resultados OK, executar `git status --short` e verificar que nenhum pacote sintético ficou no checkout. Conferir as versões e registrar o resultado independente em [REVIEW.md](REVIEW.md).
