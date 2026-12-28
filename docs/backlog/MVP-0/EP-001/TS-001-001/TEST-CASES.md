# Testes · TS-001-001

| ID | Estado inicial | Ação | Resultado esperado |
|---|---|---|---|
| CT-001-001 | clone novo com versões documentadas | instalar com lockfile congelado e consultar o workspace | a instalação conclui e o Git não mostra alteração em arquivos versionados |
| CT-001-002 | manifesto alterado com dependência ausente do lockfile | repetir instalação congelada | a instalação falha sem reescrever o lockfile |
| CT-001-009 | Clone isolado com Node 22 | Executar a instalação documentada | Falha com indicação de Node 24 antes das tarefas de build |
| CT-001-010 | Cópia com pacote privado sintético em packages | Listar projetos via pnpm e plano de execução do Turbo | Ambos reconhecem o pacote uma vez e a fixture não entra no commit |
| CT-001-011 | Inventário dos documentos antes da instalação | Comparar arquivos após instalar e rodar check_docs.py | Nenhum documento removido ou modificado pela instalação e links válidos |

Execução pendente. Registrar versão, comando, resultado real e evidência em REVIEW.md.
