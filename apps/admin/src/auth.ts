import { createHmac, randomBytes, randomUUID } from "node:crypto";

export const minute = 60_000,
  idle = 30 * minute,
  absolute = 12 * 60 * minute;
export type Metadata = { ip: string | null; device: string; browser: string };
export type Token = { access: string; refresh: string; expires: number };
export type Identity = {
  id: string;
  email: string;
  factor?: string;
  assist: boolean;
};
export type Provider = {
  login(
    email: string,
    password: string,
  ): Promise<{ token: Token; user: Identity }>;
  enroll(token: Token): Promise<{ factor: string; qr: string }>;
  verify(token: Token, factor: string, code: string): Promise<Token>;
  current(token: Token): Promise<Identity>;
  remove(id: string, factor: string): Promise<void>;
  revoke(token: Token, all: boolean): Promise<void>;
};
export class Invalid extends Error {}
export type Outcome =
  | "success"
  | "failure"
  | "blocked"
  | "logout"
  | "logout_all"
  | "expired"
  | "replaced"
  | "recovery"
  | "approved"
  | "denied"
  | "unavailable";
type Grant = {
  proof: string;
  device: string;
  label: string;
  start: number;
  token: Token;
};
type Session = Grant & { last: number; choice: string };
type Attempt = Grant & {
  phase: "enroll" | "totp" | "recover" | "choose";
  factor?: string;
  ticket?: string;
  approved?: boolean;
  options?: string[];
};
export type Account = {
  id?: string;
  factor?: string;
  failures: number;
  lastFailure: number;
  blockedUntil: number;
  codes: string[];
  sessions: Session[];
  attempts: Attempt[];
};
export const empty = (): Account => ({
  failures: 0,
  lastFailure: 0,
  blockedUntil: 0,
  codes: [],
  sessions: [],
  attempts: [],
});
export type Decision = {
  step:
    | "denied"
    | "unavailable"
    | "enroll"
    | "totp"
    | "codes"
    | "choose"
    | "recover"
    | "panel"
    | "signedOut"
    | "waiting"
    | "approved"
    | "done"
    | "expired";
  codes?: string[];
  qr?: string;
  ticket?: string;
  options?: { choice: string; label: string; start: number }[];
  assist?: boolean;
  remaining?: number;
  label?: string;
};
export type Result = { body: Decision; cookie?: string };
export type Store = {
  run(
    key: string,
    meta: Metadata,
    fn: (state: Account, audit: (event: Outcome) => void) => Promise<Result>,
  ): Promise<Result>;
};
export type Input = {
  action: string;
  email?: string;
  password?: string;
  code?: string;
  choice?: string;
  ticket?: string;
};
export type Context = { cookie?: string; device: string; meta: Metadata };
const random = () => randomBytes(32).toString("hex");
const denied: Result = { body: { step: "denied" } },
  expired: Result = { body: { step: "expired" }, cookie: "" };
const ttl = 10 * minute;

function prune(state: Account, now: number, audit: (event: Outcome) => void) {
  if (now - state.lastFailure >= 24 * 60 * minute) {
    state.failures = state.blockedUntil = state.lastFailure = 0;
  }
  state.attempts = state.attempts.filter((item) => now - item.start < ttl);
  state.sessions = state.sessions.filter((s) => {
    const active = now - s.last < idle && now - s.start < absolute;
    if (!active) audit("expired");
    return active;
  });
}

