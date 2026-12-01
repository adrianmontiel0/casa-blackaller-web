// @not-prod-safe — seeds (and afterwards deletes) its own rows in the :8788 production-simulation D1 so the denied mutations have real targets.
// Phase 5 cross-layer journey (d), against the :8788 production simulation (SITE_ENV=production,
// ACCESS_DEV_BYPASS=1 is inert, Access vars are placeholders; its own local D1 at
// .wrangler/state-prod-sim). Not a deployed environment: there is no Cloudflare account.
// The owner, without a Cloudflare Access JWT, is denied every panel page (UI) and every mutation
// route. The mutations have no reachable UI once the page is denied, so they are probed with direct
// requests (a negative security probe, not a stand-in for a user flow); the prod-sim D1 must not change.
// Task adm-7.1 (R09-6, R10-6, R11-6; design D-7, D-15): the calendar, reviews and Airbnb sections,
// EVERY exported method of every panel route file (DELETE included) and the export route's 404.
//
// Isolation from panel-access.spec.ts (workers: 2, two files at once on the same D1): that file seeds
// and deletes ITS OWN rows (prefix `e2epa`) while this one runs, so a global COUNT of solicitudes /
// propuestas raced with its seed (54→55). The invariant here is a full-content snapshot of every table
// a panel route can write, minus ONLY the rows carrying panel-access's prefix; this file's rows carry
// `e2ejd` and are the probe targets, so a guard that let a request through would change a row the
// snapshot covers.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { PROD, queryProdSim, ROOT } from "./support";

test.setTimeout(180_000);

const WRANGLER = path.join(ROOT, "node_modules/.bin/wrangler");
function d1All(sql: string): Record<string, unknown>[][] {
  const out = execFileSync(WRANGLER, ["d1", "execute", "DB", "--local", "--persist-to", ".wrangler/state-prod-sim", "--json", "--command", sql], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, CI: "1" },
  });
  return (JSON.parse(out) as { results: Record<string, unknown>[] }[]).map((r) => r.results ?? []);
}
/** Writes (seed/cleanup) and single SELECTs go through the :8788 Worker itself (support.ts: no cross-process SQLITE_BUSY);
 * d1All keeps the CLI for multi-statement READS only, which never contend under WAL. */
const d1 = queryProdSim;

const OWN = "e2ejd";
const OTHER = "e2epa";
const RUN = Date.now().toString(36);
const SOLICITUD = `${OWN}${RUN}`.padEnd(21, "x").slice(0, 21);
const SLUG = `${OWN}${RUN}`.padEnd(24, "y").slice(0, 24);
const NOTA = `${OWN} bloqueo ${RUN}`;
const RESENA = `${OWN} Reseña ${RUN}`;
const T = "2026-11-27T19:00:00.000Z";
const ids = { propuesta: 0, bloqueo: 0, resena: 0 };

const LIMPIAR =
  `DELETE FROM resena_traducciones WHERE resena_id IN (SELECT id FROM resenas WHERE nombre LIKE '${OWN}%'); ` +
  `DELETE FROM resenas WHERE nombre LIKE '${OWN}%'; DELETE FROM bloqueos WHERE nota LIKE '${OWN}%'; ` +
  `DELETE FROM propuestas WHERE slug LIKE '${OWN}%'; DELETE FROM solicitudes WHERE id LIKE '${OWN}%';`;

test.beforeAll(() => {
  d1(LIMPIAR);
  d1(
    "INSERT INTO solicitudes (id, creado_en, origen, idioma, nombre, correo, llegada, salida) VALUES " +
      `('${SOLICITUD}', '${T}', 'reservar', 'es', '${OWN} Ana', '${OWN}-${RUN}@example.com', '2027-03-10', '2027-03-14'); ` +
      `INSERT INTO propuestas (slug, idioma, grupo, fechas, creado_en, actualizado_en) VALUES ('${SLUG}', 'es', '${OWN} Grupo ${RUN}', '{"llegada":"2032-02-20","salida":"2032-02-24"}', '${T}', '${T}'); ` +
      `INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2032-02-10', '2032-02-14', '${NOTA}', '${T}', '${T}'); ` +
      `INSERT INTO resenas (nombre, fecha, texto, idioma_original, visible, orden, creado_en, actualizado_en) VALUES ('${RESENA}', '2026-10', 'Texto ${RUN}', 'es', 0, 9002, '${T}', '${T}'); ` +
      `INSERT INTO resena_traducciones (resena_id, idioma, texto, estado, actualizado_en) SELECT id, 'fr', 'Texte ${RUN}', 'automatica', '${T}' FROM resenas WHERE nombre = '${RESENA}';`,
  );
  const [p, b, r] = d1All(
    `SELECT id FROM propuestas WHERE slug = '${SLUG}'; SELECT id FROM bloqueos WHERE nota = '${NOTA}'; SELECT id FROM resenas WHERE nombre = '${RESENA}';`,
  );
  ids.propuesta = Number(p?.[0]?.["id"]);
  ids.bloqueo = Number(b?.[0]?.["id"]);
  ids.resena = Number(r?.[0]?.["id"]);
});
test.afterAll(() => {
  d1(LIMPIAR);
});

