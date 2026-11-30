// @not-prod-safe — submits an inquiry that the Worker stores in the LOCAL D1 of `npm run preview`.
// Task 6.6: a submission from the English page is stored with idioma = 'en' (the guest email goes out
// in English; its content is asserted by the handler test of 5.4/5.5). Without a Resend key the mail
// recorder is used: correo_error = 'mock_testing_authorized' (P-07, the only authorized mock).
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

test("a request sent from /en/reservar is stored with idioma 'en'", async ({ page }) => {
  await page.goto("/en/reservar");
  await page.getByLabel("name").fill("Ann Test");
  await page.getByLabel("email").fill("delivered@resend.dev");
  await page.getByLabel("arrival").fill("2027-04-01");
  await page.getByLabel("departure").fill("2027-04-05");
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/solicitud") && r.request().method() === "POST"),
    page.getByRole("button", { name: "Send request" }).click(),
  ]);
  expect(response.status()).toBe(200);
  const { id } = (await response.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/en/gracias\\?id=${id}$`));
  await expect(page.getByText("request received", { exact: true })).toBeVisible();
  const rows = queryLocal(`SELECT idioma, correo_error FROM solicitudes WHERE id = '${id}'`);
  expect(rows.length).toBe(1);
  expect(rows[0]!["idioma"]).toBe("en");
  expect([null, "mock_testing_authorized"]).toContain(rows[0]!["correo_error"]);
});
