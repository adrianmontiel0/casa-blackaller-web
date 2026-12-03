// @not-prod-safe — stores and clears the import URL, runs syncs (replacing every Airbnb block) and regenerates the export token in the LOCAL D1 through the panel UI (dev bypass).
// R09-2, R09-2.b, R09-2.c, R09-3, R09-D5, R09-D7 / task adm-5.3 (design D-4..D-7, D-13, D-15 item 2, D-17, D-18).
// The only UI spec that stores the import URL, syncs or regenerates the token; it runs in the serial
// `calendario-global` project. The iCal comes from a REAL local HTTP server (serveStatic on
// 127.0.0.1:8941; SITE_ENV=development allows http to 127.0.0.1, design D-5), never a mock.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
// @ts-expect-error -- plain node:http helper written as .mjs so it also runs standalone (RD-34); typed below.
import { serveStatic as serveStaticUntyped } from "../../../scripts/serve-static.mjs";
import { ROOT, queryLocal } from "../integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

const serveStatic = serveStaticUntyped as (dir: string, port: number) => Promise<Server>;
const PORT = 8941;
const DIR = path.join(ROOT, "test-results", "ical-calendario-airbnb");
const ARCHIVO = path.join(DIR, "calendar", "ical", "41234.ics");
const URL_IMPORT = `http://127.0.0.1:${PORT}/calendar/ical/41234.ics?s=secretoabcdef`;
const MASCARA = `http://127.0.0.1:${PORT}/…cdef`;

const evento = (uid: string, desde: string, hasta: string, summary: string) =>
  ["BEGIN:VEVENT", `DTEND;VALUE=DATE:${hasta}`, `DTSTART;VALUE=DATE:${desde}`, `UID:${uid}`, `SUMMARY:${summary}`, "END:VEVENT"];
const calendario = (...eventos: string[][]) =>
  ["BEGIN:VCALENDAR", "PRODID:-//Airbnb Inc//Hosting Calendar 1.0//EN", "CALSCALE:GREGORIAN", "VERSION:2.0", ...eventos.flat(), "END:VCALENDAR", ""].join("\r\n");
const RESERVA = evento("prueba-junio-1@airbnb.com", "20310610", "20310613", "Reserved");
const NO_DISPONIBLE = evento("prueba-junio-2@airbnb.com", "20310620", "20310622", "Airbnb (Not available)");
const escribir = (texto: string) => writeFileSync(ARCHIVO, texto);

function reiniciar() {
  queryLocal(
    "UPDATE ajustes SET ical_import_url = NULL, sync_ultima_en = NULL, sync_ultimo_resultado = NULL, sync_ultimo_detalle = NULL, sync_ultimos_eventos = NULL WHERE id = 1",
  );
  queryLocal("DELETE FROM bloqueos WHERE origen = 'airbnb'");
  queryLocal("DELETE FROM bloqueos WHERE llegada LIKE '2031-06-%' OR llegada LIKE '2031-07-%'");
  queryLocal("DELETE FROM liberaciones WHERE llegada LIKE '2031-06-%' OR llegada LIKE '2031-07-%'");
}

let server: Server;
test.beforeAll(async () => {
  reiniciar();
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(path.dirname(ARCHIVO), { recursive: true });
  escribir(calendario(RESERVA, NO_DISPONIBLE));
  server = await serveStatic(DIR, PORT);
});
test.afterAll(async () => {
  reiniciar();
  await new Promise<void>((ok) => server.close(() => ok()));
  rmSync(DIR, { recursive: true, force: true });
});

const junio = (page: Page, d: string) => page.locator(`[data-mes="2031-06"] [data-fecha="2031-06-${d}"]`);
const importar = (page: Page) => page.locator("section[data-importar]");
const airbnbFilas = () => queryLocal("SELECT llegada, salida, tipo_airbnb FROM bloqueos WHERE origen = 'airbnb' ORDER BY llegada");
const sync = () =>
  queryLocal("SELECT ical_import_url, sync_ultima_en, sync_ultimo_resultado, sync_ultimo_detalle, sync_ultimos_eventos FROM ajustes WHERE id = 1")[0] ?? {};
const ENLA_PAZ = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mazatlan", dateStyle: "medium", timeStyle: "short" });

