// @prod-safe — GETs only, against the :8788 production simulation (SITE_ENV=production, so the dev
// bypass is inert; webServer entry of task 7.5).
// 7.3 follow-up (reviewer-g1): without a valid Cloudflare Access JWT every panel page answers with
// the panel's own Spanish screens (src/app/panel/unauthorized.tsx / forbidden.tsx) — never Next's
// built-in English page — and carries no panel data.
import { expect, test, type Page } from "@playwright/test";

const PROD = "http://localhost:8788";
const PAGES = [
  "/panel",
  "/panel/solicitudes/AAAAAAAAAAAAAAAAAAAAA",
  "/panel/propuestas",
  "/panel/propuestas/nueva",
  "/panel/propuestas/1/editar",
  // Admin panel (task adm-7.1; R09-6, R10-6, R11-6): the three new sections.
  "/panel/calendario",
  "/panel/resenas",
  "/panel/airbnb",
  // Run 4 item 8 (design D-2): payment data.
  "/panel/ajustes",
];

async function expectDenied(page: Page, path: string, status: number, title: string) {
  const response = await page.goto(`${PROD}${path}`);
  expect(response?.status(), path).toBe(status);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  // What renders, not the raw HTML: the RSC payload always serializes Next's default root-segment
  // fallbacks ("404: This page could not be found." etc.) as inert props; the built-in page would
  // show its text and set its "401: …" / "403: …" title.
  await expect(page).toHaveTitle("Panel · Casa Blackaller");
  const text = await page.locator("body").innerText();
  expect(text, path).not.toMatch(/This page could not|not authorized|\b40[13]\b/i);
  // No panel data or controls.
  await expect(
    page.locator(
      "[data-solicitudes], [data-detalle], [data-propuesta], form, " +
        "[data-mes], [data-bloqueos-manuales], [data-importar], [data-export-url], [data-resenas], [data-nueva-resena]",
    ),
  ).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Panel" })).toHaveCount(0);
}

for (const path of PAGES) {
  test(`${path} without a JWT → 401 with the Spanish "Acceso restringido" screen`, async ({ page }) => {
    await expectDenied(page, path, 401, "Acceso restringido");
  });

  test(`${path} with a malformed JWT → 403 with the Spanish "Sin permiso" screen`, async ({ page }) => {
    await page.setExtraHTTPHeaders({ "Cf-Access-Jwt-Assertion": "not.a.jwt" });
    await expectDenied(page, path, 403, "Sin permiso");
  });
}
