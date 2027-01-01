import { createHmac, randomBytes, randomUUID } from "node:crypto";
import {
  accessInput,
  type Access,
  type Change,
  type Resource,
} from "./access.ts";

export const minute = 60_000,
  idle = 30 * minute,
  absolute = 12 * 60 * minute;
export type Metadata = { ip: string | null; device: string; browser: string };
export type Token = { access: string; refresh: string; expires: number };
export type Identity = {
  id: string;
  email: string;
  factor?: string;
  pending?: { id: string; name: string }[];
  assist: boolean;
};
export type Provider = {
  login(
    email: string,
    password: string,
  ): Promise<{ token: Token; user: Identity }>;
  enroll(
    token: Token,
    name?: string,
  ): Promise<{ factor: string; qr: string; setupKey?: string }>;
  inspect(token: Token): Promise<Identity>;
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
  phase: "enroll" | "totp" | "recover" | "replace" | "choose";
  factor?: string;
  ticket?: string;
  approved?: boolean;
  options?: string[];
};
export type Account = {
  id?: string;
  epoch?: number;
  confirmations?: { proof: string; at: number }[];
  factor?: string;
  recovery?: { name: string; candidate?: string };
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
    | "resume"
    | "panel"
    | "signedOut"
    | "waiting"
    | "approved"
    | "done"
    | "expired";
  codes?: string[];
  qr?: string;
  setupKey?: string;
  account?: string;
  ticket?: string;
  options?: { choice: string; label: string; start: number }[];
  assist?: boolean;
  revision?: number;
  remaining?: number;
  retryRecovery?: boolean;
  label?: string;
  resources?: Resource[];
};
export type Result = { body: Decision; cookie?: string };
export type Store = {
  run(
    key: string,
    meta: Metadata,
    fn: (
      state: Account,
      audit: (event: Outcome, subject?: string) => void,
      access: Access,
      related?: Account,
    ) => Promise<Result>,
    related?: { key?: string; subject?: string },
  ): Promise<Result>;
};
export type Input = {
  action: string;
  email?: string;
  password?: string;
  code?: string;
  choice?: string;
  ticket?: string;
  change?: Change;
  resource?: string;
  tracking?: "pending" | "reviewed";
};
export type Context = { cookie?: string; device: string; meta: Metadata };
const random = () => randomBytes(32).toString("hex");
const denied: Result = { body: { step: "denied" } },
  expired: Result = { body: { step: "expired" }, cookie: "" };
const ttl = 10 * minute;

