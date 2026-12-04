// @not-prod-safe — seeds (and afterwards deletes) its own rows in the LOCAL D1 of the production-simulation Worker (:8788).
// R06-1 (task 7.5): with SITE_ENV=production and ACCESS_DEV_BYPASS=1 the bypass is inert, so every
// panel route answers 401 without a Cf-Access-Jwt-Assertion header and 403 with a malformed one,
// shows no panel data, and changes nothing in D1. Task adm-7.1 (R09-6, R10-6, R11-6; design D-7,
// D-15) adds the calendar, reviews and Airbnb sections and probes EVERY exported method of every new
// route file, DELETE included, plus the export route's 404 for a wrong token.
//
// D1 access: the :8788 Worker persists to its own .wrangler/state-prod-sim (never shared with the
// :8787 preview). This spec writes there only its own seed (beforeAll) and its cleanup (afterAll),
// through the :8788 Worker's Local Explorer (queryProdSim), and otherwise only reads after each
// response has settled; a second process writing the sqlite file would race journey-d's writes.
//
// Isolation from journey-d (workers: 2, two files at once): journey-d-prod-sim-denies.spec.ts seeds
// and deletes ITS OWN rows on the same D1 while this file runs. So the "D1 unchanged" invariant is a
// full-content snapshot of every table a panel route can write, minus ONLY the rows that carry
// journey-d's seed prefix (`e2ejd`); this file's own rows carry `e2epa`. A global COUNT/MAX(id) would
// see the other file's seed and fail intermittently (the 54→55 race fixed in adm-7.1).
import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { queryProdSim } from "./integration/support";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WRANGLER = path.join(ROOT, "node_modules/.bin/wrangler");
const PROD = "http://localhost:8788";
const PERSIST = path.join(ROOT, ".wrangler/state-prod-sim");

/** Every result set of the (possibly multi-statement) command. */
function d1All(sql: string): Record<string, unknown>[][] {
  const out = execFileSync(WRANGLER, ["d1", "execute", "DB", "--local", "--persist-to", PERSIST, "--json", "--command", sql], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, CI: "1" },
  });
  return (JSON.parse(out) as { results: Record<string, unknown>[] }[]).map((r) => r.results ?? []);
}
/** Writes (seed/cleanup) and single SELECTs go through the :8788 Worker itself (integration/support.ts: no
 * cross-process SQLITE_BUSY); d1All keeps the CLI for multi-statement READS only, which never contend under WAL. */
const d1 = queryProdSim;

/** This file's seed prefix, and the prefix of the other :8788 seeding spec (journey-d). */
const OWN = "e2epa";
const OTHER = "e2ejd";
const RUN = Date.now().toString(36);
const ID = `${OWN}${RUN}`.padEnd(21, "x").slice(0, 21);
const NOMBRE = `${OWN} Panel Privado ${RUN}`;
const CORREO = `${OWN}-${RUN}@example.com`;
const NO_TOKEN: Record<string, string> = {};
const BAD_TOKEN = { "Cf-Access-Jwt-Assertion": "not-a-jwt" };

const SLUG = `${OWN}${RUN}`.padEnd(24, "y").slice(0, 24);
const GRUPO = `${OWN} Grupo Protegido ${RUN}`;
const NOTA = `${OWN} bloqueo ${RUN}`;
const RESENA = `${OWN} Reseña ${RUN}`;
const T = "2026-11-27T19:00:00.000Z";
let propuestaId = 0;
let bloqueoId = 0;
let resenaId = 0;

/** Deletes this file's rows (translations before their review, so the other file's exclusion holds). */
const LIMPIAR =
  `DELETE FROM resena_traducciones WHERE resena_id IN (SELECT id FROM resenas WHERE nombre LIKE '${OWN}%'); ` +
  `DELETE FROM resenas WHERE nombre LIKE '${OWN}%'; DELETE FROM bloqueos WHERE nota LIKE '${OWN}%'; ` +
  `DELETE FROM propuestas WHERE slug LIKE '${OWN}%'; DELETE FROM solicitudes WHERE id LIKE '${OWN}%';`;

