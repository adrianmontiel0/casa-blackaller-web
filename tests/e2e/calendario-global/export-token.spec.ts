// @not-prod-safe — seeds and deletes 2031-07 bloqueos rows and regenerates ajustes.ical_export_token in the LOCAL :8787 D1 (dev bypass); reads the :8788 prod-sim D1 only.
// R09-3 / R09-3.b / R09-D6 (task adm-2.5; design D-6, D-15): the token-protected .ics export at API
// level, the token regeneration through the real panel route, and the export headers on the
// production simulation. Serial calendario-global project (runs after e2e, design D-15 item 2).
import { expect, test } from "@playwright/test";
import { PROD, queryLocal, queryProdSim } from "../integration/support";

test.describe.configure({ mode: "serial" });

const SITE_URL = "https://sitio-pendiente.invalid";
const limpiar = () => queryLocal("DELETE FROM bloqueos WHERE llegada LIKE '2031-07-%'; DELETE FROM liberaciones WHERE llegada LIKE '2031-07-%';");
const tokenLocal = () => String(queryLocal("SELECT ical_export_token AS t FROM ajustes WHERE id = 1")[0]?.["t"]);

test.beforeAll(() => {
  limpiar();
  const t = "2026-11-30T00:00:00.000Z";
  queryLocal(
    "INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) " +
      `VALUES ('manual', '2031-07-10', '2031-07-14', 'Renta WhatsApp – familia López', '${t}', '${t}');` +
      "INSERT INTO bloqueos (origen, llegada, salida, uid, tipo_airbnb, creado_en, actualizado_en) " +
      `VALUES ('airbnb', '2031-07-20', '2031-07-22', 'export-token-spec@airbnb.com', 'reserva', '${t}', '${t}');`,
  );
});
test.afterAll(() => {
  limpiar();
});

test("R09-3: the .ics carries the manual block without its note and never the Airbnb block", async ({ request }) => {
  const res = await request.get(`/calendario/${tokenLocal()}.ics`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("text/calendar; charset=utf-8");
  const text = await res.text();
  expect(text.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  expect(text.match(/BEGIN:VTIMEZONE/g)).toHaveLength(1);
  expect(text).toContain("DTSTART;VALUE=DATE:20310710\r\nDTEND;VALUE=DATE:20310714\r\nSUMMARY:No disponible\r\n");
  for (const leak of ["20310720", "López", "Renta", "export-token-spec"]) expect(text).not.toContain(leak);
});

test("R09-3.b: a wrong token, or a path without .ics, answers 404", async ({ request }) => {
  expect((await request.get(`/calendario/${"A".repeat(32)}.ics`)).status()).toBe(404);
  const sinSufijo = await request.get(`/calendario/${tokenLocal()}`);
  expect(sinSufijo.status()).toBe(404);
  expect(await sinSufijo.text()).not.toContain("VCALENDAR");
});

test("R09-3.b: regenerating the token answers the new URL; the new path serves 200, the old one 404", async ({ request, baseURL }) => {
  const viejo = tokenLocal();
  const res = await request.post("/panel/calendario/token", { headers: { Origin: baseURL! } });
  expect(res.status()).toBe(200);
  const { url } = (await res.json()) as { url: string };
  const m = /^(.+)\/calendario\/([A-Za-z0-9_-]{32,64})\.ics$/.exec(url);
  expect(m?.[1]).toBe(SITE_URL);
  const nuevo = m![2]!;
  expect(nuevo).not.toBe(viejo);
  expect(tokenLocal()).toBe(nuevo);
  // The shown origin is the placeholder NEXT_PUBLIC_SITE_URL; the path is requested on the running Worker.
  expect((await request.get(new URL(url).pathname)).status()).toBe(200);
  expect((await request.get(`/calendario/${viejo}.ics`)).status()).toBe(404);
});

test("R09-D6: on the production simulation the export needs no Access header and carries the private headers", async ({ request }) => {
  const token = String(queryProdSim("SELECT ical_export_token AS t FROM ajustes WHERE id = 1")[0]?.["t"]);
  expect(token).toMatch(/^[A-Za-z0-9_-]{32,64}$/);
  const res = await request.get(`${PROD}/calendario/${token}.ics`);
  expect(res.status()).toBe(200);
  const h = res.headers();
  expect(h["content-type"]).toBe("text/calendar; charset=utf-8");
  expect(h["cache-control"]).toBe("private, max-age=0, no-store");
  expect(h["x-robots-tag"]).toBe("noindex");
  expect(await res.text()).toContain("BEGIN:VCALENDAR");
});

test("the sitemap lists no /calendario/ URL", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  expect(await res.text()).not.toContain("/calendario/");
});
