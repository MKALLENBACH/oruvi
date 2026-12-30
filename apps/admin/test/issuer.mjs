// Test-only loopback stand-in for the GoTrue HTTP contract.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";
let factor;
let interruptRemoval = true;
let pending;
const user = () => ({
  id: "00000000-0000-4000-8000-000000000010",
  email: "test@example.invalid",
  app_metadata: { oruvi_admin: true },
  factors: [
    ...(factor
      ? [{ id: factor, status: "verified", factor_type: "totp" }]
      : []),
    ...(pending ? [pending] : []),
  ],
});
const tokens = (aal) => ({
  access_token:
    "test." +
    Buffer.from(
      JSON.stringify({
        sub: user().id,
        session_id: randomUUID(),
        exp: Math.floor(Date.now() / 1000) + 3600,
        aal,
      }),
    ).toString("base64url") +
    ".test",
  refresh_token: randomUUID(),
  expires_in: 3600,
  user: user(),
});
createServer(async (req, res) => {
  let raw = "";
  for await (const part of req) raw += part;
  const { password, email, code, friendly_name } = JSON.parse(raw || "{}");
  const path = req.url.replace("/auth/v1/", "");
  function response(value, status = 200) {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(value));
  }
  if (path.startsWith("token?")) {
    if (email === "offline@example.invalid") return response({}, 503);
    if (email !== user().email || password !== "synthetic")
      return response({}, 400);
    return response(tokens("aal1"));
  }
  if (path === "user") return response(user());
  if (
    req.method === "DELETE" &&
    path.startsWith("admin/users/" + user().id + "/factors/")
  ) {
    const target = path.split("/").at(-1);
    if (target === factor) {
      if (interruptRemoval) {
        interruptRemoval = false;
        return response({}, 503);
      }
      factor = undefined;
    } else if (target === pending?.id) pending = undefined;
    else return response({}, 404);
    return response({}, 204);
  }
  if (path === "factors") {
    if (factor || (friendly_name && friendly_name === pending?.friendly_name))
      return response({}, 422);
    pending = {
      id: randomUUID(),
      status: "unverified",
      factor_type: "totp",
      friendly_name,
    };
    return response({
      id: pending.id,
      totp: {
        qr_code:
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="white"/><text x="12" y="50">TEST</text></svg>',
      },
    });
  }
  if (path.endsWith("/challenge")) return response({ id: randomUUID() });
  if (path.endsWith("/verify")) {
    if (code !== "123456") return response({}, 422);
    factor = path.split("/")[1];
    pending = undefined;
    return response(tokens("aal2"));
  }
  if (path.startsWith("logout")) return response({}, 204);
  return response({}, 404);
}).listen(3428, "127.0.0.1");
