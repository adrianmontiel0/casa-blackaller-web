// @not-prod-safe — saves the payment data (bank, beneficiary, CLABE, WhatsApp) in the LOCAL :8787 D1 through the panel UI, seeds one test-only proposal by SQL and resets both in beforeAll/afterAll.
// Run 4 item 8, Stage 1 (design D-2 .. D-8): /panel/ajustes "Datos de pago" reached from the panel
// header, its field errors (CLABE control digit, WhatsApp length) through the shared error mechanism,
// a save with real clicks, and the proposal's "forma de pago" section built from the saved values —
// transfer block with the folio as reference and the anticipo, the CLABE copied as 18 digits, the
// WhatsApp link with the folio message, nothing printed but the transfer data, the incomplete
// transfer hidden, and the whole section gone when every field is cleared. Stripe is not configured
// on the local Worker, so the card button never shows here (its predicate is unit-tested).
// Lives in estado-publico (serial, after e2e and visual): the ajustes singleton is shared state.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { inDays, queryLocal } from "../integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(120_000);

const SLUG = "e2epagopropuesta00000001";
const GRUPO = "E2E Pago transferencia";
const T = "2026-12-04T12:00:00.000Z";
const PAGO_SET = "pago_banco IS NOT NULL OR pago_beneficiario IS NOT NULL OR pago_clabe IS NOT NULL OR pago_whatsapp IS NOT NULL";

function resetear() {
  queryLocal(
    `UPDATE ajustes SET pago_banco = NULL, pago_beneficiario = NULL, pago_clabe = NULL, pago_whatsapp = NULL WHERE id = 1 AND (${PAGO_SET}); ` +
      `DELETE FROM propuestas WHERE slug = '${SLUG}';`,
  );
}
let folio = "";
test.beforeAll(() => {
  resetear();
  queryLocal(
    "INSERT INTO propuestas (slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, vigente_hasta, creado_en, actualizado_en, activa, confirmada, anticipo_pct) VALUES " +
      `('${SLUG}', 'es', '${GRUPO}', '{"llegada":"2033-03-10","salida":"2033-03-13"}', 4, 3, '[]', ` +
      `'[{"concepto":"Hospedaje","monto":1000000,"moneda":"MXN"}]', '{"monto":1000000,"moneda":"MXN"}', '${inDays(30)}', '${T}', '${T}', 1, 0, 50);`,
  );
  const id = Number(queryLocal(`SELECT id FROM propuestas WHERE slug = '${SLUG}'`)[0]?.["id"]);
  folio = `CB-${String(id).padStart(4, "0")}`;
});
test.afterAll(resetear);

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
const pago = () => queryLocal("SELECT pago_banco, pago_beneficiario, pago_clabe, pago_whatsapp FROM ajustes WHERE id = 1")[0];
const form = (page: Page) => page.getByRole("form", { name: "Datos de pago" });
const campo = (page: Page, label: string) => form(page).getByLabel(label, { exact: true });
const L = {
  banco: "banco",
  beneficiario: "beneficiario (nombre del titular de la cuenta)",
  clabe: "CLABE (18 dígitos)",
  whatsapp: "WhatsApp para recibir comprobantes (con lada del país: en México, 52 y los 10 dígitos)",
};

async function guardar(page: Page, status: number) {
  const [res] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === "/panel/ajustes/guardar" && r.request().method() === "POST"),
    form(page).getByRole("button", { name: "Guardar" }).click(),
  ]);
  expect(res.status()).toBe(status);
}

