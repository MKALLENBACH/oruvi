// Exercise the official OpenNext build hooks offline, without linking a site.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import console from "node:console";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { onBuild, onPreBuild } from "@netlify/plugin-nextjs";

const app = "apps/admin";
const build = join(app, ".next");
const output = join(app, ".netlify");
const sentinels = {
  ADMIN_DB_URL: "SYNTHETIC_DB_CANARY_7DA50B",
  ADMIN_STATE_KEY: "SYNTHETIC_STATE_CANARY_4ADB03",
  ADMIN_AUTH_SECRET: "SYNTHETIC_AUTH_CANARY_FDD608",
};

function verifyPublicFiles(dir) {
  let chunks = 0;
  for (const entry of readdirSync(dir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue;
    const bytes = readFileSync(join(entry.parentPath, entry.name));
    if (entry.name.endsWith(".js")) chunks++;
    for (const marker of [
      ...Object.keys(sentinels),
      ...Object.values(sentinels),
    ]) {
      assert(
        !bytes.includes(marker),
        "Server configuration leaked to client assets",
      );
    }
  }
  assert(chunks > 0, "Missing client bundle");
}

assert.equal(process.platform, "linux", "Run in an isolated Linux checkout");
for (const dir of [".", app]) {
  assert(
    !readdirSync(dir).some(
      (name) => /^\.env($|\.)/.test(name) && name !== ".env.example",
    ),
    "Expected a clean checkout",
  );
}
const toml = JSON.parse(
  execFileSync(
    "python3",
    [
      "-c",
      'import json, tomllib, sys; print(json.dumps(tomllib.load(open(sys.argv[1],"rb"))))',
      join(app, "netlify.toml"),
    ],
    { encoding: "utf8" },
  ),
);
assert.equal(toml.build.command, "pnpm build:admin");
assert.equal(toml.build.publish, build);
assert.equal(toml.build.base, undefined);
assert.equal(toml.build.environment.NODE_VERSION, process.versions.node);
assert.equal(toml.build.environment.PNPM_FLAGS, "--frozen-lockfile");
assert.deepEqual(toml.plugins, [{ package: "@netlify/plugin-nextjs" }]);

const context = {
  constants: { IS_LOCAL: true, PACKAGE_PATH: app, PUBLISH_DIR: build },
  netlifyConfig: {
    build: toml.build,
    headers: [],
    redirects: [],
    functions: {},
  },
  utils: {
    build: {
      failBuild(message, details) {
        throw details?.error ?? new Error(message);
      },
    },
  },
};

// Exclusive creation keeps an existing CLI workspace out of the test.
mkdirSync(output);
try {
  await onPreBuild(context);
  execFileSync("pnpm", ["build:admin"], {
    stdio: "inherit",
    env: { ...process.env, ...sentinels, NETLIFY: "true" },
  });
  await onBuild(context);
  const name = "___netlify-server-handler";
  const handler = join(output, "functions-internal", name);
  assert(
    existsSync(join(handler, name + ".mjs")),
    "Missing Netlify server handler",
  );
  const prerender = JSON.parse(
    readFileSync(join(build, "prerender-manifest.json"), "utf8"),
  );
  for (const [route, file] of [
    ["/painel", "painel/page.js"],
    ["/api/auth", "api/auth/route.js"],
  ]) {
    assert(
      !Object.hasOwn(prerender.routes, route),
      "Private route was prerendered",
    );
    assert(
      existsSync(join(handler, build, "server/app", file)),
      "Missing server route " + route,
    );
  }
  verifyPublicFiles(join(output, "static"));
  console.log(
    "OpenNext OK, SSR and API packaged, no server canaries in public files",
  );
} finally {
  rmSync(output, { recursive: true, force: true });
}
