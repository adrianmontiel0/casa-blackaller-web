// @prod-safe — Phase 5 cross-layer journey (d), against the :8788 production simulation
// (SITE_ENV=production, ACCESS_DEV_BYPASS=1 is inert, Access vars are placeholders; its own local
// D1 at .wrangler/state-prod-sim). Not a deployed environment: there is no Cloudflare account.
// The owner, without a Cloudflare Access JWT, is denied every panel page (UI) and every mutation
// route. The mutations have no reachable UI once the page is denied, so they are probed with direct
// POSTs (a negative security probe, not a stand-in for a user flow); the prod-sim D1 must not change.
import { expect, test } from "@playwright/test";
import { PROD, queryProdSim } from "./support";

test.setTimeout(120_000);

const count = (table: string) => Number(queryProdSim(`SELECT COUNT(*) AS n FROM ${table}`)[0]?.["n"]);

test("journey (d1): an owner without Access sees the restricted screen on every panel page; links lead nowhere", async ({ page }) => {
  // The public site is live on the production simulation.
  const home = await page.goto(`${PROD}/es/`);
  expect(home?.status()).toBe(200);

  for (const p of ["/panel", "/panel/propuestas", "/panel/propuestas/nueva"]) {
    const res = await page.goto(`${PROD}${p}`);
    expect(res?.status(), p).toBe(401);
    await expect(page.getByRole("heading", { level: 1, name: "Acceso restringido" })).toBeVisible();
    await expect(page.locator("[data-solicitudes], [data-propuesta], form")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Nueva propuesta" })).toHaveCount(0);
  }

  // A forged/malformed assertion is a 403 with the "Sin permiso" screen.
  await page.setExtraHTTPHeaders({ "Cf-Access-Jwt-Assertion": "x.y.z" });
  const res = await page.goto(`${PROD}/panel`);
  expect(res?.status()).toBe(403);
  await expect(page.getByRole("heading", { level: 1, name: "Sin permiso" })).toBeVisible();
});

test("journey (d2): every panel mutation is denied (401 no JWT / 403 bad JWT) and the prod-sim D1 is unchanged", async ({ request, page }) => {
  // Same-origin header so the request would pass the origin check if the guard were skipped: the
  // denial must come from the Access guard, which runs first.
  const before = { propuestas: count("propuestas"), solicitudes: count("solicitudes") };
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
  const MUTATIONS: [string, unknown, string][] = [
    ["/panel/propuestas/crear", PROPUESTA, "application/json"],
    ["/panel/propuestas/1", PROPUESTA, "application/json"],
    ["/panel/propuestas/1/duplicar", {}, "application/json"],
    ["/panel/propuestas/1/activa", { activa: false }, "application/json"],
    ["/panel/solicitudes/AAAAAAAAAAAAAAAAAAAAA/estado", "estado=respondida", "application/x-www-form-urlencoded"],
  ];
  for (const [url, data, type] of MUTATIONS) {
    for (const [jwt, status, error] of [
      [null, 401, "unauthorized"],
      ["x.y.z", 403, "forbidden"],
    ] as const) {
      const headers: Record<string, string> = { Origin: PROD, "Content-Type": type };
      if (jwt) headers["Cf-Access-Jwt-Assertion"] = jwt;
      const res = await request.post(`${PROD}${url}`, { headers, data: typeof data === "string" ? data : JSON.stringify(data) });
      expect(res.status(), `${url} jwt=${jwt}`).toBe(status);
      expect(await res.json(), url).toEqual({ error });
      expect(res.headers()["cache-control"]).toContain("no-store");
    }
  }
  expect({ propuestas: count("propuestas"), solicitudes: count("solicitudes") }).toEqual(before);

  // UI cross-check: the denied page renders no form whose submit could reach these routes.
  await page.goto(`${PROD}/panel/propuestas/nueva`);
  const heading = page.getByRole("heading", { level: 1, name: "Acceso restringido" });
  await expect(heading).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar" })).toHaveCount(0);
  await expect(page.locator("form")).toHaveCount(0);
});
