// @not-prod-safe — creates a proposal and submits the confirmation into the LOCAL D1 (dev bypass).
// R07-2 / task 8.5: "Confirmar propuesta" → /[lang]/reservar?propuesta=<slug> prefilled → the guest
// types nombre and correo → POST /api/solicitud → gracias; D1 has origen 'propuesta' and the slug.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";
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
const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

/** Test data setup only (not the flow under test): the real guarded create route, dev bypass. */
async function createPropuesta(request: APIRequestContext, baseURL: string, over: Record<string, unknown> = {}) {
  const res = await request.post("/panel/propuestas/crear", {
    headers: { Origin: baseURL },
    data: {
      grupo: "Grupo Prueba",
      idioma: "es",
      llegada: "2027-05-01",
      salida: "2027-05-04",
      personas: 6,
      vigente_hasta: iso(30),
      incluye: "Hospedaje y desayunos.",
      no_incluye: "Vuelos.",
      itinerario: [
        { titulo: "Llegada", texto: "Tarde libre en la terraza." },
        { titulo: "Fosa", texto: "Práctica en la fosa." },
        { titulo: "Mar abierto", texto: "Dos inmersiones." },
        { titulo: "Salida", texto: "Desayuno sin prisa." },
      ],
      conceptos: [
        { concepto: "Hospedaje", monto: 1000, moneda: "MXN" },
        { concepto: "Buceo", monto: 2000, moneda: "MXN" },
        { concepto: "Desayunos", monto: 3000, moneda: "MXN" },
        { concepto: "Traslados", monto: 4000, moneda: "MXN" },
      ],
      ...over,
    },
  });
  expect(res.status()).toBe(200);
  return (await res.json()) as { id: number; slug: string; url: string };
}

test.setTimeout(60_000);

