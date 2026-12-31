import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handle, newDevice, cookieNames } from "../../../src/server";
import { absolute } from "../../../src/auth";
import { accessInput } from "../../../src/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store",
  "Netlify-CDN-Cache-Control": "no-store",
};

const auth = z
  .object({
    action: z.enum([
      "login",
      "verify",
      "recover",
      "request",
      "approve",
      "deny",
      "cancel",
      "choose",
      "logout",
      "logoutAll",
      "check",
      "touch",
    ]),
    email: z.email().max(254).optional(),
    password: z.string().min(1).max(1024).optional(),
    code: z.string().max(80).optional(),
    ticket: z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .optional(),
    choice: z.uuid().optional(),
  })
  .strict();
const schema = z.union([auth, accessInput]);
export async function POST(request: NextRequest) {
  const denied = () =>
    NextResponse.json({ step: "denied" }, { status: 403, headers });
  const origin = process.env.ADMIN_ORIGIN;
  if (!origin)
    return NextResponse.json({ step: "unavailable" }, { status: 503, headers });
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("content-type") !== "application/json"
  )
    return denied();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (
    !parsed.success ||
    (parsed.data.action === "login" &&
      (!parsed.data.email || !parsed.data.password))
  )
    return denied();
  const names = cookieNames();
  const saved = request.cookies.get(names.device)?.value;
  const device = saved && /^[a-f0-9]{48}$/.test(saved) ? saved : newDevice();
  const result = await handle(
    parsed.data,
    request.headers,
    request.cookies.get(names.auth)?.value,
    device,
  );
  const protectedAction = [
    "proof",
    "track",
    "change",
    "approve",
    "deny",
    "check",
    "touch",
  ].includes(parsed.data.action);
  const response = NextResponse.json(result.body, {
    status:
      result.body.step === "unavailable"
        ? 503
        : result.body.step === "denied" &&
            (protectedAction ||
              ["login", "verify", "choose"].includes(parsed.data.action))
          ? 403
          : protectedAction && result.body.step === "expired"
            ? 401
            : 200,
    headers,
  });
  const options = {
    httpOnly: true,
    sameSite: "strict" as const,
    path: "/",
    secure: names.secure,
  };
  if (result.cookie !== undefined)
    response.cookies.set(names.auth, result.cookie, {
      ...options,
      maxAge: result.cookie ? absolute / 1000 : 0,
    });
  if (result.cookie)
    response.cookies.set(names.device, device, {
      ...options,
      maxAge: absolute / 1000,
    });
  return response;
}
