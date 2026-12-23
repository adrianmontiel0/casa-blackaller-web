// @not-prod-safe — seeds and deletes 2031-09 bloqueos / propuestas rows and submits inquiries that the Worker stores in the LOCAL :8787 D1.
// R09 in the public form (task adm-6.2; design D-8, D-15 item 1, D-17) against the real Worker: the
// availability pre-check blocks occupied nights before any POST, in the page language, keeping every
// typed value; the double-submit guard covers the pre-check wait; the server step still decides when
// the pre-check is unreachable (fault injection only) and Turnstile is reset for the retry; the guest
// of a confirmed proposal is not blocked by its own block or Airbnb's echo of it; the blocked branch is
// also exercised on the home Form H and the experience Forms X. Window 2031-09 only.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { queryLocal, ROOT } from "./integration/support";

test.describe.configure({ mode: "serial" });
// Each submit waits for the real Turnstile token (external script) and the real siteverify call.
test.setTimeout(90_000);

const dict = (lang: string) => JSON.parse(readFileSync(path.join(ROOT, `src/i18n/${lang}.json`), "utf8"));
const es = dict("es");
const en = dict("en");
const SLUG = "e2eFormDisp2031sep000001";
const T = "2026-11-30T00:00:00.000Z";
const GRACIAS = /\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/;
const unique = (tag: string) => `e2e-formdisp-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
const filas = (correo: string) => queryLocal(`SELECT llegada, salida, origen, propuesta_slug FROM solicitudes WHERE correo = '${correo}'`);

function limpiar() {
  queryLocal(
    "DELETE FROM bloqueos WHERE llegada LIKE '2031-09-%'; DELETE FROM liberaciones WHERE llegada LIKE '2031-09-%'; " +
      "DELETE FROM solicitudes WHERE llegada LIKE '2031-09-%'; " +
      `DELETE FROM bloqueos WHERE propuesta_id IN (SELECT id FROM propuestas WHERE slug = '${SLUG}'); DELETE FROM propuestas WHERE slug = '${SLUG}';`,
  );
}

test.beforeAll(() => {
  limpiar();
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2031-09-10', '2031-09-14', 'Renta WhatsApp – familia López', '${T}', '${T}');` +
      `INSERT INTO propuestas (slug, idioma, fechas, confirmada, creado_en, actualizado_en) VALUES ('${SLUG}', 'es', '{"llegada":"2031-09-20","salida":"2031-09-24"}', 1, '${T}', '${T}');` +
      `INSERT INTO bloqueos (origen, llegada, salida, propuesta_id, creado_en, actualizado_en) SELECT 'propuesta', '2031-09-20', '2031-09-24', id, '${T}', '${T}' FROM propuestas WHERE slug = '${SLUG}';` +
      // Airbnb's echo of the confirmed proposal (design D-17): a not-available row over the same nights.
      `INSERT INTO bloqueos (origen, llegada, salida, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2031-09-20', '2031-09-24', 'no_disponible', '${T}', '${T}');`,
  );
});
test.afterAll(limpiar);

/** Every /api/disponibilidad and POST /api/solicitud request the page makes. */
function registrar(page: Page) {
  const disponibilidad: string[] = [];
  const solicitudes: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.pathname === "/api/disponibilidad") disponibilidad.push(r.url());
    if (url.pathname === "/api/solicitud" && r.method() === "POST") solicitudes.push(r.postData() ?? "");
  });
  return { disponibilidad, solicitudes };
}

async function llenar(page: Page, f: Record<string, string>, datos: { correo: string; llegada?: string; salida?: string }) {
  await page.getByLabel(f["nombre"]!, { exact: true }).fill("Ana Prueba");
  await page.getByLabel(f["correo"]!, { exact: true }).fill(datos.correo);
  if (datos.llegada) await page.getByLabel(f["llegada"]!, { exact: true }).fill(datos.llegada);
  if (datos.salida) await page.getByLabel(f["salida"]!, { exact: true }).fill(datos.salida);
}

const esDisponibilidad = (url: URL) => url.pathname === "/api/disponibilidad";
const solicitudPost = (page: Page) =>
  page.waitForResponse((r) => new URL(r.url()).pathname === "/api/solicitud" && r.request().method() === "POST", { timeout: 45_000 });

