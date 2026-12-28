# Relatório de implementação · TS-001-002

Branch `feat/ts-001-002-environment` sobre `ca72346`. A issue #3 estava encerrada após a aprovação de QA e a integração do PR #7. A alteração de coluna no Projects ficou pendente por restrição de acesso ao navegador.

## Entrega e escopo

Pacote @oruvi/config em packages/config, testes, configuração de TypeScript e Vitest, scripts da raiz, lockfile, exemplo local e instruções no README. O consumidor fornece uma fonte única e uma política independente com hosts exatos. Nenhuma credencial é necessária. Ambientes remotos não foram provisionados.

## Verificação do desenvolvedor

Node 24.24.0, pnpm 10.28.2, TypeScript 5.9.3, Zod 4.3.6 e Vitest 4.1.7. Testes locais com dados sintéticos.

| Critério | Resultado observado |
|---|---|
| CT-001-003 | Os três destinos locais documentados passaram. Nenhuma leitura do campo privado e retorno imutável. |
| CT-001-004 | Seletores desconhecidos falharam antes de ler o endereço. |
| CT-001-012 | URL ausente ou vazia falhou mesmo com variável global configurada. Nenhuma chamada a fetch. |
| CT-001-013 | A matriz dos três ambientes aceitou somente os pares esperados. Rejeitou hosts ausentes, compartilhados e URLs indevidas. |
| CT-001-014 | A sentinela ficou fora de exceções, pilhas, saídas padrão e de erro e objeto público. |
| CT-001-015 | Ambiente ausente, nulo ou em branco foi rejeitado sem fallback. |

- `pnpm test:config` passou em 22 testes com 22/22 linhas e 32/32 ramos cobertos. Limite de linhas configurado em 80%.
- `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check` e `python3 scripts/check_docs.py` passaram. O lint da raiz cobre JavaScript. A tipagem estrita cobre o pacote TypeScript.
- `pnpm test:workspace` com NODE22_BIN passou nos cinco cenários de regressão. O exemplo local do README também passou.

## Homologação

Reproduzir os comandos do [README](../../../../../README.md) em checkout limpo. Verificar que o exemplo local funciona, remover APP_ENV de uma cópia e confirmar somente o erro de campo obrigatório. Tentar o host de produção fictício com staging e conferir a recusa. Não usar serviços reais. A autorização depende de uma política confiável fornecida pelo consumidor, sem resolução DNS. Revisão independente, QA e homologação humana pendentes.
