# Implementar TS-002-002 · Restringir acesso por perfil

Leia AGENTS.md, o [épico](../EP-002.md), a [história](STORY.md), os [testes](TEST-CASES.md), o [modelo](../../../../prompts/IMPLEMENTATION.md), a [arquitetura](../../../../architecture/ARCHITECTURE.md), a [ADR-001](../../../../architecture/ADR-001.md), as [regras](../../../../business-rules/README.md) e o [fluxo](../../../../standards/WORKFLOW.md).

1. Confirme aprovação humana, Ready for Development, decisões registradas e integração de US-002-001. Se houver pendência crítica, relate-a antes de implementar.
2. Atualize a main, crie feat/ts-002-002-role-access e apresente plano, contratos e riscos.
3. Obter identidade da sessão validada e permissões de um vínculo confiável no servidor. Aplicar a matriz de acesso na rota, na operação de servidor e nas políticas RLS da tabela de prova. Negar por padrão e usar apenas registros sintéticos com vínculo de organização. Respeite as exclusões da história.
4. Automatize CT-002-007 a CT-002-012 com dados sintéticos. Preserve os checks do EP-001. Use bases descartáveis na CI, sem segredos de nuvem. Não faça alterações remotas no banco nem deploy.
5. Execute os checks aplicáveis, incluindo python3 scripts/check_docs.py, e registre evidências, versões, limitações e roteiro de homologação no [relatório](IMPLEMENTATION-REPORT.md).
6. Abra PR em Draft com Refs #15. Acompanhe a CI. Preserve a revisão independente, o QA e a homologação humana. Não faça merge.
