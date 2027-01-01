import { test, expect, type Browser, type Page } from "@playwright/test";

const origin = "http://127.0.0.1:3427";
const id = (n: number) =>
  "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const proof = (n: number) => ({ action: "proof", resource: id(n) });
const track = (n: number) => ({
  action: "track",
  resource: id(n),
  tracking: "reviewed",
});
const account = (n: number) => "role" + n + "@example.invalid";
const change = (code: string, command: object) => ({
  action: "change",
  code,
  change: command,
});
async function post(page: Page, data: object, status = 200) {
  const reply = await page.request.post(origin + "/api/auth", {
    headers: { origin },
    data,
  });
  expect(reply.status()).toBe(status);
  expect(reply.headers()["cache-control"]).toContain("no-store");
  const body = await reply.json();
  if (status === 403) expect(body).toEqual({ step: "denied" });
  if (status === 401) expect(body).toEqual({ step: "expired" });
  return body;
}
async function start(browser: Browser, n: number, complete = true) {
  const page = await browser.newPage();
  const refused = [8, 9, 13].includes(n);
  const login = await post(
    page,
    {
      action: "login",
      email: account(n),
      password: "synthetic",
    },
    refused ? 403 : 200,
  );
  expect(login.step).toBe(refused ? "denied" : "totp");
  if (complete && !refused)
    expect((await post(page, { action: "verify", code: "123456" })).step).toBe(
      "panel",
    );
  return page;
}
async function deniedPage(page: Page, path = "/painel/prova") {
  const response = await page.goto(origin + path);
  await expect(page.locator("main [role=alert]")).toHaveText("Acesso negado.");
  await expect(
    page.getByRole("button", { name: "Sair deste dispositivo" }),
  ).toBeVisible();
  expect(await response!.text()).not.toMatch(
    /Prova 10|Painel administrativo|commissionCents|transferCents/,
  );
}
test("CT-002-008 · no session, no page or operation", async ({ page }) => {
  expect(
    (
      await page.request.get(origin + "/painel/prova", { maxRedirects: 0 })
    ).status(),
  ).toBe(307);
  await post(page, proof(101), 401);
  await post(page, track(101), 401);
});

