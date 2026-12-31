"use client";
import { useEffect, useRef, useState } from "react";
import { navigate, send } from "./request";

export function useSession(remaining?: number, revision?: number) {
  const [locked, lock] = useState(false);
  const exiting = useRef(false);
  useEffect(() => {
    const hide = () => {
      document.body.style.visibility = "hidden";
    };
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", back);
    return () => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", back);
    };
  }, []);
  useEffect(() => {
    if (remaining === undefined) return;
    let deadline = Date.now() + remaining;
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
      if (Date.now() >= deadline) {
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
      if (
        reply.step === "denied" ||
        (reply.step === "panel" &&
          revision !== undefined &&
          revision !== reply.revision)
      ) {
        // Drop the previous projection without logging out a still-authorized device.
        alive = false;
        lock(true);
        navigate("/painel");
        return;
      }
      if (reply.step !== "panel") {
        end(reply.step);
        return;
      }
      deadline = before + (reply.remaining ?? 0);
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, tick));
    document.addEventListener("visibilitychange", tick);
    const timer = setInterval(tick, 30000);
    const timeout = setInterval(() => {
      if (alive && !exiting.current && Date.now() >= deadline) end("expired");
    }, 500);
    return () => {
      alive = false;
      clearInterval(timer);
      clearInterval(timeout);
      events.forEach((ev) => window.removeEventListener(ev, tick));
      document.removeEventListener("visibilitychange", tick);
    };
  }, [remaining, revision]);
  return { locked, lock, exiting };
}
