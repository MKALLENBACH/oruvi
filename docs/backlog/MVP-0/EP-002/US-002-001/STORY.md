# US-002-001 · Autenticar administrador

[EP-002](../EP-002.md) · MVP 0 · ORUVI Core · User Story · [#14](https://github.com/MKALLENBACH/oruvi/issues/14)

Refinement · Proposta de prioridade alta e 5 SP · Dependência TS-001-003 (#5)

## Objetivo

Como administrador da ORUVI, quero entrar e sair do painel para operar com uma sessão individual.

## Requisitos propostos

- RN-002-001 · Usar Supabase Auth em apps/admin com conta de teste previamente provisionada. Proteger a página inicial no servidor e impedir que a navegação revele conteúdo privado antes da validação. A primeira entrega usa uma página mínima sem dados de negócio.
- RNF-002-001 · Apresentar campos rotulados, foco visível, retorno de erro acessível e estado de envio sem submissão duplicada. Nunca registrar credenciais, cookies ou tokens.

## Decisões aprovadas de autenticação

- Endereço definitivo previsto em `admin.oruvi.com.br`, ainda sem domínio. Usar GitHub Pages para a prévia estática. Avaliar hospedagem gratuita com servidor e subdomínio do provedor para o piloto autenticado.
- Acesso por e-mail e senha com segundo fator obrigatório por aplicativo autenticador (TOTP). Criar os administradores manualmente no Supabase. Convites pelo painel ficam para evolução futura. Nenhum cadastro público.
- Sessão de até 12 horas, com bloqueio após 30 minutos de inatividade e nova autenticação. Permitir até dois dispositivos simultâneos.
- Após cinco tentativas incorretas, aplicar bloqueios progressivos de 1, 5, 15 e 60 minutos, com limitação adicional de requisições.
- Auditar sucessos, falhas, saídas e bloqueios com IP, dispositivo e navegador. Minimizar os dados, restringir a consulta e reter os eventos por 180 dias, com validação de privacidade antes da coleta real.
- Recuperação por link de e-mail com MFA em história separada. Não dispensar o segundo fator na recuperação.

## Experiência e segurança aprovadas

**Login aprovado em 29/12/2026** · Referências visuais `ORUVI-Admin.png` e `ORUVI-Admin-Celular.png`. No desktop, conservar a foto à esquerda com a frase “Mídia que acompanha a cidade em movimento.” e o formulário à direita. No celular, ocultar a foto e manter a marca, o seletor de tema e o formulário em uma coluna. Usar fundo grafite e botão “Entrar” em verde-lima `#BDFF25` no tema escuro. Dados de exemplo e controle de reinício são exclusivos da demonstração. A aprovação visual não substitui QA funcional.

- Identificar o painel como ORUVI Admin. Usar a identidade ORUVI com Linear e Vercel como referências de usabilidade. Em telas amplas, exibir foto realista do tablet no carro à esquerda e formulário à direita. Priorizar o formulário no celular. Validar desktop, tablet e celular nos temas claro, escuro e automático pelo sistema.
- Após autenticação completa no terceiro dispositivo, permitir escolher qual sessão encerrar. Até a escolha, negar acesso ao painel. Cancelar preserva as sessões anteriores. Na saída, oferecer encerrar a sessão atual ou todas.
- Para perda do autenticador, prever códigos de recuperação de uso único e alternativa administrativa com verificação de identidade. Distinguir esse processo da recuperação de senha por e-mail.

## Proposta técnica para validação

Usar [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) somente para uma prévia estática com dados fictícios, sem campos que recebam credenciais reais, coleta ou conexão com Supabase. Validar a autenticação em ambiente com servidor, inicialmente em localhost com o DEV autorizado. Não publicar o painel nesta história.

Os [controles nativos de sessão](https://supabase.com/docs/guides/auth/sessions) não cobrem os limites acordados no plano Free. Validar os limites no servidor em cada operação protegida. Renovação automática de token não deve contar como atividade humana. Impedir acesso administrativo antes da verificação do segundo fator. Preservar as verificações de perfil e organização das histórias seguintes.

## Decisões pendentes

Escolher o provedor, detalhar a primeira inscrição TOTP e a recuperação assistida, definir progressão e reinício dos bloqueios e revisar a estimativa. Validar a política de privacidade.

## Critérios propostos

```gherkin
Funcionalidade: Autenticar administrador

  Cenário: CT-002-001 · Entrada válida
    Dado uma conta administrativa sintética ativa
    Quando validar e-mail, senha e TOTP
    Então abrir o painel mínimo e identificar a sessão no servidor

  Cenário: CT-002-002 · Falha de entrada
    Dado uma conta desconhecida e outra com credencial incorreta
    Quando tentar entrar em cada caso
    Então exibir mensagem genérica equivalente e manter a sessão ausente

  Cenário: CT-002-003 · Rota privada
    Dado um navegador sem sessão
    Quando abrir diretamente uma rota privada
    Então encaminhar à entrada sem conteúdo administrativo na resposta

  Cenário: CT-002-004 · Encerramento
    Dado uma sessão ativa
    Quando sair, voltar no navegador e recarregar a rota
    Então exigir nova autenticação sem reapresentar dados privados

  Cenário: CT-002-005 · Sessão expirada
    Dado uma sessão sem renovação válida
    Quando solicitar a página protegida
    Então interromper o acesso e oferecer nova entrada

  Cenário: CT-002-006 · Serviço indisponível
    Dado o serviço de autenticação indisponível
    Quando enviar a solicitação de entrada
    Então informar falha temporária, permitir nova tentativa e manter o painel fechado

  Cenário: CT-002-019 · Segundo fator
    Dado uma senha válida
    Quando omitir o TOTP ou apresentar código incorreto ou expirado
    Então negar acesso ao painel e às operações protegidas

  Cenário: CT-002-020 · Duração máxima
    Dado uma sessão continuamente ativa
    Quando atingir 12 horas desde a autenticação
    Então exigir nova autenticação mesmo com token renovado

  Cenário: CT-002-021 · Inatividade
    Dado uma sessão com renovação automática sem interação
    Quando atingir 30 minutos sem atividade humana
    Então bloquear a interface e negar novos acessos protegidos até nova autenticação

  Cenário: CT-002-022 · Dispositivos
    Dado dois dispositivos com acesso ativo
    Quando concluir a tentativa de acesso em um terceiro
    Então após autenticação completa, exigir a escolha da sessão a encerrar antes de liberar o novo dispositivo, mantendo no máximo dois ativos

  Cenário: CT-002-023 · Bloqueio progressivo
    Dado uma conta sintética sem falhas anteriores
    Quando atingir cinco falhas e repetir os ciclos definidos
    Então aplicar a progressão de 1, 5, 15 e 60 minutos sem expor se a conta existe

  Cenário: CT-002-024 · Auditoria
    Dado um conjunto de eventos de teste
    Quando simular sucesso, falha, saída e bloqueio
    Então registrar eventos com IP, dispositivo e navegador sintéticos sem expor segredos e restringir a consulta
```

## Tarefas

- [ ] Aprovar as decisões, registrar os contratos e conferir a dependência.
- [ ] Implementar entrada, proteção da rota, estados de erro e saída no painel mínimo.
- [ ] Automatizar os cenários e anexar evidências sanitizadas para revisão e QA.

Fora do escopo · Cadastro público, recuperação de senha, gestão de usuários e telas operacionais.

[Testes](TEST-CASES.md) · [Prompt](PROMPT.md) · [Relatório](IMPLEMENTATION-REPORT.md) · [Revisão](REVIEW.md)