const snapshot = () =>
  JSON.stringify(
    d1All(
      `SELECT * FROM solicitudes WHERE id NOT LIKE '${OTHER}%' ORDER BY id; ` +
        `SELECT * FROM propuestas WHERE slug NOT LIKE '${OTHER}%' ORDER BY id; ` +
        `SELECT * FROM bloqueos WHERE COALESCE(nota, '') NOT LIKE '${OTHER}%' ORDER BY id; ` +
        "SELECT * FROM liberaciones ORDER BY id; " +
        `SELECT * FROM resenas WHERE nombre NOT LIKE '${OTHER}%' ORDER BY id; ` +
        `SELECT * FROM resena_traducciones WHERE resena_id NOT IN (SELECT id FROM resenas WHERE nombre LIKE '${OTHER}%') ORDER BY resena_id, idioma; ` +
        "SELECT * FROM ajustes;",
    ),
  );

const PANEL_DATA =
  "[data-solicitudes], [data-propuesta], form, [data-mes], [data-bloqueos-manuales], [data-importar], [data-export-url], [data-resenas], [data-nueva-resena]";

test("journey (d1): an owner without Access sees the restricted screen on every panel page; links lead nowhere", async ({ page }) => {
  // The public site is live on the production simulation.
  const home = await page.goto(`${PROD}/es/`);
  expect(home?.status()).toBe(200);

  const PAGES = ["/panel", "/panel/propuestas", "/panel/propuestas/nueva", "/panel/calendario", "/panel/calendario?mes=2031-03", "/panel/resenas", "/panel/airbnb"];
  for (const p of PAGES) {
    const res = await page.goto(`${PROD}${p}`);
    expect(res?.status(), p).toBe(401);
    await expect(page.getByRole("heading", { level: 1, name: "Acceso restringido" })).toBeVisible();
    await expect(page.locator(PANEL_DATA)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Nueva propuesta" })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Panel" })).toHaveCount(0);
  }

  // A forged/malformed assertion is a 403 with the "Sin permiso" screen.
  await page.setExtraHTTPHeaders({ "Cf-Access-Jwt-Assertion": "x.y.z" });
  for (const p of ["/panel", "/panel/calendario", "/panel/resenas", "/panel/airbnb"]) {
    const res = await page.goto(`${PROD}${p}`);
    expect(res?.status(), p).toBe(403);
    await expect(page.getByRole("heading", { level: 1, name: "Sin permiso" })).toBeVisible();
    await expect(page.locator(PANEL_DATA)).toHaveCount(0);
  }
});