for (const [user, fields, canWrite] of [
  [
    1,
    [
      "tracking",
      "diagnosis",
      "contractCents",
      "payment",
      "commissionCents",
      "transferCents",
    ],
    true,
  ],
  [2, ["tracking"], true],
  [3, ["contractCents", "payment", "commissionCents"], false],
  [4, ["contractCents", "payment", "commissionCents", "transferCents"], false],
  [5, ["tracking"], true],
  [6, ["diagnosis"], false],
  [
    7,
    [
      "tracking",
      "diagnosis",
      "contractCents",
      "payment",
      "commissionCents",
      "transferCents",
    ],
    false,
  ],
] as const) {
  test(
    "CT-002-007/009 · profile " + user + " on SSR, list, read and write",
    async ({ browser }) => {
      const page = await start(browser, user);
      const url = "/painel/prova?id=" + id(101);
      const response = await page.goto(origin + url);
      expect(response?.headers()["cache-control"]).toContain("no-store");
      await expect(
        page.getByRole("heading", { name: "Prova 101" }),
      ).toBeVisible();
      const button = page.getByRole("button", { name: /Marcar como/ });
      await expect(button).toHaveCount(canWrite ? 1 : 0);
      const expected = [
        "id",
        "label",
        "city",
        "organization",
        "editable",
        ...fields,
      ].sort();
      const [record] = (await post(page, proof(101))).resources;
      expect(Object.keys(record).sort()).toEqual(expected);
      expect(record.id).toBe(id(101));
      expect(record.editable).toBe(canWrite);
      const labels = {
        tracking: "Acompanhamento ·",
        diagnosis: "Diagnóstico ·",
        contractCents: "Contrato ·",
        payment: "Pagamento ·",
        commissionCents: "Comissão ·",
        transferCents: "Repasse ·",
      };
      for (const [name, label] of Object.entries(labels))
        await expect(page.getByText(label, { exact: false })).toHaveCount(
          expected.includes(name) ? 1 : 0,
        );
      const { resources } = await post(page, { action: "proof" });
      expect(resources).toHaveLength(user === 1 ? 6 : user === 3 ? 2 : 3);
      if (user === 3) {
        expect(resources[1].commissionCents).toBeUndefined();
        await post(page, proof(103), 403);
        await deniedPage(page, "/painel/prova?id=" + id(103));
      }
      if (canWrite) {
        if (user === 1) {
          await button.click();
          await expect(
            page.getByText("Acompanhamento · Revisado").first(),
          ).toBeVisible();
        }
        expect((await post(page, track(101))).resources[0].tracking).toBe(
          "reviewed",
        );
        await post(page, { ...track(101), tracking: "pending" });
      } else await post(page, track(101), 403);
      if (user !== 1) {
        for (const foreign of [104, 105]) {
          await post(page, proof(foreign), 403);
          await post(page, track(foreign), 403);
          await deniedPage(page, "/painel/prova?id=" + id(foreign));
        }
        await post(
          page,
          change("654320", { kind: "disable", subject: id(1) }),
          403,
        );
        await page.goto(origin + "/painel");
        await expect(page.getByText("Recuperação assistida")).toHaveCount(0);
        for (const action of ["approve", "deny"])
          await post(
            page,
            { action, email: account(1), ticket: "a".repeat(24) },
            403,
          );
      } else {
        await post(page, track(106));
        expect((await post(page, proof(106))).resources[0].tracking).toBe(
          "reviewed",
        );
      }
      await post(page, { action: "logout" });
      await page.close();
    },
  );
}
test("CT-002-009/010 · missing, disabled, suspended, mixed and national scopes", async ({
  browser,
}) => {
  for (const user of [8, 9, 13]) {
    const page = await start(browser, user);
    expect((await page.context().cookies(origin)).length).toBe(0);
    for (const route of ["/painel", "/painel/prova"])
      expect(
        (await page.request.get(origin + route, { maxRedirects: 0 })).status(),
      ).toBe(307);
    await post(page, proof(101), 401);
    await page.close();
  }
  const mixed = await start(browser, 12);
  expect((await post(mixed, proof(101))).resources[0].contractCents).toBe(
    12500,
  );
  const [support] = (await post(mixed, proof(104))).resources;
  expect(support.diagnosis).toBeDefined();
  expect(support.contractCents).toBeUndefined();
  await post(mixed, proof(102), 403);
  await post(mixed, track(104), 403);
  for (const [user, size, allowed, denied] of [
    [16, 2, 105, 101],
    [17, 4, 104, 106],
    [18, 4, 104, 105],
  ]) {
    const page = await start(browser, user);
    expect((await post(page, { action: "proof" })).resources).toHaveLength(
      size,
    );
    await post(page, proof(allowed));
    await post(page, proof(denied), 403);
    await page.close();
  }
  await mixed.close();
});

test("CT-002-012 · reject forged scope and mixed updates before any writes", async ({
  browser,
}) => {
  const page = await start(browser, 2);
  for (const forged of [
    { profile: "super_admin" },
    { organization: id(202) },
    { city: "Porto Alegre" },
    { assigned: id(2) },
    { owner: id(2) },
    { transferCents: 10 },
  ]) {
    await post(page, { ...track(101), ...forged }, 403);
    expect((await post(page, proof(101))).resources[0].tracking).toBe(
      "pending",
    );
    await post(page, proof(105), 403);
  }
  for (const action of ["create", "delete", "approvePayment"])
    await post(page, { action, resource: id(101) }, 403);
  await deniedPage(page, "/painel/prova?profile=super_admin");
  await post(page, { action: "logout" });
  await page.close();
});

