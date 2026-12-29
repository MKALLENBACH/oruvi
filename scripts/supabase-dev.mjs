import { readFileSync, readdirSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import process from "node:process";
import { loadPublicConfig } from "../packages/config/src/index.ts";
import { withDatabase } from "./supabase-mcp.mjs";

const expected = [
  { id: "00000000-0000-4000-8000-000000000001", value: "alpha" },
  { id: "00000000-0000-4000-8000-000000000002", value: "beta" },
];
const fixtureVersion = "20261228000100";
const migrations = join(import.meta.dirname, "../supabase/migrations");

class CheckError extends Error {}

function plan(history) {
  const files = readdirSync(migrations)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  const versions = files.map(
    (file) => /^(\d{14})_[a-z0-9_]+\.sql$/.exec(file)?.[1],
  );
  if (
    !versions.includes(fixtureVersion) ||
    versions.includes(undefined) ||
    new Set(versions).size !== versions.length ||
    !Array.isArray(history) ||
    history.some(
      (entry, index) =>
        !entry?.version ||
        versions[index] !== entry.version ||
        (entry.name &&
          files[index] !== entry.version + "_" + entry.name + ".sql"),
    )
  ) {
    throw new CheckError("Divergência no histórico de migrações.");
  }
  return files.slice(history.length);
}

async function inspect(db, action) {
  const probe = await db.sql(
    "select 1 as ok, current_setting('transaction_read_only') as read_only, " +
      "current_setting('server_version_num')::int as version, " +
      "to_regnamespace('oruvi_test') is not null as schema_present, " +
      "exists (select 1 from pg_class where oid = to_regclass('oruvi_test.fixture') " +
      "and relkind = 'r') as present",
  );
  const status = Array.isArray(probe) && probe.length === 1 ? probe[0] : null;
  if (
    status?.ok !== 1 ||
    status.read_only !== "on" ||
    !Number.isInteger(status.version)
  ) {
    throw new CheckError("Conexão de leitura não confirmada.");
  }
  const major = Math.floor(status.version / 10000);
  const diagnostic =
    "DEV · PostgreSQL " +
    major +
    "." +
    (status.version % 10000) +
    " · somente leitura";
  if (action === "diagnose") return diagnostic;
  const history = await db.history();
  const pending = plan(history);
  const applied = history.some((item) => item.version === fixtureVersion);
  if (status.schema_present !== applied || status.present !== applied) {
    throw new CheckError("Divergência entre histórico e esquema.");
  }
  if (action === "preview") {
    return (
      diagnostic +
      " · aplicadas " +
      history.length +
      " · pendentes " +
      (pending.length ? pending.join(", ") : "nenhuma")
    );
  }
  if (pending.length)
    throw new CheckError("CT-001-005 pendente · migração ainda não aplicada.");
  if (major !== 17) {
    throw new CheckError("Versão inesperada do PostgreSQL.");
  }
  const [access] = await db.sql(
    "select relrowsecurity as rls, " +
      "has_schema_privilege('anon','oruvi_test','USAGE') as anon, " +
      "has_schema_privilege('authenticated','oruvi_test','USAGE') as authenticated " +
      "from pg_class where oid = 'oruvi_test.fixture'::regclass and relkind = 'r'",
  );
  if (
    access?.rls !== true ||
    access.anon !== false ||
    access.authenticated !== false
  )
    throw new CheckError("Isolamento da fixture não confirmado.");
  const rows = await db.sql(
    "select id, value from oruvi_test.fixture order by id limit 3",
  );
  if (
    rows.length !== expected.length ||
    expected.some(
      ({ id, value }, i) => rows[i]?.id !== id || rows[i]?.value !== value,
    )
  ) {
    throw new CheckError("CT-001-005 · carga sintética ausente ou divergente.");
  }
  return diagnostic + " · CT-001-005 OK";
}

function readPolicy(path) {
  if (!path || !isAbsolute(path) || /^[\\/]{2}/.test(path))
    throw new CheckError("ORUVI_DEV_POLICY requer caminho local absoluto.");
  return JSON.parse(readFileSync(path, "utf8"));
}

export async function runDev(args, env, policy, connect = withDatabase) {
  const [action] = args;
  if (args.length !== 1 || !["diagnose", "preview", "verify"].includes(action))
    throw new CheckError(
      "Operação inválida. Apenas consultas DEV são permitidas.",
    );
  if (
    env.APP_ENV !== "development" ||
    env.CI ||
    env.GITHUB_ACTIONS ||
    Object.keys(env).some(
      (key) =>
        /^(PG|DB_|DATABASE_URL$|SUPABASE_)/i.test(key) &&
        !["SUPABASE_URL", "SUPABASE_PROJECT_REF"].includes(key),
    )
  ) {
    throw new CheckError("Ambiente ou parâmetros incompatíveis com DEV.");
  }
  const trusted = policy ?? readPolicy(env.ORUVI_DEV_POLICY);
  loadPublicConfig(env, trusted);
  try {
    return await connect(trusted.developmentRef, (db) => inspect(db, action));
  } catch (error) {
    if (error instanceof CheckError) throw error;
    throw new CheckError(
      "DEV indisponível. Confira a rede, o escopo e o OAuth do MCP.",
    );
  }
}

if (import.meta.main) {
  try {
    const result = await runDev(process.argv.slice(2), process.env);
    process.stdout.write(result + "\n");
  } catch (error) {
    process.stderr.write(
      (error instanceof CheckError
        ? error.message
        : "Configuração DEV inválida. Confira a fonte e a política.") + "\n",
    );
    process.exitCode = 1;
  }
}
