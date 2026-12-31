// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
} from "@testing-library/react";
import { Login } from "../app/login";
import { Panel } from "../app/panel";
import { Proof } from "../app/painel/prova/proof";
import { Theme } from "../app/theme";
import Page from "../app/page";
import * as api from "../app/request";
import type { Decision } from "../src/auth";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
const button = (name: string) => screen.getByRole("button", { name });
it("CT-002-011 hides stale actions as soon as an open session observes a permission change", async () => {
  const { next, navigate } = mock();
  const session = {
    step: "panel" as const,
    remaining: 60000,
    assist: true,
    revision: 1,
  };
  render(<Panel session={session} />);
  expect(screen.getByText("Recuperação assistida")).toBeTruthy();
  const update = { ...session, assist: false, revision: 2 };
  next(update);
  await act(async () => {
    fireEvent(document, new Event("visibilitychange"));
  });
  expect(screen.queryByText("Recuperação assistida")).toBeNull();
  expect(navigate).toHaveBeenCalledWith("/painel");
});
it.each(["panel", "denied", "unavailable", "expired"] as const)(
  "CT-002-007/009 handles a %s update without exposing stale content",
  async (step) => {
    const { send, next, navigate } = mock();
    next({ step });
    const row = {
      id: "record",
      label: "Registro",
      city: "Canoas",
      organization: "org",
      tracking: "pending" as const,
      editable: true,
      diagnosis: "healthy",
      contractCents: 100,
      payment: "Pago",
      commissionCents: 1,
      transferCents: 2,
    };
    render(
      <Proof
        records={[row, { ...row, id: "another", editable: false }]}
        remaining={60000}
      />,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await click("Marcar como revisado");
    expect(send).toHaveBeenCalledWith({
      action: "track",
      resource: row.id,
      tracking: "reviewed",
    });
    if (step === "panel")
      expect(navigate).toHaveBeenCalledWith("/painel/prova");
    else if (step === "expired")
      expect(navigate).toHaveBeenCalledWith("/?status=expired");
    else {
      expect(screen.queryAllByText(row.label)).toHaveLength(0);
      expect(screen.getByRole("alert").textContent).toContain(
        step === "denied" ? "negado" : "indisponível",
      );
      if (step === "denied") {
        next({ step: "signedOut" });
        await click("Sair deste dispositivo");
        expect(send).toHaveBeenLastCalledWith({ action: "logout" });
        expect(navigate).toHaveBeenCalledWith("/");
      }
    }
  },
);
const click = async (name: string) =>
  act(async () => {
    fireEvent.click(button(name));
  });
function mock() {
  const send = vi.spyOn(api, "send");
  const navigate = vi.spyOn(api, "navigate").mockImplementation(() => {});
  const next = (decision: Decision) => send.mockResolvedValueOnce(decision);
  return { send, navigate, next };
}
async function submit() {
  await act(async () => {
    fireEvent.submit(document.querySelector("form")!);
  });
}
it("CT-002-001/002/006 empty form, password toggle, help, errors, retry and theme", async () => {
  const { next } = mock();
  render(
    <>
      <Page />
      <Theme />
    </>,
  );
  const password = screen.getByLabelText("Senha") as HTMLInputElement;
  expect(password.value).toBe("");
  await click("Mostrar senha");
  expect(password.type).toBe("text");
  await click("Esqueci minha senha");
  await click("Voltar à entrada");
  await click("Claro");
  expect(document.documentElement.dataset.theme).toBe("light");
  next({ step: "denied" });
  await submit();
  expect(screen.getByRole("alert").textContent).toContain("Confira");
  next({ step: "unavailable" });
  await submit();
  expect(screen.getByRole("alert").textContent).toContain("temporariamente");
});
it("CT-002-019 prevents duplicate submission and covers first enrollment", async () => {
  const { send, next, navigate } = mock();
  render(<Login />);
  let resolve!: (decision: Decision) => void;
  send.mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  await submit();
  await submit();
  expect(send).toHaveBeenCalledTimes(1);
  expect(button("Aguarde…").hasAttribute("disabled")).toBe(true);
  await act(async () =>
    resolve({ step: "enroll", qr: "data:image/svg+xml;base64,AAAA" }),
  );
  expect(screen.getByAltText(/QR Code/)).toBeTruthy();
  next({ step: "denied" });
  await submit();
  expect(screen.getByRole("alert").textContent).toContain("expirado");
  next({
    step: "codes",
    remaining: 1800000,
    codes: Array.from({ length: 10 }, (_, i) => String(i)),
  });
  await submit();
  expect(screen.getAllByRole("listitem")).toHaveLength(10);
  await submit();
  expect(navigate).toHaveBeenCalledWith("/painel");
});
it.each(["expired", "revoked"])(
  "CT-002-019/021 hides one-time codes when the session is %s",
  async (reason) => {
    const { next, navigate } = mock();
    render(<Login />);
    next({ step: "codes", codes: ["synthetic"], remaining: 1000 });
    vi.useFakeTimers();
    await submit();
    expect(screen.queryByText("synthetic")).toBeTruthy();
    if (reason === "expired") {
      await act(async () => vi.advanceTimersByTime(1000));
    } else {
      next({ step: "expired" });
      await act(async () => {
        fireEvent(document, new Event("visibilitychange"));
      });
    }
    expect(screen.queryByText("synthetic")).toBeNull();
    expect(navigate).toHaveBeenCalledWith("/?status=expired");
  },
);
it("CT-002-019/022 recovery, assisted rejection and cancel", async () => {
  const { next } = mock();
  render(<Login />);
  next({ step: "totp" });
  await submit();
  await click("Perdi o autenticador");
  next({ step: "waiting", ticket: "sample" });
  await click("Não tenho códigos de recuperação");
  next({ step: "denied" });
  await submit();
  expect(screen.getByRole("alert").textContent).toContain("Identidade");
  next({ step: "signedOut" });
  await click("Cancelar");
  next({
    step: "choose",
    options: [{ label: "Tablet", choice: "first", start: 1 }],
  });
  await submit();
  fireEvent.click(screen.getByRole("radio"));
  next({ step: "panel" });
  await submit();
});
it("REV-001 resumes an interrupted exchange without resending a code", async () => {
  const { next, send } = mock();
  render(<Login />);
  next({ step: "recover" });
  await submit();
  fireEvent.change(screen.getByLabelText("Código de recuperação"), {
    target: { value: "sample" },
  });
  next({ step: "unavailable", retryRecovery: true });
  await submit();
  expect(screen.queryByLabelText("Código de recuperação")).toBeNull();
  next({ step: "enroll", qr: "synthetic" });
  await click("Retomar vinculação");
  expect(send.mock.calls.at(-1)?.[0].code).toBeUndefined();
  expect(screen.getByAltText(/QR Code/)).toBeTruthy();
});
it("REV-002 asks for a fresh selection when the list changes", async () => {
  const { next } = mock();
  render(<Login />);
  const option = (choice: string) => ({ choice, label: choice, start: 1 });
  next({ step: "choose", options: [option("A"), option("B")] });
  await submit();
  fireEvent.click(screen.getAllByRole("radio")[0]);
  next({ step: "choose", options: [option("B"), option("D")] });
  await submit();
  expect(screen.getByRole("alert").textContent).toContain("sessões mudaram");
  expect(screen.queryByRole("radio", { checked: true })).toBeNull();
  expect(screen.getAllByRole("radio")).toHaveLength(2);
});
it("CT-002-004 ignores an expired poll that finishes after explicit logout", async () => {
  const { send, navigate } = mock();
  let resolve!: (d: Decision) => void;
  send
    .mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    )
    .mockResolvedValueOnce({ step: "signedOut" });
  render(<Panel session={{ step: "panel", remaining: 60000 }} />);
  fireEvent(document, new Event("visibilitychange"));
  await click("Sair deste dispositivo");
  await act(async () => resolve({ step: "expired" }));
  expect(navigate).toHaveBeenCalledTimes(1);
  expect(navigate).toHaveBeenCalledWith("/");
});
it("CT-002-021 blocks the interface at the deadline without activity", async () => {
  vi.useFakeTimers();
  const { navigate } = mock();
  render(<Panel session={{ step: "panel", remaining: 1000 }} />);
  await act(async () => vi.advanceTimersByTime(999));
  expect(navigate).not.toHaveBeenCalled();
  await act(async () => vi.advanceTimersByTime(1));
  expect(navigate).toHaveBeenCalledWith("/?status=expired");
  expect(screen.queryByRole("heading")).toBeNull();
});
it("CT-002-004/019 operator decision, passive check and logout", async () => {
  const { send, next, navigate } = mock();
  render(<Panel session={{ step: "panel", remaining: 50000, assist: true }} />);
  next({ step: "panel", remaining: 40000 });
  await act(async () => {
    fireEvent(document, new Event("visibilitychange"));
  });
  expect(send).toHaveBeenCalledWith({ action: "check" });
  fireEvent.change(screen.getByLabelText("E-mail da conta"), {
    target: { value: "admin@example.invalid" },
  });
  fireEvent.change(screen.getByLabelText("Referência"), {
    target: { value: "a".repeat(24) },
  });
  next({ step: "done" });
  await click("Confirmei a identidade");
  expect(screen.getByRole("status").textContent).toContain("registrada");
  next({ step: "signedOut" });
  await click("Sair deste dispositivo");
  expect(navigate).toHaveBeenCalledWith("/");
});

it("CT-002-019 manual setup is opt-in, supports copy and clears on cancel", async () => {
  const { next } = mock();
  const writeText = vi
    .fn()
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error("blocked"));
  const spy = vi
    .spyOn(window, "navigator", "get")
    .mockReturnValue({ clipboard: { writeText } } as unknown as Navigator);
  render(<Login />);
  next({
    step: "enroll",
    qr: "synthetic",
    setupKey: "JBSWY3DPEHPK3PXP",
    account: "test@example.invalid",
  });
  await submit();
  expect(screen.queryByText("JBSWY3DPEHPK3PXP")).toBeNull();
  expect(button("Abrir no autenticador")).toBeTruthy();
  await click("Não consegue escanear?");
  await click("Copiar chave");
  expect(writeText).toHaveBeenCalledWith("JBSWY3DPEHPK3PXP");
  expect(screen.getByRole("status").textContent).toContain("Chave copiada");
  await click("Copiar chave");
  expect(screen.getByRole("status").textContent).toContain("Selecione");
  next({ step: "signedOut" });
  await click("Cancelar");
  expect(screen.queryByText("JBSWY3DPEHPK3PXP")).toBeNull();
  spy.mockRestore();
});
