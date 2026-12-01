// @not-prod-safe — seeds and deletes 2031-11 bloqueos / propuestas rows in the LOCAL :8787 D1.
// GET /api/disponibilidad (task adm-2.8; design D-8, D-15 item 1) against the real running Worker:
// the {disponible} contract and headers, the own-proposal + echo exclusion through `propuesta`,
// Airbnb availability-settings nights, and the 400 / 405 answers. Month window 2031-11 only.
import { expect, test } from "@playwright/test";
import { queryLocal } from "./integration/support";

test.describe.configure({ mode: "serial" });

const SLUG = "e2eDisponibilidad2031nov";
const T = "2026-11-30T00:00:00.000Z";
const limpiar = () =>
  queryLocal(
    "DELETE FROM bloqueos WHERE llegada LIKE '2031-11-%'; DELETE FROM liberaciones WHERE llegada LIKE '2031-11-%'; " +
      `DELETE FROM bloqueos WHERE propuesta_id IN (SELECT id FROM propuestas WHERE slug = '${SLUG}'); DELETE FROM propuestas WHERE slug = '${SLUG}';`,
  );

test.beforeAll(() => {
  limpiar();
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2031-11-10', '2031-11-14', 'Renta WhatsApp – familia López', '${T}', '${T}');` +
      `INSERT INTO propuestas (slug, idioma, fechas, confirmada, creado_en, actualizado_en) VALUES ('${SLUG}', 'es', '{"llegada":"2031-11-20","salida":"2031-11-24"}', 1, '${T}', '${T}');` +
      `INSERT INTO bloqueos (origen, llegada, salida, propuesta_id, creado_en, actualizado_en) SELECT 'propuesta', '2031-11-20', '2031-11-24', id, '${T}', '${T}' FROM propuestas WHERE slug = '${SLUG}';` +
      `INSERT INTO bloqueos (origen, llegada, salida, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2031-11-20', '2031-11-24', 'no_disponible', '${T}', '${T}');` +
      `INSERT INTO bloqueos (origen, llegada, salida, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2031-11-26', '2031-11-29', 'no_disponible', '${T}', '${T}');`,
  );
});
test.afterAll(() => {
  limpiar();
});

test("the contract: {disponible} only, no-store, noindex; the departure day is free", async ({ request }) => {
  const r1 = await request.get("/api/disponibilidad?llegada=2031-11-12&salida=2031-11-16");
  expect(r1.status()).toBe(200);
  expect(r1.headers()["cache-control"]).toBe("no-store");
  expect(r1.headers()["x-robots-tag"]).toBe("noindex");
  expect(await r1.text()).toBe('{"disponible":false}');
  const r2 = await request.get("/api/disponibilidad?llegada=2031-11-14&salida=2031-11-16");
  expect(await r2.json()).toEqual({ disponible: true });
});

test("a confirmed proposal's guest: true with its slug (block and Airbnb echo excluded), false without", async ({ request }) => {
  expect(await (await request.get(`/api/disponibilidad?llegada=2031-11-20&salida=2031-11-24&propuesta=${SLUG}`)).json()).toEqual({ disponible: true });
  expect(await (await request.get("/api/disponibilidad?llegada=2031-11-20&salida=2031-11-24")).json()).toEqual({ disponible: false });
  expect(await (await request.get(`/api/disponibilidad?llegada=2031-11-12&salida=2031-11-16&propuesta=${SLUG}`)).json()).toEqual({ disponible: false });
});

test("an Airbnb not-available night with no site block behind it counts as occupied", async ({ request }) => {
  expect(await (await request.get("/api/disponibilidad?llegada=2031-11-27&salida=2031-11-28")).json()).toEqual({ disponible: false });
});

test("400 on invalid dates or a malformed slug; 405 on POST", async ({ request, baseURL }) => {
  const r1 = await request.get("/api/disponibilidad?llegada=2031-11-14&salida=2031-11-14");
  expect(r1.status()).toBe(400);
  expect(await r1.json()).toEqual({ error: "validation", fields: { salida: "after_llegada" } });
  const r2 = await request.get("/api/disponibilidad?llegada=2031-11-14&salida=2031-11-16&propuesta=a%20b");
  expect(r2.status()).toBe(400);
  expect(await r2.json()).toEqual({ error: "validation", fields: { propuesta: "invalid" } });
  const r3 = await request.post("/api/disponibilidad?llegada=2031-11-14&salida=2031-11-16", { headers: { Origin: baseURL! } });
  expect(r3.status()).toBe(405);
  expect(await r3.json()).toEqual({ error: "method" });
});
