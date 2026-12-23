// @prod-safe — read-only navigation and local interactions on the public home and tour.
import { readFileSync } from "node:fs";
import { expect, test, type Locator } from "@playwright/test";
import type { Dictionary } from "../../src/i18n/dictionary";

const sizes = [
  [375, 812], [390, 844], [430, 932], [768, 1024],
  [1024, 768], [1440, 900], [1920, 1080],
] as const;

async function checkButton(button: Locator) {
  await expect(button).toBeVisible();
  const box = await button.boundingBox();
  expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
}

for (const lang of ["es", "en", "fr", "de"]) {
  const d: Dictionary = JSON.parse(readFileSync(`src/i18n/${lang}.json`, "utf8"));
  const a = d.home.casa.amenities;
  const h = a.highlights;
  const inventory = {
    outdoors: [h.pool, h.jacuzzi, h.diving, h.terraces, ...a.items.outdoors],
    rooms: a.items.rooms,
    kitchen: [h.kitchen, ...a.items.kitchen],
    activity: [h.gym, ...a.items.activity],
    living: a.items.living,
    laundry: a.items.laundry,
    shared: [a.tennis],
  };

  for (const [width, height] of sizes) {
    test(`CB-02: amenities, ${lang} ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: width === 375 ? "reduce" : "no-preference" });
      await page.goto(`/${lang}/#casa`);
      await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
      const block = page.locator("#casa [data-amenities]");
      const highlights = block.locator("[data-highlight]");
      await expect(highlights).toHaveCount(6);
      expect((await highlights.allTextContents()).sort()).toEqual(Object.values(h).sort());
      const open = block.getByRole("button", { name: a.open, exact: true });
      const tour = page.locator("#casa [data-ver-casa]");
      await expect(tour).toHaveAttribute("href", `/${lang}/la-casa`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await checkButton(open);
      await open.scrollIntoViewIfNeeded();
      await open.focus();
      const y = await page.evaluate(() => scrollY);
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog", { name: a.title, exact: true });
      const close = dialog.getByRole("button", { name: a.close, exact: true });
      await expect(close).toBeFocused();
      await checkButton(close);
      expect(await close.evaluate((button) => {
        const label = document.createRange();
        label.selectNodeContents(button);
        return label.getClientRects().length;
      })).toBe(1);
      await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
      await expect(dialog.locator("[data-group]")).toHaveCount(7);
      const labels = { ...a.groups, shared: a.shared };
      for (const key of Object.keys(inventory) as (keyof typeof inventory)[]) {
        const group = dialog.locator(`[data-group="${key}"]`);
        await expect(group.getByRole("heading")).toContainText(labels[key]);
        const actual = await group.getByRole("listitem").allTextContents();
        expect(actual.sort(), key).toEqual([...inventory[key]].sort());
      }
      const items = await dialog.getByRole("listitem").allTextContents();
      expect(new Set(items).size).toBe(items.length);
      const tennis = dialog.getByText(a.tennis, { exact: true });
      const region = dialog.getByRole("region", { name: a.title });
      await page.keyboard.press("Tab");
      await expect(region).toBeFocused();
      await page.keyboard.press("End");
      await expect(tennis).toBeInViewport();
      await expect(close).toBeInViewport();
      await page.keyboard.press("Shift+Tab");
      await expect(close).toBeFocused();
      for (const area of [page.locator("html"), block, dialog, region]) {
        expect(await area.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      }
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(open).toBeFocused();
      expect(Math.abs(await page.evaluate(() => scrollY) - y)).toBeLessThanOrEqual(1);
      await open.click();
      await close.click();
      await expect(dialog).toBeHidden();
      await expect(open).toBeFocused();
      await expect(page).toHaveURL(/#casa$/);
      await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");

      // Exercise the surrounding islands after dismissal on phone and desktop.
      if (width === 390 || width === 1440) {
        await page.locator('#casa [data-spot="5"]').click();
        await expect(page.locator('[data-spot-panel="5"]')).toBeVisible();
        await page.locator('#habitaciones [data-room="3"]').click();
        await expect(page.locator('[data-room-panel="3"]')).toBeVisible();
        await tour.click();
        await expect(page).toHaveURL(`/${lang}/la-casa`);
        await expect(page.locator("section.lc-sec")).toHaveCount(16);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(`/${lang}/#habitaciones`);
        await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "solido");
        const heading = page.locator("#habitaciones h2");
        await expect(heading).toBeInViewport();
        const barBottom = await page.locator(".hdr-bar").evaluate((el) => el.getBoundingClientRect().bottom);
        expect(await heading.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(barBottom - 0.5);
      }
    });
  }
}
