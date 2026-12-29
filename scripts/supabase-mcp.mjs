import * as processes from "node:child_process";
import { createInterface } from "node:readline";
import { URL } from "node:url";

const server = "supabase-oruvi-dev";
const tools = [
  "execute_sql",
  "list_extensions",
  "list_migrations",
  "list_tables",
];

// Check the saved endpoint before starting the OAuth-backed MCP session.
function open(ref, { spawn, spawnSync }) {
  const result = spawnSync("codex", ["mcp", "get", server, "--json"], {
    encoding: "utf8",
    timeout: 10000,
    windowsHide: true,
  });
  if (result.status !== 0) throw new Error("MCP configuration unavailable");
  const { enabled, transport } = JSON.parse(result.stdout);
  if (
    !enabled ||
    transport.type !== "streamable_http" ||
    transport.bearer_token_env_var ||
    transport.http_headers ||
    transport.env_http_headers ||
    transport.http_headers_helper ||
    transport.url !== endpoint(ref)
  )
    throw new Error("Invalid MCP configuration");
  return spawn("codex", ["app-server"], {
    stdio: ["pipe", "pipe", "ignore"],
    windowsHide: true,
    timeout: 60000,
  });
}

function endpoint(ref) {
  const url = new URL("https://mcp.supabase.com/mcp");
  url.searchParams.set("project_ref", ref);
  url.searchParams.set("read_only", "true");
  url.searchParams.set("features", "database");
  return url.href;
}

// The Codex app server multiplexes JSON-RPC replies and notifications on stdout.
function client(child) {
  const stream = createInterface({ input: child.stdout })[
    Symbol.asyncIterator
  ]();
  let id = 0;
  function send(message) {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
  }
  async function request(method, params) {
    send({ method, params, id: ++id });
    for (;;) {
      const line = await stream.next();
      if (line.done) throw new Error("Codex disconnected");
      const message = JSON.parse(line.value);
      if (message.method && message.id != null)
        throw new Error("Unexpected MCP request");
      if (message.id !== id) continue;
      if (message.error) throw new Error("Codex request failed");
      return message.result;
    }
  }
  return { request, send };
}

function decode(result) {
  if (result.isError) throw new Error("MCP tool failed");
  if (result.structuredContent) return result.structuredContent;
  const text = result.content[0].text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// Supabase wraps SQL rows in a dynamically named untrusted-data block.
function rows(value) {
  const data = value.result ?? value;
  if (Array.isArray(data)) return data;
  const match = data.match(
    /<(untrusted-data-[a-f0-9-]+)>\s*(\[[\s\S]*?\])\s*<\/\1>/i,
  );
  if (!match) throw new Error("Unexpected SQL response");
  return JSON.parse(match[2]);
}

export async function withDatabase(ref, inspect, runtime = processes) {
  const child = open(ref, runtime);
  child.on("error", () => child.stdout.destroy());
  child.stdin.on("error", () => child.stdout.destroy());
  try {
    const { request, send } = client(child);
    await request("initialize", {
      clientInfo: { name: "oruvi_dev", title: "ORUVI", version: "1.0.0" },
      capabilities: { experimentalApi: true },
    });
    send({ method: "initialized" });
    const { thread } = await request("thread/start", {
      ephemeral: true,
      sandbox: "read-only",
      approvalPolicy: "never",
    });
    const threadId = thread.id;
    const { data } = await request("mcpServerStatus/list", {
      threadId,
      serverName: server,
      detail: "full",
    });
    const status = data.find((item) => item.name === server);
    if (
      status?.httpUrl !== endpoint(ref) ||
      status.authStatus !== "oAuth" ||
      status.toolsError ||
      Object.keys(status.tools).sort().join() !== tools.join()
    ) {
      throw new Error("MCP scope mismatch");
    }
    async function call(tool, args) {
      const result = await request("mcpServer/tool/call", {
        threadId,
        server,
        tool,
        arguments: args,
      });
      return decode(result);
    }
    return await inspect({
      async sql(query) {
        return rows(await call("execute_sql", { query }));
      },
      async history() {
        const list = await call("list_migrations", {});
        return list.migrations ?? list;
      },
    });
  } finally {
    child.stdin.end();
    child.kill();
  }
}
