"use client";
import { useState } from "react";
import type { Resource } from "../../../src/access";
import { navigate, offline, send } from "../../request";
import { useSession } from "../../use-session";
import { AccessDenied } from "../../panel";

const money = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
export function Proof({
  records,
  remaining,
  revision,
}: {
  records: Resource[];
  remaining: number;
  revision?: number;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"denied" | "unavailable">();
  const { locked } = useSession(error ? undefined : remaining, revision);
  async function update(row: Resource) {
    setBusy(true);
    const result = await send({
      action: "track",
      resource: row.id,
      tracking: row.tracking === "pending" ? "reviewed" : "pending",
    });
    if (result.step === "panel") return navigate("/painel/prova");
    if (result.step === "expired") return navigate("/?status=expired");
    setError(result.step === "unavailable" ? "unavailable" : "denied");
    setBusy(false);
  }
  if (locked) return null;
  if (error === "denied") return <AccessDenied back />;
  if (error)
    return (
      <p role="alert">
        {offline}{" "}
        <a className="secondary" href="/painel">
          Voltar
        </a>
      </p>
    );
  return (
    <section className="content proof">
      <a href="/painel">Voltar ao painel</a>
      <h1>Acompanhamento</h1>
      <p className="subtitle">Registros sintéticos para validação de acesso</p>
      {records.map((row) => (
        <article key={row.id}>
          <h2>{row.label}</h2>
          <p>{row.city}</p>
          {row.tracking && (
            <p>
              Acompanhamento ·{" "}
              {row.tracking === "pending" ? "Pendente" : "Revisado"}
            </p>
          )}
          {row.diagnosis !== undefined && <p>Diagnóstico · {row.diagnosis}</p>}
          {row.contractCents !== undefined && (
            <p>Contrato · {money.format(row.contractCents / 100)}</p>
          )}
          {row.payment !== undefined && <p>Pagamento · {row.payment}</p>}
          {row.commissionCents !== undefined && (
            <p>Comissão · {money.format(row.commissionCents / 100)}</p>
          )}
          {row.transferCents !== undefined && (
            <p>Repasse · {money.format(row.transferCents / 100)}</p>
          )}
          {row.editable && (
            <button
              className="primary"
              disabled={busy}
              onClick={() => update(row)}
            >
              {row.tracking === "pending"
                ? "Marcar como revisado"
                : "Marcar como pendente"}
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
