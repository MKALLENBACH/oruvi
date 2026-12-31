import { Invalid, type Provider, type Token, type Identity } from "./auth.ts";
import { z } from "zod";

const factor = z.object({
  id: z.uuid(),
  status: z.string(),
  factor_type: z.string(),
  friendly_name: z.string().nullish(),
});
const user = z.object({
  id: z.uuid(),
  email: z.string(),
  app_metadata: z.record(z.string(), z.unknown()),
  factors: z.array(factor).optional(),
});
const access = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
});
function identity(input: unknown): Identity {
  const u = user.parse(input);
  if (u.app_metadata.oruvi_admin !== true) throw new Invalid();
  const verified =
    u.factors?.filter(
      (f) => f.factor_type === "totp" && f.status === "verified",
    ) ?? [];
  if (verified.length > 1) throw new Invalid();
  return {
    id: u.id,
    email: u.email,
    assist: u.app_metadata.oruvi_recovery === true,
    factor: verified[0]?.id,
    pending: u.factors?.flatMap((f) =>
      f.factor_type === "totp" && f.status === "unverified" && f.friendly_name
        ? [{ id: f.id, name: f.friendly_name }]
        : [],
    ),
  };
}

export function supabase(
  origin: string,
  publishable: string,
  adminKey: string | undefined,
  send = fetch,
): Provider {
  async function call(
    path: string,
    body?: object,
    token?: string,
    method = body ? "POST" : "GET",
    key = publishable,
  ) {
    const response = await send(origin + "/auth/v1/" + path, {
      method,
      headers: {
        apikey: key,
        "content-type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) {
      // Enrollment runs after password validation. Provider conflicts must not lock accounts.
      if (path === "factors" && method === "POST")
        throw new Error("Auth unavailable");
      if ([400, 401, 403, 422].includes(response.status) && method !== "DELETE")
        throw new Invalid();
      if (method === "DELETE" && response.status === 404) return;
      throw new Error("Auth unavailable");
    }
    return response.status === 204 ||
      method === "DELETE" ||
      path.startsWith("logout")
      ? null
      : response.json();
  }
  function tokens(raw: unknown): Token {
    const t = access.parse(raw);
    return {
      access: t.access_token,
      refresh: t.refresh_token,
      expires: Date.now() + t.expires_in * 1000,
    };
  }
  return {
    async login(email, password) {
      const payload = await call("token?grant_type=password", {
        email,
        password,
      });
      return { token: tokens(payload), user: identity(payload.user) };
    },
    async inspect(token) {
      return identity(await call("user", undefined, token.access));
    },
    async enroll(token, name) {
      const enrolled = z
        .object({
          id: z.uuid(),
          totp: z.object({
            qr_code: z.string().min(1),
            secret: z
              .string()
              .regex(/^[A-Z2-7]{16,128}={0,6}$/i)
              .optional(),
          }),
        })
        .parse(
          await call(
            "factors",
            { factor_type: "totp", issuer: "ORUVI Admin", friendly_name: name },
            token.access,
          ),
        );
      const svg = enrolled.totp.qr_code.replace(
        /^data:image\/svg\+xml;utf-8,/,
        "",
      );
      return {
        factor: enrolled.id,
        setupKey: enrolled.totp.secret,
        qr: "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"),
      };
    },
    async verify(token, id, code) {
      const path = "factors/" + id;
      const challenge = z
        .object({ id: z.uuid() })
        .parse(await call(path + "/challenge", {}, token.access));
      return tokens(
        await call(
          path + "/verify",
          { challenge_id: challenge.id, code },
          token.access,
        ),
      );
    },
    async current(token) {
      if (token.expires <= Date.now() + 30000) {
        const next = tokens(
          await call("token?grant_type=refresh_token", {
            refresh_token: token.refresh,
          }),
        );
        Object.assign(token, next);
      }
      // /user validates the bearer at Auth before inspecting its assurance level.
      const current = identity(await call("user", undefined, token.access));
      const claims = JSON.parse(
        Buffer.from(token.access.split(".")[1], "base64url").toString(),
      );
      if (
        claims.sub !== current.id ||
        claims.aal !== "aal2" ||
        !Number.isSafeInteger(claims.exp) ||
        claims.exp * 1000 <= Date.now() ||
        !z.uuid().safeParse(claims.session_id).success
      )
        throw new Invalid();
      return current;
    },
    async remove(id, factor) {
      if (!adminKey?.startsWith("sb_secret_"))
        throw new Error("Recovery unavailable");
      await call(
        "admin/users/" + id + "/factors/" + factor,
        undefined,
        undefined,
        "DELETE",
        adminKey,
      );
    },
    async revoke(token, all) {
      await call(
        "logout?scope=" + (all ? "global" : "local"),
        {},
        token.access,
      );
    },
  };
}
