# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests/e2e/panel-access.spec.ts >> panel in simulated production (R06-1) >> GET /panel without a JWT → 401, no panel data
- Location: tests/e2e/panel-access.spec.ts:49:5

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 401
Received: 404
```

# Test source

```ts
  1  | // @not-prod-safe — seeds a solicitud into the LOCAL D1 of the production-simulation Worker (:8788).
  2  | // R06-1 (task 7.5): with SITE_ENV=production and ACCESS_DEV_BYPASS=1 the bypass is inert, so every
  3  | // panel route answers 401 without a Cf-Access-Jwt-Assertion header and 403 with a malformed one,
  4  | // shows no panel data, and changes nothing in D1.
  5  | //
  6  | // D1 access: the :8788 Worker persists to its own .wrangler/state-prod-sim (never shared with the
  7  | // :8787 preview). This spec writes there once (the seed) before any request and otherwise only
  8  | // reads, after each response has settled, so it never contends with a Worker write.
  9  | import { execFileSync } from "node:child_process";
  10 | import path from "node:path";
  11 | import { expect, test } from "@playwright/test";
  12 | 
  13 | const ROOT = path.resolve(import.meta.dirname, "../..");
  14 | const WRANGLER = path.join(ROOT, "node_modules/.bin/wrangler");
  15 | const PROD = "http://localhost:8788";
  16 | const PERSIST = path.join(ROOT, ".wrangler/state-prod-sim");
  17 | 
  18 | function d1(sql: string): Record<string, unknown>[] {
  19 |   const out = execFileSync(WRANGLER, ["d1", "execute", "DB", "--local", "--persist-to", PERSIST, "--json", "--command", sql], {
  20 |     cwd: ROOT,
  21 |     encoding: "utf8",
  22 |     env: { ...process.env, CI: "1" },
  23 |   });
  24 |   return (JSON.parse(out) as { results: Record<string, unknown>[] }[])[0]?.results ?? [];
  25 | }
  26 | 
  27 | const ID = `prodsim${Date.now().toString(36)}`.padEnd(21, "x").slice(0, 21);
  28 | const NOMBRE = `Panel Privado ${ID}`;
  29 | const CORREO = `panel-${ID}@example.com`;
  30 | const NO_TOKEN: Record<string, string> = {};
  31 | const BAD_TOKEN = { "Cf-Access-Jwt-Assertion": "not-a-jwt" };
  32 | 
  33 | test.describe.configure({ mode: "serial" });
  34 | 
  35 | test.beforeAll(() => {
  36 |   d1(
  37 |     "INSERT INTO solicitudes (id, creado_en, origen, idioma, nombre, correo, llegada, salida) VALUES " +
  38 |       `('${ID}', '2026-11-27T19:00:00.000Z', 'reservar', 'es', '${NOMBRE}', '${CORREO}', '2027-03-10', '2027-03-14')`,
  39 |   );
  40 | });
  41 | 
  42 | const estado = () => d1(`SELECT estado FROM solicitudes WHERE id = '${ID}'`)[0]?.["estado"];
  43 | 
  44 | test.describe("panel in simulated production (R06-1)", () => {
  45 |   for (const [label, headers, status] of [
  46 |     ["without a JWT", NO_TOKEN, 401],
  47 |     ["with a malformed JWT", BAD_TOKEN, 403],
  48 |   ] as const) {
  49 |     test(`GET /panel ${label} → ${status}, no panel data`, async ({ request }) => {
  50 |       const res = await request.get(`${PROD}/panel`, { headers, maxRedirects: 0 });
> 51 |       expect(res.status()).toBe(status);
     |                            ^ Error: expect(received).toBe(expected) // Object.is equality
  52 |       expect(await res.text()).not.toContain(NOMBRE);
  53 |     });
  54 | 
  55 |     test(`GET /panel/solicitudes/<id> ${label} → ${status}, no panel data`, async ({ request }) => {
  56 |       const res = await request.get(`${PROD}/panel/solicitudes/${ID}`, { headers, maxRedirects: 0 });
  57 |       expect(res.status()).toBe(status);
  58 |       const body = await res.text();
  59 |       expect(body).not.toContain(NOMBRE);
  60 |       expect(body).not.toContain(CORREO);
  61 |     });
  62 | 
  63 |     test(`POST /panel/solicitudes/<id>/estado ${label} → ${status}, estado unchanged`, async ({ request }) => {
  64 |       const res = await request.post(`${PROD}/panel/solicitudes/${ID}/estado`, {
  65 |         headers: { ...headers, Origin: PROD },
  66 |         form: { estado: "descartada" },
  67 |         maxRedirects: 0,
  68 |       });
  69 |       expect(res.status()).toBe(status);
  70 |       expect(await res.json()).toEqual({ error: status === 401 ? "unauthorized" : "forbidden" });
  71 |       expect(res.headers()["cache-control"]).toBe("no-store");
  72 |       expect(estado()).toBe("nueva");
  73 |     });
  74 |   }
  75 | });
  76 | 
```