test("Confirmar → prefilled reservar → submit → gracias; D1 origen propuesta with the slug (R07-2)", async ({ page, request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!);
  await page.goto(`/es/p/${slug}`);
  // The proposal page itself has no form (propuestas-data spec); the form is on reservar.
  await expect(page.locator("form")).toHaveCount(0);
  await page.getByRole("link", { name: "Confirmar propuesta" }).click();
  await expect(page).toHaveURL(new RegExp(`/es/reservar\\?propuesta=${slug}$`));
  await expect(page.getByLabel("llegada")).toHaveValue("2027-05-01");
  await expect(page.getByLabel("salida")).toHaveValue("2027-05-04");
  await expect(page.locator("form output.disp")).toHaveText("6");
  await page.getByLabel("nombre").fill("Ana Prueba");
  await page.getByLabel("correo").fill("delivered@resend.dev");
  const response = page.waitForResponse((r) => r.url().endsWith("/api/solicitud") && r.request().method() === "POST", { timeout: 30_000 });
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  const res = await response;
  expect(res.status()).toBe(200);
  const body = res.request().postDataJSON() as Record<string, unknown>;
  expect(body["origen"]).toBe("propuesta");
  expect(body["propuesta_slug"]).toBe(slug);
  const { id } = (await res.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  expect(queryLocal(`SELECT origen, propuesta_slug, huespedes, llegada, salida FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { origen: "propuesta", propuesta_slug: slug, huespedes: 6, llegada: "2027-05-01", salida: "2027-05-04" },
  ]);
});

test("an active proposal with NULL fechas still confirms as origen propuesta with its slug (8.5)", async ({ page }) => {
  // Test data setup only: the create route requires fechas, so the row is inserted like the parity
  // fixture (active, no expiry, fechas and personas NULL), with a run-unique 24-character slug.
  const slug = `nullfechas${Date.now().toString(36)}`.padEnd(24, "0").slice(0, 24);
  // Through the running Worker (integration/support.ts), never a second sqlite writer (SQLITE_BUSY).
  execLocal(
    `INSERT INTO propuestas (slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, incluye, no_incluye, vigente_hasta, creado_en, actualizado_en, activa) ` +
    `VALUES ('${slug}', 'es', 'Grupo Sin Fechas', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2026-11-29T12:00:00.000Z', '2026-11-29T12:00:00.000Z', 1)`,
  );

  await page.goto(`/es/reservar?propuesta=${slug}`);
  await expect(page.getByLabel("llegada")).toHaveValue("");
  await expect(page.getByLabel("salida")).toHaveValue("");
  await expect(page.locator("form output.disp")).toHaveText("2");
  await page.getByLabel("nombre").fill("Ana Sin Fechas");
  await page.getByLabel("correo").fill("delivered@resend.dev");
  await page.getByLabel("llegada").fill("2027-08-01");
  await page.getByLabel("salida").fill("2027-08-03");
  const response = page.waitForResponse((r) => r.url().endsWith("/api/solicitud") && r.request().method() === "POST", { timeout: 30_000 });
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  const res = await response;
  expect(res.status()).toBe(200);
  const body = res.request().postDataJSON() as Record<string, unknown>;
  expect(body["origen"]).toBe("propuesta");
  expect(body["propuesta_slug"]).toBe(slug);
  const { id } = (await res.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  expect(queryLocal(`SELECT origen, propuesta_slug, huespedes, llegada, salida FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { origen: "propuesta", propuesta_slug: slug, huespedes: 2, llegada: "2027-08-01", salida: "2027-08-03" },
  ]);
});

// SR-IX-03, element propuesta__confirm-form__error-en-linea-campo__1: the Confirmar form (Form R with
// the proposal prefill) maps a real server 400 to the inline error under the field.
test("Confirmar form: an over-long mensaje → server 400 → inline error under mensaje, prefill kept", async ({ page, request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!);
  await page.goto(`/es/p/${slug}`);
  await page.getByRole("link", { name: "Confirmar propuesta" }).click();
  await expect(page).toHaveURL(new RegExp(`/es/reservar\\?propuesta=${slug}$`));
  await page.getByLabel("nombre").fill("Ana Prueba");
  await page.getByLabel("correo").fill("delivered@resend.dev");
  await page.getByLabel("mensaje").fill("x".repeat(2001));
  const response = page.waitForResponse((r) => r.url().endsWith("/api/solicitud") && r.request().method() === "POST", { timeout: 30_000 });
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  const res = await response;
  expect(res.status()).toBe(400);
  expect((res.request().postDataJSON() as Record<string, unknown>)["propuesta_slug"]).toBe(slug);
  await expect(page.locator("#r-msg-error")).toHaveText("Es demasiado largo.");
  await expect(page.locator("[data-form-error]")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/es/reservar\\?propuesta=${slug}$`));
  await expect(page.getByLabel("llegada")).toHaveValue("2027-05-01");
});

// Interaction gate round 1: switching language on the Confirmar form keeps the proposal context
// (R02-2 "misma página"): the non-personal ?propuesta slug, the prefill and origen propuesta.
test("Confirmar form: header 'en' keeps ?propuesta, the prefill and origen propuesta", async ({ page, request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!);
  await page.goto(`/es/reservar?propuesta=${slug}`);
  await expect(page.getByLabel("llegada")).toHaveValue("2027-05-01");
  await page.locator("header").getByRole("group", { name: "Idioma" }).getByRole("button", { name: "en", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/en/reservar\\?propuesta=${slug}$`));
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByLabel("arrival")).toHaveValue("2027-05-01");
  await expect(page.getByLabel("departure")).toHaveValue("2027-05-04");
  await expect(page.locator("form output.disp")).toHaveText("6");
  await page.getByLabel("name").fill("Ana Prueba");
  await page.getByLabel("email").fill("delivered@resend.dev");
  const response = page.waitForResponse((r) => r.url().endsWith("/api/solicitud") && r.request().method() === "POST", { timeout: 30_000 });
  await page.getByRole("button", { name: "Send request" }).click();
  const res = await response;
  expect(res.status()).toBe(200);
  const body = res.request().postDataJSON() as Record<string, unknown>;
  expect(body["origen"]).toBe("propuesta");
  expect(body["propuesta_slug"]).toBe(slug);
  const { id } = (await res.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/en/gracias\\?id=${id}$`));
  expect(queryLocal(`SELECT origen, propuesta_slug FROM solicitudes WHERE id = '${id}'`)).toEqual([{ origen: "propuesta", propuesta_slug: slug }]);
});

// Interaction gate round 2, element propuesta__confirm-form__huespedes__1: the Confirmar form's own
// stepper (InquiryForm max 24 with a prefill, 16 on plain reservar) and the adjusted count is sent.
// Change medios-la-casa (D-44): a stay is for at most 10 guests (the owner's listing).
test("Confirmar form: the guest stepper adjusts the prefilled 6, caps at 10 and the count is stored", async ({ page, request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!);
  await page.goto(`/es/reservar?propuesta=${slug}`);
  const output = page.locator("form output.disp");
  const hidden = page.locator('form input[name="huespedes"]');
  await expect(output).toHaveText("6");
  const more = page.getByRole("button", { name: "Un huésped más" });
  const less = page.getByRole("button", { name: "Un huésped menos" });
  await less.click();
  await expect(output).toHaveText("5");
  await expect(hidden).toHaveValue("5");
  for (let k = 0; k < 25; k++) await more.click();
  await expect(output).toHaveText("10");
  await expect(hidden).toHaveValue("10");
  await less.click();
  await expect(output).toHaveText("9");
  await page.getByLabel("nombre").fill("Ana Prueba");
  await page.getByLabel("correo").fill("delivered@resend.dev");
  const response = page.waitForResponse((r) => r.url().endsWith("/api/solicitud") && r.request().method() === "POST", { timeout: 30_000 });
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  const res = await response;
  expect(res.status()).toBe(200);
  const body = res.request().postDataJSON() as Record<string, unknown>;
  expect([body["huespedes"], body["origen"], body["propuesta_slug"]]).toEqual([9, "propuesta", slug]);
  const { id } = (await res.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  expect(queryLocal(`SELECT huespedes, origen, propuesta_slug FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { huespedes: 9, origen: "propuesta", propuesta_slug: slug },
  ]);
});

test("reservar without a valid proposal keeps the plain form", async ({ page }) => {
  await page.goto("/es/reservar?propuesta=doesnotexist000000000000");
  await expect(page.getByLabel("llegada")).toHaveValue("");
  await expect(page.locator("form output.disp")).toHaveText("2");
});

// Interaction gate round 3, elements propuesta__confirm-form__telefono__1 and
// propuesta__confirm-form__mensaje__1: typed on the Confirmar form, sent and stored with origen propuesta.
test("Confirmar form: teléfono and mensaje typed by the guest are stored with origen propuesta and the slug", async ({ page, request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!);
  await page.goto(`/es/p/${slug}`);
  await page.getByRole("link", { name: "Confirmar propuesta" }).click();
  await expect(page).toHaveURL(new RegExp(`/es/reservar\\?propuesta=${slug}$`));
  await page.getByLabel("nombre").fill("Ana Prueba");
  await page.getByLabel("correo").fill("delivered@resend.dev");
  await page.getByLabel("teléfono").fill("+52 612 777 8899");
  await page.getByLabel("mensaje").fill("Llegamos en dos coches.");
  const response = page.waitForResponse((r) => r.url().endsWith("/api/solicitud") && r.request().method() === "POST", { timeout: 30_000 });
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  const res = await response;
  expect(res.status()).toBe(200);
  const body = res.request().postDataJSON() as Record<string, unknown>;
  expect([body["telefono"], body["mensaje"], body["origen"], body["propuesta_slug"]]).toEqual([
    "+52 612 777 8899",
    "Llegamos en dos coches.",
    "propuesta",
    slug,
  ]);
  const { id } = (await res.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  await expect(page.locator('[data-q="telefono"]')).toHaveText("+52 612 777 8899");
  expect(queryLocal(`SELECT telefono, mensaje, origen, propuesta_slug FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { telefono: "+52 612 777 8899", mensaje: "Llegamos en dos coches.", origen: "propuesta", propuesta_slug: slug },
  ]);
});