async function sincronizar(page: Page) {
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/panel/calendario/sincronizar"), { timeout: 30_000 }),
    importar(page).getByRole("button", { name: "Sincronizar ahora" }).click(),
  ]);
  return res;
}
async function violaciones(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")) }));
}
async function airbnbEn(page: Page, dias: string[]) {
  for (const d of dias) await expect(junio(page, d)).toHaveAttribute("data-origen", /\bairbnb\b/);
}
async function libres(page: Page, dias: string[]) {
  for (const d of dias) await expect(junio(page, d)).not.toHaveAttribute("data-origen", /.*/);
}

test("R09-D5: an invalid URL is refused; a valid one is stored and only its masked form ever reaches the browser", async ({ page }) => {
  await page.goto("/panel/calendario?mes=2031-06");
  const sec = importar(page);
  await expect(sec.locator("[data-ajustes-airbnb]")).toHaveText(
    "Las noches que Airbnb cierra por sus ajustes de disponibilidad (ventana de disponibilidad, antelación o tiempo de preparación) también cierran el formulario del sitio. Revisa esos ajustes en Airbnb; la ventana de disponibilidad debería ser «Todas las fechas futuras».",
  );
  await expect(sec.locator("[data-import-ninguna]")).toHaveText("No hay URL guardada.");
  const campo = sec.getByLabel("URL del calendario de Airbnb (.ics)");
  await campo.fill("https://example.com/x.ics");
  const [malo] = await Promise.all([page.waitForResponse((r) => r.url().endsWith("/panel/calendario/importar")), sec.getByRole("button", { name: "Guardar URL" }).click()]);
  expect(malo.status()).toBe(400);
  await expect(sec.locator("#ical-url-error")).toContainText("La URL debe empezar con https:// y ser de un dominio de Airbnb.");
  // Shared error mechanism (change ajustes-formularios-fechas D-7): wiring, summary with its link, focus.
  await expect(campo).toHaveAttribute("aria-invalid", "true");
  await expect(campo).toHaveAttribute("aria-describedby", "ical-url-error");
  await expect(sec.locator("form [data-form-errors] [data-resumen]")).toHaveText("Revisa 1 dato:");
  await expect(sec.locator("form [data-form-errors] a[data-error-link]")).toHaveAttribute("href", "#ical-url");
  await expect(campo).toBeFocused();
  await expect(campo).toHaveValue("https://example.com/x.ics");
  expect(sync()["ical_import_url"]).toBeNull();

  await campo.fill(URL_IMPORT);
  const [bueno] = await Promise.all([page.waitForResponse((r) => r.url().endsWith("/panel/calendario/importar")), sec.getByRole("button", { name: "Guardar URL" }).click()]);
  expect(bueno.status()).toBe(200);
  expect(await bueno.json()).toEqual({ mascara: MASCARA });
  await expect(sec.locator("[data-importar-mensaje]")).toHaveText("URL guardada.");
  await expect(sec.locator("[data-import-mascara]")).toHaveText(MASCARA);
  await expect(campo).toHaveValue("");
  expect(sync()["ical_import_url"]).toBe(URL_IMPORT);
  await page.reload();
  await expect(importar(page).locator("[data-import-mascara]")).toHaveText(MASCARA);
  const html = await page.content();
  expect(html).not.toContain("secretoabcdef");
  expect(html).not.toContain("41234");
});

test("R09-2 / R09-2.c: Sincronizar ahora imports June 2031 from the local server and records the last sync", async ({ page }) => {
  escribir(calendario(RESERVA, NO_DISPONIBLE));
  await page.goto("/panel/calendario?mes=2031-06");
  await expect(importar(page).locator("[data-sync-ultima]")).toHaveText("Aún no se ha sincronizado.");
  const res = await sincronizar(page);
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ resultado: "ok", eventos: 2 });
  await expect(importar(page).locator("[data-sync-mensaje]")).toHaveText("Sincronizado: 2 fechas importadas de Airbnb.");
  await airbnbEn(page, ["10", "11", "12", "20", "21"]);
  await libres(page, ["13", "22"]);
  expect(airbnbFilas()).toEqual([
    { llegada: "2031-06-10", salida: "2031-06-13", tipo_airbnb: "reserva" },
    { llegada: "2031-06-20", salida: "2031-06-22", tipo_airbnb: "no_disponible" },
  ]);
  const s = sync();
  expect(s).toMatchObject({ sync_ultimo_resultado: "ok", sync_ultimo_detalle: null, sync_ultimos_eventos: 2 });
  const linea = importar(page).locator("[data-sync-ultima]");
  await expect(linea.locator("p").first()).toHaveText(`Última sincronización: ${ENLA_PAZ.format(new Date(String(s["sync_ultima_en"])))} (hora de La Paz)`);
  await expect(linea.locator("[data-sync-resultado]")).toHaveText("Resultado: correcta, 2 fechas importadas.");
});