test("the panel header links to Ajustes and the empty form shows no proposal section", async ({ page }) => {
  await page.goto("/panel");
  await page.locator("nav[aria-label='Panel']").getByRole("link", { name: "Ajustes", exact: true }).click();
  await expect(page).toHaveURL(/\/panel\/ajustes$/);
  await expect(page.getByRole("heading", { level: 1, name: "Ajustes" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Datos de pago" })).toBeVisible();
  for (const label of Object.values(L)) await expect(campo(page, label)).toHaveValue("");
  expect(await axe(page), "/panel/ajustes empty").toEqual([]);

  await page.goto(`/es/p/${SLUG}`);
  await expect(page.locator("[data-propuesta-doc]")).toBeVisible();
  await expect(page.locator('[data-doc-seccion="forma-pago"]')).toHaveCount(0);
  await expect(page.locator("[data-pago-tarjeta]")).toHaveCount(0);
});

test("a CLABE with a wrong control digit and a short number are refused; nothing is written", async ({ page }) => {
  await page.goto("/panel/ajustes");
  await campo(page, L.banco).fill("Banco de prueba");
  await campo(page, L.beneficiario).fill("Beneficiario de prueba");
  await campo(page, L.clabe).fill("012345678901234567");
  await campo(page, L.whatsapp).fill("12345");
  await guardar(page, 400);
  await expect(form(page).getByText("Esta CLABE no es válida: revisa los dígitos (el último no coincide).")).toBeVisible();
  await expect(form(page).getByText("Escribe el número con lada del país, solo dígitos: de 10 a 15 (en México, 52 y los 10 dígitos).")).toBeVisible();
  await expect(campo(page, L.clabe)).toHaveAttribute("aria-invalid", "true");
  await expect(campo(page, L.clabe)).toBeFocused();
  await expect(form(page).getByRole("alert")).toContainText("Revisa 2 datos:");
  expect(await axe(page), "/panel/ajustes with errors").toEqual([]);
  expect(pago()).toEqual({ pago_banco: null, pago_beneficiario: null, pago_clabe: null, pago_whatsapp: null });

  await campo(page, L.clabe).fill("0123");
  await guardar(page, 400);
  await expect(form(page).getByText("La CLABE debe tener 18 dígitos.")).toBeVisible();
});

test("saved data reach the proposal: transfer block, folio, anticipo, WhatsApp; one request per double click", async ({ page, context }) => {
  await page.goto("/panel/ajustes");
  await campo(page, L.banco).fill("Banco de prueba");
  await campo(page, L.beneficiario).fill("Beneficiario de prueba");
  await campo(page, L.clabe).fill("012 345 67890123456 8");
  await campo(page, L.whatsapp).fill("+52 33 1234 5678");
  let posts = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/panel/ajustes/guardar") posts += 1;
  });
  const respuesta = page.waitForResponse((r) => new URL(r.url()).pathname === "/panel/ajustes/guardar");
  await form(page).getByRole("button", { name: "Guardar" }).dblclick();
  expect((await respuesta).status()).toBe(200);
  await expect(form(page).getByRole("status")).toHaveText("Datos guardados.");
  expect(posts).toBe(1);
  // The form shows the server's normalised values.
  await expect(campo(page, L.clabe)).toHaveValue("012345678901234568");
  await expect(campo(page, L.whatsapp)).toHaveValue("523312345678");
  expect(pago()).toEqual({ pago_banco: "Banco de prueba", pago_beneficiario: "Beneficiario de prueba", pago_clabe: "012345678901234568", pago_whatsapp: "523312345678" });

  await page.goto(`/es/p/${SLUG}`);
  const sec = page.locator('[data-doc-seccion="forma-pago"]');
  await expect(sec.getByRole("heading", { level: 2, name: "Forma de pago" })).toBeVisible();
  // Right after the anticipo section; no card button (Stripe is not configured locally).
  const orden = await page.locator("[data-propuesta-doc] [data-doc-seccion]").evaluateAll((els) => els.map((e) => e.getAttribute("data-doc-seccion")));
  expect(orden.slice(-2)).toEqual(["anticipo", "forma-pago"]);
  await expect(sec.locator("[data-pago-tarjeta]")).toHaveCount(0);
  const dato = (k: string) => sec.locator(`[data-pago-dato="${k}"] dd`);
  await expect(dato("banco")).toHaveText("Banco de prueba");
  await expect(dato("beneficiario")).toHaveText("Beneficiario de prueba");
  await expect(dato("referencia")).toHaveText(folio);
  await expect(dato("monto")).toHaveText("$ 5,000 MXN");
  await expect(sec.getByText(`Escribe ${folio} como referencia o concepto de la transferencia.`)).toBeVisible();
  expect(await axe(page), "proposal with forma de pago").toEqual([]);

  // One click selects the whole CLABE; the selection is the 18 digits, without the group gaps.
  await dato("clabe").click();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("012345678901234568");

  // The WhatsApp button opens wa.me in a new tab with the folio message (wa.me itself is external:
  // answered locally so the test never leaves the machine).
  await context.route("https://wa.me/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>wa</title>" }));
  const boton = sec.getByRole("link", { name: "Enviar comprobante por WhatsApp" });
  await expect(boton).toHaveAttribute("target", "_blank");
  const [popup] = await Promise.all([context.waitForEvent("page"), boton.click()]);
  const url = new URL(popup.url());
  expect(url.origin + url.pathname).toBe("https://wa.me/523312345678");
  expect(url.searchParams.get("text")).toBe(`Hola, envío comprobante de la propuesta ${folio}`);
  await popup.close();

  // Print (design D-8): the transfer data and folio stay, the WhatsApp button does not.
  await page.emulateMedia({ media: "print" });
  await expect(sec.locator("[data-pago-transferencia]")).toBeVisible();
  await expect(dato("referencia")).toBeVisible();
  await expect(boton).toBeHidden();
  await page.emulateMedia({ media: "screen" });
});