function fail(state: Account, now: number, audit: (event: Outcome) => void) {
  state.lastFailure = now;
  state.failures++;
  audit("failure");
  if (state.failures % 5 === 0) {
    state.blockedUntil =
      now + [1, 5, 15, 60][Math.min(3, state.failures / 5 - 1)] * minute;
    audit("blocked");
  }
  return denied;
}
export function makeAuth(
  store: Store,
  provider: Provider,
  secret: string,
  clock = Date.now,
) {
  const hash = (type: string, value: string) =>
    createHmac("sha256", secret)
      .update(type + "\0" + value)
      .digest("hex");
  const accountKey = (email: string) =>
    hash("account", email.trim().toLowerCase());
  async function dispatch(input: Input, context: Context): Promise<Result> {
    const { device, meta } = context;
    const { action, code = "", choice = "", ticket = "" } = input;
    const email = input.email?.trim().toLowerCase() ?? "";
    const [lookup = "", handle = ""] = (context.cookie ?? "").split(".");
    const key = action === "login" ? accountKey(email) : lookup;
    if (!/^[a-f0-9]{64}$/.test(key)) return expired;
    const proof = hash("proof", handle);
    const deviceKey = hash("device", device);
    const label = meta.device + " · " + meta.browser;
    const response = await store.run(
      key,
      meta,
      async (state, audit): Promise<Result> => {
        let now = clock();
        prune(state, now, audit);
        const session = state.sessions.find(
          (item) => item.proof === proof && item.device === deviceKey,
        );
        const attempt = state.attempts.find(
          (item) => item.proof === proof && item.device === deviceKey,
        );
        const removeAttempt = () => {
          state.attempts = state.attempts.filter((a) => a !== attempt);
        };
        function issue(item: Grant, body: Decision): Result {
          const nonce = random();
          item.proof = hash("proof", nonce);
          return { body, cookie: key + "." + nonce };
        }
        async function authorize(grant: Grant) {
          const identity = await provider.current(grant.token);
          if (
            identity.id !== state.id ||
            !state.factor ||
            identity.factor !== state.factor
          )
            throw new Invalid();
          return identity;
        }
        function admit(item: Attempt): Result {
          prune(state, now, audit);
          const previous = state.sessions.find((s) => s.device === deviceKey);
          if (!previous && state.sessions.length >= 2) {
            const options = state.sessions.map(({ choice, label, start }) => ({
              choice,
              label,
              start,
            }));
            item.options = options.map((o) => o.choice);
            item.phase = "choose";
            return issue(item, { step: "choose", options });
          }
          state.sessions = state.sessions.filter((s) => s !== previous);
          if (previous) audit("replaced");
          const next: Session = {
            start: item.start,
            proof: "",
            device: deviceKey,
            label,
            token: item.token,
            last: now,
            choice: randomUUID(),
          };
          state.sessions.push(next);
          state.attempts = state.attempts.filter((a) => a !== item);
          audit("success");
          return issue(next, { step: "panel" });
        }
        async function enroll(item: Attempt) {
          const { factor, qr } = await provider.enroll(item.token);
          item.factor = factor;
          item.phase = "enroll";
          return issue(item, { step: "enroll", qr });
        }
        try {
          if (action === "logout" && session) {
            state.sessions = state.sessions.filter((s) => s !== session);
            audit("logout");
            await provider
              .revoke(session.token, false)
              .catch(() => audit("unavailable"));
            return { body: { step: "signedOut" }, cookie: "" };
          }
          if (action === "logoutAll" && session) {
            state.sessions = [];
            state.attempts = [];
            audit("logout_all");
            await provider
              .revoke(session.token, true)
              .catch(() => audit("unavailable"));
            return { body: { step: "signedOut" }, cookie: "" };
          }
          if (action === "cancel") {
            removeAttempt();
            if (attempt)
              await provider
                .revoke(attempt.token, false)
                .catch(() => audit("unavailable"));
            return { body: { step: "signedOut" }, cookie: "" };
          }
          if (["check", "touch", "approve", "deny"].includes(action)) {
            if (!session) return expired;
            const identity = await authorize(session);
            now = clock();
            prune(state, now, audit);
            if (!state.sessions.includes(session)) return expired;
            if (action === "touch") session.last = now;
            if (action === "approve" || action === "deny") {
              if (
                !identity.assist ||
                !email ||
                !ticket ||
                accountKey(email) === key
              )
                return denied;
              return { body: { step: "approved" } };
            }
            return {
              body: {
                step: "panel",
                label: session.label,
                assist: identity.assist,
                remaining:
                  Math.min(session.last + idle, session.start + absolute) - now,
              },
            };
          }
          if (action === "choose" && attempt?.phase === "choose") {
            if (!attempt.options?.includes(choice)) return denied;
            await authorize(attempt);
            now = clock();
            prune(state, now, audit);
            if (!state.attempts.includes(attempt)) return expired;
            const old = state.sessions.find((s) => s.choice === choice);
            if (!old) return denied;
            state.sessions = state.sessions.filter((s) => s !== old);
            audit("replaced");
            await provider
              .revoke(old.token, false)
              .catch(() => audit("unavailable"));
            return admit(attempt);
          }
          if (state.blockedUntil > now) {
            audit("blocked");
            return denied;
          }
          if (action === "login") {
            const { user, token } = await provider.login(
              email,
              input.password ?? "",
            );
            if (
              user.email.toLowerCase() !== email ||
              (state.id && user.id !== state.id)
            )
              throw new Invalid();
            state.id = user.id;
            const item: Attempt = {
              proof: "",
              start: clock(),
              device: deviceKey,
              label,
              token,
              phase: "totp",
            };
            state.attempts = state.attempts
              .filter((a) => a.device !== deviceKey)
              .slice(-7);
            state.attempts.push(item);
            if (!state.factor && !user.factor) return await enroll(item);
            state.factor ??= user.factor;
            if (state.factor !== user.factor) item.phase = "recover";
            item.factor = state.factor;
            return issue(item, { step: item.phase });
          }
          if (!attempt || attempt.phase === "choose") return expired;
          if (
            action === "verify" &&
            attempt.factor &&
            (attempt.phase === "totp" || attempt.phase === "enroll")
          ) {
            if (!/^\d{6}$/.test(code)) throw new Invalid();
            const token = await provider.verify(
              attempt.token,
              attempt.factor,
              code,
            );
            const identity = await provider.current(token);
            if (identity.id !== state.id || identity.factor !== attempt.factor)
              throw new Invalid();
            now = clock();
            if (now - attempt.start >= ttl) return expired;
            const first = attempt.phase === "enroll";
            attempt.token = token;
            attempt.start = now;
            state.failures = state.lastFailure = state.blockedUntil = 0;
            state.factor = attempt.factor;
            let codes: string[] | undefined;
            if (first) {
              state.attempts = [attempt];
              state.sessions = [];
              codes = Array.from({ length: 10 }, () =>
                randomBytes(12).toString("hex").match(/.{6}/g)!.join("-"),
              );
              state.codes = codes.map((c) => hash("recovery", c));
            }
            const result = admit(attempt);
            if (codes) result.body = { step: "codes", codes, remaining: idle };
            return result;
          }
          if (!state.factor || !state.id || attempt.phase === "enroll")
            return denied;
          if (action === "request") {
            attempt.ticket = randomBytes(12).toString("hex");
            attempt.phase = "recover";
            attempt.approved = undefined;
            return { body: { step: "waiting", ticket: attempt.ticket } };
          }
          if (action === "recover") {
            if (!attempt.approved) {
              if (attempt.ticket && !code)
                return attempt.approved === false
                  ? denied
                  : { body: { step: "waiting", ticket: attempt.ticket } };
              if (
                !state.codes.includes(
                  hash("recovery", code.trim().toLowerCase()),
                )
              )
                throw new Invalid();
            }
            state.codes = [];
            state.sessions = [];
            state.attempts = [attempt];
            attempt.approved = true;
            attempt.phase = "recover";
            audit("recovery");
            await provider.remove(state.id, state.factor);
            return await enroll(attempt);
          }
          return denied;
        } catch (error) {
          if (error instanceof Invalid) {
            if (session && action !== "login") {
              state.sessions = state.sessions.filter((s) => s !== session);
              audit("expired");
              return expired;
            }
            return fail(state, clock(), audit);
          }
          audit("unavailable");
          return { body: { step: "unavailable" } };
        }
      },
    );
    // Never hold two account locks at once. A ticket is bound to a password-verified attempt.
    if (response.body.step === "approved") {
      return store.run(accountKey(email), meta, async (target, audit) => {
        prune(target, clock(), audit);
        const request = target.attempts.find(
          (item) =>
            item.phase === "recover" &&
            item.ticket === ticket &&
            item.approved === undefined,
        );
        if (!request) return denied;
        request.approved = action === "approve";
        audit(request.approved ? "approved" : "denied");
        return { body: { step: "done" } };
      });
    }
    return response;
  }
  return dispatch;
}
