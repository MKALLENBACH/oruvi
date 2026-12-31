import type { Input, Decision } from "../src/auth";
export const offline = "Serviço temporariamente indisponível. Tente novamente.";
export async function send(input: Input): Promise<Decision> {
  try {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
    return await res.json();
  } catch {
    return { step: "unavailable" };
  }
}
export function navigate(url: string) {
  window.location.replace(url);
}
