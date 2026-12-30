"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Mail,
  LockKeyhole,
  ShieldCheck,
  Eye,
  EyeOff,
  LoaderCircle,
} from "lucide-react";
import type { Decision, Input } from "../src/auth";
import { navigate, offline, send } from "./request";
import { useSession } from "./use-session";

const titles = {
  login: ["Acesse sua conta", "Entre com seu e-mail e senha para continuar."],
  enroll: [
    "Vincule o autenticador",
    "Leia o QR Code no aplicativo autenticador e confirme o código de seis dígitos.",
  ],
  totp: [
    "Verifique sua identidade",
    "Digite o código de seis dígitos do aplicativo autenticador.",
  ],
  recover: [
    "Recupere o acesso",
    "Use um código de recuperação para vincular um novo autenticador.",
  ],
  resume: [
    "Retome a vinculação",
    "Continue neste dispositivo sem repetir o código de recuperação. Se cancelar ou a tentativa expirar, use outro código ou solicite verificação assistida.",
  ],
  waiting: [
    "Verificação assistida",
    "Apresente a referência abaixo a outro administrador autorizado pelo canal interno. Ele deverá validar sua identidade.",
  ],
  choose: [
    "Escolha uma sessão",
    "Dois dispositivos estão conectados. Escolha qual desconectar para continuar.",
  ],
  codes: [
    "Guarde seus códigos",
    "Cada código de recuperação só pode ser usado uma vez. Guarde-os em um lugar seguro. Eles não serão exibidos novamente.",
  ],
  help: [
    "Esqueceu a senha?",
    "Procure o responsável pelo acesso administrativo. Os códigos de recuperação substituem apenas o autenticador.",
  ],
};
type Screen = keyof typeof titles;
export function Login() {
  const [screen, go] = useState<Screen>("login"),
    [data, setData] = useState<Decision>();
  const [show, toggle] = useState(false),
    [busy, setBusy] = useState(false),
    [error, warn] = useState("");
  const locked = useRef(false),
    heading = useRef<HTMLHeadingElement>(null);
  const { locked: expired } = useSession(
    screen === "codes" ? (data?.remaining ?? 0) : undefined,
  );
  useEffect(() => {
    const status = new URLSearchParams(location.search).get("status");
    if (status)
      warn(
        status === "unavailable"
          ? offline
          : "Sessão encerrada. Entre novamente.",
      );
  }, []);
  useEffect(() => {
    if (screen !== "login") heading.current?.focus();
  }, [screen]);
  function move(to: Screen) {
    go(to);
    warn("");
    toggle(false);
  }
  async function run(input: Input) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    warn("");
    const body = await send(input);
    locked.current = false;
    setBusy(false);
    if (body.step === "panel") {
      navigate("/painel");
      return;
    }
    if (body.step === "unavailable") {
      if (body.retryRecovery) {
        setData(undefined);
        move("resume");
      }
      warn(offline);
      return;
    }
    if (body.step === "denied") {
      warn(
        screen === "login"
          ? "Não foi possível entrar. Confira seus dados e tente novamente."
          : screen === "waiting"
            ? "Identidade não confirmada. Solicite nova verificação."
            : "Código inválido ou expirado. Tente novamente.",
      );
      return;
    }
    if (body.step === "expired" || body.step === "signedOut") {
      setData(undefined);
      move("login");
      if (body.step === "expired") warn("Sessão encerrada. Entre novamente.");
      return;
    }
    if (body.step in titles) {
      setData(body);
      move(body.step as Screen);
      if (screen === "choose" && body.step === "choose") {
        warn("As sessões mudaram. Confira as opções e escolha novamente.");
        heading.current?.focus();
      }
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<
      string,
      string
    >;
    if (screen === "codes") {
      navigate("/painel");
      return;
    }
    if (screen === "login")
      void run({
        action: "login",
        email: values.email,
        password: values.password,
      });
    else if (screen === "choose")
      void run({ action: "choose", choice: values.choice });
    else if (
      screen === "recover" ||
      screen === "waiting" ||
      screen === "resume"
    )
      void run({ action: "recover", code: values.code });
    else void run({ action: "verify", code: values.code });
  }
  const login = screen === "login",
    verify = screen === "totp" || screen === "enroll",
    recovering = screen === "recover";
  if (expired) return null;
  return (
    <section className="content">
      <h1 ref={heading} tabIndex={-1}>
        {titles[screen][0]}
      </h1>
      <p className="subtitle">{titles[screen][1]}</p>
      <form
        key={
          screen === "choose"
            ? data?.options?.map((o) => o.choice).join()
            : screen
        }
        onSubmit={submit}
        method="post"
        aria-busy={busy}
      >
        {login && (
          <>
            <label htmlFor="email">E-mail</label>
            <div className="field">
              <Mail />
              <input
                autoComplete="username"
                type="email"
                name="email"
                id="email"
                required
                maxLength={254}
              />
            </div>
            <div className="pair">
              <label htmlFor="password">Senha</label>
              <button
                className="link"
                disabled={busy}
                type="button"
                onClick={() => move("help")}
              >
                Esqueci minha senha
              </button>
            </div>
            <div className="field">
              <LockKeyhole />
              <input
                required
                maxLength={1024}
                id="password"
                name="password"
                autoComplete="current-password"
                type={show ? "text" : "password"}
              />
              <button
                type="button"
                aria-label={show ? "Ocultar senha" : "Mostrar senha"}
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </>
        )}
        {verify && screen === "enroll" && (
          <img
            className="qr"
            src={data?.qr}
            alt="QR Code para vincular o aplicativo autenticador"
          />
        )}
        {(verify || recovering) && (
          <>
            <label htmlFor="code">
              {verify ? "Código do autenticador" : "Código de recuperação"}
            </label>
            <div className="field">
              <ShieldCheck />
              <input
                id="code"
                name="code"
                autoComplete="one-time-code"
                inputMode={verify ? "numeric" : "text"}
                required
                maxLength={verify ? 6 : 80}
                pattern={verify ? "[0-9]{6}" : undefined}
              />
            </div>
          </>
        )}
        {screen === "codes" && (
          <ul className="codes">
            {data?.codes?.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        )}
        {screen === "waiting" && <p className="ticket">{data?.ticket}</p>}
        {screen === "choose" &&
          data?.options?.map((item) => (
            <label key={item.choice} className="choice">
              <input type="radio" name="choice" value={item.choice} required />
              <span>
                {item.label}
                <small>{new Date(item.start).toLocaleString("pt-BR")}</small>
              </span>
            </label>
          ))}
        {error && <p role="alert">{error}</p>}
        {screen !== "help" && (
          <button type="submit" className="primary" disabled={busy}>
            {busy ? (
              <>
                <LoaderCircle className="animate-spin" />
                Aguarde…
              </>
            ) : (
              <>
                {login
                  ? "Entrar"
                  : screen === "choose"
                    ? "Desconectar e entrar"
                    : screen === "resume"
                      ? "Retomar vinculação"
                      : screen === "codes"
                        ? "Guardei os códigos"
                        : screen === "waiting"
                          ? "Consultar verificação"
                          : "Continuar"}
                <ArrowRight />
              </>
            )}
          </button>
        )}
        {screen === "totp" && (
          <button
            className="link extra"
            disabled={busy}
            type="button"
            onClick={() => move("recover")}
          >
            Perdi o autenticador
          </button>
        )}
        {recovering && (
          <button
            className="link extra"
            type="button"
            disabled={busy}
            onClick={() => run({ action: "request" })}
          >
            Não tenho códigos de recuperação
          </button>
        )}
        {!login && screen !== "codes" && (
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={() =>
              screen === "help" ? move("login") : run({ action: "cancel" })
            }
          >
            {screen === "help" ? "Voltar à entrada" : "Cancelar"}
          </button>
        )}
      </form>
      <p className="restricted">
        <ShieldCheck /> Acesso restrito a administradores
      </p>
    </section>
  );
}