test("journey (d2): every method of every panel mutation route is denied (401 no JWT / 403 bad JWT) and the prod-sim D1 is unchanged", async ({ request, page }) => {
  expect(Object.values(ids).every((n) => n > 0)).toBe(true);
  const PROPUESTA = {
    grupo: "Ataque",
    idioma: "es",
    llegada: "2027-05-01",
    salida: "2027-05-04",
    personas: 2,
    vigente_hasta: "2027-12-31",
    incluye: "x",
    no_incluye: "x",
    itinerario: [{ titulo: "a", texto: "b" }],
    conceptos: [{ concepto: "c", monto: 1, moneda: "MXN" }],
  };
  const JSON_T = "application/json";
  // [method, path, body, content type] — every exported method of every panel route file (design D-7).
  const MUTATIONS: [string, string, unknown, string][] = [
    ["POST", "/panel/propuestas/crear", PROPUESTA, JSON_T],
    ["POST", `/panel/propuestas/${ids.propuesta}`, PROPUESTA, JSON_T],
    ["POST", `/panel/propuestas/${ids.propuesta}/duplicar`, {}, JSON_T],
    ["POST", `/panel/propuestas/${ids.propuesta}/activa`, { activa: false }, JSON_T],
    ["POST", `/panel/propuestas/${ids.propuesta}/confirmada`, { confirmada: true }, JSON_T],
    ["POST", `/panel/solicitudes/${SOLICITUD}/estado`, "estado=respondida", "application/x-www-form-urlencoded"],
    ["POST", "/panel/calendario/bloqueos", { llegada: "2032-02-20", salida: "2032-02-24", nota: `${OWN} intruso` }, JSON_T],
    ["POST", `/panel/calendario/bloqueos/${ids.bloqueo}`, { llegada: "2032-02-11", salida: "2032-02-13", nota: "cambio" }, JSON_T],
    ["DELETE", `/panel/calendario/bloqueos/${ids.bloqueo}`, null, JSON_T],
    ["POST", "/panel/calendario/importar", { url: "https://www.airbnb.com/calendar/ical/1.ics" }, JSON_T],
    ["POST", "/panel/calendario/sincronizar", {}, JSON_T],
    ["POST", "/panel/calendario/token", {}, JSON_T],
    ["POST", "/panel/resenas/crear", { nombre: `${OWN} intrusa`, fecha: "2026-10", texto: "x", idioma_original: "es", visible: true }, JSON_T],
    ["POST", "/panel/resenas/orden", { ids: [ids.resena] }, JSON_T],
    ["POST", `/panel/resenas/${ids.resena}`, { nombre: "cambio", fecha: "2026-10", texto: "x", idioma_original: "es", visible: true }, JSON_T],
    ["DELETE", `/panel/resenas/${ids.resena}`, null, JSON_T],
    ["POST", `/panel/resenas/${ids.resena}/traducciones/fr`, { texto: "cambio" }, JSON_T],
    ["POST", `/panel/resenas/${ids.resena}/traducciones/fr/retraducir`, {}, JSON_T],
    ["POST", "/panel/airbnb/guardar", { calificacion: "4.98", resenas: "120", url: "https://www.airbnb.mx/rooms/1", superanfitrion: true, luxe: true }, JSON_T],
  ];
  const before = snapshot();
  for (const [method, url, data, type] of MUTATIONS) {
    for (const [jwt, status, error] of [
      [null, 401, "unauthorized"],
      ["x.y.z", 403, "forbidden"],
    ] as const) {
      // Same-origin header so the request would pass the origin check if the guard were skipped: the
      // denial must come from the Access guard, which runs first.
      const headers: Record<string, string> = { Origin: PROD };
      if (data !== null) headers["Content-Type"] = type;
      if (jwt) headers["Cf-Access-Jwt-Assertion"] = jwt;
      const res = await request.fetch(`${PROD}${url}`, {
        method,
        headers,
        ...(data === null ? {} : { data: typeof data === "string" ? data : JSON.stringify(data) }),
      });
      expect(res.status(), `${method} ${url} jwt=${jwt}`).toBe(status);
      expect(await res.json(), `${method} ${url}`).toEqual({ error });
      expect(res.headers()["cache-control"]).toContain("no-store");
    }
  }
  expect(snapshot()).toBe(before);

  // UI cross-check: the denied pages render no form whose submit could reach these routes.
  for (const p of ["/panel/propuestas/nueva", "/panel/calendario", "/panel/resenas", "/panel/airbnb"]) {
    await page.goto(`${PROD}${p}`);
    await expect(page.getByRole("heading", { level: 1, name: "Acceso restringido" })).toBeVisible();
    await expect(page.getByRole("button")).toHaveCount(0);
    await expect(page.locator("form")).toHaveCount(0);
  }
});

test("journey (d3): the Airbnb export URL with a wrong token is a 404 on the production simulation", async ({ request }) => {
  const real = String(d1("SELECT ical_export_token AS t FROM ajustes WHERE id = 1")[0]?.["t"]);
  expect(real).toMatch(/^[A-Za-z0-9_-]{32,64}$/);
  const mutado = `${real.slice(0, -1)}${real.endsWith("A") ? "B" : "A"}`;
  for (const p of [`/calendario/${"A".repeat(32)}.ics`, "/calendario/x.ics", `/calendario/${mutado}.ics`]) {
    const res = await request.get(`${PROD}${p}`);
    expect(res.status(), p).toBe(404);
    expect(await res.text(), p).not.toContain("BEGIN:VCALENDAR");
  }
});