test("R09-2: an event removed from Airbnb is removed; a garbage calendar keeps the blocks and shows the error", async ({ page }) => {
  escribir(calendario(RESERVA));
  await page.goto("/panel/calendario?mes=2031-06");
  expect((await sincronizar(page)).status()).toBe(200);
  await libres(page, ["20", "21"]);
  await airbnbEn(page, ["10", "11", "12"]);
  expect(airbnbFilas()).toEqual([{ llegada: "2031-06-10", salida: "2031-06-13", tipo_airbnb: "reserva" }]);

  escribir("esto no es un calendario\r\n");
  const res = await sincronizar(page);
  expect(res.status()).toBe(502);
  expect(await res.json()).toEqual({ error: "sync_failed", detalle: "invalid_ical" });
  await expect(importar(page).locator("[data-sync-mensaje]")).toHaveText(
    "La sincronización falló; las fechas importadas no cambiaron. El enlace no devolvió un calendario válido. Copia de nuevo el enlace de exportación de Airbnb.",
  );
  // Change ajustes-formularios-fechas D-7: the failure is the shared warning (role=alert container,
  // p[data-form-error], error colour) inside the [data-sync-mensaje="error"] wrapper.
  await expect(importar(page).locator("[data-sync-mensaje]")).toHaveAttribute("data-sync-mensaje", "error");
  await expect(importar(page).locator("[data-sync-mensaje] [role='alert'] [data-form-error]")).toHaveCSS("color", "rgb(154, 59, 38)");
  await expect(importar(page).locator("[data-sync-resultado]")).toHaveText(
    "Resultado: error. El enlace no devolvió un calendario válido. Copia de nuevo el enlace de exportación de Airbnb.",
  );
  await airbnbEn(page, ["10", "11", "12"]);
  expect(airbnbFilas()).toEqual([{ llegada: "2031-06-10", salida: "2031-06-13", tipo_airbnb: "reserva" }]);
  expect(sync()).toMatchObject({ sync_ultimo_resultado: "error", sync_ultimo_detalle: "invalid_ical" });
});

