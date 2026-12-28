import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { parse } from "smol-toml";
import { LocalError, verify } from "./verify-supabase.mjs";

const root = join(import.meta.dirname, "..");
const project = "oruvi-disposable";
const container = "supabase_db_" + project;
const dockerHost =
  process.platform === "win32"
    ? "npipe:////./pipe/docker_engine"
    : "unix:///var/run/docker.sock";
const dockerError =
  "Docker indisponível. Instale ou inicie o Docker local e verifique docker info.";
const identityError =
  "Instância descartável não confirmada. Verifique o projeto e execute pnpm supabase:start.";

function validate(env, args, config) {
  if (
    args.length !== 1 ||
    !["start", "status", "reset", "stop", "verify"].includes(args[0])
  ) {
    throw new LocalError("Operação local inválida ou parâmetros extras.");
  }
  if (
    env.APP_ENV !== "local" ||
    env.SUPABASE_URL !== "http://127.0.0.1:54321" ||
    env.ORUVI_DISPOSABLE_PROJECT !== project ||
    Object.keys(env).some(
      (key) =>
        /^(DOCKER_|PG|DATABASE_URL$|DB_URL$|SUPABASE_)/i.test(key) &&
        key !== "SUPABASE_URL",
    )
  ) {
    throw new LocalError(
      "Destino recusado. Confira APP_ENV, SUPABASE_URL, ORUVI_DISPOSABLE_PROJECT e remova overrides.",
    );
  }
  if (
    config.project_id !== project ||
    config.api?.port !== 54321 ||
    config.db?.port !== 54322 ||
    config.db.migrations?.enabled !== true ||
    config.db.seed?.enabled !== true ||
    JSON.stringify(config.db.seed.sql_paths) !== '["./seed.sql"]'
  ) {
    throw new LocalError("Configuração local incompatível.");
  }
}

function execute(program, args, cwd) {
  // Do not inherit connection strings, CLI overrides or a remote Docker context.
  const env = { DOCKER_HOST: dockerHost };
  for (const key of [
    "PATH",
    "SystemRoot",
    "HOME",
    "USERPROFILE",
    "TEMP",
    "TMP",
    "TMPDIR",
    "LOCALAPPDATA",
    "APPDATA",
  ]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  if (program === "supabase") {
    program = process.execPath;
    args = [
      join(root, "node_modules/supabase/dist/supabase.js"),
      ...args,
      "--output-format",
      "text",
      "--workdir",
      cwd,
    ];
  }
  return spawnSync(program, args, {
    cwd,
    env,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
  });
}

export function localStack(args, env, run = execute) {
  const cwd = mkdtempSync(join(tmpdir(), "oruvi-"));
  const dir = join(cwd, "supabase");
  try {
    // Isolate CLI discovery from .env, .temp/project-ref and local branches.
    for (const file of ["config.toml", "migrations", "seed.sql"]) {
      cpSync(join(root, "supabase", file), join(dir, file), {
        recursive: true,
      });
    }
    validate(env, args, parse(readFileSync(join(dir, "config.toml"), "utf8")));
    function docker(...params) {
      const result = run("docker", params, cwd);
      if (result.status !== 0) {
        if (params[0] === "inspect") throw new LocalError(identityError);
        if (params[0] === "exec")
          throw new LocalError("Falha ao consultar o PostgreSQL local.");
        throw new LocalError(dockerError);
      }
      return result.stdout.trim();
    }
    function confirm() {
      const metadata = docker(
        "inspect",
        "--type",
        "container",
        "--format",
        '{{index .Config.Labels "com.supabase.cli.project"}} {{.State.Running}} {{json (index .NetworkSettings.Ports "5432/tcp")}}',
        container,
      );
      const [label, running, ports] = metadata.split(" ");
      if (
        label !== project ||
        running !== "true" ||
        !JSON.parse(ports)?.some(
          (p) =>
            ["127.0.0.1", "0.0.0.0"].includes(p.HostIp) &&
            p.HostPort === "54322",
        )
      ) {
        throw new LocalError(identityError);
      }
    }
    function cli(...params) {
      const result = run("supabase", params, cwd);
      if (result.status !== 0) {
        const log = result.stderr ?? "";
        const migration = [
          ...log.matchAll(/Applying migration (\d+_\w+\.sql)/g),
        ].at(-1)?.[1];
        if (
          migration &&
          !log.includes("Seeding data") &&
          readdirSync(join(dir, "migrations")).includes(migration)
        ) {
          throw new LocalError("Falha ao aplicar " + migration);
        }
        throw new LocalError(
          "Supabase local falhou. Confira a instalação, portas e saúde dos containers.",
        );
      }
    }
    const action = args[0];
    docker("info", "--format", "{{.ServerVersion}}");
    if (action === "start") {
      if (
        docker(
          "ps",
          "-a",
          "--filter",
          "name=^/" + container + "$",
          "--format",
          "{{.Names}}",
        )
      ) {
        confirm();
      }
      cli("start");
      confirm();
    } else if (action === "reset" || action === "verify") {
      function reset() {
        confirm();
        cli("db", "reset", "--local");
      }
      if (action === "reset") {
        reset();
      } else {
        verify({
          reset,
          dir,
          query: (...params) => {
            confirm();
            return docker("exec", container, ...params);
          },
        });
      }
    } else {
      confirm();
      cli(action);
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  try {
    localStack(process.argv.slice(2), process.env);
    process.stdout.write(
      process.argv[2] === "status"
        ? "oruvi-disposable · API http://127.0.0.1:54321 · PostgreSQL 127.0.0.1:54322\n"
        : "Supabase local · operação concluída.\n",
    );
  } catch (error) {
    process.stderr.write(
      (error instanceof LocalError
        ? error.message
        : "Falha na configuração ou na verificação local.") + "\n",
    );
    process.exitCode = 1;
  }
}
