// @not-prod-safe — POSTs inquiries that the Worker stores in the LOCAL D1 of `npm run preview`.
// R05-1..R05-4 against the real running Worker (task 5.6, coverage-map dev_api_criteria): the
// OpenNext build served by wrangler dev, local D1, Cloudflare's Turnstile test secret, no Resend key.
// D1 is asserted with `wrangler d1 execute DB --local --json` (pattern T/e2e-worker/submit.spec.ts).
import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type APIResponse } from "@playwright/test";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WRANGLER = path.join(ROOT, "node_modules/.bin/wrangler");
/** The token Cloudflare's test site key 1x00000000000000000000AA issues to the browser. */
const TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
const ID = /^[A-Za-z0-9_-]{21}$/;

function queryLocal(sql: string): Record<string, unknown>[] {
  const out = execFileSync(WRANGLER, ["d1", "execute", "DB", "--local", "--json", "--command", sql], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, CI: "1" },
  });
  const parsed = JSON.parse(out) as { results: Record<string, unknown>[] }[];
  return parsed[0]?.results ?? [];
}
const count = (where: string) => Number(queryLocal(`SELECT COUNT(*) AS n FROM solicitudes WHERE ${where}`)[0]?.["n"] ?? -1);
const unique = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
/** A nombre no other request uses, so "nothing written" is provable on a shared database. */
const marker = (correo: string) => `Ana Prueba ${correo.split("@")[0]}`;
/** No row carries this request's unique correo or nombre. */
const nothingWritten = (correo: string) => count(`correo = '${correo}' OR nombre = '${marker(correo)}'`);

const payload = (over: Record<string, unknown> = {}) => ({
  nombre: "Ana Prueba",
  correo: "delivered@resend.dev",
  llegada: "2027-03-10",
  salida: "2027-03-14",
  huespedes: 2,
  origen: "reservar",
  idioma: "es",
  turnstileToken: TEST_TOKEN,
  sitio_web: "",
  ...over,
});

function expectPrivateHeaders(res: APIResponse) {
  expect(res.headers()["cache-control"]).toBe("no-store");
  expect(res.headers()["x-robots-tag"]).toBe("noindex");
}

test.describe.configure({ mode: "serial" });

// "Nothing in D1" is asserted per request (no row with that request's unique correo or nombre, and
// for the honeypot no row with its id), not as a total count: the :8787 dev D1 is shared with every
// other e2e suite (group 6 forms write to it), so a total count races with them (RCA
// expectations/rca/api-solicitud-e2e-20261128T0027Z.json). The isolated handler unit tests keep the
// exact total-count assertions.
//
// D1 access from this spec (no SQLITE_BUSY): the Worker and this second wrangler process share the
// local sqlite file. Everything here is a single read-only SELECT issued after the HTTP response has
// been received, so the Worker holds no write transaction at that moment. The only write, the
// migration, runs solely when the tables are missing (the webServer migrates first once its command
// runs `npm run db:migrate:local`), i.e. before any request of this spec.
test.beforeAll(() => {
  const migrated = queryLocal("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'solicitudes'").length === 1;
  if (!migrated) {
    execFileSync(WRANGLER, ["d1", "migrations", "apply", "DB", "--local"], { cwd: ROOT, stdio: "ignore", env: { ...process.env, CI: "1" } });
  }
});

test.describe("POST /api/solicitud on the real Worker", () => {
  test("R05-1: a valid inquiry → 200 {id} and one D1 row with estado 'nueva'", async ({ request, baseURL }) => {
    const res = await request.post("/api/solicitud", { data: payload(), headers: { Origin: baseURL! } });
    expect(res.status()).toBe(200);
    expectPrivateHeaders(res);
    const body = (await res.json()) as Record<string, unknown>;
    expect(Object.keys(body)).toEqual(["id"]);
    const id = String(body["id"]);
    expect(id).toMatch(ID);
    const rows = queryLocal(`SELECT estado, correo_error, nombre, huespedes, idioma, origen FROM solicitudes WHERE id = '${id}'`);
    expect(rows).toEqual([
      { estado: "nueva", correo_error: "mock_testing_authorized", nombre: "Ana Prueba", huespedes: 2, idioma: "es", origen: "reservar" },
    ]);
  });

  test("R05-2: salida before llegada → 400 on salida, nothing in D1", async ({ request, baseURL }) => {
    const correo = unique("r052");
    const res = await request.post("/api/solicitud", {
      data: payload({ correo, nombre: marker(correo), llegada: "2027-03-14", salida: "2027-03-10" }),
      headers: { Origin: baseURL! },
    });
    expect(res.status()).toBe(400);
    expectPrivateHeaders(res);
    expect(await res.json()).toEqual({ error: "validation", fields: { salida: "after_llegada" } });
    expect(nothingWritten(correo)).toBe(0);
  });

  test("R05-3: an invalid (empty) Turnstile token → 403, nothing in D1", async ({ request, baseURL }) => {
    const correo = unique("r053");
    const res = await request.post("/api/solicitud", { data: payload({ correo, nombre: marker(correo), turnstileToken: "" }), headers: { Origin: baseURL! } });
    expect(res.status()).toBe(403);
    expectPrivateHeaders(res);
    expect(await res.json()).toEqual({ error: "turnstile" });
    expect(nothingWritten(correo)).toBe(0);
  });

  test("a POST without an Origin header → 403 origin, nothing in D1", async ({ request }) => {
    const correo = unique("no-origin");
    const res = await request.post("/api/solicitud", { data: payload({ correo, nombre: marker(correo) }) });
    expect(res.status()).toBe(403);
    expectPrivateHeaders(res);
    expect(await res.json()).toEqual({ error: "origin" });
    expect(nothingWritten(correo)).toBe(0);
  });

  test("R05-4: a filled honeypot → 200 with an id, nothing in D1", async ({ request, baseURL }) => {
    const correo = unique("r054");
    const res = await request.post("/api/solicitud", {
      data: payload({ correo, nombre: marker(correo), sitio_web: "http://spam.example" }),
      headers: { Origin: baseURL! },
    });
    expect(res.status()).toBe(200);
    expectPrivateHeaders(res);
    const id = String(((await res.json()) as Record<string, unknown>)["id"]);
    expect(id).toMatch(ID);
    expect(count(`id = '${id}'`)).toBe(0);
    expect(nothingWritten(correo)).toBe(0);
  });
});
