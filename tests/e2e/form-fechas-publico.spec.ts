// @not-prod-safe — seeds and deletes 2032-04 bloqueos / propuestas rows (slug e2eFechas2032abr00000001) and submits inquiries that the Worker stores in the LOCAL :8787 D1.
// Change ajustes-formularios-fechas, task 2.3 (specs selector-fechas and campos-texto-largo, public
// scenarios; design D-1, D-2, D-4, D-5, D-6, D-9, D-11). The site's own date picker in the public
// InquiryForm (H on /<lang>/ #reservar, R on /<lang>/reservar, X on /<lang>/experiencias/*) driven as a
// guest would: mouse and keyboard only, against the real Worker on :8787 with its local D1 (P-07).
// The occupied nights come from the real GET /api/disponibilidad?desde&hasta; the only fault
// injection is the abort of that request (availability unavailable). Window 2032-04 only.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { queryLocal, ROOT } from "./integration/support";

test.describe.configure({ mode: "serial" });
// The month buttons are clicked up to ~70 times to reach 2032-04 (real clicks, one month each) and
// the submit waits for the real Turnstile token.
test.setTimeout(120_000);

const dict = (lang: string) => JSON.parse(readFileSync(path.join(ROOT, `src/i18n/${lang}.json`), "utf8"));
const es = dict("es");
const en = dict("en");
const fr = dict("fr");
// The window's slug `e2eFechas2032abr`, padded to the 24 characters a proposal slug must have
// (PROPUESTA_SLUG_RE in src/lib/server/ids.ts; the reservar prefill ignores any other length).
const SLUG = "e2eFechas2032abr00000001";
const T = "2026-12-03T00:00:00.000Z";
const GRACIAS = /\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/;
const unique = (tag: string) => `e2e-fechas-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

function limpiar() {
  queryLocal(
    "DELETE FROM bloqueos WHERE llegada LIKE '2032-04-%'; DELETE FROM liberaciones WHERE llegada LIKE '2032-04-%'; " +
      // Only this file's own requests (unique() addresses): form-errores-publico.spec submits in the
      // same 2032-04 window on the other worker (RCA .architect-team/rca/cb3form-e2e-ventanas-compartidas-20261203.json).
      "DELETE FROM solicitudes WHERE llegada LIKE '2032-04-%' AND correo LIKE 'e2e-fechas-%'; " +
      `DELETE FROM bloqueos WHERE propuesta_id IN (SELECT id FROM propuestas WHERE slug = '${SLUG}'); DELETE FROM propuestas WHERE slug = '${SLUG}';`,
  );
}

test.beforeAll(() => {
  limpiar();
  queryLocal(
    // A manual block (nights 10–13) and an Airbnb not-available row (nights 20–21).
    `INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2032-04-10', '2032-04-14', 'e2e fechas manual', '${T}', '${T}');` +
      `INSERT INTO bloqueos (origen, llegada, salida, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2032-04-20', '2032-04-22', 'no_disponible', '${T}', '${T}');` +
      // A confirmed proposal (nights 24–26), its own block and Airbnb's echo of it.
      `INSERT INTO propuestas (slug, idioma, fechas, confirmada, creado_en, actualizado_en) VALUES ('${SLUG}', 'es', '{"llegada":"2032-04-24","salida":"2032-04-27"}', 1, '${T}', '${T}');` +
      `INSERT INTO bloqueos (origen, llegada, salida, propuesta_id, creado_en, actualizado_en) SELECT 'propuesta', '2032-04-24', '2032-04-27', id, '${T}', '${T}' FROM propuestas WHERE slug = '${SLUG}';` +
      `INSERT INTO bloqueos (origen, llegada, salida, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2032-04-24', '2032-04-27', 'no_disponible', '${T}', '${T}');`,
  );
});
test.afterAll(limpiar);

/**
 * Opens `ruta` and waits until React has hydrated the inquiry form (its date field carries React's
 * props): a key press or click before that would hit the server HTML without handlers.
 */
