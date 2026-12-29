# Implementar TS-002-003 · Provar isolamento de organizações

Leia AGENTS.md, o [épico](../EP-002.md), a [história](STORY.md), os [testes](TEST-CASES.md), o [modelo](../../../../prompts/IMPLEMENTATION.md), a [arquitetura](../../../../architecture/ARCHITECTURE.md), a [ADR-001](../../../../architecture/ADR-001.md), as [regras](../../../../business-rules/README.md) e o [fluxo](../../../../standards/WORKFLOW.md).

1. Confirme aprovação humana, Ready for Development, decisões registradas e integração de TS-002-002. Se houver pendência crítica, relate-a antes de implementar.
2. Atualize a main, crie feat/ts-002-003-org-isolation e apresente plano, contratos e riscos.
3. Preparar duas organizações sintéticas A e B, uma identidade restrita por organização e registros distinguíveis. Executar as provas com os papéis reais da aplicação em PostgreSQL descartável com RLS. Usar privilégios elevados somente na preparação e limpeza. Respeite as exclusões da história.
4. Automatize CT-002-013 a CT-002-018 com dados sintéticos. Preserve os checks do EP-001. Use bases descartáveis na CI, sem segredos de nuvem. Não faça alterações remotas no banco nem deploy.
5. Execute os checks aplicáveis, incluindo python3 scripts/check_docs.py, e registre evidências, versões, limitações e roteiro de homologação no [relatório](IMPLEMENTATION-REPORT.md).
6. Abra PR em Draft com Refs #16. Acompanhe a CI. Preserve a revisão independente, o QA e a homologação humana. Não faça merge.
