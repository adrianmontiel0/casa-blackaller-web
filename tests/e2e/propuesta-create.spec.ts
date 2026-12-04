// @not-prod-safe — creates, duplicates and deactivates proposals in the LOCAL D1 (dev bypass).
// R07-1 / task 8.3: the panel proposal list and form, driven through the UI only.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { todayInMazatlan } from "../../src/lib/validation/propuesta.ts";
import { queryLocal as execLocal } from "./integration/support";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WRANGLER = path.join(ROOT, "node_modules/.bin/wrangler");
/** Read-only SELECT on the local D1, issued after the HTTP responses (pattern of api-solicitud.spec). */
function queryLocal(sql: string): Record<string, unknown>[] {
  const out = execFileSync(WRANGLER, ["d1", "execute", "DB", "--local", "--json", "--command", sql], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, CI: "1" },
  });
  return (JSON.parse(out) as { results: Record<string, unknown>[] }[])[0]?.results ?? [];
}
/**
 * The public URL's origin is NEXT_PUBLIC_SITE_URL, a reserved placeholder (https://sitio-pendiente.invalid)
 * until the client's domain exists; nothing is deployed. So the target=_blank links can be clicked, the
 * popup's requests to that origin are forwarded to the real local Worker (route.fetch): no canned body.
 */
