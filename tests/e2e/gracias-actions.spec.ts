// @prod-safe
// Task 6.5: gracias actions. "Compartir" shares the absolute home URL (never the postcard URL),
// "Descargar postal" prints, "Volver a la casa" goes home; the page has no footer and no privacy link.
// navigator.share and window.print are browser APIs stubbed only to observe the call. Read-only GETs.
import { expect, test } from "@playwright/test";

test("Compartir shares the absolute /es/ URL; print; Volver; no footer or privacy link", async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __calls: unknown[] };
    w.__calls = [];
    window.print = () => void w.__calls.push("print");
    Object.defineProperty(navigator, "share", {
      value: (data: ShareData) => {
        w.__calls.push(data);
        return Promise.resolve();
      },
    });
  });
  await page.goto("/es/gracias?id=AAAAAAAAAAAAAAAAAAAAA");
  await expect(page.locator("footer")).toHaveCount(0);
  await expect(page.locator('a[href$="/aviso-de-privacidad"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Compartir" }).click();
  await page.getByRole("button", { name: "Descargar postal" }).click();
  const calls = await page.evaluate(() => (window as unknown as { __calls: unknown[] }).__calls);
  expect(calls).toEqual([{ title: "Casa Blackaller", url: `${baseURL}/es/` }, "print"]);
  expect(JSON.stringify(calls)).not.toContain("gracias");
  await page.getByRole("link", { name: "Volver a la casa" }).click();
  await expect(page).toHaveURL(/\/es$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

// Interaction gate round 3, element gracias__actions__compartir__1: the copy-link fallback of this
// instance. navigator.share is removed (the browser API is absent); the clipboard is the real one.
for (const [lang, share, copied] of [
  ["es", "Compartir", "Enlace copiado"],
  ["en", "Share", "Link copied"],
] as const) {
  test(`${lang}: Compartir without Web Share copies the absolute /${lang}/ URL and says ${copied}`, async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", { value: undefined });
    });
    await page.goto(`/${lang}/gracias?id=AAAAAAAAAAAAAAAAAAAAA`);
    const button = page.getByRole("button", { name: share, exact: true });
    await button.click();
    await expect(page.getByRole("button", { name: copied, exact: true })).toBeVisible();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toBe(`${baseURL}/${lang}/`);
    expect(clip).not.toContain("gracias");
  });
}
