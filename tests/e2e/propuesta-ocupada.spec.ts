// @not-prod-safe — seeds and deletes its own 2032-06 bloqueos / propuestas in the LOCAL :8787 D1 and
// creates, saves, confirms and reactivates proposals through the guarded panel routes (dev bypass).
// propuesta-fechas-ocupadas (change propuesta-documento-anticipo, task 1.4; design D-5, D-6), part 1
// (API level): every scenario of "Proposal writes are refused on occupied nights" and "Payload of a
// two-source clash" through the real routes of the running Worker (`request.post` with Origin), with
// D1 asserted by queryLocal after each response. Window 2032-06 only; proposal B is created BEFORE A
// is confirmed (afterwards its create would itself be refused). Task 3.4 appends the UI part below.
import { expect, test, type APIRequestContext, type APIResponse } from "@playwright/test";
import { fechaLarga } from "../../src/lib/fechas.ts";
import { queryLocal } from "./integration/support";

test.describe.configure({ mode: "serial" });

const PREFIJO = "E2E Ocupada";
const T = "2026-12-03T00:00:00.000Z";
const limpiar = () =>
  queryLocal(
    `DELETE FROM bloqueos WHERE propuesta_id IN (SELECT id FROM propuestas WHERE grupo LIKE '${PREFIJO}%');` +
      `DELETE FROM propuestas WHERE grupo LIKE '${PREFIJO}%';` +
      "DELETE FROM bloqueos WHERE llegada LIKE '2032-06-%'; DELETE FROM liberaciones WHERE llegada LIKE '2032-06-%';",
  );
const sembrarBloqueo = (origen: "manual" | "airbnb", llegada: string, salida: string, tipo: "reserva" | "no_disponible" | null = null) =>
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, nota, tipo_airbnb, creado_en, actualizado_en) VALUES ('${origen}', '${llegada}', '${salida}', ` +
      `${origen === "manual" ? "'nota interna e2e'" : "NULL"}, ${tipo ? `'${tipo}'` : "NULL"}, '${T}', '${T}');`,
  );
const filaDe = (id: number) => queryLocal(`SELECT grupo, activa, confirmada FROM propuestas WHERE id = ${id}`)[0];
const cuantas = (grupo: string) => Number(queryLocal(`SELECT COUNT(*) AS n FROM propuestas WHERE grupo = '${grupo.replace(/'/g, "''")}'`)[0]?.["n"]);
const bloquesDe = (id: number) => queryLocal(`SELECT origen, llegada, salida FROM bloqueos WHERE propuesta_id = ${id}`);

const cuerpo = (over: Record<string, unknown> = {}) => ({
  grupo: `${PREFIJO} base`,
  idioma: "es",
  llegada: "2032-06-08",
  salida: "2032-06-12",
  personas: 4,
  vigente_hasta: "2032-05-31",
  conceptos: [{ concepto: "Estancia", monto: 10000, moneda: "MXN" }],
  ...over,
});

const post = (request: APIRequestContext, baseURL: string, ruta: string, data: unknown) => request.post(ruta, { headers: { Origin: baseURL }, data });
async function leer(res: APIResponse) {
  return { status: res.status(), body: (await res.json()) as Record<string, unknown> };
}
async function crear(request: APIRequestContext, baseURL: string, over: Record<string, unknown>): Promise<number> {
  const r = await leer(await post(request, baseURL, "/panel/propuestas/crear", cuerpo(over)));
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body["id"] as number;
}

/** Proposal ids created in beforeAll: R (to reactivate), C (confirmed, own block), A and B. */
let idR = 0;
let idC = 0;
let idA = 0;
let idB = 0;

