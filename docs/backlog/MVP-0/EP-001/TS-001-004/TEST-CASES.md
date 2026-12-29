# Testes · TS-001-004

| ID | Estado inicial | Ação | Resultado esperado |
|---|---|---|---|
| CT-001-007 | branch de teste com documentação e configuração válidas | executar verificações do pull request | as verificações passam e listam os comandos executados |
| CT-001-008 | link interno inválido em uma cópia de teste | executar a mesma validação | o processo falha e informa o arquivo afetado |
| CT-001-020 | Fixture TypeScript com tipo incompatível | Executar typecheck | Saída não zero identifica arquivo e erro |
| CT-001-021 | Fixture com asserção falsa e variante com cobertura abaixo de 80% | Rodar testes em cada variante e em controle com 80% exatos | Falha nas duas variantes e passa no limite com testes verdes |
| CT-001-022 | Manifesto de cópia isolada divergente do lockfile | Instalar como na CI | Falha antes dos checks dependentes e lockfile intacto |
| CT-001-023 | Cópias com infração de lint e de formatação separadas | Executar ESLint e Prettier em modo de verificação | Cada verificador detecta sua infração e não modifica arquivos |
| CT-001-024 | PR com dados sintéticos sem secrets configurados | Inspecionar permissões e executar workflow | Checks válidos passam com leitura de conteúdo sem acesso a segredos de produção, escrita ou deploy |
| CT-001-026 | Duas bases descartáveis na CI sem segredos | Comparar estrutura e carga com a referência e induzir divergência em uma cópia | Paridade passa, divergência falha e recursos são removidos nos dois caminhos |

## Verificações complementares dos critérios aprovados

| CT | Prova | Resultado esperado |
|---|---|---|
| CT-001-007 | Abrir PR, atualizar a branch e verificar o push de integração na main | Há uma execução por evento com identificação do commit. Registrar a primeira execução da main após o merge, antes de encerrar a história. |
| CT-001-007 | Enviar nova atualização durante o processamento do mesmo PR | A execução anterior é cancelada. Os demais PRs e execuções da main permanecem independentes. |
| CT-001-022 | Comparar instalação válida e lockfile divergente | A instalação válida libera os jobs paralelos. A divergência interrompe a cadeia antes desses jobs e mantém o lockfile intacto. |
| CT-001-023 | Induzir falha de estilo em cópia temporária após instalação válida | O verificador falha sem editar arquivos. Os jobs independentes continuam e o resultado geral permanece reprovado. |
| CT-001-024 | Conferir resumo, permissões e artefatos em sucesso e falha | Resultados, comandos, duração e cobertura aplicável ficam visíveis. Evidências sanitizadas com retenção de 30 dias. Sem escrita no repositório, comentários ou segredos. |
| CT-001-026 | Comparar bases corretas e repetir com alteração deliberada de uma cópia | Confirmar sucesso no controle e rejeição específica da divergência. Verificar remoção dos recursos criados pelo teste nos dois caminhos, inclusive após erro. |

Registrar separadamente testes locais, evidências reais de PR e confirmação posterior na main. Usar referências de execução e SHA. Manter pendente qualquer verificação ainda não observada.

Execução pendente. Registrar versão, comando, resultado real e evidência em REVIEW.md.
