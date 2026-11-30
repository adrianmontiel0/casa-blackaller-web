// @not-prod-safe — submits an inquiry and changes its estado in the LOCAL D1 (dev bypass).
// R06-2 / task 7.4, front to back: public reservar submission → its row in /panel (found by its
// run-unique nombre) with estado "nueva" → detail → "respondida" + Guardar → the "respondida" filter
// shows it → D1 updated. Volver keeps the list query. The detail shows every stored value (paquete as
// its Spanish label, the email outcome) and "descartada" is saved too.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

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
const count = (where: string) => Number(queryLocal(`SELECT COUNT(*) AS n FROM solicitudes WHERE ${where}`)[0]?.["n"] ?? -1);
/** Test data setup only (not the flow under test): real POSTs to the inquiry API. */
async function seed(request: APIRequestContext, baseURL: string, origen: string, n: number) {
  for (let k = 0; k < n; k++) {
    const res = await request.post("/api/solicitud", {
      headers: { Origin: baseURL },
      data: {
        nombre: `Panel Seed ${origen} ${k}`,
        correo: `e2e-panel-${Date.now()}-${k}@example.com`,
        llegada: "2027-05-01",
        salida: "2027-05-04",
        huespedes: 2,
        origen,
        idioma: "es",
        turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
        sitio_web: "",
      },
    });
    expect(res.status()).toBe(200);
  }
}

test.describe.configure({ mode: "serial" });

test("R06-2: a reservar submission appears first, its estado changes and the filter shows it", async ({ page }) => {
  const nombre = `Panel Flujo ${Date.now()}`;
  await page.goto("/es/reservar");
  await page.getByLabel("nombre").fill(nombre);
  await page.getByLabel("correo").fill("delivered@resend.dev");
  await page.getByLabel("llegada").fill("2027-06-10");
  await page.getByLabel("salida").fill("2027-06-12");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page).toHaveURL(/\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/);
  const id = new URL(page.url()).searchParams.get("id")!;

  await page.goto("/panel");
  const row = page.locator("[data-solicitudes] tbody tr").filter({ has: page.locator("td[data-col=nombre]", { hasText: nombre }) });
  await expect(row).toHaveCount(1);
  await expect(row.locator("td[data-col=estado]")).toHaveText("nueva");
  await row.getByRole("link", { name: nombre }).click();
  await expect(page).toHaveURL(new RegExp(`/panel/solicitudes/${id}`));
  await expect(page.getByRole("heading", { level: 1, name: nombre })).toBeVisible();

  await page.getByLabel("Cambiar estado").selectOption("respondida");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page).toHaveURL(new RegExp(`/panel/solicitudes/${id}`));
  await expect(page.locator("[data-estado-actual]")).toHaveText("respondida");
  expect(queryLocal(`SELECT estado FROM solicitudes WHERE id = '${id}'`)).toEqual([{ estado: "respondida" }]);

  await page.getByRole("link", { name: "Volver" }).click();
  await page.getByLabel("estado").selectOption("respondida");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page.locator("[data-solicitudes] tbody tr td[data-col=nombre]", { hasText: nombre })).toHaveCount(1);
});

test("Volver keeps the list filters and page", async ({ page, request, baseURL }) => {
  const missing = 26 - count("estado = 'nueva' AND origen = 'reservar'");
  if (missing > 0) await seed(request, baseURL!, "reservar", missing);
  await page.goto("/panel?estado=nueva&origen=reservar&page=2");
  await page.locator("[data-solicitudes] tbody tr").first().locator("td[data-col=nombre] a").click();
  await page.getByRole("link", { name: "Volver" }).click();
  await expect(page).toHaveURL(/\/panel\?estado=nueva&origen=reservar&page=2$/);
});

/** The <dd> next to a detail label (each dt/dd pair sits in its own display:contents div). */
const detail = (page: Page, label: string) =>
  page.locator("dl[data-detalle] > div").filter({ has: page.locator("dt", { hasText: new RegExp(`^${label}$`) }) }).locator("dd");

test("the detail shows every stored value; descartada is saved; an unknown id is a 404", async ({ page, request, baseURL }) => {
  const run = Date.now().toString(36);
  const nombre = `Panel Detalle ${run}`;
  const correo = `e2e-detalle-${run}@example.com`;
  // Test data setup only: the real inquiry API (P-07; email goes to the authorized mail recorder).
  const res = await request.post("/api/solicitud", {
    headers: { Origin: baseURL! },
    data: {
      nombre,
      correo,
      telefono: "+52 612 000 0000",
      llegada: "2027-07-01",
      salida: "2027-07-05",
      huespedes: 3,
      origen: "experiencias-tierra",
      idioma: "en",
      paquete: "pinturas-rupestres",
      mensaje: "Detalle de prueba",
      turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      sitio_web: "",
    },
  });
  expect(res.status()).toBe(200);
  const { id } = (await res.json()) as { id: string };
  const es = JSON.parse(readFileSync(path.join(ROOT, "src/i18n/es.json"), "utf8")) as {
    experience: { tierra: { packages: { title: string }[] } };
  };

  await page.goto("/panel?origen=experiencias-tierra");
  await page.locator("[data-solicitudes] tbody tr td[data-col=nombre] a", { hasText: nombre }).click();
  await expect(page).toHaveURL(new RegExp(`/panel/solicitudes/${id}`));
  const expected: Record<string, string> = {
    origen: "experiencias-tierra",
    idioma: "en",
    correo,
    teléfono: "+52 612 000 0000",
    llegada: "2027-07-01",
    salida: "2027-07-05",
    huéspedes: "3",
    paquete: es.experience.tierra.packages[1]!.title,
    propuesta: "—",
    mensaje: "Detalle de prueba",
    estado: "nueva",
    "correo · error de envío": "mock_testing_authorized",
  };
  for (const [label, value] of Object.entries(expected)) await expect(detail(page, label), label).toHaveText(value);
  await expect(detail(page, "recibida")).toHaveText(/\S/);

  await page.getByLabel("Cambiar estado").selectOption("descartada");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator("[data-estado-actual]")).toHaveText("descartada");
  expect(queryLocal(`SELECT estado FROM solicitudes WHERE id = '${id}'`)).toEqual([{ estado: "descartada" }]);

  expect((await page.goto("/panel/solicitudes/AAAAAAAAAAAAAAAAAAAAA"))?.status()).toBe(404);
});