test("R09-D7: the export URL is copied exactly and its path serves the calendar", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/panel/calendario?mes=2031-06");
  const exportar = page.locator("section[data-exportar]");
  // The brief Airbnb import steps (panel.json calendario.exportar.pasos) are visible beside the URL.
  await expect(exportar.getByRole("heading", { name: "Exportar a Airbnb" })).toBeVisible();
  await expect(exportar.locator("ol > li")).toHaveText([
    "Copia este enlace.",
    "En Airbnb abre Calendario › Disponibilidad › Sincronizar calendarios › Importar calendario.",
    "Pega el enlace y ponle un nombre, por ejemplo «Casa Blackaller sitio».",
  ]);
  await expect(exportar.getByText(/Importar calendario/)).toBeVisible();
  const texto = (await exportar.locator("[data-export-url]").textContent()) ?? "";
  const token = String(queryLocal("SELECT ical_export_token AS t FROM ajustes WHERE id = 1")[0]?.["t"]);
  const m = /^https?:\/\/[^/]+\/calendario\/([A-Za-z0-9_-]{32,64})\.ics$/.exec(texto);
  expect(m?.[1]).toBe(token);
  await exportar.getByRole("button", { name: "Copiar" }).click();
  await expect(exportar.getByRole("button", { name: "Copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(texto);
  const res = await page.request.get(new URL(texto).pathname);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/calendar");
});

test("R09-3: Regenerar enlace replaces the export URL; the old path is 404, the new one serves the July block; Copiar resets for the new URL", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/panel/calendario?mes=2031-07");
  const form = page.locator("form[data-nuevo-bloqueo]");
  await form.getByLabel("llegada").fill("2031-07-05");
  await form.getByLabel("salida").fill("2031-07-08");
  await form.getByRole("button", { name: "Bloquear fechas" }).click();
  await expect(page.locator('ul[data-bloqueos-manuales] li[data-llegada="2031-07-05"]')).toBeVisible();
  const exportar = page.locator("section[data-exportar]");
  const viejo = (await exportar.locator("[data-export-url]").textContent()) ?? "";
  const rutaVieja = new URL(viejo).pathname;
  expect(await (await page.request.get(rutaVieja)).text()).toContain("DTSTART;VALUE=DATE:20310705");

  // The owner copies the current link first; regenerating must not leave "Copiado" beside a new URL.
  await exportar.getByRole("button", { name: "Copiar" }).click();
  await expect(exportar.getByRole("button", { name: "Copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(viejo);

  let tokenPeticiones = 0;
  page.on("request", (r) => r.url().endsWith("/panel/calendario/token") && tokenPeticiones++);
  await exportar.getByRole("button", { name: "Regenerar enlace" }).click();
  await expect(exportar.getByRole("button", { name: "Confirmar nuevo enlace" })).toBeVisible();
  expect(await violaciones(page), "regenerar confirm").toEqual([]);
  await exportar.getByRole("button", { name: "Cancelar" }).click();
  await expect(exportar.getByRole("button", { name: "Confirmar nuevo enlace" })).toHaveCount(0);
  await expect(exportar.locator("[data-export-url]")).toHaveText(viejo);
  expect(tokenPeticiones).toBe(0);
  await exportar.getByRole("button", { name: "Regenerar enlace" }).click();
  await expect(exportar.getByText("El enlace actual dejará de funcionar; tendrás que pegar el nuevo en Airbnb.")).toBeVisible();
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/panel/calendario/token")),
    exportar.getByRole("button", { name: "Confirmar nuevo enlace" }).click(),
  ]);
  expect(res.status()).toBe(200);
  await expect(exportar.locator("[data-export-url]")).not.toHaveText(viejo);
  await expect(exportar.locator("[data-export-mensaje]")).toHaveText("Enlace nuevo listo. Pégalo en Airbnb en lugar del anterior.");
  const nuevo = (await exportar.locator("[data-export-url]").textContent()) ?? "";
  expect((await res.json()) as unknown).toEqual({ url: nuevo });
  expect((await page.request.get(rutaVieja)).status()).toBe(404);
  const r2 = await page.request.get(new URL(nuevo).pathname);
  expect(r2.status()).toBe(200);
  expect(await r2.text()).toContain("DTSTART;VALUE=DATE:20310705");
  // The button reads "Copiar" again for the new URL; the clipboard still holds the old one until copied.
  await expect(exportar.getByRole("button", { name: "Copiado" })).toHaveCount(0);
  await expect(exportar.getByRole("button", { name: "Copiar" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(viejo);
  await exportar.getByRole("button", { name: "Copiar" }).click();
  await expect(exportar.getByRole("button", { name: "Copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(nuevo);
});

test("Quitar URL (two steps) removes the masked value, the imported Airbnb nights and every sync_* value", async ({ page }) => {
  await page.goto("/panel/calendario?mes=2031-06");
  await airbnbEn(page, ["10", "11", "12"]);
  const sec = importar(page);
  let importarPeticiones = 0;
  page.on("request", (r) => r.url().endsWith("/panel/calendario/importar") && importarPeticiones++);
  // An empty field never clears the URL: clearing is only the explicit two-step Quitar URL.
  await sec.getByRole("button", { name: "Guardar URL" }).click();
  await expect(sec.locator("#ical-url-error")).toHaveText("Pega la URL del calendario de Airbnb.");
  await expect(sec.locator("form [data-form-errors] [data-resumen]")).toHaveText("Falta 1 dato:");
  expect(await violaciones(page), "url field error").toEqual([]);
  await sec.getByRole("button", { name: "Quitar URL" }).click();
  await expect(sec.locator("[data-quitar-aviso]")).toBeVisible();
  expect(await violaciones(page), "quitar confirm").toEqual([]);
  await sec.getByRole("button", { name: "Cancelar" }).click();
  await expect(sec.locator("[data-quitar-aviso]")).toHaveCount(0);
  await expect(sec.locator("[data-import-mascara]")).toHaveText(MASCARA);
  expect(importarPeticiones).toBe(0);
  await sec.getByRole("button", { name: "Quitar URL" }).click();
  await expect(sec.locator("[data-quitar-aviso]")).toHaveText("Al quitar la URL se borran también del calendario todas las fechas importadas de Airbnb.");
  expect(sync()["ical_import_url"]).toBe(URL_IMPORT);
  const [res] = await Promise.all([page.waitForResponse((r) => r.url().endsWith("/panel/calendario/importar")), sec.getByRole("button", { name: "Confirmar" }).click()]);
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ mascara: null });
  await expect(sec.locator("[data-import-ninguna]")).toHaveText("No hay URL guardada.");
  await expect(sec.locator("[data-import-mascara]")).toHaveCount(0);
  await libres(page, ["10", "11", "12"]);
  expect(airbnbFilas()).toEqual([]);
  expect(sync()).toEqual({ ical_import_url: null, sync_ultima_en: null, sync_ultimo_resultado: null, sync_ultimo_detalle: null, sync_ultimos_eventos: null });
  // With no URL stored, Sincronizar ahora answers 409 no_url and the panel says to save the URL first.
  const res2 = await sincronizar(page);
  expect(res2.status()).toBe(409);
  expect(await res2.json()).toEqual({ error: "no_url" });
  await expect(sec.locator("[data-sync-mensaje]")).toHaveText("Primero guarda la URL del calendario de Airbnb.");
  await expect(sec.locator("[data-sync-ultima]")).toHaveText("Aún no se ha sincronizado.");
});

test("R09-2.b: a redirect off the allowed hosts is recorded as invalid_url and the panel shows it in Spanish", async ({ page }) => {
  // A REAL local server (127.0.0.1:8942, no mock) answers the stored URL with a 302 to a non-Airbnb
  // host; the sync re-validates every hop (design D-4) and refuses it before requesting it.
  const PUERTO_REDIRECCION = 8942;
  const pedidas: string[] = [];
  const redireccion = createServer((req, res) => {
    pedidas.push(req.url ?? "");
    res.writeHead(302, { Location: "https://example.com/x.ics" }).end();
  });
  await new Promise<void>((ok) => redireccion.listen(PUERTO_REDIRECCION, "127.0.0.1", () => ok()));
  try {
    const urlRedirige = `http://127.0.0.1:${PUERTO_REDIRECCION}/calendar/ical/41234.ics?s=redirigeabcd`;
    await page.goto("/panel/calendario?mes=2031-06");
    const sec = importar(page);
    await sec.getByLabel("URL del calendario de Airbnb (.ics)").fill(urlRedirige);
    const [guardada] = await Promise.all([page.waitForResponse((r) => r.url().endsWith("/panel/calendario/importar")), sec.getByRole("button", { name: "Guardar URL" }).click()]);
    expect(guardada.status()).toBe(200);
    await expect(sec.locator("[data-import-mascara]")).toHaveText(`http://127.0.0.1:${PUERTO_REDIRECCION}/…abcd`);

    const res = await sincronizar(page);
    expect(res.status()).toBe(502);
    expect(await res.json()).toEqual({ error: "sync_failed", detalle: "invalid_url" });
    expect(pedidas).toEqual(["/calendar/ical/41234.ics?s=redirigeabcd"]);
    const TEXTO = "La URL guardada no es un enlace de Airbnb permitido (https y dominio de Airbnb). Guárdala de nuevo.";
    await expect(sec.locator("[data-sync-mensaje]")).toHaveText(`La sincronización falló; las fechas importadas no cambiaron. ${TEXTO}`);
    await expect(sec.locator("[data-sync-mensaje] [role='alert'] [data-form-error]")).toHaveCount(1);
    await expect(sec.locator("[data-sync-resultado]")).toHaveAttribute("data-sync-resultado", "error");
    await expect(sec.locator("[data-sync-resultado]")).toHaveText(`Resultado: error. ${TEXTO}`);
    expect(sync()).toMatchObject({ ical_import_url: urlRedirige, sync_ultimo_resultado: "error", sync_ultimo_detalle: "invalid_url" });
    expect(airbnbFilas()).toEqual([]);
    // The recorded detail is read back from D1 on a fresh load, never the raw code.
    await page.reload();
    await expect(importar(page).locator("[data-sync-resultado]")).toHaveText(`Resultado: error. ${TEXTO}`);
    await expect(importar(page).locator("[data-sync-ultima]")).not.toContainText("invalid_url");
  } finally {
    await new Promise<void>((ok) => redireccion.close(() => ok()));
  }
});
