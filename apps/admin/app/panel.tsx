"use client";
import { useState } from "react";
import { LogOut } from "lucide-react";
import type { Decision, Input } from "../src/auth";
import { navigate, offline, send } from "./request";
import { useSession } from "./use-session";

export function Panel({ session }: { session: Decision }) {
  return <SessionActions session={session} />;
}

export function AccessDenied({ back = false }: { back?: boolean }) {
  return <SessionActions back={back} />;
}

function SessionActions({
  session,
  back,
}: {
  session?: Decision;
  back?: boolean;
}) {
  const { locked, lock, exiting } = useSession(
    session ? (session.remaining ?? 0) : undefined,
    session?.revision,
  );
  const [busy, pending] = useState(false),
    [message, notify] = useState("");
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
      {session ? (
        <>
          <h1>Painel administrativo</h1>
          <p className="subtitle">Sessão ativa em {session.label}</p>
          <a className="secondary" href="/painel/prova">
            Consultar acompanhamento
          </a>
        </>
      ) : (
        <>
          <h1 role="alert">Acesso negado.</h1>
          {back && (
            <a className="secondary" href="/painel">
              Voltar
            </a>
          )}
        </>
      )}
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
      {session?.assist && (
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