async function abrir(page: Page, ruta: string) {
  await page.goto(ruta);
  await page.waitForFunction(() => {
    const campo = document.querySelector("input[data-campo-fecha]");
    return campo !== null && Object.keys(campo).some((k) => k.startsWith("__reactProps"));
  });
}

/** The calendar region of a range picker (the id of its arrival field + `-calendario`). */
const region = (page: Page, llegadaId: string) => page.locator(`#${llegadaId}-calendario`);
const dia = (cal: Locator, fecha: string) => cal.locator(`[data-fecha="${fecha}"]`);

/** Clicks "mes siguiente" (as a guest would) until the month `mes` is shown. */
async function irAMes(cal: Locator, mes: string, siguiente: string) {
  const boton = cal.getByRole("button", { name: siguiente, exact: true });
  for (let i = 0; i < 120 && !(await cal.locator(`[data-mes="${mes}"]`).isVisible()); i++) await boton.click();
  await expect(cal.locator(`[data-mes="${mes}"]`)).toBeVisible();
}

/** Opens the picker from `campo` with a click and shows April 2032. */
async function abrirAbril(page: Page, campo: Locator, llegadaId: string, textos = es.form.fechas) {
  await campo.click();
  const cal = region(page, llegadaId);
  await expect(cal).toBeVisible();
  await irAMes(cal, "2032-04", textos.mesSiguiente);
  return cal;
}

/** Every visible role=grid inside the region. */
async function gridsVisibles(cal: Locator): Promise<number> {
  let n = 0;
  for (const g of await cal.getByRole("grid").all()) if (await g.isVisible()) n++;
  return n;
}

test.describe("fields: no native date input, empty with guide text", () => {
  for (const v of [
    { ruta: "/es/", form: "#reservar form", ids: ["h-lle", "h-sal"] },
    { ruta: "/es/reservar", form: "form.fgrid", ids: ["r-lle", "r-sal"] },
    { ruta: "/es/experiencias/agua", form: "#solicitar form", ids: ["x-lle", "x-sal"] },
    { ruta: "/es/experiencias/tierra", form: "#solicitar form", ids: ["x-lle", "x-sal"] },
  ] as const) {
    test(`${v.ruta}: text combobox fields, same ids and names, empty with the es guides`, async ({ page }) => {
      await abrir(page, v.ruta);
      await expect(page.locator('input[type="date"]')).toHaveCount(0);
      const form = page.locator(v.form);
      const [lle, sal] = [form.locator(`#${v.ids[0]}`), form.locator(`#${v.ids[1]}`)];
      for (const [campo, name, guia, label] of [
        [lle, "llegada", es.form.fechas.guiaLlegada, es.form.llegada],
        [sal, "salida", es.form.fechas.guiaSalida, es.form.salida],
      ] as const) {
        await expect(campo).toHaveAttribute("type", "text");
        await expect(campo).toHaveAttribute("role", "combobox");
        await expect(campo).toHaveAttribute("inputmode", "none");
        await expect(campo).toHaveAttribute("aria-haspopup", "dialog");
        await expect(campo).toHaveAttribute("aria-expanded", "false");
        await expect(campo).toHaveAttribute("data-campo-fecha", "");
        await expect(campo).toHaveAttribute("name", name);
        // Mandatory, like the native control it replaced: exposed to assistive technology.
        await expect(campo).toHaveAttribute("required", "");
        await expect(campo).toHaveAttribute("aria-required", "true");
        await expect(campo).toHaveJSProperty("required", true);
        await expect(campo).toHaveAttribute("placeholder", guia);
        expect(await campo.inputValue()).toBe("");
        // Same label text as the native control it replaces.
        await expect(form.getByLabel(label, { exact: true })).toHaveAttribute("id", (await campo.getAttribute("id"))!);
        // The native date control's rendered height (forms.css), so the page does not move at rest:
        // the same box as a native <input type="date"> placed in the same cell.
        await expect(campo).toHaveCSS("min-height", "48.8px");
        const [alto, altoNativo] = await campo.evaluate((el) => {
          const nativo = document.createElement("input");
          nativo.type = "date";
          el.parentElement!.appendChild(nativo);
          const r = [el.getBoundingClientRect().height, nativo.getBoundingClientRect().height];
          nativo.remove();
          return r;
        });
        expect(alto).toBe(altoNativo);
      }
    });
  }

  test("/en/reservar: the English arrival and departure guides", async ({ page }) => {
    await abrir(page, "/en/reservar");
    await expect(page.locator("#r-lle")).toHaveAttribute("placeholder", en.form.fechas.guiaLlegada);
    await expect(page.locator("#r-sal")).toHaveAttribute("placeholder", en.form.fechas.guiaSalida);
    expect(await page.locator("#r-lle").inputValue()).toBe("");
  });
});

