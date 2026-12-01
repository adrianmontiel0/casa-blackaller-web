// @not-prod-safe — seeds and deletes 2031-10 bloqueos / propuestas rows and POSTs inquiries that the Worker stores in the LOCAL :8787 D1.
// R09 inquiry availability (task adm-2.7; design D-8, D-15 item 1) against the real running Worker:
// the server step rejects an overlapping stay, accepts the departure day, and accepts the guest of a
// confirmed proposal over its own block and Airbnb's echo of it. Month window 2031-10 only.
import { expect, test } from "@playwright/test";
import { queryLocal } from "./integration/support";

test.describe.configure({ mode: "serial" });

const TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
const SLUG = "e2eSolicitudDisp2031oct0";
const T = "2026-11-30T00:00:00.000Z";
const unique = (tag: string) => `e2e-disp-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
const count = (where: string) => Number(queryLocal(`SELECT COUNT(*) AS n FROM solicitudes WHERE ${where}`)[0]?.["n"] ?? -1);
const limpiar = () =>
  queryLocal(
    "DELETE FROM bloqueos WHERE llegada LIKE '2031-10-%'; DELETE FROM liberaciones WHERE llegada LIKE '2031-10-%'; " +
      "DELETE FROM solicitudes WHERE llegada LIKE '2031-10-%'; " +
      `DELETE FROM bloqueos WHERE propuesta_id IN (SELECT id FROM propuestas WHERE slug = '${SLUG}'); DELETE FROM propuestas WHERE slug = '${SLUG}';`,
  );

const payload = (over: Record<string, unknown>) => ({
  nombre: "Ana Prueba",
  correo: unique("x"),
  huespedes: 2,
  origen: "reservar",
  idioma: "es",
  turnstileToken: TEST_TOKEN,
  sitio_web: "",
  ...over,
});

test.beforeAll(() => {
  limpiar();
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2031-10-10', '2031-10-14', 'Renta WhatsApp – familia López', '${T}', '${T}');` +
      `INSERT INTO propuestas (slug, idioma, fechas, confirmada, creado_en, actualizado_en) VALUES ('${SLUG}', 'es', '{"llegada":"2031-10-20","salida":"2031-10-24"}', 1, '${T}', '${T}');` +
      `INSERT INTO bloqueos (origen, llegada, salida, propuesta_id, creado_en, actualizado_en) SELECT 'propuesta', '2031-10-20', '2031-10-24', id, '${T}', '${T}' FROM propuestas WHERE slug = '${SLUG}';` +
      `INSERT INTO bloqueos (origen, llegada, salida, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2031-10-20', '2031-10-24', 'no_disponible', '${T}', '${T}');`,
  );
});
test.afterAll(() => {
  limpiar();
});

test("an overlapping stay → 400 no_disponible and no row; the departure day → 200 and the row", async ({ request, baseURL }) => {
  const headers = { Origin: baseURL! };
  const correo = unique("overlap");
  const r1 = await request.post("/api/solicitud", { headers, data: payload({ correo, llegada: "2031-10-12", salida: "2031-10-16" }) });
  expect(r1.status()).toBe(400);
  expect(await r1.json()).toEqual({ error: "validation", fields: { llegada: "no_disponible" } });
  expect(count(`correo = '${correo}'`)).toBe(0);

  const correo2 = unique("salida");
  const r2 = await request.post("/api/solicitud", { headers, data: payload({ correo: correo2, llegada: "2031-10-14", salida: "2031-10-16" }) });
  expect(r2.status()).toBe(200);
  const { id } = (await r2.json()) as { id: string };
  expect(queryLocal(`SELECT llegada, salida FROM solicitudes WHERE id = '${id}'`)).toEqual([{ llegada: "2031-10-14", salida: "2031-10-16" }]);
});

test("the guest of a confirmed proposal is accepted over its own block and Airbnb's echo; other blocks still count", async ({ request, baseURL }) => {
  const headers = { Origin: baseURL! };
  const correo = unique("propia");
  const r1 = await request.post("/api/solicitud", {
    headers,
    data: payload({ correo, origen: "propuesta", propuesta_slug: SLUG, llegada: "2031-10-20", salida: "2031-10-24" }),
  });
  expect(r1.status()).toBe(200);
  expect(count(`correo = '${correo}' AND propuesta_slug = '${SLUG}'`)).toBe(1);

  const correo2 = unique("ajena");
  const r2 = await request.post("/api/solicitud", {
    headers,
    data: payload({ correo: correo2, origen: "propuesta", propuesta_slug: SLUG, llegada: "2031-10-12", salida: "2031-10-16" }),
  });
  expect(r2.status()).toBe(400);
  expect(await r2.json()).toEqual({ error: "validation", fields: { llegada: "no_disponible" } });
  expect(count(`correo = '${correo2}'`)).toBe(0);
});
