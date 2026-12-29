# Implementar US-002-001 · Autenticar administrador

Leia AGENTS.md, o [épico](../EP-002.md), a [história](STORY.md), os [testes](TEST-CASES.md), o [modelo](../../../../prompts/IMPLEMENTATION.md), a [arquitetura](../../../../architecture/ARCHITECTURE.md), a [ADR-001](../../../../architecture/ADR-001.md), as [regras](../../../../business-rules/README.md) e o [fluxo](../../../../standards/WORKFLOW.md).

1. Confirme aprovação humana, Ready for Development, decisões registradas e integração de TS-001-003. Se houver pendência crítica, relate-a antes de implementar.
2. Confirme que a main contém os contratos aprovados da #14. Atualize a main, crie feat/us-002-001-admin-login e apresente plano, contratos e riscos.
3. Usar Supabase Auth em apps/admin com conta de teste previamente provisionada. Proteger a página inicial no servidor e impedir que a navegação revele conteúdo privado antes da validação. A primeira entrega usa uma página mínima sem dados de negócio. Respeite as decisões de interface, MFA, revogação de sessões e auditoria. Cubra as variações de TEST-CASES.md. Inclua inscrição obrigatória por QR Code, confirmação TOTP, 10 códigos de uso único, recuperação assistida, progressão e reinício de bloqueios e expurgo automático em 180 dias. Não colete credenciais pelo Pages. O piloto no Netlify Free fica para outra entrega. Compare as telas com os PNGs aprovados e registre se as referências estiverem indisponíveis. Respeite as exclusões da história.
4. Automatize CT-002-001 a CT-002-006 e CT-002-019 a CT-002-024 com dados sintéticos. Preserve os checks do EP-001. Use bases descartáveis na CI, sem segredos de nuvem. Não faça alterações remotas no banco nem deploy.
5. Execute os checks aplicáveis, incluindo python3 scripts/check_docs.py, e registre evidências, versões, limitações e roteiro de homologação no [relatório](IMPLEMENTATION-REPORT.md).
6. Abra PR em Draft com Refs #14. Acompanhe a CI. Preserve a revisão independente, o QA e a homologação humana. Não faça merge.
