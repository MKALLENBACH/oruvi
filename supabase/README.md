# Operação do Supabase Cloud DEV

A [ADR-001](../docs/architecture/ADR-001.md) reserva o projeto de desenvolvimento para dados sintéticos. Use a raiz do repositório e `pnpm install --frozen-lockfile`. Para trabalho offline, bastam `pnpm test:config` e `pnpm test:supabase`. O segundo exercita o contrato de chamadas ao MCP com um transporte em memória. Os comandos de leitura DEV exigem rede e autenticação. Docker é dispensável.

## Destino e autorização de leitura

1. O responsável confere no painel da organização o projeto DEV aprovado, a região São Paulo, o plano e a referência. Em caso de divergência ou custo, pare e consulte o responsável. O nome exibido no painel pode diferir do apelido na ADR. Use o host e a referência confirmados.
2. Guarde a política confiável em um JSON UTF-8 fora do repositório. Receba-a do responsável pelo ambiente, independentemente da fonte da aplicação. Não gere a política a partir de SUPABASE_URL. Inclua os hosts de staging e production quando definidos. Todos os valores deste exemplo são fictícios.

```json
{
  "development": "abcdefghijklmnopqrst.supabase.co",
  "developmentRef": "abcdefghijklmnopqrst",
  "staging": "stage.example.invalid",
  "production": "prod.example.invalid"
}
```

3. Em um terminal limpo, forneça uma única fonte de configuração. Use os valores de DEV autorizados no lugar destes exemplos PowerShell. Não carregue arquivos de outros ambientes. Remova variáveis PG*, DB_*, DATABASE_URL e outras SUPABASE_* da sessão. A rotina recusa argumentos extras, reset, execução em CI e ambientes diferentes de development.

```powershell
$env:ORUVI_DEV_POLICY = Join-Path $HOME ".oruvi/dev-policy.json"
$env:APP_ENV = "development"
$env:SUPABASE_URL = "https://abcdefghijklmnopqrst.supabase.co"
$env:SUPABASE_PROJECT_REF = "abcdefghijklmnopqrst"
```

4. Use o Codex CLI no PATH com o MCP oficial `supabase-oruvi-dev`. Confira o registro existente em `codex mcp list`. Se estiver ausente, execute o comando abaixo depois de substituir a referência pelo valor confirmado. Autorize o OAuth no navegador. Para renovar o acesso, use `codex mcp login supabase-oruvi-dev`. Mantenha os dados de autenticação no gerenciador do cliente.

```sh
codex mcp add supabase-oruvi-dev --url "https://mcp.supabase.com/mcp?project_ref=abcdefghijklmnopqrst&read_only=true&features=database"
```

## Diagnóstico e prévia

```sh
pnpm supabase:diagnose
pnpm supabase:preview
```

A rotina valida os parâmetros e o endpoint salvo, inicia uma sessão efêmera do app-server do Codex e confere a URL efetiva, OAuth e catálogo de ferramentas antes do SQL. O cliente usa somente execute_sql com consultas fixas de leitura e list_migrations. Exige transaction_read_only ativo. Foi verificado com Codex CLI 0.180.0-alpha.5.1. O protocolo do app-server é experimental. Alterações de formato, de escopo ou de ferramentas podem bloquear a consulta.

A prévia compara o histórico remoto com o início da sequência de arquivos locais. Antes da versão `20261228000100`, tanto o esquema `oruvi_test` quanto a tabela `oruvi_test.fixture` devem estar ausentes. Com a versão registrada, ambos devem existir. Uma resposta incompleta ou divergente interrompe a prévia e a verificação da fixture. Se apenas o esquema existir, investigue a origem dele com o responsável antes de prosseguir.

A prévia mostra os arquivos pendentes. A comparação de versões e nomes não detecta alterações no conteúdo de uma migração já aplicada. Revise o SQL no Git. Preserve versões aplicadas e faça correções por nova migração.

Em caso de erro, confirme a rede, a disponibilidade do projeto, a versão do Codex, a política e o OAuth. Repita o diagnóstico e a prévia no mesmo DEV. Se o histórico divergir, interrompa a operação e reconcilie com o responsável. Continue com os contratos offline enquanto o serviço estiver indisponível. Registre apenas a categoria da falha, a versão e o resultado dos testes.

## Procedimento exclusivo do operador autorizado

- Use um checkout limpo do commit revisado e um terminal separado com a CLI fixada em 2.122.1. Confira novamente a organização, o projeto, o plano, a região, o host e a referência. Mantenha credenciais pessoais fora de comandos, Git e logs. Autentique a CLI pelo fluxo interativo de `pnpm exec supabase login`. Essa sessão é independente do MCP.
- Após conferir a referência do painel, execute `pnpm exec supabase link --project-ref <referência-confirmada>`. Confira a referência do vínculo em `supabase/.temp/project-ref` e compare com a política. Pare diante de qualquer diferença. Não use redirecionadores de conexão nem vincule outro ambiente.
- Execute `pnpm exec supabase migration list --linked` e `pnpm exec supabase db push --linked --dry-run`. Compare histórico e prévia com os resultados do MCP e o [SQL da migração](migrations/20261228000100_create_test_fixture.sql). Confira que só as versões autorizadas estão pendentes.
- **Somente após revisão independente e autorização explícita do responsável para as versões e o destino**, repita a conferência do vínculo e execute `pnpm exec supabase db push --linked`. Confira a lista antes de confirmar. A carga automática está desabilitada. Após autorização para a carga, execute apenas o conteúdo de [seed.sql](seed.sql) no editor SQL do mesmo DEV. O seed atualiza apenas os dois UUIDs sintéticos e evita regravar valores idênticos.
- Retorne ao terminal de leitura. Execute `pnpm supabase:preview` e `pnpm test:supabase:dev`. O CT-001-005 exige PostgreSQL 17, histórico em dia, tabela com RLS, schema fechado a anon e authenticated e exatamente os dois pares ordenados. Se houver falha parcial, releia o histórico antes de qualquer nova ação. Nunca use reset, limpeza global, remoção de tabelas ou reaplicação cega em nuvem.

## Reconstrução isolada para a #6

Use um executor descartável sem segredos de nuvem, como usuário comum, com Python 3.10+, PostgreSQL 17 (`initdb`, `pg_ctl` e `postgres` no PATH) e ambiente Python isolado. Remova variáveis PG* da sessão. Instale o cliente no ambiente de teste e execute na raiz.

```sh
python3 -m pip install "psycopg[binary]==3.2.13"
pnpm test:supabase:rebuild
```

O teste cria seu próprio cluster em diretório temporário com senha aleatória e porta de loopback, valida o diretório do servidor e cria papéis locais mínimos. Em uma base negativa, insere SQL inválido somente numa cópia e exige SQLSTATE 42601 e zero linhas. Em outras duas bases novas, compara colunas, restrições, relações, permissões e RLS, aplica o seed duas vezes em cada uma e verifica IDs, valores e contagem. Confirma a recusa aos dois papéis e exercita RLS isoladamente com concessões temporárias revertidas. Ao final, inclusive em falha de teste, encerra o cluster e remove seu próprio diretório. A prova em PostgreSQL cobre o contrato SQL. A execução no runner do GitHub Actions cabe à #6.