test("same submit payload: dates picked in the calendar post as YYYY-MM-DD and reach gracias", async ({ page }) => {
  await abrir(page, "/es/reservar");
  const correo = unique("payload");
  await page.getByLabel(es.form.nombre, { exact: true }).fill("Ana Prueba");
  await page.getByLabel(es.form.correo, { exact: true }).fill(correo);
  const cal = await abrirAbril(page, page.locator("#r-lle"), "r-lle");
  await dia(cal, "2032-04-03").click();
  await dia(cal, "2032-04-06").click();
  await expect(cal).toBeHidden();
  const [request] = await Promise.all([
    page.waitForRequest((r) => new URL(r.url()).pathname === "/api/solicitud" && r.method() === "POST", { timeout: 60_000 }),
    page.getByRole("button", { name: es.form.enviar }).click(),
  ]);
  const body = request.postDataJSON() as Record<string, unknown>;
  expect([body["llegada"], body["salida"]]).toEqual(["2032-04-03", "2032-04-06"]);
  await expect(page).toHaveURL(GRACIAS, { timeout: 60_000 });
  expect(queryLocal(`SELECT llegada, salida FROM solicitudes WHERE correo = '${correo}'`)).toEqual([{ llegada: "2032-04-03", salida: "2032-04-06" }]);
});

test("typed ISO dates still work", async ({ page }) => {
  await abrir(page, "/es/reservar");
  await page.getByLabel("llegada", { exact: true }).fill("2032-04-10");
  await expect(page.locator("#r-lle")).toHaveValue("2032-04-10");
  await page.getByLabel("salida", { exact: true }).fill("2032-04-12");
  await expect(page.locator("#r-sal")).toHaveValue("2032-04-12");
});