test("es: occupied nights → the message on llegada, no POST, values kept; the departure day then reaches gracias", async ({ page }) => {
  const req = registrar(page);
  await page.goto("/es/reservar");
  const correo = unique("es");
  await llenar(page, es.form, { correo, llegada: "2031-09-12", salida: "2031-09-16" });
  const submit = page.getByRole("button", { name: es.form.enviar });
  const [check] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === "/api/disponibilidad"),
    submit.click(),
  ]);
  expect(await check.json()).toEqual({ disponible: false });
  await expect(page.locator("#r-lle-error")).toHaveText(es.form.errors.no_disponible);
  await expect(page.locator("#r-lle-error")).not.toHaveAttribute("role", "alert");
  await expect(page.getByText("Esas fechas no están disponibles. Prueba con otras o escríbenos.")).toBeVisible();
  await expect(page.locator("form [data-form-errors] [data-resumen]")).toHaveText(es.form.resumen.revisarUno);
  await expect(page.getByLabel("llegada", { exact: true })).toBeFocused();
  await expect(page.getByLabel("llegada", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("nombre", { exact: true })).toHaveValue("Ana Prueba");
  await expect(page.getByLabel("correo", { exact: true })).toHaveValue(correo);
  await expect(page.getByLabel("llegada", { exact: true })).toHaveValue("2031-09-12");
  await expect(page.getByLabel("salida", { exact: true })).toHaveValue("2031-09-16");
  await expect(submit).toBeEnabled();
  await expect(page).toHaveURL(/\/es\/reservar$/);
  expect(req.disponibilidad).toHaveLength(1);
  expect(new URL(req.disponibilidad[0]!).search).toBe("?llegada=2031-09-12&salida=2031-09-16");
  expect(req.solicitudes).toEqual([]);
  expect(filas(correo)).toEqual([]);

  // Arrival on the block's departure day (half-open nights) is free.
  await page.getByLabel("llegada", { exact: true }).fill("2031-09-14");
  const post = solicitudPost(page);
  await submit.click();
  expect((await post).status()).toBe(200);
  await expect(page).toHaveURL(GRACIAS);
  expect(filas(correo)).toEqual([{ llegada: "2031-09-14", salida: "2031-09-16", origen: "reservar", propuesta_slug: null }]);
});

test("en: the English message, no POST", async ({ page }) => {
  const req = registrar(page);
  await page.goto("/en/reservar");
  const correo = unique("en");
  await llenar(page, en.form, { correo, llegada: "2031-09-11", salida: "2031-09-13" });
  await page.getByRole("button", { name: en.form.enviar }).click();
  await expect(page.locator("#r-lle-error")).toHaveText(en.form.errors.no_disponible);
  await expect(page.getByLabel(en.form.llegada, { exact: true })).toHaveValue("2031-09-11");
  // Change ajustes-formularios-fechas (design D-1): llegada/salida are the site's own picker, a text
  // combobox (no native date input), and the field message is not an alert (the summary is the one).
  for (const id of ["#r-lle", "#r-sal"]) {
    await expect(page.locator(id)).toHaveAttribute("type", "text");
    await expect(page.locator(id)).toHaveAttribute("role", "combobox");
  }
  await expect(page.locator('input[type="date"]')).toHaveCount(0);
  await expect(page.locator("#r-lle-error")).not.toHaveAttribute("role", "alert");
  await expect(page.locator("form [role=alert]")).toHaveCount(1);
  await expect(page.locator("form [data-form-errors] a[data-error-link]")).toHaveText([en.form.llegada]);
  await expect(page.getByRole("button", { name: en.form.enviar })).toBeEnabled();
  await expect(page).toHaveURL(/\/en\/reservar$/);
  expect(req.solicitudes).toEqual([]);
  expect(filas(correo)).toEqual([]);
});

