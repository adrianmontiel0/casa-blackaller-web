// @not-prod-safe — seeds a solicitud into the LOCAL D1 of the production-simulation Worker (:8788).
// R06-1 (task 7.5): with SITE_ENV=production and ACCESS_DEV_BYPASS=1 the bypass is inert, so every
// panel route answers 401 without a Cf-Access-Jwt-Assertion header and 403 with a malformed one,
// shows no panel data, and changes nothing in D1.
//
// D1 access: the :8788 Worker persists to its own .wrangler/state-prod-sim (never shared with the
// :8787 preview). This spec writes there once (the seed) before any request and otherwise only
// reads, after each response has settled, so it never contends with a Worker write.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WRANGLER = path.join(ROOT, "node_modules/.bin/wrangler");
const PROD = "http://localhost:8788";
const PERSIST = path.join(ROOT, ".wrangler/state-prod-sim");

function d1(sql: string): Record<string, unknown>[] {
  const out = execFileSync(WRANGLER, ["d1", "execute", "DB", "--local", "--persist-to", PERSIST, "--json", "--command", sql], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, CI: "1" },
  });
  return (JSON.parse(out) as { results: Record<string, unknown>[] }[])[0]?.results ?? [];
}

const ID = `prodsim${Date.now().toString(36)}`.padEnd(21, "x").slice(0, 21);
const NOMBRE = `Panel Privado ${ID}`;
const CORREO = `panel-${ID}@example.com`;
const NO_TOKEN: Record<string, string> = {};
const BAD_TOKEN = { "Cf-Access-Jwt-Assertion": "not-a-jwt" };

const SLUG = `ps${Date.now().toString(36)}`.padEnd(24, "y").slice(0, 24);
const GRUPO = `Grupo Protegido ${SLUG}`;
let propuestaId = 0;

test.beforeAll(() => {
  d1(
    "INSERT INTO solicitudes (id, creado_en, origen, idioma, nombre, correo, llegada, salida) VALUES " +
      `('${ID}', '2026-11-27T19:00:00.000Z', 'reservar', 'es', '${NOMBRE}', '${CORREO}', '2027-03-10', '2027-03-14')`,
  );
  d1(
    "INSERT INTO propuestas (slug, idioma, grupo, creado_en, actualizado_en) VALUES " +
      `('${SLUG}', 'es', '${GRUPO}', '2026-11-27T19:00:00.000Z', '2026-11-27T19:00:00.000Z')`,
  );
  propuestaId = Number(d1(`SELECT id FROM propuestas WHERE slug = '${SLUG}'`)[0]?.["id"]);
});

const estado = () => d1(`SELECT estado FROM solicitudes WHERE id = '${ID}'`)[0]?.["estado"];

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
  const snapshot = () => JSON.stringify(d1("SELECT COUNT(*) AS n, MAX(id) AS last FROM propuestas")) + JSON.stringify(
    d1(`SELECT grupo, activa, actualizado_en FROM propuestas WHERE slug = '${SLUG}'`),
  );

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