test.beforeAll(async ({ request, baseURL }) => {
  limpiar();
  // Created while the nights are still free; R is then deactivated and the block seeded over it.
  idR = await crear(request, baseURL!, { grupo: `${PREFIJO} reactivar` });
  expect((await post(request, baseURL!, `/panel/propuestas/${idR}/activa`, { activa: false })).status()).toBe(200);
  idC = await crear(request, baseURL!, { grupo: `${PREFIJO} confirmada propia`, llegada: "2032-06-20", salida: "2032-06-23" });
  expect((await post(request, baseURL!, `/panel/propuestas/${idC}/confirmada`, { confirmada: true })).status()).toBe(200);
  sembrarBloqueo("airbnb", "2032-06-20", "2032-06-23", "no_disponible"); // Airbnb's echo of C
  idA = await crear(request, baseURL!, { grupo: `${PREFIJO} A`, llegada: "2032-06-24", salida: "2032-06-27" });
  idB = await crear(request, baseURL!, { grupo: `${PREFIJO} B`, llegada: "2032-06-26", salida: "2032-06-28" });
  sembrarBloqueo("manual", "2032-06-10", "2032-06-14");
});
test.afterAll(() => {
  limpiar();
});

test("create on a manual block is refused: 409, no row with that grupo, the block unchanged", async ({ request, baseURL }) => {
  const antes = queryLocal("SELECT * FROM bloqueos WHERE llegada LIKE '2032-06-%' ORDER BY id");
  const grupo = `${PREFIJO} sobre bloqueo`;
  const res = await post(request, baseURL!, "/panel/propuestas/crear", cuerpo({ grupo, llegada: "2032-06-08", salida: "2032-06-12" }));
  expect(res.headers()["cache-control"]).toBe("no-store");
  expect(await leer(res)).toEqual({
    status: 409,
    body: {
      error: "ocupada",
      fields: { llegada: "ocupada" },
      choques: [{ origen: "manual", tipoAirbnb: null, primera: "2032-06-10", ultima: "2032-06-11", noches: 2, propuesta: null }],
    },
  });
  expect(cuantas(grupo)).toBe(0);
  expect(queryLocal("SELECT * FROM bloqueos WHERE llegada LIKE '2032-06-%' ORDER BY id")).toEqual(antes);
  // No note or uid ever leaves the server.
  expect(JSON.stringify(await (await post(request, baseURL!, "/panel/propuestas/crear", cuerpo({ grupo }))).json())).not.toContain("nota interna");
});

test("validation errors come first: no grupo over the block → 400 grupo required", async ({ request, baseURL }) => {
  expect(await leer(await post(request, baseURL!, "/panel/propuestas/crear", cuerpo({ grupo: "" })))).toEqual({
    status: 400,
    body: { error: "validation", fields: { grupo: "required" } },
  });
});

test("saving a confirmed proposal over its own block and Airbnb's echo of it is allowed", async ({ request, baseURL }) => {
  const grupo = `${PREFIJO} confirmada nuevo grupo`;
  const r = await leer(await post(request, baseURL!, `/panel/propuestas/${idC}`, cuerpo({ grupo, llegada: "2032-06-20", salida: "2032-06-23" })));
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  expect(filaDe(idC)?.["grupo"]).toBe(grupo);
  expect(bloquesDe(idC)).toEqual([{ origen: "propuesta", llegada: "2032-06-20", salida: "2032-06-23" }]);
});

test("saving a proposal onto blocked nights is refused and changes nothing", async ({ request, baseURL }) => {
  const antes = filaDe(idA);
  const r = await leer(await post(request, baseURL!, `/panel/propuestas/${idA}`, cuerpo({ grupo: `${PREFIJO} A movida`, llegada: "2032-06-12", salida: "2032-06-14" })));
  expect(r).toEqual({
    status: 409,
    body: {
      error: "ocupada",
      fields: { llegada: "ocupada" },
      choques: [{ origen: "manual", tipoAirbnb: null, primera: "2032-06-12", ultima: "2032-06-13", noches: 2, propuesta: null }],
    },
  });
  expect(filaDe(idA)).toEqual(antes);
});

test("confirm is refused when another confirmed proposal holds the nights: B stays unconfirmed with no block", async ({ request, baseURL }) => {
  expect(await leer(await post(request, baseURL!, `/panel/propuestas/${idA}/confirmada`, { confirmada: true }))).toEqual({
    status: 200,
    body: { id: idA, confirmada: true },
  });
  expect(await leer(await post(request, baseURL!, `/panel/propuestas/${idB}/confirmada`, { confirmada: true }))).toEqual({
    status: 409,
    body: {
      error: "ocupada",
      fields: { fechas: "ocupada" },
      choques: [{ origen: "propuesta", tipoAirbnb: null, primera: "2032-06-26", ultima: "2032-06-26", noches: 1, propuesta: { id: idA, grupo: `${PREFIJO} A` } }],
    },
  });
  expect(filaDe(idB)?.["confirmada"]).toBe(0);
  expect(bloquesDe(idB)).toEqual([]);
});