test.beforeAll(() => {
  // .wrangler/state-prod-sim persists across runs: an aborted run's seed is removed first.
  d1(LIMPIAR);
  d1(
    "INSERT INTO solicitudes (id, creado_en, origen, idioma, nombre, correo, llegada, salida) VALUES " +
      `('${ID}', '${T}', 'reservar', 'es', '${NOMBRE}', '${CORREO}', '2027-03-10', '2027-03-14'); ` +
      `INSERT INTO propuestas (slug, idioma, grupo, creado_en, actualizado_en) VALUES ('${SLUG}', 'es', '${GRUPO}', '${T}', '${T}'); ` +
      `INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2032-01-10', '2032-01-14', '${NOTA}', '${T}', '${T}'); ` +
      `INSERT INTO resenas (nombre, fecha, texto, idioma_original, visible, orden, creado_en, actualizado_en) VALUES ('${RESENA}', '2026-10', 'Texto privado ${RUN}', 'es', 0, 9001, '${T}', '${T}'); ` +
      `INSERT INTO resena_traducciones (resena_id, idioma, texto, estado, actualizado_en) SELECT id, 'fr', 'Texte ${RUN}', 'automatica', '${T}' FROM resenas WHERE nombre = '${RESENA}';`,
  );
  const [p, b, r] = d1All(
    `SELECT id FROM propuestas WHERE slug = '${SLUG}'; SELECT id FROM bloqueos WHERE nota = '${NOTA}'; SELECT id FROM resenas WHERE nombre = '${RESENA}';`,
  );
  propuestaId = Number(p?.[0]?.["id"]);
  bloqueoId = Number(b?.[0]?.["id"]);
  resenaId = Number(r?.[0]?.["id"]);
});
test.afterAll(() => {
  d1(LIMPIAR);
});

const estado = () => d1(`SELECT estado FROM solicitudes WHERE id = '${ID}'`)[0]?.["estado"];

/**
 * Full content of every table a panel route can write, minus only journey-d's seed rows. Identical
 * before and after a probe ⇔ the probe wrote nothing (this file's own rows included).
 */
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

test.describe("panel in simulated production (R06-1)", () => {
  test.describe.configure({ mode: "serial" });
  for (const [label, headers, status] of [
    ["without a JWT", NO_TOKEN, 401],
    ["with a malformed JWT", BAD_TOKEN, 403],
  ] as const) {
    test(`GET /panel ${label} → ${status}, no panel data`, async ({ request }) => {
      const res = await request.get(`${PROD}/panel`, { headers, maxRedirects: 0 });
      expect(res.status()).toBe(status);
      expect(await res.text()).not.toContain(NOMBRE);
    });

    test(`GET /panel/solicitudes/<id> ${label} → ${status}, no panel data`, async ({ request }) => {
      const res = await request.get(`${PROD}/panel/solicitudes/${ID}`, { headers, maxRedirects: 0 });
      expect(res.status()).toBe(status);
      const body = await res.text();
      expect(body).not.toContain(NOMBRE);
      expect(body).not.toContain(CORREO);
    });

    test(`POST /panel/solicitudes/<id>/estado ${label} → ${status}, estado unchanged`, async ({ request }) => {
      const res = await request.post(`${PROD}/panel/solicitudes/${ID}/estado`, {
        headers: { ...headers, Origin: PROD },
        form: { estado: "descartada" },
        maxRedirects: 0,
      });
      expect(res.status()).toBe(status);
      expect(await res.json()).toEqual({ error: status === 401 ? "unauthorized" : "forbidden" });
      expect(res.headers()["cache-control"]).toBe("no-store");
      expect(estado()).toBe("nueva");
    });
  }
});

// Task 8.2: every proposal mutation is guarded too (no data written without a valid Access JWT).
test.describe("proposal mutations in simulated production (8.2)", () => {
  const body = {
    grupo: "Pirata",
    idioma: "es",
    llegada: "2027-05-01",
    salida: "2027-05-04",
    personas: 2,
    vigente_hasta: "2027-04-01",
    incluye: "x",
    no_incluye: "y",
    itinerario: [{ titulo: "t", texto: "x" }],
    conceptos: [{ concepto: "c", monto: 1, moneda: "MXN" }],
  };
  const routes = () => [
    ["POST /panel/propuestas/crear", "/panel/propuestas/crear", body],
    ["POST /panel/propuestas/<id>", `/panel/propuestas/${propuestaId}`, body],
    ["POST /panel/propuestas/<id>/duplicar", `/panel/propuestas/${propuestaId}/duplicar`, {}],
    ["POST /panel/propuestas/<id>/activa", `/panel/propuestas/${propuestaId}/activa`, { activa: false }],
  ] as const;

  for (const [label, headers, status] of [
    ["without a JWT", NO_TOKEN, 401],
    ["with a malformed JWT", BAD_TOKEN, 403],
  ] as const) {
    test(`each proposal mutation ${label} → ${status}, propuestas unchanged`, async ({ request }) => {
      expect(propuestaId).toBeGreaterThan(0);
      const before = snapshot();
      for (const [name, url, data] of routes()) {
        const res = await request.post(`${PROD}${url}`, { headers: { ...headers, Origin: PROD }, data, maxRedirects: 0 });
        expect(res.status(), name).toBe(status);
        expect(await res.json(), name).toEqual({ error: status === 401 ? "unauthorized" : "forbidden" });
      }
      expect(snapshot()).toBe(before);
      expect(d1(`SELECT grupo, activa FROM propuestas WHERE slug = '${SLUG}'`)[0]).toEqual({ grupo: GRUPO, activa: 1 });
    });
  }
});

