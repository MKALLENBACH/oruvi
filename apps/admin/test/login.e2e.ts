import { test, expect, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
const output = process.env.ADMIN_SCREENSHOTS;
async function login(
  page: Page,
  email = "test@example.invalid",
  password = "synthetic",
) {
  await page.getByLabel("E-mail").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}
async function confirm(page: Page) {
  await page.locator("#code").fill("123456");
  await page.getByRole("button", { name: "Continuar" }).click();
}
test("CT-002-001 · layout, themes, focus, labels and contrast", async ({
  page,
}) => {
  for (const [name, width, height] of [
    ["desktop", 1586, 992],
    ["tablet", 820, 1180],
    ["mobile", 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    for (const [title, slug] of [
      ["Claro", "light"],
      ["Automático", "auto"],
      ["Escuro", "dark"],
    ]) {
      const theme = page.getByRole("button", { name: title, exact: true });
      await theme.click();
      await expect(theme).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("html")).toHaveAttribute("data-theme", slug);
      await expect(page.getByLabel("E-mail")).toHaveValue("");
      await expect(page.locator("#password")).toHaveValue("");
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.querySelector("footer")!.getBoundingClientRect().bottom <=
              innerHeight + 1,
        ),
      ).toBe(true);
      const axe = await new AxeBuilder({ page })
        .withRules([
          "color-contrast",
          "label",
          "button-name",
          "document-title",
          "html-has-lang",
        ])
        .analyze();
      expect(axe.violations.map((v) => v.id)).toEqual([]);
      if (output) {
        mkdirSync(output, { recursive: true });
        await page.screenshot({
          path: join(output, name + "-" + slug + ".png"),
        });
      }
    }
    await page.getByRole("button", { name: "Automático" }).focus();
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("E-mail")).toBeFocused();
    expect(
      await page
        .locator(".field")
        .first()
        .evaluate((el) => getComputedStyle(el).outlineStyle),
    ).not.toBe("none");
  }
});
test("CT-002-002/003/006 · equivalent failures, direct route and retry", async ({
  page,
  request,
}) => {
  const direct = await request.get("/painel", { maxRedirects: 0 });
  expect([307, 308]).toContain(direct.status());
  expect(direct.headers()["cache-control"]).toContain("no-store");
  expect(await direct.text()).not.toContain("Painel administrativo");
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/$/);
  await login(page, "unknown@example.invalid");
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "Não foi possível",
  );
  const message = await page.locator("form").getByRole("alert").textContent();
  await login(page, "test@example.invalid", "wrong");
  await expect(page.locator("form").getByRole("alert")).toHaveText(message!);
  await login(page, "offline@example.invalid");
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "temporariamente",
  );
  await expect(page.getByRole("button", { name: "Entrar" })).toBeEnabled();
});
test("CT-002-001/004/019/022 · enrollment, codes once, device selection, back and global exit", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await login(page);
  await expect(page.getByAltText(/QR Code/)).toBeVisible();
  await page.goto("/painel");
  await expect(page).toHaveURL(/status=expired$/);
  await expect(page.getByText("Painel administrativo")).toHaveCount(0);
  await login(page);
  await page.locator("#code").fill("999999");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "inválido",
  );
  await confirm(page);
  await expect(page.locator(".codes li")).toHaveCount(10);
  const codes = await page.locator(".codes li").allTextContents();
  await page.reload();
  await expect(page.locator(".codes")).toHaveCount(0);
  const panel = await page.goto("/painel");
  expect(panel?.headers()["cache-control"]).toContain("no-store");
  expect(panel?.headers()["netlify-cdn-cache-control"]).toBe("no-store");
  await expect(
    page.getByRole("heading", { name: "Painel administrativo" }),
  ).toBeVisible();
  const other = await browser.newPage();
  await other.goto("http://127.0.0.1:3427/");
  await login(other);
  await confirm(other);
  await expect(other).toHaveURL(/painel$/);
  await page.getByText("Sair deste dispositivo").click();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  // Let the restored document finish its session check before navigating again.
  await expect(page.locator("#password")).toBeVisible();
  await expect(page.getByText("Painel administrativo")).toHaveCount(0);
  await page.goto("/painel");
  await expect(page.locator("#password")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Painel administrativo")).toHaveCount(0);
  await other.reload();
  await expect(other.getByText("Painel administrativo")).toBeVisible();
  await page.goto("/");
  await login(page);
  await confirm(page);
  await expect(page).toHaveURL(/painel$/);
  const third = await browser.newPage();
  await third.goto("http://127.0.0.1:3427/");
  await login(third);
  await expect(third.locator("#code")).toBeVisible();
  await expect(third.getByRole("radio")).toHaveCount(0);
  await confirm(third);
  await expect(third.getByRole("radio")).toHaveCount(2);
  const protectedPage = await third.request.get(
    "http://127.0.0.1:3427/painel",
    { maxRedirects: 0 },
  );
  expect(protectedPage.status()).toBe(307);
  await third.getByText("Cancelar").click();
  for (const active of [page, other]) {
    await active.reload();
    await expect(active.getByText("Painel administrativo")).toBeVisible();
  }
  await login(third);
  await confirm(third);
  await third.getByRole("radio").last().check();
  await third.getByText("Desconectar e entrar").click();
  await expect(third).toHaveURL(/painel$/);
  await page.reload();
  await expect(page).toHaveURL(/status=expired/);
  await test.step("REV-002 use a newly vacant slot without evicting the other browser", async () => {
    await login(page);
    await confirm(page);
    await page.getByRole("radio").last().check();
    await third.getByText("Sair deste dispositivo").click();
    await expect(third).toHaveURL(/\/$/);
    await page.getByText("Desconectar e entrar").click();
    await expect(page).toHaveURL(/painel$/);
    await other.reload();
    await expect(other.getByText("Painel administrativo")).toBeVisible();
  });
  await other.getByText("Sair de todos os dispositivos").click();
  await expect(other).toHaveURL(/\/$/);
  await page.reload();
  await expect(page).toHaveURL(/status=expired/);
  await third.close();
  await other.close();
  await test.step("REV-001 retry after outage, cancel and use a different code", async () => {
    const useCode = async (index: number) => {
      await page.locator("#code").fill(codes[index]);
      await page.getByRole("button", { name: "Continuar" }).click();
    };
    await login(page);
    await page.getByText("Perdi o autenticador").click();
    await useCode(0);
    await page.getByText("Retomar vinculação").click();
    await expect(page.getByAltText(/QR Code/)).toBeVisible();
    await page.getByText("Cancelar").click();
    await login(page);
    await useCode(0);
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "inválido",
    );
    await useCode(1);
    await expect(page.getByAltText(/QR Code/)).toBeVisible();
    await confirm(page);
    await expect(page.locator(".codes li")).toHaveCount(10);
    await page.getByText("Guardei os códigos").click();
    await expect(page).toHaveURL(/painel$/);
  });
});