function terminate(state: Account) {
  const token = state.sessions[0]?.token ?? state.attempts[0]?.token;
  state.sessions = [];
  state.attempts = [];
  return token;
}
async function synchronize(state: Account, access: Access) {
  if (!state.id) return;
  const status = await access.status(state.id);
  if (!status.active || (state.epoch ?? 0) !== status.epoch) terminate(state);
  state.epoch = status.epoch;
  return status;
}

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
    const operation = ["change", "proof", "track"].includes(input.action)
      ? accessInput.safeParse(input)
      : undefined;
    if (operation && !operation.success) return denied;
    const { device, meta } = context;
    const { action, code = "", choice = "", ticket = "" } = input;
    const email = input.email?.trim().toLowerCase() ?? "";
    const [lookup = "", handle = ""] = (context.cookie ?? "").split(".");
    const key = action === "login" ? accountKey(email) : lookup;
    if (!/^[a-f0-9]{64}$/.test(key)) return expired;
    const proof = hash("proof", handle);
    const deviceKey = hash("device", device);
    const label = meta.device + " · " + meta.browser;
    const decision = action === "approve" || action === "deny";
    const related =
      decision && email && ticket && accountKey(email) !== key
        ? { key: accountKey(email) }
        : action === "change" && input.change?.kind === "disable"
          ? { subject: input.change.subject }
          : undefined;
    let revokeAfterCommit: Token | undefined;
    function issue(item: Grant, body: Decision): Result {
      const nonce = random();
      item.proof = hash("proof", nonce);
      return { body, cookie: key + "." + nonce };
    }
    const response = await store.run(
      key,
      meta,
      async (state, audit, access, target): Promise<Result> => {
        const initial = await synchronize(state, access);
        if (state.id && !initial?.active)
          return action === "login" ? denied : expired;
        let now = clock();
        const confirmation = () => hash("confirmation", code);
        function recordConfirmation() {
          state.confirmations = (state.confirmations ?? []).filter(
            (c) => now - c.at < 2 * minute,
          );
          state.confirmations.push({ proof: confirmation(), at: now });
        }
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
        async function refuseAdmission(token: Token): Promise<Result> {
          audit("denied");
          await provider.revoke(token, false).catch(() => audit("unavailable"));
          // A rejected login must not clear an independent, established session.
          if (action === "login") return denied;
          removeAttempt();
          return { body: denied.body, cookie: "" };
        }
        async function mayAdmit(id: string) {
          // Recheck after Auth and serialize the admission with grant changes.
          const rights = await access.status(id, true);
          return rights.active && rights.member && rights.epoch === state.epoch;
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
          // An abandoned enrollment can keep its name reserved in Supabase.
          const { factor, qr, setupKey } = await provider.enroll(
            item.token,
            "ORUVI-setup-" + randomUUID(),
          );
          // Only the latest initial enrollment may complete. Never delete provider factors here.
          state.attempts = state.attempts.filter(
            (a) => a === item || a.phase !== "enroll",
          );
          item.factor = factor;
          item.phase = "enroll";
          return issue(item, {
            step: "enroll",
            qr,
            ...(setupKey ? { setupKey, account: email } : {}),
          });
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
            terminate(state);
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
          if (
            [
              "check",
              "touch",
              "approve",
              "deny",
              "proof",
              "track",
              "change",
            ].includes(action)
          ) {
            // A denied resource probe must not clear a pending MFA cookie.
            if (!session)
              return attempt ? { body: { step: "expired" } } : expired;
            const identity = await authorize(session);
            now = clock();
            prune(state, now, audit);
            if (!state.sessions.includes(session)) return expired;
            const rights = await access.status(identity.id);
            if (!rights.active || rights.epoch !== (state.epoch ?? 0))
              return expired;
            if (!rights.member) return denied;
            if (action === "touch") session.last = now;
            if (decision) {
              if (
                !rights.superAdmin ||
                !target?.id ||
                target.id === identity.id ||
                !ticket ||
                !(await synchronize(target, access))?.active
              )
                return denied;
              const request = target.attempts.find(
                (item) =>
                  item.phase === "recover" &&
                  item.ticket === ticket &&
                  item.approved === undefined &&
                  now - item.start < ttl,
              );
              const approved = action === "approve";
              if (
                !request ||
                !(await access.decide(
                  identity.id,
                  rights.epoch,
                  target.id,
                  approved,
                ))
              )
                return denied;
              request.approved = approved;
              audit(approved ? "approved" : "denied", target.id);
              return { body: { step: "done" } };
            }
            if (operation?.data.action === "change") {
              const command = operation.data.change;
              if (
                !rights.superAdmin ||
                state.blockedUntil > now ||
                !state.factor
              )
                return denied;
              if (
                state.confirmations?.some(
                  (c) => now - c.at < 2 * minute && c.proof === confirmation(),
                )
              )
                return denied;
              try {
                session.token = await provider.verify(
                  session.token,
                  state.factor,
                  code,
                );
              } catch (error) {
                if (error instanceof Invalid)
                  return fail(state, clock(), audit);
                throw error;
              }
              await authorize(session);
              now = clock();
              prune(state, now, audit);
              if (!state.sessions.includes(session)) return expired;
              recordConfirmation();
              if (!(await access.change(identity.id, rights.epoch, command)))
                return denied;
              if (command.kind === "disable") {
                const other = command.subject === identity.id ? state : target;
                if (other?.id === command.subject)
                  revokeAfterCommit = terminate(other);
                audit("logout_all", command.subject);
              }
              return { body: { step: "done" } };
            }
            let resources: Resource[] | undefined;
            if (operation) {
              resources = await access.proof(
                identity.id,
                rights.epoch,
                operation.data.resource,
                operation.data.action === "track"
                  ? operation.data.tracking
                  : undefined,
              );
              if (!resources.length) return denied;
            }
            return {
              body: {
                step: "panel",
                label: session.label,
                assist: rights.superAdmin,
                revision: rights.revision,
                resources,
                remaining:
                  Math.min(session.last + idle, session.start + absolute) - now,
              },
            };
          }
          if (attempt && !initial?.member && action !== "login")
            return refuseAdmission(attempt.token);
          if (action === "choose" && attempt?.phase === "choose") {
            const options = attempt.options;
            if (!options?.includes(choice)) return denied;
            const identity = await authorize(attempt);
            if (!(await mayAdmit(identity.id)))
              return refuseAdmission(attempt.token);
            now = clock();
            prune(state, now, audit);
            if (!state.attempts.includes(attempt)) return expired;
            // A logout, expiry or another replacement may have changed the list.
            // admit uses the current locked row and rotates the attempt on refresh.
            if (
              state.sessions.length < 2 ||
              state.sessions.some((s) => s.device === deviceKey)
            )
              return admit(attempt);
            const old = state.sessions.find((s) => s.choice === choice);
            if (!old || state.sessions.some((s) => !options.includes(s.choice)))
              return admit(attempt);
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
            const rights = await synchronize(state, access);
            if (!rights?.active || !rights.member)
              return refuseAdmission(token);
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
            if (state.recovery) {
              // Auth may have verified the candidate before the local commit failed.
              if (user.factor && user.factor === state.recovery.candidate) {
                item.factor = user.factor;
                return issue(item, { step: "totp" });
              }
              if (
                lookup === key &&
                attempt &&
                (attempt.phase === "replace" || attempt.phase === "enroll") &&
                item.start - attempt.start < ttl
              ) {
                item.start = attempt.start;
                item.factor = attempt.factor;
                item.phase = "replace";
                return issue(item, { step: "resume" });
              }
            }
            item.factor = state.factor;
            if (state.recovery || state.factor !== user.factor) {
              item.phase = "recover";
              return issue(item, { step: "recover" });
            }
            return issue(item, { step: "totp" });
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
            if (!(await mayAdmit(identity.id))) return refuseAdmission(token);
            now = clock();
            if (now - attempt.start >= ttl) return expired;
            const first =
              attempt.phase === "enroll" ||
              attempt.factor === state.recovery?.candidate;
            attempt.token = token;
            attempt.start = now;
            recordConfirmation();
            state.failures = state.lastFailure = state.blockedUntil = 0;
            state.factor = attempt.factor;
            let codes: string[] | undefined;
            if (first) {
              delete state.recovery;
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
          if (attempt.phase === "replace") {
            if (action !== "recover" || code) return denied;
            return { body: { step: "resume" } };
          }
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
              const index = state.codes.indexOf(
                hash("recovery", code.trim().toLowerCase()),
              );
              if (index < 0) throw new Invalid();
              state.codes.splice(index, 1);
            }
            // Commit the single-use proof before any external side effect.
            // A cancelled or timed-out attempt never restores that proof.
            state.recovery ??= { name: "ORUVI-" + randomUUID() };
            state.attempts = [attempt];
            delete attempt.approved;
            delete attempt.ticket;
            attempt.phase = "replace";
            audit("recovery");
            return { body: { step: "resume" } };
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
      related,
    );
    if (revokeAfterCommit)
      await provider.revoke(revokeAfterCommit, true).catch(() => undefined);
    if (action === "recover" && response.body.step === "resume") {
      // Reacquire the same row after commit. Cancellation or another proof
      // can supersede this request between the two transactions.
      return store.run(key, meta, async (state, audit, access) => {
        const rights = await synchronize(state, access);
        if (!rights?.active) return expired;
        prune(state, clock(), audit);
        const attempt = state.attempts.find(
          (a) =>
            a.phase === "replace" &&
            a.proof === proof &&
            a.device === deviceKey,
        );
        const recovery = state.recovery;
        if (!attempt || !recovery || !state.id || !state.factor) return expired;
        if (!rights.member) {
          state.attempts = state.attempts.filter((a) => a !== attempt);
          audit("denied");
          await provider
            .revoke(attempt.token, false)
            .catch(() => audit("unavailable"));
          return { body: denied.body, cookie: "" };
        }
        if (state.blockedUntil > clock()) return denied;
        const timedOut = () => clock() - attempt.start >= ttl;
        try {
          const actual = await provider.inspect(attempt.token);
          if (actual.id !== state.id || accountKey(actual.email) !== key)
            throw new Invalid();
          if (timedOut()) return expired;
          if (
            actual.factor &&
            actual.factor === recovery.candidate &&
            actual.factor !== attempt.factor
          ) {
            attempt.factor = actual.factor;
            attempt.phase = "totp";
            return { body: { step: "totp" } };
          }
          if (actual.factor) {
            if (
              actual.factor !== state.factor &&
              actual.factor !== recovery.candidate
            )
              throw new Invalid();
            await provider.remove(state.id, actual.factor);
          }
          // A lost enrollment response can leave an unverified factor.
          // Never remove an unrelated factor or persist its QR/secret.
          for (const pending of actual.pending ?? []) {
            if (pending.name !== recovery.name) continue;
            if (timedOut()) return expired;
            await provider.remove(state.id, pending.id);
          }
          if (timedOut()) return expired;
          const { factor, qr, setupKey } = await provider.enroll(
            attempt.token,
            recovery.name,
          );
          recovery.candidate = factor;
          if (timedOut()) return expired;
          attempt.factor = factor;
          attempt.phase = "enroll";
          return issue(attempt, {
            step: "enroll",
            qr,
            ...(setupKey ? { setupKey, account: actual.email } : {}),
          });
        } catch (error) {
          if (error instanceof Invalid || timedOut()) {
            state.attempts = state.attempts.filter((a) => a !== attempt);
            audit("expired");
            return expired;
          }
          audit("unavailable");
          return { body: { step: "unavailable", retryRecovery: true } };
        }
      });
    }
    return response;
  }
  return dispatch;
}