// Task adm-7.1 (R09-6, R10-6, R11-6; design D-7): the new sections and EVERY exported method of every
// new route file. The targets are this file's own rows, so a guard that let a request through would
// change a row the snapshot covers.
test.describe("admin panel sections in simulated production (adm-7.1)", () => {
  // + /panel/ajustes and its save route (Run 4 item 8, design D-2).
  const PAGES = ["/panel/calendario", "/panel/calendario?mes=2032-01", "/panel/resenas", "/panel/airbnb", "/panel/ajustes"];
  /** [method, path, JSON body] — one entry per exported method of each route file (design D-7). */
  const probes = (): [string, string, unknown][] => [
    ["POST", "/panel/calendario/bloqueos", { llegada: "2032-01-20", salida: "2032-01-24", nota: `${OWN} intruso` }],
    ["POST", `/panel/calendario/bloqueos/${bloqueoId}`, { llegada: "2032-01-11", salida: "2032-01-13", nota: "cambio" }],
    ["DELETE", `/panel/calendario/bloqueos/${bloqueoId}`, null],
    ["POST", "/panel/calendario/importar", { url: "https://www.airbnb.com/calendar/ical/1.ics" }],
    ["POST", "/panel/calendario/sincronizar", {}],
    ["POST", "/panel/calendario/token", {}],
    ["POST", `/panel/propuestas/${propuestaId}/confirmada`, { confirmada: true }],
    ["POST", "/panel/resenas/crear", { nombre: `${OWN} intrusa`, fecha: "2026-10", texto: "x", idioma_original: "es", visible: true }],
    ["POST", "/panel/resenas/orden", { ids: [resenaId] }],
    ["POST", `/panel/resenas/${resenaId}`, { nombre: "cambio", fecha: "2026-10", texto: "x", idioma_original: "es", visible: true }],
    ["DELETE", `/panel/resenas/${resenaId}`, null],
    ["POST", `/panel/resenas/${resenaId}/traducciones/fr`, { texto: "cambio" }],
    ["POST", `/panel/resenas/${resenaId}/traducciones/fr/retraducir`, {}],
    ["POST", "/panel/airbnb/guardar", { calificacion: "4.98", resenas: "120", url: "https://www.airbnb.mx/rooms/1", superanfitrion: true, luxe: true }],
    ["POST", "/panel/ajustes/guardar", { banco: "Banco intruso", beneficiario: "Intruso", clabe: "012345678901234568", whatsapp: "523312345678" }],
  ];

  for (const [label, headers, status] of [
    ["without a JWT", NO_TOKEN, 401],
    ["with a malformed JWT", BAD_TOKEN, 403],
  ] as const) {
    test(`GET the calendar, reviews and Airbnb pages ${label} → ${status}, no panel data`, async ({ request }) => {
      for (const p of PAGES) {
        const res = await request.get(`${PROD}${p}`, { headers, maxRedirects: 0 });
        expect(res.status(), p).toBe(status);
        const html = await res.text();
        for (const secreto of [NOTA, RESENA, OWN]) expect(html, p).not.toContain(secreto);
        expect(html, p).not.toMatch(/data-(mes|bloqueos-manuales|export-url|resenas|importar)=/);
      }
    });

    test(`every method of every new panel route ${label} → ${status}, D1 unchanged`, async ({ request }) => {
      expect([propuestaId, bloqueoId, resenaId].every((n) => n > 0)).toBe(true);
      const before = snapshot();
      for (const [method, url, data] of probes()) {
        const res = await request.fetch(`${PROD}${url}`, {
          method,
          headers: { ...headers, Origin: PROD, ...(data === null ? {} : { "Content-Type": "application/json" }) },
          ...(data === null ? {} : { data: JSON.stringify(data) }),
          maxRedirects: 0,
        });
        expect(res.status(), `${method} ${url}`).toBe(status);
        expect(await res.json(), `${method} ${url}`).toEqual({ error: status === 401 ? "unauthorized" : "forbidden" });
        expect(res.headers()["cache-control"], `${method} ${url}`).toContain("no-store");
      }
      expect(snapshot()).toBe(before);
    });
  }

  test("the export route answers 404 for a wrong token, a malformed one and a mutated real one", async ({ request }) => {
    const real = String(d1("SELECT ical_export_token AS t FROM ajustes WHERE id = 1")[0]?.["t"]);
    expect(real).toMatch(/^[A-Za-z0-9_-]{32,64}$/);
    const mutado = `${real.slice(0, -1)}${real.endsWith("A") ? "B" : "A"}`;
    for (const p of [`/calendario/${"A".repeat(32)}.ics`, "/calendario/x.ics", `/calendario/${real}`, `/calendario/${mutado}.ics`]) {
      const res = await request.get(`${PROD}${p}`, { maxRedirects: 0 });
      expect(res.status(), p).toBe(404);
      expect(await res.text(), p).not.toContain("BEGIN:VCALENDAR");
    }
  });
});