test("two months on desktop below the fields, site look, no forbidden effects", async ({ page }) => {
  await abrir(page, "/es/reservar");
  const lle = page.locator("#r-lle");
  await lle.click();
  const cal = region(page, "r-lle");
  await expect(cal).toBeVisible();
  await expect(lle).toHaveAttribute("aria-expanded", "true");
  await expect(lle).toBeFocused();
  await expect(cal).toHaveAttribute("role", "dialog");
  await expect(cal).toHaveAttribute("aria-modal", "false");
  await expect(cal).toHaveAttribute("aria-label", es.form.fechas.dialogoRango);
  expect(await gridsVisibles(cal)).toBe(2);
  // Below #r-sal: the region's top is under the departure field's bottom.
  const [calBox, salBox] = [await cal.boundingBox(), await page.locator("#r-sal").boundingBox()];
  expect(calBox!.y).toBeGreaterThan(salBox!.y + salBox!.height);
  await expect(cal).toHaveCSS("box-shadow", "none");
  await expect(cal).toHaveCSS("background-image", "none");
  await expect(cal).toHaveCSS("backdrop-filter", "none");
  await expect(cal).toHaveCSS("border-top-width", "1px");
  await expect(cal).toHaveCSS("border-top-style", "solid");
  const titulo = cal.locator(".cal-titulo").first();
  await expect(titulo).toHaveCSS("font-family", /^"?Josefin Sans/);
  await expect(titulo).toHaveCSS("font-weight", "300");
  await expect(cal.locator("[data-fecha]").first()).toHaveCSS("font-family", /^"?Courier Prime/);
  await expect(cal.locator("img, svg")).toHaveCount(0);
  // Text buttons from the dictionary, no icons.
  for (const nombre of [es.form.fechas.mesAnterior, es.form.fechas.mesSiguiente, es.form.fechas.borrar, es.form.fechas.listo]) {
    await expect(cal.getByRole("button", { name: nombre, exact: true })).toBeVisible();
  }
  // Exactly one day button is in the tab order (roving tabindex).
  await expect(cal.locator('[data-fecha][tabindex="0"]')).toHaveCount(1);
  // "Listo" closes it.
  await cal.getByRole("button", { name: es.form.fechas.listo, exact: true }).click();
  await expect(cal).toBeHidden();
  await expect(lle).toHaveAttribute("aria-expanded", "false");
});

test.describe("mobile 390×844", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("one month, and mes siguiente shows the following single month", async ({ page }) => {
    await abrir(page, "/es/reservar");
    await page.locator("#r-lle").click();
    const cal = region(page, "r-lle");
    await expect(cal).toBeVisible();
    expect(await gridsVisibles(cal)).toBe(1);
    const primero = await cal.locator(".cal-mes").first().getAttribute("data-mes");
    await cal.getByRole("button", { name: es.form.fechas.mesSiguiente, exact: true }).click();
    const siguiente = cal.locator(".cal-mes").first();
    await expect(siguiente).not.toHaveAttribute("data-mes", primero!);
    const mes = (await siguiente.getAttribute("data-mes"))!;
    const [a, m] = primero!.split("-").map(Number) as [number, number];
    expect(mes).toBe(m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`);
    expect(await gridsVisibles(cal)).toBe(1);
  });
});

/** Widths and heights of the visible day buttons of the region (design D-9: at least 40 × 40 px). */
async function medidasDias(cal: Locator): Promise<{ ancho: number; alto: number }[]> {
  return cal.locator("[data-fecha]").evaluateAll((els) =>
    els
      .filter((e) => e.getClientRects().length > 0)
      .map((e) => {
        const r = e.getBoundingClientRect();
        return { ancho: r.width, alto: r.height };
      }),
  );
}

/** For each visible weekday header: its own box and its text's box (a Range over its contents). */
async function cabeceras(cal: Locator) {
  return cal.locator("th").evaluateAll((els) =>
    els
      .filter((e) => e.getClientRects().length > 0)
      .map((th) => {
        const rango = document.createRange();
        rango.selectNodeContents(th);
        const [t, b] = [rango.getBoundingClientRect(), th.getBoundingClientRect()];
        return { texto: th.textContent ?? "", tIzq: t.left, tDer: t.right, bIzq: b.left, bDer: b.right };
      }),
  );
}

// SR-spec-ambiguity-calendario-columna-estrecha-20261203, option (a): the month count follows the
// region's own width, so the narrow form column of the experience pages shows one month whose days
// are at least 40 px wide, and its weekday headers do not run together.
for (const vp of [
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
]) {
  test.describe(`agua's form column at ${vp.width}×${vp.height}`, () => {
    test.use({ viewport: vp });

    test("one month, every day at least 40 × 40 px, weekday headers apart; keyboard and mes siguiente stay on visible days", async ({
      page,
    }) => {
      await abrir(page, "/es/experiencias/agua");
      const campo = page.locator("#solicitar form #x-lle");
      await campo.click();
      const cal = region(page, "x-lle");
      await expect(cal).toBeVisible();
      expect(await gridsVisibles(cal)).toBe(1);
      const dias = await medidasDias(cal);
      expect(dias.length).toBeGreaterThanOrEqual(28);
      for (const d of dias) {
        expect(d.ancho).toBeGreaterThanOrEqual(40);
        expect(d.alto).toBeGreaterThanOrEqual(40);
      }
      const ths = await cabeceras(cal);
      expect(ths).toHaveLength(7);
      for (const [i, h] of ths.entries()) {
        expect(h.tIzq, h.texto).toBeGreaterThanOrEqual(h.bIzq - 0.5);
        expect(h.tDer, h.texto).toBeLessThanOrEqual(h.bDer + 0.5);
        if (i > 0) expect(h.tIzq, h.texto).toBeGreaterThan(ths[i - 1]!.tDer);
      }

      // Keyboard: from the field, Alt+ArrowDown opens on a day; Page Down and the arrow keys move the
      // focus across month ends and the single visible month follows it.
      await page.keyboard.press("Escape");
      await expect(cal).toBeHidden();
      await campo.focus();
      await page.keyboard.press("Alt+ArrowDown");
      await expect(cal).toBeVisible();
      const enfocado = page.locator(":focus");
      await expect(enfocado).toHaveAttribute("data-fecha", /^\d{4}-\d{2}-\d{2}$/);
      const visibleEnfocado = async () => {
        await expect(enfocado).toBeVisible();
        const mes = (await enfocado.getAttribute("data-fecha"))!.slice(0, 7);
        await expect(cal.locator(`[data-mes="${mes}"]`)).toBeVisible();
        expect(await gridsVisibles(cal)).toBe(1);
        return mes;
      };
      const inicial = await visibleEnfocado();
      await page.keyboard.press("PageDown");
      await expect.poll(async () => (await enfocado.getAttribute("data-fecha"))!.slice(0, 7)).not.toBe(inicial);
      let mes = await visibleEnfocado();
      for (let i = 0; i < 6; i++) {
        const antes = await enfocado.getAttribute("data-fecha");
        await page.keyboard.press("ArrowDown");
        await expect(enfocado).not.toHaveAttribute("data-fecha", antes!);
        mes = await visibleEnfocado();
      }
      // "mes siguiente" shows the next single month.
      await cal.getByRole("button", { name: es.form.fechas.mesSiguiente, exact: true }).click();
      const [a, m] = mes.split("-").map(Number) as [number, number];
      await expect(cal.locator(`[data-mes="${m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`}"]`)).toBeVisible();
      expect(await gridsVisibles(cal)).toBe(1);
    });
  });
}

test("/es/reservar at 1440×900 keeps two months, every day at least 40 px wide", async ({ page }) => {
  await abrir(page, "/es/reservar");
  await page.locator("#r-lle").click();
  const cal = region(page, "r-lle");
  await expect(cal).toBeVisible();
  expect(await gridsVisibles(cal)).toBe(2);
  const dias = await medidasDias(cal);
  expect(dias.length).toBeGreaterThanOrEqual(56);
  for (const d of dias) expect(d.ancho).toBeGreaterThanOrEqual(40);
});

test("dark section variant on agua: endpoint in ivory, charcoal text, ivory .4 border", async ({ page }) => {
  await abrir(page, "/es/experiencias/agua");
  const form = page.locator("#solicitar form");
  const cal = await abrirAbril(page, form.locator("#x-lle"), "x-lle");
  await dia(cal, "2032-04-03").click();
  await dia(cal, "2032-04-06").click();
  await expect(cal).toBeHidden();
  await form.locator("#x-lle").click();
  await expect(cal).toBeVisible();
  const tres = dia(cal, "2032-04-03");
  await expect(tres).toHaveCSS("background-color", "rgb(246, 241, 235)");
  await expect(tres).toHaveCSS("color", "rgb(42, 40, 41)");
  await expect(cal).toHaveCSS("border-top-color", "rgba(246, 241, 235, 0.4)");
});

test("pick a range with the mouse on the home form H, then restart, then clear", async ({ page }) => {
  await abrir(page, "/es/");
  const form = page.locator("#reservar form");
  const [lle, sal] = [form.locator("#h-lle"), form.locator("#h-sal")];
  const cal = await abrirAbril(page, lle, "h-lle");
  const estado = cal.getByRole("status");
  await expect(estado).toHaveText(es.form.fechas.eligeLlegada);
  await dia(cal, "2032-04-03").click();
  await expect(estado).toHaveText(es.form.fechas.eligeSalida);
  await expect(dia(cal, "2032-04-03").locator("..")).toHaveAttribute("aria-selected", "true");
  await dia(cal, "2032-04-06").click();
  await expect(lle).toHaveValue("2032-04-03");
  await expect(sal).toHaveValue("2032-04-06");
  await expect(cal).toBeHidden();
  await expect(sal).toBeFocused();

  // Earlier day restarts the range: arrival 09, then 08 in the departure step.
  await lle.click();
  await expect(cal).toBeVisible();
  await dia(cal, "2032-04-09").click();
  await expect(estado).toHaveText(es.form.fechas.eligeSalida);
  await expect(lle).toHaveValue("2032-04-09");
  await expect(sal).toHaveValue("");
  await dia(cal, "2032-04-08").click();
  await expect(lle).toHaveValue("2032-04-08");
  await expect(sal).toHaveValue("");
  await expect(estado).toHaveText(es.form.fechas.eligeSalida);
  await dia(cal, "2032-04-09").click();
  await expect(sal).toHaveValue("2032-04-09");
  await expect(cal).toBeHidden();

  // The nights count once both are set, then "Borrar fechas" empties both and the guides return.
  await lle.click();
  await expect(estado).toContainText(es.form.fechas.noche);
  await cal.getByRole("button", { name: es.form.fechas.borrar, exact: true }).click();
  await expect(lle).toHaveValue("");
  await expect(sal).toHaveValue("");
  await expect(lle).toHaveAttribute("placeholder", es.form.fechas.guiaLlegada);
  await expect(sal).toHaveAttribute("placeholder", es.form.fechas.guiaSalida);
});

test("keyboard-only range on /en/reservar", async ({ page }) => {
  await abrir(page, "/en/reservar");
  const [lle, sal] = [page.locator("#r-lle"), page.locator("#r-sal")];
  // Tab from the page start until the arrival field has the focus.
  for (let i = 0; i < 60 && !(await lle.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(lle).toBeFocused();
  await page.keyboard.press("ArrowDown");
  const cal = region(page, "r-lle");
  await expect(cal).toBeVisible();
  const enfocado = () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("data-fecha") ?? "");
  // The picker moves the focus after its render: wait for it to land on a day, as a user would see it.
  await expect.poll(enfocado).not.toBe("");
  /**
   * Presses `tecla` on the focused day and waits for the focus to reach the next day. When the window
   * moves, the focused day's button unmounts before the picker's effect focuses the new one, so the
   * focus may sit on the body for a moment: wait for a day other than the previous one (RCA
   * .architect-team/rca/cb3form-sr-columna-teclado-transitorio-20261203.json).
   */
  const pulsar = async (tecla: string) => {
    const antes = await enfocado();
    await page.keyboard.press(tecla);
    await expect.poll(async () => {
      const f = await enfocado();
      return f !== "" && f !== antes;
    }).toBe(true);
  };
  // Year then month steps until the focus is in April 2032.
  for (let i = 0; i < 20 && (await enfocado()) < "2031-04-01"; i++) await pulsar("Shift+PageDown");
  for (let i = 0; i < 24 && (await enfocado()).slice(0, 7) < "2032-04"; i++) await pulsar("PageDown");
  expect((await enfocado()).slice(0, 7)).toBe("2032-04");
  const abril = cal.getByRole("grid", { name: "April 2032" });
  await expect(abril).toBeVisible();
  // Arrow keys to April 3.
  for (let i = 0; i < 40; i++) {
    const f = await enfocado();
    if (f === "2032-04-03") break;
    await pulsar(f > "2032-04-03" ? (f >= "2032-04-10" ? "ArrowUp" : "ArrowLeft") : "ArrowRight");
  }
  const focused = page.locator(":focus");
  await expect(focused).toHaveAttribute("data-fecha", "2032-04-03");
  await expect(focused).toHaveAccessibleName("Saturday, April 3, 2032");
  await page.keyboard.press("Enter");
  await expect(lle).toHaveValue("2032-04-03");
  for (let i = 0; i < 3; i++) await pulsar("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(lle).toHaveValue("2032-04-03");
  await expect(sal).toHaveValue("2032-04-06");
  await expect(sal).toBeFocused();
  await expect(cal).toBeHidden();
});

test("Escape closes the calendar opened from #r-sal with Alt+ArrowDown and returns the focus", async ({ page }) => {
  await abrir(page, "/es/reservar");
  const sal = page.locator("#r-sal");
  await sal.fill("2032-04-16");
  await sal.press("Alt+ArrowDown");
  const cal = region(page, "r-lle");
  await expect(cal).toBeVisible();
  await expect(sal).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(cal).toBeHidden();
  await expect(sal).toHaveAttribute("aria-expanded", "false");
  await expect(sal).toBeFocused();
  await expect(sal).toHaveValue("2032-04-16");
});

test("occupied nights are struck through and not selectable", async ({ page }) => {
  await abrir(page, "/es/reservar");
  const cal = await abrirAbril(page, page.locator("#r-lle"), "r-lle");
  await expect(cal.getByText(es.form.fechas.leyendaOcupadas)).toBeVisible();
  for (const f of ["2032-04-10", "2032-04-11", "2032-04-12", "2032-04-13", "2032-04-20", "2032-04-21"]) {
    const d = dia(cal, f);
    await expect(d, f).toHaveAttribute("aria-disabled", "true");
    await expect(d, f).toHaveCSS("text-decoration-line", "line-through");
    expect(await d.getAttribute("aria-label"), f).toContain(es.form.fechas.ocupada);
  }
  for (const f of ["2032-04-09", "2032-04-14", "2032-04-22"]) {
    await expect(dia(cal, f), f).not.toHaveAttribute("aria-disabled", "true");
    await expect(dia(cal, f), f).not.toHaveCSS("text-decoration-line", "line-through");
  }
  // An occupied day cannot be picked (aria-disabled buttons stay focusable, so the click lands).
  await dia(cal, "2032-04-11").click({ force: true });
  await expect(page.locator("#r-lle")).toHaveValue("");
  await expect(cal.getByRole("status")).toHaveText(es.form.fechas.eligeLlegada);
});

test("the departure may be the first occupied night, never beyond it", async ({ page }) => {
  await abrir(page, "/es/reservar");
  const cal = await abrirAbril(page, page.locator("#r-lle"), "r-lle");
  await dia(cal, "2032-04-07").click();
  const diez = dia(cal, "2032-04-10");
  await expect(diez).not.toHaveAttribute("aria-disabled", "true");
  expect(await diez.getAttribute("aria-label")).toContain(es.form.fechas.soloSalida);
  for (let d = 11; d <= 30; d++) {
    const f = `2032-04-${String(d).padStart(2, "0")}`;
    await expect(dia(cal, f), f).toHaveAttribute("aria-disabled", "true");
  }
  await diez.click();
  await expect(page.locator("#r-lle")).toHaveValue("2032-04-07");
  await expect(page.locator("#r-sal")).toHaveValue("2032-04-10");
});

test("the proposal being confirmed sees its own nights free; without it they are struck", async ({ page }) => {
  const consultas: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.pathname === "/api/disponibilidad" && url.searchParams.has("desde")) consultas.push(url.search);
  });
  await abrir(page, `/es/reservar?propuesta=${SLUG}`);
  const [lle, sal] = [page.locator("#r-lle"), page.locator("#r-sal")];
  await expect(lle).toHaveValue("2032-04-24");
  await expect(sal).toHaveValue("2032-04-27");
  await lle.click();
  const cal = region(page, "r-lle");
  await expect(cal.locator('[data-mes="2032-04"]')).toBeVisible();
  await expect(dia(cal, "2032-04-10")).toHaveAttribute("aria-disabled", "true");
  for (const f of ["2032-04-24", "2032-04-25", "2032-04-26"]) {
    await expect(dia(cal, f), f).not.toHaveAttribute("aria-disabled", "true");
    await expect(dia(cal, f), f).not.toHaveAttribute("data-ocupada", "");
  }
  expect(consultas.length).toBeGreaterThan(0);
  expect(consultas.every((q) => new URLSearchParams(q).get("propuesta") === SLUG)).toBe(true);

  await abrir(page, "/es/reservar");
  const cal2 = await abrirAbril(page, page.locator("#r-lle"), "r-lle");
  for (const f of ["2032-04-24", "2032-04-25", "2032-04-26"]) {
    await expect(dia(cal2, f), f).toHaveAttribute("aria-disabled", "true");
    await expect(dia(cal2, f), f).toHaveCSS("text-decoration-line", "line-through");
  }
});

test("availability unavailable: nothing struck, the note shown, a range can still be chosen", async ({ page }) => {
  // Fault injection only (design D-12): the occupied-nights request is aborted, never answered.
  await page.route(
    (url) => url.pathname === "/api/disponibilidad" && url.searchParams.has("desde"),
    (route) => route.abort("failed"),
  );
  await abrir(page, "/es/reservar");
  const cal = await abrirAbril(page, page.locator("#r-lle"), "r-lle");
  await expect(cal.getByText(es.form.fechas.sinDisponibilidad)).toBeVisible();
  await expect(cal.locator("[data-ocupada]")).toHaveCount(0);
  await expect(dia(cal, "2032-04-11")).not.toHaveAttribute("aria-disabled", "true");
  await dia(cal, "2032-04-11").click();
  await dia(cal, "2032-04-13").click();
  await expect(page.locator("#r-lle")).toHaveValue("2032-04-11");
  await expect(page.locator("#r-sal")).toHaveValue("2032-04-13");
});

test.describe("mensaje textarea", () => {
  test("/es/reservar: one line at rest (48.8 px, like the other fields), no resize handle, grows with its content", async ({ page }) => {
    await abrir(page, "/es/reservar");
    const msg = page.locator("#r-msg");
    await expect(msg).toHaveAttribute("data-area-texto", "");
    await expect(msg).toHaveAttribute("rows", "1");
    await expect(msg).toHaveCSS("resize", "none");
    const alto = () => msg.evaluate((el) => el.getBoundingClientRect().height);
    expect(Math.abs((await alto()) - 48.8)).toBeLessThanOrEqual(1);
    await expect(msg).toHaveAttribute("placeholder", es.form.placeholderMensajeReservar);
    await msg.click();
    await page.keyboard.type("línea\n".repeat(6));
    expect(await alto()).toBeGreaterThan(50);
    expect(await msg.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.press("Delete");
    await expect.poll(alto).toBeLessThanOrEqual(49.8);
  });

  test("focus line on a light section: textarea and single-line input alike", async ({ page }) => {
    await abrir(page, "/es/reservar");
    for (const id of ["#r-msg", "#r-nom", "#r-lle"]) {
      const el = page.locator(id);
      await el.click();
      await expect(el, id).toHaveCSS("border-bottom-color", "rgb(42, 40, 41)");
      const sombra = await el.evaluate((e) => getComputedStyle(e).boxShadow);
      expect(sombra, id).toContain("inset");
      expect(sombra, id).toContain("-1px");
      await page.keyboard.press("Escape");
    }
  });

  test("focus line on a dark section (tierra)", async ({ page }) => {
    await abrir(page, "/es/experiencias/tierra");
    const msg = page.locator("#solicitar #x-msg");
    await expect(msg).toHaveCSS("border-bottom-color", "rgba(246, 241, 235, 0.4)");
    await msg.click();
    await expect(msg).toHaveCSS("border-bottom-color", "rgb(246, 241, 235)");
    expect(await msg.evaluate((e) => getComputedStyle(e).boxShadow)).toContain("inset");
  });

  test("/fr/reservar keeps the French guide text", async ({ page }) => {
    await abrir(page, "/fr/reservar");
    await expect(page.locator("#r-msg")).toHaveAttribute("placeholder", fr.form.placeholderMensajeReservar);
    await expect(page.locator("#r-lle")).toHaveAttribute("placeholder", fr.form.fechas.guiaLlegada);
  });
});
