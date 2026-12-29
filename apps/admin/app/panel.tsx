"use client";
import { useEffect, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import type { Decision, Input } from "../src/auth";
import { navigate, offline, send } from "./request";

export function Panel({ session }: { session: Decision }) {
  const [locked, lock] = useState(false),
    [busy, pending] = useState(false),
    [message, notify] = useState("");
  const deadline = useRef(Date.now() + (session.remaining ?? 0));
  const exiting = useRef(false);
  useEffect(() => {
    let alive = true,
      last = 0,
      inFlight = false;
    const end = (reason: string) => {
      alive = false;
      lock(true);
      navigate("/?status=" + reason);
    };
    const tick = async (e?: Event) => {
      if (!alive || exiting.current) return;
      if (Date.now() >= deadline.current) {
        end("expired");
        return;
      }
      const active = e?.isTrusted && e.type !== "visibilitychange";
      if (inFlight || (active && Date.now() - last < 15000)) return;
      if (active) last = Date.now();
      inFlight = true;
      const before = Date.now();
      const reply = await send({ action: active ? "touch" : "check" });
      inFlight = false;
      // An activity request queued by the click may finish after logout.
      if (!alive || exiting.current) return;
      if (reply.step !== "panel") {
        end(reply.step);
        return;
      }
      deadline.current = before + (reply.remaining ?? 0);
    };
    const hide = () => {
      document.body.style.visibility = "hidden";
    };
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, tick));
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", back);
    const timer = setInterval(tick, 30000);
    const timeout = setInterval(() => {
      if (alive && !exiting.current && Date.now() >= deadline.current)
        end("expired");
    }, 500);
    return () => {
      alive = false;
      clearInterval(timer);
      clearInterval(timeout);
      events.forEach((ev) => window.removeEventListener(ev, tick));
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", back);
    };
  }, []);
  async function act(input: Input) {
    if (exiting.current) return;
    exiting.current = input.action === "logout" || input.action === "logoutAll";
    pending(true);
    const result = await send(input);
    pending(false);
    if (result.step === "signedOut" || result.step === "expired") {
      lock(true);
      navigate("/");
      return;
    }
    exiting.current = false;
    notify(
      result.step === "done"
        ? "Decisão registrada."
        : result.step === "unavailable"
          ? offline
          : "Solicitação inválida ou expirada.",
    );
  }
  if (locked) return null;
  return (
    <section className="content">
      <h1>Painel administrativo</h1>
      <p className="subtitle">Sessão ativa em {session.label}</p>
      <button
        disabled={busy}
        className="primary"
        onClick={() => act({ action: "logout" })}
      >
        Sair deste dispositivo <LogOut />
      </button>
      <button
        disabled={busy}
        className="secondary"
        onClick={() => act({ action: "logoutAll" })}
      >
        Sair de todos os dispositivos
      </button>
      {session.assist && (
        <details>
          <summary>Recuperação assistida</summary>
          <p className="subtitle">
            Valide a identidade por um canal independente antes de autorizar a
            troca.
          </p>
          <form
            method="post"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const action = (
                (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
              ).value;
              void act({
                action,
                email: String(f.get("email")),
                ticket: String(f.get("ticket")),
              });
            }}
          >
            <label>
              E-mail da conta
              <input name="email" type="email" required />
            </label>
            <label>
              Referência
              <input name="ticket" required pattern="[0-9a-f]{24}" />
            </label>
            <button className="primary" disabled={busy} value="approve">
              Confirmei a identidade
            </button>
            <button className="secondary" disabled={busy} value="deny">
              Recusar
            </button>
          </form>
        </details>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