async function forwardPublicOrigin(context: BrowserContext, href: string, baseURL: string) {
  const origin = new URL(href).origin;
  if (origin === new URL(baseURL).origin) return;
  await context.route(`${origin}/**`, async (route) => {
    const target = new URL(route.request().url());
    await route.fulfill({ response: await route.fetch({ url: new URL(target.pathname + target.search, baseURL).toString() }) });
  });
}
const inDays = (n: number) => new Date(Date.parse(`${todayInMazatlan(new Date())}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

test.describe.configure({ mode: "serial" });
test.setTimeout(60_000);

const DAYS = [
  ["Llegada", "Tarde libre en la terraza."],
  ["Fosa", "Práctica en la fosa del residencial."],
  ["Mar abierto", "Dos inmersiones."],
  ["Salida", "Desayuno sin prisa."],
] as const;
const CONCEPTOS = [
  ["Hospedaje", "1000"],
  ["Buceo", "2000"],
  ["Desayunos", "3000"],
  ["Traslados", "4000"],
] as const;

let slug = "";
let grupo = "";

async function fillProposal(page: Page) {
  grupo = `Grupo Prueba ${Date.now()}`;
  await page.getByLabel("grupo").fill(grupo);
  await page.getByLabel("idioma").selectOption("es");
  await page.getByLabel("llegada").fill("2027-05-01");
  await page.getByLabel("salida").fill("2027-05-04");
  await expect(page.getByLabel("noches")).toHaveValue("3");
  await expect(page.getByLabel("noches")).toHaveAttribute("readonly", "");
  await page.getByLabel("personas").fill("6");
  await page.getByLabel("válida hasta").fill(inDays(30));
  await page.getByLabel("incluye", { exact: true }).fill("Hospedaje, desayunos y buceo.");
  await page.getByLabel("no incluye").fill("Vuelos.");
  // Item 4: the form starts with zero days, so every day is added with "Agregar día".
  for (let k = 0; k < DAYS.length; k++) await page.getByRole("button", { name: "Agregar día" }).click();
  for (const [k, [titulo, texto]] of DAYS.entries()) {
    await page.getByLabel(`título del día ${k + 1}`).fill(titulo);
    await page.getByLabel(`texto del día ${k + 1}`).fill(texto);
  }
  for (let k = 1; k < CONCEPTOS.length; k++) await page.getByRole("button", { name: "Agregar concepto" }).click();
  for (const [k, [concepto, monto]] of CONCEPTOS.entries()) {
    await page.getByLabel(`concepto ${k + 1}`, { exact: true }).fill(concepto);
    await page.getByLabel(`monto del concepto ${k + 1}`).fill(monto);
    await page.getByLabel(`moneda del concepto ${k + 1}`).selectOption("MXN");
  }
  await expect(page.getByLabel("total", { exact: true })).toHaveValue("10000");
  await expect(page.getByLabel("moneda del total")).toHaveValue("MXN");
}

test("R07-1: create a 4-day, 4-concept proposal; the public URL opens it with total $ 10,000 MXN", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/panel/propuestas");
  await page.getByRole("link", { name: "Nueva propuesta" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas\/nueva$/);
  await fillProposal(page);
  await page.getByRole("button", { name: "Guardar" }).click();
  const link = page.locator("[data-propuesta-url] a");
  await expect(link).toHaveAttribute("href", /\/es\/p\/[A-Za-z0-9_-]{24}$/);
  await expect(link).toHaveAttribute("target", "_blank");
  const url = (await link.getAttribute("href"))!;
  expect(url).toMatch(/^https?:\/\//);
  slug = url.split("/p/")[1]!;
  // Interaction gate round 2: the saved-URL block's own Copiar and link are activated (not the list row's).
  const block = page.locator("[data-propuesta-url]");
  await block.getByRole("button", { name: "Copiar" }).click();
  await expect(block.getByRole("button", { name: "Copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  await forwardPublicOrigin(context, url, baseURL!);
  const [popup] = await Promise.all([page.waitForEvent("popup"), block.getByRole("link", { name: url, exact: true }).click()]);
  await popup.waitForLoadState();
  expect(popup.url()).toBe(url);
  await expect(popup.getByRole("heading", { level: 1 })).toHaveText(grupo);
  await popup.close();
  expect(queryLocal(`SELECT grupo, personas, noches, activa FROM propuestas WHERE slug = '${slug}'`)).toEqual([
    { grupo, personas: 6, noches: 3, activa: 1 },
  ]);

  // The link's origin is NEXT_PUBLIC_SITE_URL (a placeholder until the domain exists); open the same path here.
  await page.goto(`/es/p/${slug}`);
  for (const [titulo] of DAYS) await expect(page.locator(".day").filter({ hasText: titulo })).toHaveCount(1);
  for (const amount of ["$ 1,000 MXN", "$ 2,000 MXN", "$ 3,000 MXN", "$ 4,000 MXN", "$ 10,000 MXN"]) {
    await expect(page.locator(".price").getByText(amount, { exact: true })).toBeVisible();
  }
});

test("the list shows the proposal with its URL and Copiar copies it", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/panel/propuestas");
  const row = page.locator(`[data-propuesta="${slug}"]`);
  await expect(row.locator("td[data-col=grupo]")).toHaveText(grupo);
  await expect(row.locator("td[data-col=estado]")).toHaveText("activa");
  const href = (await row.getByRole("link", { name: new RegExp(`/es/p/${slug}$`) }).getAttribute("href"))!;
  await row.getByRole("button", { name: "Copiar" }).click();
  await expect(row.getByRole("button", { name: "Copiado" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(href);
  // The copied URL's origin is NEXT_PUBLIC_SITE_URL as built (.env.preview), else the reserved placeholder.
  const site = readFileSync(path.join(ROOT, ".env.preview"), "utf8").match(/^NEXT_PUBLIC_SITE_URL=(.+)$/m)?.[1] ?? "https://sitio-pendiente.invalid";
  expect(new URL(copied).origin).toBe(new URL(site).origin);
  expect(new URL(copied).pathname).toBe(`/es/p/${slug}`);
  // Interaction gate round 2: the row's target=_blank URL link is clicked and opens the proposal.
  await forwardPublicOrigin(context, href, baseURL!);
  const [popup] = await Promise.all([page.waitForEvent("popup"), row.getByRole("link", { name: new RegExp(`/es/p/${slug}$`) }).click()]);
  await popup.waitForLoadState();
  expect(popup.url()).toBe(href);
  await expect(popup.getByRole("heading", { level: 1 })).toHaveText(grupo);
  await popup.close();
});

test("a rejected clipboard write shows Copia manual and leaves the URL link visible", async ({ page }) => {
  // Error path only: the browser's clipboard API rejects (permission denied); the backend stays real.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new DOMException("denied", "NotAllowedError")) },
    });
  });
  await page.goto("/panel/propuestas");
  const row = page.locator(`[data-propuesta="${slug}"]`);
  await row.getByRole("button", { name: "Copiar" }).click();
  await expect(row.getByRole("button", { name: "Copia manual" })).toBeVisible();
  await expect(row.getByRole("button", { name: "Copiado" })).toHaveCount(0);
  await expect(row.getByRole("link", { name: new RegExp(`/es/p/${slug}$`) })).toBeVisible();
});

test("Duplicar copies every field with a new slug and opens the copy's edit form", async ({ page }) => {
  await page.goto("/panel/propuestas");
  await page.locator(`[data-propuesta="${slug}"]`).getByRole("button", { name: "Duplicar" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas\/\d+\/editar$/);
  const id = Number(page.url().match(/propuestas\/(\d+)\/editar/)![1]);
  await expect(page.getByLabel("grupo")).toHaveValue(grupo);
  await expect(page.getByLabel(`título del día 4`)).toHaveValue("Salida");
  await expect(page.getByLabel(`monto del concepto 3`)).toHaveValue("3000");
  const [copy] = queryLocal(`SELECT slug, grupo, fechas, itinerario, conceptos, total FROM propuestas WHERE id = ${id}`);
  const [orig] = queryLocal(`SELECT slug, grupo, fechas, itinerario, conceptos, total FROM propuestas WHERE slug = '${slug}'`);
  expect(copy!["slug"]).not.toBe(orig!["slug"]);
  expect({ ...copy, slug: "" }).toEqual({ ...orig, slug: "" });
});

test("Editar saves a change; Quitar día and Quitar concepto remove rows", async ({ page }) => {
  await page.goto("/panel/propuestas");
  await page.locator(`[data-propuesta="${slug}"]`).getByRole("link", { name: "Editar" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas\/\d+\/editar$/);
  await page.getByRole("button", { name: "Quitar día 4" }).click();
  await expect(page.getByLabel("título del día 4")).toHaveCount(0);
  await page.getByRole("button", { name: "Quitar concepto 4" }).click();
  await expect(page.getByLabel("total", { exact: true })).toHaveValue("6000");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator("[data-propuesta-url]")).toBeVisible();
  const [row] = queryLocal(`SELECT itinerario, conceptos, total FROM propuestas WHERE slug = '${slug}'`);
  expect(JSON.parse(String(row!["itinerario"])).length).toBe(3);
  expect(JSON.parse(String(row!["conceptos"])).length).toBe(3);
  expect(JSON.parse(String(row!["total"]))).toEqual({ monto: 600000, moneda: "MXN" });
});

test("Desactivar asks first, then the button reads Reactivar; Reactivar asks too", async ({ page }) => {
  await page.goto("/panel/propuestas");
  const row = page.locator(`[data-propuesta="${slug}"]`);
  page.once("dialog", (d) => d.dismiss());
  await row.getByRole("button", { name: "Desactivar" }).click();
  await expect(row.getByRole("button", { name: "Desactivar" })).toBeVisible();
  expect(queryLocal(`SELECT activa FROM propuestas WHERE slug = '${slug}'`)).toEqual([{ activa: 1 }]);

  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Desactivar" }).click();
  await expect(row.getByRole("button", { name: "Reactivar" })).toBeVisible();
  await expect(row.locator("td[data-col=estado]")).toHaveText("inactiva");
  expect(queryLocal(`SELECT activa FROM propuestas WHERE slug = '${slug}'`)).toEqual([{ activa: 0 }]);

  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Reactivar" }).click();
  await expect(row.getByRole("button", { name: "Desactivar" })).toBeVisible();
  expect(queryLocal(`SELECT activa FROM propuestas WHERE slug = '${slug}'`)).toEqual([{ activa: 1 }]);
});

test("mixed monedas leave the total for the owner to enter", async ({ page }) => {
  await page.goto("/panel/propuestas/nueva");
  await page.getByRole("button", { name: "Agregar concepto" }).click();
  await page.getByLabel("monto del concepto 1").fill("100");
  await page.getByLabel("moneda del concepto 1").selectOption("MXN");
  await page.getByLabel("monto del concepto 2").fill("50");
  await page.getByLabel("moneda del concepto 2").selectOption("USD");
  await expect(page.getByLabel("total", { exact: true })).toHaveValue("");
});

// Group-8 SR: the owner overrides the prefilled total; a USD concepto is stored as USD.
test("the owner edits the prefilled total; D1 and the public page show the edited total; USD concepto stored", async ({ page }) => {
  const owner = 2000 + (Date.now() % 900);
  await page.goto("/panel/propuestas/nueva");
  await page.getByLabel("grupo").fill(`Grupo Total ${Date.now()}`);
  await page.getByLabel("llegada").fill("2027-05-01");
  await page.getByLabel("salida").fill("2027-05-04");
  await page.getByLabel("personas").fill("2");
  await page.getByLabel("válida hasta").fill(inDays(30));
  await page.getByLabel("incluye", { exact: true }).fill("Hospedaje.");
  await page.getByLabel("no incluye").fill("Vuelos.");
  await page.getByRole("button", { name: "Agregar día" }).click();
  await page.getByLabel("título del día 1").fill("Llegada");
  await page.getByLabel("texto del día 1").fill("Tarde libre.");
  await page.getByLabel("concepto 1", { exact: true }).fill("Hospedaje");
  await page.getByLabel("monto del concepto 1").fill("1000");
  await page.getByLabel("moneda del concepto 1").selectOption("MXN");
  await page.getByRole("button", { name: "Agregar concepto" }).click();
  await page.getByLabel("concepto 2", { exact: true }).fill("Buceo");
  await page.getByLabel("monto del concepto 2").fill("2000");
  await page.getByLabel("moneda del concepto 2").selectOption("MXN");
  await expect(page.getByLabel("total", { exact: true })).toHaveValue("3000");
  await page.getByLabel("total", { exact: true }).fill(String(owner));
  await page.getByRole("button", { name: "Agregar concepto" }).click();
  await page.getByLabel("concepto 3", { exact: true }).fill("Guía");
  await page.getByLabel("monto del concepto 3").fill("50");
  await page.getByLabel("moneda del concepto 3").selectOption("USD");
  await expect(page.getByLabel("total", { exact: true })).toHaveValue(String(owner));
  await page.getByRole("button", { name: "Guardar" }).click();
  const link = page.locator("[data-propuesta-url] a");
  await expect(link).toBeVisible();
  const own = (await link.getAttribute("href"))!.split("/p/")[1]!;
  const [row] = queryLocal(`SELECT conceptos, total FROM propuestas WHERE slug = '${own}'`);
  expect(JSON.parse(String(row!["total"]))).toEqual({ monto: owner * 100, moneda: "MXN" });
  expect(JSON.parse(String(row!["conceptos"]))[2]).toEqual({ concepto: "Guía", monto: 5000, moneda: "USD" });
  await page.goto(`/es/p/${own}`);
  await expect(page.locator(".price").last().getByText(`$ ${owner.toLocaleString("en-US")} MXN`, { exact: true })).toBeVisible();
  await expect(page.locator(".price").getByText("$ 50 USD", { exact: true })).toBeVisible();
});

// SR-IX-03: server validation errors appear under their fields; nothing is saved.
test("Guardar with an empty grupo and salida before llegada shows the inline errors and no URL", async ({ page }) => {
  await page.goto("/panel/propuestas/nueva");
  await page.getByLabel("llegada").fill("2027-05-04");
  await page.getByLabel("salida").fill("2027-05-01");
  await page.getByLabel("personas").fill("2");
  const response = page.waitForResponse((r) => r.url().endsWith("/panel/propuestas/crear") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Guardar" }).click();
  expect((await response).status()).toBe(400);
  await expect(page.locator("#p-grupo-error")).toHaveText("Este dato es necesario.");
  await expect(page.locator("#p-salida-error")).toHaveText("La salida debe ser posterior a la llegada.");
  await expect(page.getByLabel("grupo")).toHaveAttribute("aria-invalid", "true");
  // Shared error mechanism (change ajustes-formularios-fechas D-7): field messages are not alerts; the
  // one alert is the summary, mixed codes read "Revisa …", the first link and the focus are grupo.
  await expect(page.locator("#p-grupo-error")).not.toHaveAttribute("role", /.*/);
  await expect(page.locator("#p-grupo-error")).toHaveCSS("color", "rgb(154, 59, 38)");
  await expect(page.locator('form [role="alert"]')).toHaveCount(1);
  await expect(page.locator("form [data-form-errors] [data-resumen]")).toHaveText(/^Revisa \d+ datos:$/);
  await expect(page.locator("form [data-form-errors] a[data-error-link]").first()).toHaveText("grupo");
  await expect(page.getByLabel("grupo")).toBeFocused();
  await expect(page.locator("[data-propuesta-url]")).toHaveCount(0);
});

// Editability r1: the fields every remaining test fills before it breaks one of them.
async function fillMinimal(page: Page, prefix: string) {
  await page.goto("/panel/propuestas/nueva");
  await page.getByLabel("grupo").fill(`${prefix} ${Date.now()}`);
  await page.getByLabel("llegada").fill("2027-05-01");
  await page.getByLabel("salida").fill("2027-05-04");
  await page.getByLabel("personas").fill("2");
  await page.getByLabel("válida hasta").fill(inDays(30));
  await page.getByLabel("incluye", { exact: true }).fill("Hospedaje.");
  await page.getByLabel("no incluye").fill("Vuelos.");
  await page.getByRole("button", { name: "Agregar día" }).click();
  await page.getByLabel("título del día 1").fill("Llegada");
  await page.getByLabel("texto del día 1").fill("Tarde libre.");
  await page.getByLabel("concepto 1", { exact: true }).fill("Hospedaje");
  await page.getByLabel("monto del concepto 1").fill("1000");
}
async function guardar(page: Page, status: number) {
  const response = page.waitForResponse((r) => r.url().endsWith("/panel/propuestas/crear") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Guardar" }).click();
  const res = await response;
  expect(res.status()).toBe(status);
  return res;
}

// Editability r1: the server reports a bad total amount as total.monto; it appears under the total.
test("an invalid mixed-currency total shows its error under the total; a valid one saves", async ({ page }) => {
  await fillMinimal(page, "Grupo Total Invalido");
  await page.getByRole("button", { name: "Agregar concepto" }).click();
  await page.getByLabel("concepto 2", { exact: true }).fill("Guía");
  await page.getByLabel("monto del concepto 2").fill("50");
  await page.getByLabel("moneda del concepto 2").selectOption("USD");
  await page.getByLabel("total", { exact: true }).fill("1,000");
  expect(await (await guardar(page, 400)).json()).toEqual({ error: "validation", fields: { "total.monto": "invalid" } });
  await expect(page.locator("#p-total-error")).toHaveText("Revisa este dato.");
  await expect(page.getByLabel("total", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("[data-propuesta-url]")).toHaveCount(0);
  await page.getByLabel("total", { exact: true }).fill("1000");
  await guardar(page, 200);
  const link = page.locator("[data-propuesta-url] a");
  await expect(link).toBeVisible();
  await expect(page.locator("#p-total-error")).toHaveCount(0);
  const own = (await link.getAttribute("href"))!.split("/p/")[1]!;
  const [row] = queryLocal(`SELECT total FROM propuestas WHERE slug = '${own}'`);
  expect(JSON.parse(String(row!["total"]))).toEqual({ monto: 100000, moneda: "MXN" });
});

// Editability r1: an error with no field of its own (more than 60 days) shows the generic alert.
test("more days than the limit shows the generic save error and no URL", async ({ page }) => {
  test.setTimeout(180_000);
  await fillMinimal(page, "Grupo Dias");
  for (let k = 2; k <= 61; k++) {
    await page.getByRole("button", { name: "Agregar día" }).click();
    await page.getByLabel(`título del día ${k}`).fill(`Día ${k}`);
    await page.getByLabel(`texto del día ${k}`).fill("Libre.");
  }
  expect(await (await guardar(page, 400)).json()).toEqual({ error: "validation", fields: { itinerario: "too_long" } });
  await expect(page.locator("[data-form-error]")).toHaveText("No se pudo guardar la propuesta. Revisa los datos e inténtalo de nuevo.");
  await expect(page.locator("[data-form-errors]")).toHaveAttribute("role", "alert");
  await expect(page.locator("[data-form-error]")).toHaveCSS("color", "rgb(154, 59, 38)");
  await expect(page.locator("[data-propuesta-url]")).toHaveCount(0);
});

// Editability r1: personas uses the solicitud range (1–24, OQ-11); a fraction is "invalid".
test("personas above 24 and a fractional personas show their own inline errors", async ({ page }) => {
  await fillMinimal(page, "Grupo Personas");
  await expect(page.getByLabel("personas")).toHaveAttribute("max", "24");
  await page.getByLabel("personas").fill("25");
  await guardar(page, 400);
  await expect(page.locator("#p-personas-error")).toHaveText("Fuera del rango permitido.");
  await page.getByLabel("personas").fill("1.5");
  await guardar(page, 400);
  await expect(page.locator("#p-personas-error")).toHaveText("Revisa este dato.");
  await expect(page.locator("[data-propuesta-url]")).toHaveCount(0);
});

// SR-IX-03: a real row-action failure (the row vanished between load and click → 404) shows the alert.
test("Duplicar on a proposal deleted after the list loaded shows the row-action error alert", async ({ page, request, baseURL }) => {
  const res = await request.post("/panel/propuestas/crear", {
    headers: { Origin: baseURL! },
    data: {
      grupo: `Grupo Borrado ${Date.now()}`,
      idioma: "es",
      llegada: "2027-05-01",
      salida: "2027-05-02",
      personas: 2,
      vigente_hasta: inDays(30),
      incluye: "Hospedaje.",
      no_incluye: "Vuelos.",
      itinerario: [{ titulo: "Llegada", texto: "Tarde libre." }],
      conceptos: [{ concepto: "Hospedaje", monto: 1000, moneda: "MXN" }],
    },
  });
  expect(res.status()).toBe(200);
  const created = (await res.json()) as { id: number; slug: string };
  await page.goto("/panel/propuestas");
  const row = page.locator(`[data-propuesta="${created.slug}"]`);
  await expect(row).toBeVisible();
  // Test setup only: remove the row in the local D1 so the real route answers 404.
  // Through the running Worker (integration/support.ts), never a second sqlite writer (SQLITE_BUSY).
  execLocal(`DELETE FROM propuestas WHERE id = ${created.id}`);
  const response = page.waitForResponse((r) => r.url().endsWith(`/panel/propuestas/${created.id}/duplicar`));
  await row.getByRole("button", { name: "Duplicar" }).click();
  expect((await response).status()).toBe(404);
  await expect(row.getByRole("alert")).toHaveText("No se pudo completar la acción. Inténtalo de nuevo.");
  await expect(page).toHaveURL(/\/panel\/propuestas$/);
});

// SR-IX-02: "Volver a propuestas" is clicked on nueva and on editar.
test("Volver a propuestas on nueva and on editar lands on the list", async ({ page }) => {
  await page.goto("/panel/propuestas/nueva");
  await page.getByRole("link", { name: "Volver a propuestas" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas$/);
  await page.locator(`[data-propuesta="${slug}"]`).getByRole("link", { name: "Editar" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas\/\d+\/editar$/);
  await page.getByRole("link", { name: "Volver a propuestas" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas$/);
  await expect(page.getByRole("heading", { level: 1, name: "Propuestas" })).toBeVisible();
});

// Interaction gate round 3: the save POST of the form being edited (crear on nueva, /<id> on editar).
async function guardarEn(page: Page, endpoint: RegExp) {
  const response = page.waitForResponse((r) => endpoint.test(new URL(r.url()).pathname) && r.request().method() === "POST");
  await page.getByRole("button", { name: "Guardar" }).click();
  const res = await response;
  expect(res.status()).toBe(200);
  return res;
}

// Interaction gate round 3, element panel-propuesta-form__form-conceptos__moneda-del-total__1: in a
// mixed-currency proposal the owner picks the total's moneda; it is stored and shown, on nueva and editar.
test("mixed monedas: the owner picks USD in moneda del total; D1 and the public page show it; editar switches it back", async ({ page }) => {
  await fillMinimal(page, "Grupo Total USD");
  await page.getByRole("button", { name: "Agregar concepto" }).click();
  await page.getByLabel("concepto 2", { exact: true }).fill("Guía");
  await page.getByLabel("monto del concepto 2").fill("50");
  await page.getByLabel("moneda del concepto 2").selectOption("USD");
  await expect(page.getByLabel("total", { exact: true })).toHaveValue("");
  await page.getByLabel("total", { exact: true }).fill("120");
  await page.getByLabel("moneda del total").selectOption("USD");
  await expect(page.getByLabel("moneda del total")).toHaveValue("USD");
  const created = await guardarEn(page, /^\/panel\/propuestas\/crear$/);
  expect((created.request().postDataJSON() as { total: unknown }).total).toEqual({ monto: "120", moneda: "USD" });
  const { id, slug: own } = (await created.json()) as { id: number; slug: string };
  expect(JSON.parse(String(queryLocal(`SELECT total FROM propuestas WHERE id = ${id}`)[0]!["total"]))).toEqual({ monto: 12000, moneda: "USD" });
  await page.goto(`/es/p/${own}`);
  await expect(page.locator(".price").last().getByText("$ 120 USD", { exact: true })).toBeVisible();

  await page.goto(`/panel/propuestas/${id}/editar`);
  await expect(page.getByLabel("moneda del total")).toHaveValue("USD");
  await page.getByLabel("moneda del total").selectOption("MXN");
  await expect(page.getByLabel("total", { exact: true })).toHaveValue("120");
  const updated = await guardarEn(page, new RegExp(`^/panel/propuestas/${id}$`));
  expect((updated.request().postDataJSON() as { total: unknown }).total).toEqual({ monto: "120", moneda: "MXN" });
  expect(JSON.parse(String(queryLocal(`SELECT total FROM propuestas WHERE id = ${id}`)[0]!["total"]))).toEqual({ monto: 12000, moneda: "MXN" });
  await page.goto(`/es/p/${own}`);
  await expect(page.locator(".price").last().getByText("$ 120 MXN", { exact: true })).toBeVisible();
});

// Interaction gate round 3, element panel-propuesta-form__form__idioma__1: a non-default idioma picked
// in the select is sent, stored and used by the public page (fechas format), on nueva and on editar.
test("idioma picked in the form (en, then fr on editar) is stored and the public page uses it", async ({ page }) => {
  await fillMinimal(page, "Grupo Idioma");
  await expect(page.getByLabel("idioma")).toHaveValue("es");
  await page.getByLabel("idioma").selectOption("en");
  const created = await guardarEn(page, /^\/panel\/propuestas\/crear$/);
  expect((created.request().postDataJSON() as { idioma: unknown }).idioma).toBe("en");
  const { id, slug: own } = (await created.json()) as { id: number; slug: string };
  expect(queryLocal(`SELECT idioma FROM propuestas WHERE id = ${id}`)).toEqual([{ idioma: "en" }]);
  await page.goto(`/es/p/${own}`);
  // The proposal document (item 7) shows llegada and salida as two long dates in the proposal's idioma.
  await expect(page.locator("[data-meta=llegada]")).toHaveText("May 1, 2027");
  await expect(page.locator("[data-meta=salida]")).toHaveText("May 4, 2027");

  await page.goto(`/panel/propuestas/${id}/editar`);
  await expect(page.getByLabel("idioma")).toHaveValue("en");
  await page.getByLabel("idioma").selectOption("fr");
  const updated = await guardarEn(page, new RegExp(`^/panel/propuestas/${id}$`));
  expect((updated.request().postDataJSON() as { idioma: unknown }).idioma).toBe("fr");
  expect(queryLocal(`SELECT idioma FROM propuestas WHERE id = ${id}`)).toEqual([{ idioma: "fr" }]);
  await page.goto(`/es/p/${own}`);
  await expect(page.locator("[data-meta=llegada]")).toHaveText("1 mai 2027");
  await expect(page.locator("[data-meta=salida]")).toHaveText("4 mai 2027");
});
