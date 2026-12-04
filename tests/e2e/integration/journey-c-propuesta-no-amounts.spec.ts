// @not-prod-safe — Phase 5 cross-layer journey (c). Writes to the LOCAL D1 of :8787 (dev bypass).
// A proposal created in the panel UI shows its amounts while public (control). After Desactivar
// (UI, confirm dialog accepted) its raw HTML holds no amount; a proposal saved through the UI with
// "válida hasta" yesterday (expired) never shows an amount either. D1 is asserted at each step.
import { expect, test, type Page } from "@playwright/test";
import { inDays, queryLocal, scrubHtml, witness } from "./support";

test.setTimeout(150_000);

const FORBIDDEN = ["7,777", "3,333", "7777", "3333", "11,110", "MXN", "USD"];

async function createViaUi(page: Page, grupo: string, vigente: string): Promise<string> {
  await page.goto("/panel/propuestas/nueva");
  const fill = async (label: string, value: string, tag = "input", exact = false) => {
    const f = page.getByLabel(label, { exact });
    await witness(f, tag);
    await f.fill(value);
  };
  await fill("grupo", grupo);
  await fill("llegada", "2027-11-01");
  await fill("salida", "2027-11-03");
  await fill("personas", "2");
  await fill("válida hasta", vigente);
  await fill("incluye", "Hospedaje.", "textarea", true);
  await fill("no incluye", "Vuelos.", "textarea");
  // Change propuesta-documento-anticipo (task 5.1, design D-1): zero days at first; add day 1.
  const addDia = page.getByRole("button", { name: "Agregar día" });
  await witness(addDia, "button", ["type", "button"]);
  await addDia.click();
  await fill("título del día 1", "Llegada C");
  await fill("texto del día 1", "Tarde libre.", "textarea");
  const add = page.getByRole("button", { name: "Agregar concepto" });
  await witness(add, "button", ["type", "button"]);
  await add.click();
  for (const [k, [c, m]] of [["Hospedaje C", "7777"], ["Buceo C", "3333"]].entries()) {
    await fill(`concepto ${k + 1}`, c!, "input", true);
    await fill(`monto del concepto ${k + 1}`, m!);
    await page.getByLabel(`moneda del concepto ${k + 1}`).selectOption("MXN");
  }
  const guardar = page.getByRole("button", { name: "Guardar" });
  await witness(guardar, "button", ["type", "submit"]);
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/panel/propuestas/crear") && r.request().method() === "POST"),
    guardar.click(),
  ]);
  expect(res.status(), await res.text()).toBe(200);
  const href = (await page.locator("[data-propuesta-url] a").getAttribute("href"))!;
  return href.split("/p/")[1]!;
}

async function expectNoAmounts(page: Page, slug: string) {
  const response = await page.goto(`/es/p/${slug}`);
  expect(response?.status()).toBe(200);
  const html = scrubHtml(await response!.text());
  for (const f of FORBIDDEN) expect(html, f).not.toContain(f);
  expect(html).not.toMatch(/\$\s?\d/);
  await expect(page.locator("[data-propuesta-no-disponible]")).toBeVisible();
  await expect(page.locator(".price")).toHaveCount(0);
}

test("journey (c1): active shows amounts; after Desactivar in the panel the raw HTML has none", async ({ page }) => {
  const grupo = `Integracion C1 ${Date.now().toString(36)}`;
  const slug = await createViaUi(page, grupo, inDays(30));
  expect(queryLocal(`SELECT activa FROM propuestas WHERE slug = '${slug}'`)).toEqual([{ activa: 1 }]);

  // Control: while public, the amounts ARE in the HTML (so the negative check below is meaningful).
  const live = await page.goto(`/es/p/${slug}`);
  expect(scrubHtml(await live!.text())).toContain("7,777");
  await expect(page.locator(".price").getByText("$ 7,777 MXN", { exact: true })).toBeVisible();

  await page.goto("/panel/propuestas");
  const row = page.locator(`[data-propuesta="${slug}"]`);
  const desactivar = row.getByRole("button", { name: "Desactivar" });
  await witness(desactivar, "button", ["type", "button"]);
  page.once("dialog", (d) => d.accept());
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().includes("/activa") && r.request().method() === "POST"),
    desactivar.click(),
  ]);
  expect(res.status()).toBe(200);
  await expect(row.locator("td[data-col=estado]")).toHaveText("inactiva");
  expect(queryLocal(`SELECT activa FROM propuestas WHERE slug = '${slug}'`)).toEqual([{ activa: 0 }]);

  await expectNoAmounts(page, slug);
  // The confirmation path is closed too: reservar does not prefill from an inactive proposal.
  await page.goto(`/es/reservar?propuesta=${slug}`);
  await expect(page.getByLabel("llegada")).toHaveValue("");
});

test("journey (c2): a proposal saved with válida hasta = yesterday shows no amount in its raw HTML", async ({ page }) => {
  const grupo = `Integracion C2 ${Date.now().toString(36)}`;
  const yesterday = inDays(-1);
  const slug = await createViaUi(page, grupo, yesterday);
  expect(queryLocal(`SELECT activa, vigente_hasta FROM propuestas WHERE slug = '${slug}'`)).toEqual([
    { activa: 1, vigente_hasta: yesterday },
  ]);
  await expectNoAmounts(page, slug);
});