test("the proposal follows its language: the English page shows the English texts and message", async ({ page }) => {
  queryLocal(`UPDATE propuestas SET idioma = 'en' WHERE slug = '${SLUG}'`);
  try {
    await page.goto(`/en/p/${SLUG}`);
    const sec = page.locator('[data-doc-seccion="forma-pago"]');
    await expect(sec.getByRole("heading", { level: 2, name: "Payment" })).toBeVisible();
    await expect(sec.getByText("Bank transfer", { exact: true })).toBeVisible();
    const href = await sec.getByRole("link", { name: "Send receipt via WhatsApp" }).getAttribute("href");
    expect(new URL(href!).searchParams.get("text")).toBe(`Hello, I'm sending the payment receipt for proposal ${folio}`);
  } finally {
    queryLocal(`UPDATE propuestas SET idioma = 'es' WHERE slug = '${SLUG}'`);
  }
});

test("an incomplete transfer is hidden and the panel says so; clearing everything removes the section", async ({ page }) => {
  await page.goto("/panel/ajustes");
  await campo(page, L.banco).fill("");
  await guardar(page, 200);
  await expect(form(page).getByText("La transferencia no se muestra en las propuestas hasta que banco, beneficiario y CLABE estén completos.")).toBeVisible();
  expect(pago()?.["pago_banco"]).toBeNull();

  await page.goto(`/es/p/${SLUG}`);
  const sec = page.locator('[data-doc-seccion="forma-pago"]');
  await expect(sec.locator("[data-pago-transferencia]")).toHaveCount(0);
  await expect(sec.getByRole("link", { name: "Enviar comprobante por WhatsApp" })).toBeVisible();
  // Only a button would print: the whole section stays off paper.
  await page.emulateMedia({ media: "print" });
  await expect(sec).toBeHidden();
  await page.emulateMedia({ media: "screen" });

  await page.goto("/panel/ajustes");
  for (const label of Object.values(L)) await campo(page, label).fill("");
  await guardar(page, 200);
  expect(pago()).toEqual({ pago_banco: null, pago_beneficiario: null, pago_clabe: null, pago_whatsapp: null });
  await page.goto(`/es/p/${SLUG}`);
  await expect(page.locator("[data-propuesta-doc]")).toBeVisible();
  await expect(page.locator('[data-doc-seccion="forma-pago"]')).toHaveCount(0);
});