// The same pre-check runs in every InquiryForm variant (disponibilidad-publica spec, design D-8):
// Form H on the home page (#reservar) and Form X on the prerendered experience pages (#solicitar).
for (const v of [
  { variante: "H (home)", ruta: "/es/", form: "#reservar form", boton: es.form.enviar, error: "#h-lle-error", llegadaId: "h-lle", origen: "inicio" },
  { variante: "X (experiencias/agua)", ruta: "/es/experiencias/agua", form: "#solicitar form", boton: es.form.solicitar, error: "#x-lle-error", llegadaId: "x-lle", origen: "experiencias-agua" },
  { variante: "X (experiencias/tierra)", ruta: "/es/experiencias/tierra", form: "#solicitar form", boton: es.form.solicitar, error: "#x-lle-error", llegadaId: "x-lle", origen: "experiencias-tierra" },
] as const) {
  test(`Form ${v.variante}: occupied nights → the message on its own llegada, no POST, values kept; free dates then post`, async ({ page }) => {
    const req = registrar(page);
    await page.goto(v.ruta);
    const form = page.locator(v.form);
    const correo = unique(`form-${v.llegadaId}`);
    await form.getByLabel(es.form.nombre, { exact: true }).fill("Ana Prueba");
    await form.getByLabel(es.form.correo, { exact: true }).fill(correo);
    await form.getByLabel(es.form.llegada, { exact: true }).fill("2031-09-11");
    await form.getByLabel(es.form.salida, { exact: true }).fill("2031-09-13");
    const submit = form.getByRole("button", { name: v.boton });
    const [check] = await Promise.all([page.waitForResponse((r) => esDisponibilidad(new URL(r.url()))), submit.click()]);
    expect(await check.json()).toEqual({ disponible: false });
    expect(new URL(check.url()).search).toBe("?llegada=2031-09-11&salida=2031-09-13");
    await expect(form.locator(v.error)).toHaveText(es.form.errors.no_disponible);
    const llegada = form.locator(`#${v.llegadaId}`);
    await expect(llegada).toHaveAttribute("aria-invalid", "true");
    // The message id first, then the picker's format hint (design D-7); a text combobox, no native date input.
    await expect(llegada).toHaveAttribute("aria-describedby", `${v.llegadaId}-error ${v.llegadaId}-formato`);
    await expect(llegada).toHaveAttribute("type", "text");
    await expect(llegada).toHaveAttribute("role", "combobox");
    await expect(form.locator(v.error)).not.toHaveAttribute("role", "alert");
    await expect(form.locator("[data-form-errors][role=alert]")).toHaveCount(1);
    await expect(llegada).toBeFocused();
    await expect(llegada).toHaveValue("2031-09-11");
    await expect(form.getByLabel(es.form.salida, { exact: true })).toHaveValue("2031-09-13");
    await expect(form.getByLabel(es.form.nombre, { exact: true })).toHaveValue("Ana Prueba");
    await expect(form.getByLabel(es.form.correo, { exact: true })).toHaveValue(correo);
    await expect(submit).toBeEnabled();
    expect(req.solicitudes).toEqual([]);
    expect(filas(correo)).toEqual([]);

    // Arrival on the block's departure day is free: the same form posts and reaches gracias.
    await llegada.fill("2031-09-14");
    await form.getByLabel(es.form.salida, { exact: true }).fill("2031-09-16");
    const post = solicitudPost(page);
    await submit.click();
    expect((await post).status()).toBe(200);
    await expect(page).toHaveURL(GRACIAS);
    expect(req.solicitudes).toHaveLength(1);
    expect(filas(correo)).toEqual([{ llegada: "2031-09-14", salida: "2031-09-16", origen: v.origen, propuesta_slug: null }]);
  });
}