test("CT-002-011/012 · fresh TOTP, two sessions, partial revocation, removal and account termination", async ({
  browser,
}) => {
  const manager = await start(browser, 1),
    a = await start(browser, 15),
    b = await start(browser, 15);
  const pending = await start(browser, 15, false);
  const revoked = await start(browser, 15, false);
  const remove = { kind: "remove", subject: id(15), link: id(315) };
  await post(manager, { action: "change", change: remove }, 403);
  for (const code of ["000000", "123456"])
    await post(manager, change(code, remove), 403);
  await post(a, track(101));
  await a.goto(origin + "/painel/prova?id=" + id(101));
  await expect(
    a.getByRole("button", { name: "Marcar como pendente" }),
  ).toBeVisible();
  expect((await post(manager, change("654320", remove))).step).toBe("done");
  for (const p of [a, b]) {
    await post(p, track(101), 403);
    expect((await post(p, proof(101))).resources[0].diagnosis).toBeDefined();
  }
  await a.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(a).toHaveURL(/\/painel$/);
  await expect(a.getByRole("button", { name: /Marcar como/ })).toHaveCount(0);
  const last = { ...remove, link: id(415) };
  await post(manager, change("654320", last), 403);
  await post(manager, change("654321", last));
  for (const p of [a, b]) await post(p, proof(101), 403);
  await post(revoked, { action: "verify", code: "123456" }, 403);
  await post(revoked, { action: "check" }, 401);
  await revoked.close();
  await deniedPage(a, "/painel");
  await deniedPage(b);
  const grant = {
    kind: "assign",
    subject: id(15),
    link: id(315),
    profile: "support",
    cities: ["Canoas"],
    national: false,
    organization: id(201),
  };
  await post(manager, change("654322", grant));
  for (const p of [a, b]) await post(p, proof(101));
  await post(manager, change("654323", { kind: "disable", subject: id(15) }));
  await post(manager, change("654324", { kind: "enable", subject: id(15) }));
  for (const p of [a, b]) await post(p, proof(101), 401);
  expect(await post(pending, { action: "verify", code: "123456" })).toEqual({
    step: "expired",
  });
  const fresh = await start(browser, 15);
  await post(fresh, proof(101));
  await post(manager, { action: "logout" });
  for (const p of [manager, a, b, pending, fresh]) await p.close();
});

test("TS-002-002 REV-002 · logout after suspension closes the session even if the grant returns", async ({
  browser,
}) => {
  const actor = await start(browser, 1),
    guest = await start(browser, 5);
  const subject = id(5),
    link = id(305);
  await post(actor, change("654328", { kind: "suspend", subject, link }));
  await deniedPage(guest, "/painel");
  await guest.getByRole("button", { name: "Sair deste dispositivo" }).click();
  await expect(guest.locator("#password")).toBeVisible();
  await post(
    actor,
    change("654329", {
      kind: "assign",
      subject,
      link,
      profile: "operations",
      organization: id(201),
      cities: ["Canoas"],
      national: false,
    }),
  );
  await post(guest, { action: "check" }, 401);
  await post(actor, { action: "logout" });
  await actor.close();
  await guest.close();
});

test("CT-002-009 · only a second active Super Admin may decide, followed by a new factor", async ({
  browser,
}) => {
  const first = await start(browser, 1),
    requester = await start(browser, 1, false);
  const request = async () => ({
    action: "approve",
    email: account(1),
    ticket: (await post(requester, { action: "request" })).ticket,
  });
  const initial = await request();
  await post(first, initial, 403);
  const regular = await start(browser, 2);
  for (const action of ["approve", "deny"])
    await post(regular, { ...initial, action }, 403);
  const grant = {
    kind: "assign",
    subject: id(14),
    link: id(314),
    profile: "super_admin",
    organization: null,
    cities: [],
    national: false,
  };
  await post(first, change("654325", grant));
  const second = await start(browser, 14);
  await post(
    first,
    change("654326", { kind: "suspend", subject: id(14), link: id(314) }),
  );
  await post(second, initial, 403);
  await post(first, change("654327", grant));
  expect((await post(second, { ...initial, action: "deny" })).step).toBe(
    "done",
  );
  expect((await post(requester, { action: "recover" })).step).toBe("denied");
  expect((await post(second, await request())).step).toBe("done");
  expect((await post(requester, { action: "recover" })).step).toBe("enroll");
  await post(requester, proof(101), 401);
  expect(
    (await post(requester, { action: "verify", code: "123456" })).step,
  ).toBe("codes");
  await post(requester, proof(101));
  for (const p of [first, regular, second, requester]) await p.close();
});
