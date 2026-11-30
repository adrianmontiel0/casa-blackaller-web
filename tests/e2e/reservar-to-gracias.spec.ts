// @not-prod-safe — submits an inquiry that the Worker stores in the LOCAL D1 of `npm run preview`.
// R05-5 / task 6.4, front to back: reservar form → real POST /api/solicitud → /es/gracias?id=<id>
// (no other query keys) → the server reads the row by id into the postcard; D1 asserted directly.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WRANGLER = path.join(ROOT, "node_modules/.bin/wrangler");
/** Read-only SELECT on the local D1, issued after the HTTP response (pattern of api-solicitud.spec). */
function queryLocal(sql: string): Record<string, unknown>[] {
  const out = execFileSync(WRANGLER, ["d1", "execute", "DB", "--local", "--json", "--command", sql], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, CI: "1" },
  });
  return (JSON.parse(out) as { results: Record<string, unknown>[] }[])[0]?.results ?? [];
}

test("R05-5: fill, + once to 3, submit → gracias?id with the postcard read from D1", async ({ page }) => {
  await page.goto("/es/reservar");
  await page.getByLabel("nombre").fill("Ana Prueba");
  await page.getByLabel("correo").fill("delivered@resend.dev");
  await page.getByLabel("llegada").fill("2027-03-10");
  await page.getByLabel("salida").fill("2027-03-14");
  await page.getByRole("button", { name: "Un huésped más" }).click();
  await expect(page.locator("form output.disp")).toHaveText("3");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();

  await expect(page).toHaveURL(/\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/);
  const url = new URL(page.url());
  expect([...url.searchParams.keys()]).toEqual(["id"]);
  const id = url.searchParams.get("id")!;

  const postcard = page.getByRole("article", { name: "Postal de confirmación" });
  await expect(postcard.locator('p.h3 [data-q="nombre"]')).toHaveText("Ana Prueba");
  await expect(postcard.locator('.addr [data-q="nombre"]')).toHaveText("Ana Prueba");
  await expect(postcard.locator('[data-q="correo"]')).toHaveText("delivered@resend.dev");
  await expect(postcard.locator('[data-q="llegada"]')).toHaveText("2027-03-10");
  await expect(postcard.locator('[data-q="salida"]')).toHaveText("2027-03-14");
  await expect(postcard.getByText("3 huéspedes")).toBeVisible();

  const rows = queryLocal(`SELECT huespedes, origen, estado, idioma, creado_en FROM solicitudes WHERE id = '${id}'`);
  expect(rows.length).toBe(1);
  expect(rows[0]).toMatchObject({ huespedes: 3, origen: "reservar", estado: "nueva", idioma: "es" });
  // Postmark: creado_en formatted es-MX in La Paz time (OQ-18).
  const expected = new Date(String(rows[0]!["creado_en"])).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "America/Mazatlan",
  });
  await expect(postcard.locator("[data-today]")).toHaveText(expected);
});

test("an unknown or malformed id renders the static placeholders", async ({ page }) => {
  for (const id of ["AAAAAAAAAAAAAAAAAAAAA", "not-an-id"]) {
    expect((await page.goto(`/es/gracias?id=${id}`))?.status()).toBe(200);
    await expect(page.getByText("[Nombre]", { exact: true })).toBeVisible();
    await expect(page.locator('[data-q="llegada"]')).toHaveText("[dd/mm]");
    await expect(page.locator('[data-q="huespedes"]')).toHaveText("[n]");
    await expect(page.locator("[data-today]")).toHaveText("[fecha]");
  }
});