test("reactivate is refused and activa stays 0; deactivate, unconfirm and duplicate are not refused", async ({ request, baseURL }) => {
  expect(await leer(await post(request, baseURL!, `/panel/propuestas/${idR}/activa`, { activa: true }))).toEqual({
    status: 409,
    body: {
      error: "ocupada",
      fields: { fechas: "ocupada" },
      choques: [{ origen: "manual", tipoAirbnb: null, primera: "2032-06-10", ultima: "2032-06-11", noches: 2, propuesta: null }],
    },
  });
  expect(filaDe(idR)?.["activa"]).toBe(0);

  expect(await leer(await post(request, baseURL!, `/panel/propuestas/${idR}/activa`, { activa: false }))).toEqual({ status: 200, body: { id: idR, activa: false } });

  const dup = await leer(await post(request, baseURL!, `/panel/propuestas/${idR}/duplicar`, {}));
  expect(dup.status).toBe(200);
  const copia = dup.body["id"] as number;
  expect(copia).not.toBe(idR);
  expect(filaDe(copia)).toMatchObject({ grupo: `${PREFIJO} reactivar`, confirmada: 0 });

  // Unconfirming A frees its nights (never refused), after which B's confirm succeeds.
  expect(await leer(await post(request, baseURL!, `/panel/propuestas/${idA}/confirmada`, { confirmada: false }))).toEqual({
    status: 200,
    body: { id: idA, confirmada: false },
  });
  expect(await leer(await post(request, baseURL!, `/panel/propuestas/${idB}/confirmada`, { confirmada: true }))).toEqual({
    status: 200,
    body: { id: idB, confirmada: true },
  });
  expect(bloquesDe(idB)).toEqual([{ origen: "propuesta", llegada: "2032-06-26", salida: "2032-06-28" }]);
});

test("payload of a two-source clash: manual 12–13 and Airbnb reserva 15", async ({ request, baseURL }) => {
  sembrarBloqueo("airbnb", "2032-06-15", "2032-06-17", "reserva");
  const grupo = `${PREFIJO} dos fuentes`;
  expect(await leer(await post(request, baseURL!, "/panel/propuestas/crear", cuerpo({ grupo, llegada: "2032-06-12", salida: "2032-06-16" })))).toEqual({
    status: 409,
    body: {
      error: "ocupada",
      fields: { llegada: "ocupada" },
      choques: [
        { origen: "manual", tipoAirbnb: null, primera: "2032-06-12", ultima: "2032-06-13", noches: 2, propuesta: null },
        { origen: "airbnb", tipoAirbnb: "reserva", primera: "2032-06-15", ultima: "2032-06-15", noches: 1, propuesta: null },
      ],
    },
  });
  expect(cuantas(grupo)).toBe(0);
});

// ---- Part 2 (task 3.4, G3): the refusal as the panel shows it (design D-6), driven by real clicks ----
// The serial state left by part 1: the manual block 2032-06-10..14, R inactive over it, A unconfirmed
// (2032-06-24..27), B confirmed (2032-06-26..28).

