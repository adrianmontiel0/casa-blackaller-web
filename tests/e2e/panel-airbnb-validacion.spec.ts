// @not-prod-safe — submits the panel Airbnb form (POST /panel/airbnb/guardar) against the LOCAL D1 with the dev bypass; only invalid values, so ajustes is never written.
// R11-3 / task adm-5.6 (design D-12, D-13): an out-of-range rating and a non-Airbnb listing URL are
// refused with an inline field error and D1 is unchanged.
import { expect, test } from "@playwright/test";
import { queryLocal } from "./integration/support";

const COLS = "airbnb_calificacion, airbnb_resenas, airbnb_url, airbnb_resenas_url, vrbo_resenas, vrbo_calificacion, vrbo_url, vrbo_resenas_url, sello_superanfitrion, sello_luxe, actualizado_en";
const snapshot = () => queryLocal(`SELECT ${COLS} FROM ajustes WHERE id = 1`);

test("R11-3: 5.3 and https://example.com/rooms/1 show field errors and leave ajustes unchanged", async ({ page }) => {
  const antes = snapshot();
  expect(antes).toHaveLength(1);
  await page.goto("/panel/airbnb");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Airbnb y VRBO");
  await expect(page.locator("nav[aria-label='Panel'] a[aria-current='page']")).toHaveText("Airbnb y VRBO");
  const form = page.getByRole("form", { name: "Airbnb" });
  const calificacion = form.getByLabel("calificación (de 0 a 5, por ejemplo 4.98)");
  const url = form.getByLabel("URL del anuncio en Airbnb");
  const guardar = form.getByRole("button", { name: "Guardar" });
  const almacenada = await calificacion.inputValue();

  await calificacion.fill("5.3");
  const [r1] = await Promise.all([page.waitForResponse((r) => r.url().endsWith("/panel/airbnb/guardar")), guardar.click()]);
  expect(r1.status()).toBe(400);
  expect(await r1.json()).toMatchObject({ error: "validation", fields: { calificacion: "out_of_range" } });
  await expect(form.locator("#airbnb-calificacion-error")).toHaveText("La calificación va de 0 a 5, con dos decimales como máximo.");
  await expect(calificacion).toHaveAttribute("aria-invalid", "true");
  // Shared error mechanism (change ajustes-formularios-fechas D-7): the summary is the form's one alert.
  await expect(form.getByRole("alert")).toHaveCount(1);
  await expect(form.locator("[data-form-errors] [data-resumen]")).toHaveText("Revisa 1 dato:");
  await expect(calificacion).toBeFocused();
  await expect(calificacion).toHaveValue("5.3");
  await expect(form.getByText("Datos guardados.")).toHaveCount(0);
  expect(snapshot()).toEqual(antes);

  await calificacion.fill(almacenada);
  await url.fill("https://example.com/rooms/1");
  const [r2] = await Promise.all([page.waitForResponse((r) => r.url().endsWith("/panel/airbnb/guardar")), guardar.click()]);
  expect(r2.status()).toBe(400);
  expect((await r2.json()).fields).toEqual({ url: "invalid" });
  await expect(form.locator("#airbnb-url-error")).toHaveText("Pega el enlace público de Airbnb que empieza por https:// y contiene /rooms/ y el número del anuncio.");
  await expect(form.locator("#airbnb-calificacion-error")).toHaveCount(0);
  await expect(url).toHaveValue("https://example.com/rooms/1");
  await expect(form.getByText("Datos guardados.")).toHaveCount(0);
  expect(snapshot()).toEqual(antes);
});

test("the save shows a loading state and blocks a second submit while in flight", async ({ page }) => {
  const antes = snapshot();
  await page.goto("/panel/airbnb");
  const form = page.getByRole("form", { name: "Airbnb" });
  await form.getByLabel("calificación (de 0 a 5, por ejemplo 4.98)").fill("9");
  // Hold the real request until the loading state has been observed (no canned response: the real
  // Worker answers once released).
  let soltar: () => void = () => {};
  const retenido = new Promise<void>((ok) => (soltar = ok));
  let peticiones = 0;
  await page.route("**/panel/airbnb/guardar", async (route) => {
    peticiones++;
    await retenido;
    await route.continue();
  });
  const guardar = form.getByRole("button", { name: "Guardar" });
  await guardar.click();
  const ocupado = form.getByRole("button", { name: "Guardando…" });
  await expect(ocupado).toBeDisabled({ timeout: 200 });
  await expect(form).toHaveAttribute("aria-busy", "true");
  await ocupado.click({ force: true }).catch(() => {});
  soltar();
  await expect(form.locator("#airbnb-calificacion-error")).toBeVisible();
  expect(peticiones).toBe(1);
  expect(snapshot()).toEqual(antes);
});

test("the Superanfitrión and Airbnb Luxe switches are sent with the save (refused here, so nothing is stored)", async ({ page }) => {
  const antes = snapshot();
  await page.goto("/panel/airbnb");
  const form = page.getByRole("form", { name: "Airbnb" });
  const superanfitrion = form.getByRole("switch", { name: "Superanfitrión" });
  const luxe = form.getByRole("switch", { name: "Airbnb Luxe" });
  const s0 = await superanfitrion.isChecked();
  const l0 = await luxe.isChecked();
  await superanfitrion.click();
  await luxe.click();
  await expect(superanfitrion).toBeChecked({ checked: !s0 });
  await expect(luxe).toBeChecked({ checked: !l0 });
  await form.getByLabel("número de reseñas").fill("-1");
  const [res] = await Promise.all([page.waitForResponse((r) => r.url().endsWith("/panel/airbnb/guardar")), form.getByRole("button", { name: "Guardar" }).click()]);
  expect(JSON.parse(res.request().postData() ?? "{}")).toMatchObject({ superanfitrion: !s0, luxe: !l0, resenas: "-1" });
  expect(res.status()).toBe(400);
  expect((await res.json()).fields).toEqual({ resenas: "invalid" });
  await expect(form.locator("#airbnb-resenas-error")).toHaveText("Revisa este dato.");
  await expect(superanfitrion).toBeChecked({ checked: !s0 });
  expect(snapshot()).toEqual(antes);
});

test("CB-03 rejects a private VRBO link and a score over 10, keeping both sets of inputs", async ({ page }) => {
  const antes = snapshot();
  await page.goto("/panel/airbnb");
  const form = page.getByRole("form", { name: "Airbnb y VRBO" });
  await form.getByLabel("número de reseñas").fill("12");
  await form.getByLabel("calificación de VRBO").fill("10,1");
  await form.getByLabel("URL del anuncio en VRBO").fill("https://www.vrbo.com/123?token=private");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(form.getByLabel("calificación de VRBO")).toBeFocused();
  await expect(form.locator("#airbnb-vrboUrl-error")).toBeVisible();
  await expect(form.getByLabel("número de reseñas")).toHaveValue("12");
  await expect(form.getByLabel("URL del anuncio en VRBO")).toHaveValue("https://www.vrbo.com/123?token=private");
  expect(snapshot()).toEqual(antes);
});
