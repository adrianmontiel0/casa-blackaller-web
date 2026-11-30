// @not-prod-safe — seeds inquiries into the LOCAL D1 of `npm run preview` (ACCESS_DEV_BYPASS=1, development).
// R06-3 / task 7.3: the panel list, newest first, filtered by origen and paginated 25 per page, with
// the panel header. Driven through the UI (selects, Filtrar, Anterior/Siguiente).
import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";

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
const count = (where: string) => Number(queryLocal(`SELECT COUNT(*) AS n FROM solicitudes WHERE ${where}`)[0]?.["n"] ?? -1);
/** Test data setup only (not the flow under test): real POSTs to the inquiry API. */
async function seed(request: APIRequestContext, baseURL: string, origen: string, n: number) {
  for (let k = 0; k < n; k++) {
    const res = await request.post("/api/solicitud", {
      headers: { Origin: baseURL },
      data: {
        nombre: `Panel Seed ${origen} ${k}`,
        correo: `e2e-panel-${Date.now()}-${k}@example.com`,
        llegada: "2027-05-01",
        salida: "2027-05-04",
        huespedes: 2,
        origen,
        idioma: "es",
        turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
        sitio_web: "",
      },
    });
    expect(res.status()).toBe(200);
  }
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request, baseURL }) => {
  const missing = 30 - count("origen = 'experiencias-agua'");
  if (missing > 0) await seed(request, baseURL!, "experiencias-agua", missing);
});

test("the panel header links Solicitudes and Propuestas and the page is noindex", async ({ page }) => {
  const response = await page.goto("/panel");
  expect(response?.status()).toBe(200);
  expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const nav = page.getByRole("navigation", { name: "Panel" });
  await expect(nav.getByRole("link", { name: "Solicitudes" })).toHaveAttribute("href", "/panel");
  await expect(nav.getByRole("link", { name: "Propuestas" })).toHaveAttribute("href", "/panel/propuestas");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

// SR-IX-02: the header links are clicked (the test above only reads their hrefs).
test("header: Propuestas, Solicitudes and the logo are clicked and land on their page", async ({ page }) => {
  await page.goto("/panel");
  const nav = page.getByRole("navigation", { name: "Panel" });
  await nav.getByRole("link", { name: "Propuestas" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas$/);
  await expect(page.getByRole("heading", { level: 1, name: "Propuestas" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Propuestas" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Solicitudes" }).click();
  await expect(page).toHaveURL(/\/panel$/);
  await expect(page.getByRole("heading", { level: 1, name: "Solicitudes" })).toBeVisible();
  await page.goto("/panel/propuestas");
  // Round 2: the logo is pinned by its own accessible name (no .first() on the nav's "Solicitudes").
  const header = page.locator("header");
  await expect(header.getByRole("link", { name: "Solicitudes", exact: true })).toHaveCount(1);
  await header.getByRole("link", { name: "Casa Blackaller, inicio del panel", exact: true }).click();
  await expect(page).toHaveURL(/\/panel$/);
  await expect(page.locator("[data-solicitudes]")).toBeVisible();
});

test("origen filter experiencias-agua shows only those rows (R06-3)", async ({ page }) => {
  await page.goto("/panel");
  await page.getByLabel("origen").selectOption("experiencias-agua");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/\/panel\?(.*&)?origen=experiencias-agua/);
  const origins = await page.locator("[data-solicitudes] tbody tr td[data-col=origen]").allInnerTexts();
  expect(origins.length).toBe(Math.min(25, count("origen = 'experiencias-agua'")));
  expect(new Set(origins)).toEqual(new Set(["experiencias-agua"]));
});

test("rows are newest first", async ({ page }) => {
  await page.goto("/panel");
  const dates = await page.locator("[data-solicitudes] tbody tr").evaluateAll((rows) => rows.map((r) => r.getAttribute("data-creado-en") ?? ""));
  expect(dates.length).toBeGreaterThan(1);
  expect([...dates].sort().reverse()).toEqual(dates);
});

test("pagination: 25 per page, Anterior disabled on page 1, Siguiente disabled on the last page (R06-3)", async ({ page }) => {
  const total = count("origen = 'experiencias-agua'");
  const pageCount = Math.ceil(total / 25);
  await page.goto("/panel?origen=experiencias-agua");
  const rows = page.locator("[data-solicitudes] tbody tr");
  await expect(rows).toHaveCount(25);
  await expect(page.getByRole("button", { name: "Anterior" })).toBeDisabled();
  for (let p = 2; p <= pageCount; p++) {
    await page.getByRole("link", { name: "Siguiente" }).click();
    await expect(page).toHaveURL(new RegExp(`page=${p}`));
  }
  await expect(rows).toHaveCount(total - 25 * (pageCount - 1));
  await expect(page.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  await page.getByRole("link", { name: "Anterior" }).click();
  await expect(rows).toHaveCount(25);
});