test("typed dates over a block in the form: llegada focused and invalid, the refusal text, summary link, nothing saved", async ({ page }) => {
  const grupo = `${PREFIJO} formulario`;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/panel/propuestas/nueva");
  await page.getByLabel("grupo").fill(grupo);
  await page.locator("#p-llegada").fill("2032-06-08");
  await page.locator("#p-salida").fill("2032-06-12");
  await page.getByLabel("personas").fill("4");
  await page.locator("#p-vigente_hasta").fill("2032-05-31");
  await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
  await page.getByLabel("monto del concepto 1").fill("10000");
  const antes = page.url();
  const [res] = await Promise.all([
    page.waitForResponse((x) => x.url().endsWith("/panel/propuestas/crear") && x.request().method() === "POST"),
    page.getByRole("button", { name: "Guardar", exact: true }).click(),
  ]);
  expect(res.status()).toBe(409);
  const llegada = page.locator("#p-llegada");
  await expect(llegada).toBeFocused();
  await expect(llegada).toHaveAttribute("aria-invalid", "true");
  await expect(llegada).toHaveAttribute("aria-describedby", /(^| )p-llegada-error( |$)/);
  const mensaje = page.locator("#p-llegada-error");
  await expect(mensaje).toContainText("bloqueo manual");
  await expect(mensaje).toContainText("Calendario");
  await expect(mensaje).toContainText(fechaLarga("2032-06-10", "es-MX"));
  await expect(mensaje).toContainText(fechaLarga("2032-06-11", "es-MX"));
  await expect(mensaje).toHaveCSS("color", "rgb(154, 59, 38)");
  const resumen = page.locator("[data-form-errors]");
  await expect(resumen.locator("[data-resumen]")).toHaveText("Revisa 1 dato:");
  await expect(resumen.locator("a[data-error-link]")).toHaveText(["llegada"]);
  await expect(resumen.locator("a[data-error-link]")).toHaveAttribute("href", "#p-llegada");
  await expect(page.locator("[data-propuesta-url]")).toHaveCount(0);
  expect(page.url()).toBe(antes);
  expect(cuantas(grupo)).toBe(0);
});

test("confirm refused on the edit page: the reserva section's alert names A's folio, B stays 'Sin confirmar'", async ({ page, request, baseURL }) => {
  // Setup of the scenario's state (not the flow under test): B unconfirmed, A confirmed over 2032-06-26.
  expect((await post(request, baseURL!, `/panel/propuestas/${idB}/confirmada`, { confirmada: false })).status()).toBe(200);
  expect((await post(request, baseURL!, `/panel/propuestas/${idA}/confirmada`, { confirmada: true })).status()).toBe(200);
  await page.goto(`/panel/propuestas/${idB}/editar`);
  const seccion = page.locator("[data-confirmar-reserva]");
  await expect(seccion).toHaveAttribute("data-confirmar-reserva", "sin-confirmar");
  const [res] = await Promise.all([
    page.waitForResponse((x) => x.url().endsWith(`/panel/propuestas/${idB}/confirmada`) && x.request().method() === "POST"),
    seccion.getByRole("button", { name: "Confirmar reserva" }).click(),
  ]);
  expect(res.status()).toBe(409);
  const alerta = seccion.locator('[role="alert"]');
  await expect(alerta).toContainText(`#${idA}`);
  await expect(alerta).toContainText(`${PREFIJO} A`);
  await expect(alerta).toContainText("quita su confirmación");
  await expect(seccion.locator("[data-estado-reserva]")).toHaveText("Sin confirmar: sus fechas no bloquean el calendario.");
  expect(filaDe(idB)?.["confirmada"]).toBe(0);
  expect(bloquesDe(idB)).toEqual([]);
});

test("Reactivar refused in the list: the row's alert names the manual block and Calendario; activa stays 0", async ({ page }) => {
  const slugR = String(queryLocal(`SELECT slug FROM propuestas WHERE id = ${idR}`)[0]?.["slug"]);
  await page.goto("/panel/propuestas");
  const fila = page.locator(`[data-propuesta="${slugR}"]`);
  page.once("dialog", (d) => d.accept());
  const [res] = await Promise.all([
    page.waitForResponse((x) => x.url().endsWith(`/panel/propuestas/${idR}/activa`) && x.request().method() === "POST"),
    fila.getByRole("button", { name: "Reactivar" }).click(),
  ]);
  expect(res.status()).toBe(409);
  const alerta = fila.locator('[role="alert"]');
  await expect(alerta).toContainText("bloqueo manual");
  await expect(alerta).toContainText("Calendario");
  await expect(alerta).toContainText(fechaLarga("2032-06-10", "es-MX"));
  await expect(fila.getByRole("button", { name: "Reactivar" })).toBeVisible();
  expect(filaDe(idR)?.["activa"]).toBe(0);
});