test("a double click while the pre-check is pending: button disabled, one check, exactly one inquiry", async ({ page }) => {
  const req = registrar(page);
  // Delay the real request so the wait is observable; it then continues to the real Worker.
  await page.route(esDisponibilidad, async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.goto("/es/reservar");
  const correo = unique("doble");
  await llenar(page, es.form, { correo, llegada: "2031-09-01", salida: "2031-09-05" });
  const submit = page.getByRole("button", { name: es.form.enviar });
  const post = solicitudPost(page);
  await submit.click();
  await expect(submit).toBeDisabled({ timeout: 200 });
  await expect(submit).toHaveText(es.form.enviar);
  await expect(page.locator('form p[role="status"]')).toHaveText(es.form.enviando);
  await submit.click({ force: true });
  expect((await post).status()).toBe(200);
  await expect(page).toHaveURL(GRACIAS);
  expect(req.disponibilidad.length).toBeLessThanOrEqual(1);
  expect(req.solicitudes).toHaveLength(1);
  expect(filas(correo)).toHaveLength(1);
});

test("R09-1.d: with the pre-check unreachable the server rejects, Turnstile resets and the retry with other dates is accepted", async ({ page }) => {
  const req = registrar(page);
  // Fault injection only (design D-15): the pre-check fails, the form posts anyway and the real
  // server step answers. /api/solicitud, D1 and Turnstile stay real.
  // The occupied nights are an Airbnb reservation here (coverage map R09-1.d): swap this window's
  // manual block for an airbnb/reserva row over the same nights (own 2031-09 rows only).
  queryLocal(
    "DELETE FROM bloqueos WHERE origen = 'manual' AND llegada = '2031-09-10' AND salida = '2031-09-14';" +
      `INSERT INTO bloqueos (origen, llegada, salida, uid, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2031-09-10', '2031-09-14', 'e2e-formdisp-reserva@airbnb.com', 'reserva', '${T}', '${T}');`,
  );
  await page.route(esDisponibilidad, (route) => route.abort("failed"));
  await page.goto("/es/reservar");
  const correo = unique("retry");
  await llenar(page, es.form, { correo, llegada: "2031-09-12", salida: "2031-09-16" });
  // Observe (not replace) the real widget's reset: the always-pass test site key answers the same
  // dummy token every time, so a fresh token cannot be told apart by its value.
  await page.waitForFunction(() => typeof (window as { turnstile?: { reset?: unknown } }).turnstile?.reset === "function");
  await page.evaluate(() => {
    const w = window as unknown as { turnstile: { reset: (id: string) => void }; __resets: number };
    const real = w.turnstile.reset.bind(w.turnstile);
    w.__resets = 0;
    w.turnstile.reset = (id: string) => {
      w.__resets++;
      real(id);
    };
  });
  const resets = () => page.evaluate(() => (window as unknown as { __resets: number }).__resets);
  const submit = page.getByRole("button", { name: es.form.enviar });
  const rechazo = solicitudPost(page);
  await submit.click();
  const r1 = await rechazo;
  expect(r1.status()).toBe(400);
  expect(await r1.json()).toEqual({ error: "validation", fields: { llegada: "no_disponible" } });
  await expect(page.locator("#r-lle-error")).toHaveText(es.form.errors.no_disponible);
  await expect(page.locator("form [data-form-error]")).toHaveCount(0);
  await expect(page.getByLabel("correo", { exact: true })).toHaveValue(correo);
  await expect(submit).toBeEnabled();
  expect(await resets()).toBe(1);
  expect(filas(correo)).toEqual([]);

  await page.getByLabel("llegada", { exact: true }).fill("2031-09-14");
  const acepta = solicitudPost(page);
  await submit.click();
  const r2 = await acepta;
  expect(r2.status()).toBe(200);
  await expect(page).toHaveURL(GRACIAS);
  expect(req.solicitudes).toHaveLength(2);
  // The retry carried a token issued after the reset (the first one was spent by the Worker).
  const tokens = req.solicitudes.map((b) => (JSON.parse(b) as { turnstileToken: string }).turnstileToken);
  expect(tokens.every((t) => t.length > 0)).toBe(true);
  expect(await resets()).toBe(1);
  expect(filas(correo)).toEqual([{ llegada: "2031-09-14", salida: "2031-09-16", origen: "reservar", propuesta_slug: null }]);
});

test("the guest of a confirmed proposal: the pre-check carries propuesta=<slug> and the inquiry reaches gracias despite the echo", async ({ page }) => {
  const req = registrar(page);
  await page.goto(`/es/reservar?propuesta=${SLUG}`);
  await expect(page.getByLabel("llegada", { exact: true })).toHaveValue("2031-09-20");
  await expect(page.getByLabel("salida", { exact: true })).toHaveValue("2031-09-24");
  const correo = unique("propuesta");
  await llenar(page, es.form, { correo });
  const [check] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === "/api/disponibilidad"),
    page.getByRole("button", { name: es.form.enviar }).click(),
  ]);
  expect(new URL(check.url()).searchParams.get("propuesta")).toBe(SLUG);
  expect(await check.json()).toEqual({ disponible: true });
  await expect(page).toHaveURL(GRACIAS, { timeout: 45_000 });
  expect(req.disponibilidad).toHaveLength(1);
  expect(req.solicitudes).toHaveLength(1);
  expect(filas(correo)).toEqual([{ llegada: "2031-09-20", salida: "2031-09-24", origen: "propuesta", propuesta_slug: SLUG }]);
});
