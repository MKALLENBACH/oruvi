import { writeFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

const expected = [
  "00000000-0000-4000-8000-000000000001|alpha",
  "00000000-0000-4000-8000-000000000002|beta",
].join("\n");

export class LocalError extends Error {}

export function verify({ reset, dir, query }) {
  function sql(statement) {
    return query(
      "psql",
      "-XAt",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-c",
      statement,
    );
  }
  function snapshot() {
    reset();
    const schema = query(
      "pg_dump",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "--schema-only",
      "--schema=oruvi_test",
    ).replace(/^\\(?:un)?restrict .*$/gm, "");
    const rows = sql("select id, value from oruvi_test.fixture order by id");
    if (
      !schema.includes("CREATE TABLE oruvi_test.fixture") ||
      rows !== expected
    ) {
      throw new LocalError("CT-001-018 · esquema ou carga divergente.");
    }
    return schema;
  }
  const first = snapshot();
  const invalid = "99999999999999_invalid.sql";
  const file = join(dir, "migrations", invalid);
  writeFileSync(file, "select from ;\n", { flag: "wx" });
  try {
    reset();
    throw new LocalError("CT-001-017 · migração inválida aceita.");
  } catch (error) {
    if (error.message !== "Falha ao aplicar " + invalid) throw error;
    if (sql("select count(*) from oruvi_test.fixture") !== "0") {
      throw new LocalError("CT-001-017 · carga após migração inválida.");
    }
    process.stdout.write("CT-001-017 OK\n");
  } finally {
    unlinkSync(file);
  }
  if (snapshot() !== first)
    throw new LocalError("CT-001-005 · esquemas divergentes.");
  process.stdout.write("CT-001-005 e CT-001-018 OK\n");
}
