import { describe, it, vi, expect, afterEach } from "vitest";
import Private from "../app/painel/page";
import ProofPage from "../app/painel/prova/page";
import { handle } from "../src/server";
import { send } from "../app/request";
import { AccessDenied } from "../app/panel";
import { cookies } from "next/headers";
vi.mock("next/headers", () => ({
  cookies: vi.fn(),
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error("redirect " + path);
  },
}));
vi.mock("../src/server", () => ({
  cookieNames: () => ({ device: "device", auth: "auth" }),
  handle: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
describe("server page", () => {
  it("CT-002-003 no signed device cannot render protected content", async () => {
    vi.mocked(cookies).mockResolvedValue({
      get: () => undefined,
    } as unknown as Awaited<ReturnType<typeof cookies>>);
    await expect(Private()).rejects.toThrow("redirect /");
    await expect(
      ProofPage({ searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("redirect /");
    expect(handle).not.toHaveBeenCalled();
  });
  it("CT-002-009/010 distinguishes forbidden, expired, unavailable and authorized proof pages", async () => {
    vi.mocked(cookies).mockResolvedValue({
      get: (name: string) => ({ value: name }),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
    const page = (params = {}) =>
      ProofPage({ searchParams: Promise.resolve(params) });
    expect((await page({ profile: "super_admin" })).type).toBe(AccessDenied);
    expect(handle).not.toHaveBeenCalled();
    vi.mocked(handle).mockResolvedValue({ body: { step: "denied" } });
    for (const view of [await Private(), await page()])
      expect(view.type).toBe(AccessDenied);
    vi.mocked(handle).mockResolvedValue({ body: { step: "expired" } });
    await expect(page()).rejects.toThrow("redirect /?status=expired");
    vi.mocked(handle).mockResolvedValue({ body: { step: "unavailable" } });
    expect((await page()).props.children).toContain("indisponível");
    const id = "00000000-0000-4000-8000-000000000101";
    const row = {
      id,
      organization: id,
      city: "Canoas",
      editable: false,
      label: "Prova",
    };
    vi.mocked(handle).mockResolvedValue({
      body: { step: "panel", resources: [row], remaining: 1000 },
    });
    expect((await page({ id })).props.records).toEqual([row]);
    expect(handle).toHaveBeenLastCalledWith(
      { action: "proof", resource: id },
      expect.any(Headers),
      "auth",
      "device",
    );
  });
  it.each(["expired", "unavailable", "panel"] as const)(
    "CT-002-001/005/006 %s requires a confirmed session",
    async (step) => {
      vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => ({ value: name }),
      } as unknown as Awaited<ReturnType<typeof cookies>>);
      vi.mocked(handle).mockResolvedValue({ body: { step } });
      if (step === "panel")
        expect((await Private()).props.session.step).toBe("panel");
      else await expect(Private()).rejects.toThrow("redirect /?status=" + step);
      expect(handle).toHaveBeenCalledWith(
        { action: "check" },
        expect.any(Headers),
        "auth",
        "device",
      );
    },
  );
  it("CT-002-006 errors do not escape to client", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockRejectedValueOnce(new Error("private"))
        .mockResolvedValueOnce(Response.json({ step: "totp" })),
    );
    expect(await send({ action: "login" })).toEqual({ step: "unavailable" });
    expect(await send({ action: "login" })).toEqual({ step: "totp" });
  });
});
