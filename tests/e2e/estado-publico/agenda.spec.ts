// @not-prod-safe — uses the local D1 Explorer and test-only mail transport of :8787.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ejemplosCB06 as examples } from "../../fixtures/comercial-cb06";
import { queryLocal } from "../integration/support";
import es from "../../../src/i18n/es.json" with { type: "json" };
import en from "../../../src/i18n/en.json" with { type: "json" };
import fr from "../../../src/i18n/fr.json" with { type: "json" };
import de from "../../../src/i18n/de.json" with { type: "json" };

test.describe.configure({ mode: "serial" });
test.setTimeout(120_000);
test.use({ reducedMotion: "reduce" });

const sizes = [[375,812],[390,844],[430,932],[768,1024],[1024,768],[1440,900],[1920,1080]] as const;
const key = "pecios-y-arrecife";
const name = "Ana Agenda CB06";
const one = examples.varias.temporadas[0]!.salidas[0]!;
const multi = examples.varias.temporadas[0]!.salidas[1]!;
const price = examples.precioPublico.temporadas[0]!.salidas[0]!.precio!;
const sold = examples.agotada.temporadas[0]!.salidas[0]!;
const privateTrip = examples.precioPrivado.temporadas[0]!.salidas[0]!;
// Keep each fixture ahead of the real Worker clock while sharing one civil year.
const year = Math.max(Number(one.inicio.slice(0,4)), new Date().getUTCFullYear() + 2);
const date = (iso: string) => year + iso.slice(4);
const stamp = "CURRENT_TIMESTAMP,CURRENT_TIMESTAMP";
const tag = "CB06-local-";
const owned = `SELECT id FROM paquete_temporadas WHERE etiqueta LIKE '${tag}%' AND paquete_id=(SELECT id FROM paquetes WHERE clave='${key}')`;
const trips: Record<string, number> = {};
const row = (page: Page, ref: string) => page.locator(`[data-salida="${trips[ref]}"]`);
const pick = (page: Page, ref: string) => page.locator(`[data-pick-salida="${trips[ref]}"]`);
const snapshot = async (locator: Locator, label: string) => {
  await locator.page().evaluate(() => document.fonts.ready);
  const path = process.env.CB06_CAPTURE_DIR;
  // The fixed bar is outside the cropped section. Keep its layout slot for the capture.
  if (path) await locator.screenshot({
    path: `${path}/fixture-${label}.png`, animations: "disabled",
    style: ".hdr-bar { visibility: hidden !important }",
  });
};
const clean = () => queryLocal(`
  DELETE FROM solicitudes WHERE nombre='${name}' AND salida_id IN (SELECT id FROM paquete_salidas WHERE temporada_id IN (${owned}));
  DELETE FROM paquete_salidas WHERE temporada_id IN (${owned});
  DELETE FROM paquete_temporadas WHERE id IN (${owned});
`);

test.beforeAll(({ baseURL }) => {
  expect(new URL(baseURL!).origin).toBe("http://localhost:8787");
  clean();
  const season = (order: number) => `(SELECT id FROM paquete_temporadas WHERE id IN (${owned}) AND orden=${order})`;
  const seeded = queryLocal(`
    INSERT INTO paquete_temporadas (paquete_id,anio,etiqueta,estado,visible,orden,creado_en,actualizado_en)
    SELECT id,${year},'${tag}' || n, CASE n WHEN 3 THEN 'cerrada' ELSE 'abierta' END,1,n,${stamp}
    FROM paquetes CROSS JOIN (SELECT 1 n UNION ALL SELECT 2 UNION ALL SELECT 3) WHERE clave='${key}';
    INSERT INTO paquete_salidas (temporada_id,referencia,inicio,fin,plazas,estado,precio_centavos,moneda,modalidad,publicar_precio,visible,creado_en,actualizado_en) VALUES
    (${season(1)},'sold','${date(multi.inicio)}','${date(multi.fin)}',${sold.plazas},'${sold.estado}',NULL,NULL,NULL,0,1,${stamp}),
    (${season(1)},'one','${date(one.inicio)}','${date(one.fin)}',NULL,'disponible',${price.centavos},'${price.moneda}','${price.modalidad}',1,1,${stamp}),
    (${season(1)},'draft','${year}-05-14','${year}-05-14',4,'borrador',NULL,NULL,NULL,0,1,${stamp}),
    (${season(1)},'private','${year}-07-31','${year}-08-03',2,'${privateTrip.estado}',987654321,'USD','grupo',0,1,${stamp}),
    (${season(2)},'cross','${year}-12-31','${year+1}-01-02',9,'disponible',99900,'USD','grupo',1,1,${stamp}),
    (${season(3)},'closed','${year}-12-31','${year}-12-31',9,'disponible',NULL,NULL,NULL,0,1,${stamp});
    SELECT id,referencia FROM paquete_salidas WHERE temporada_id IN (${owned});
  `);
  for (const trip of seeded) trips[String(trip.referencia)] = Number(trip.id);
  expect(seeded).toHaveLength(6);
});
test.afterAll(() => { clean(); });

test("CB-05 announcements have no synthetic dates, prices or controls for a departure", async ({ page }) => {
  await page.goto("/es/experiencias/tierra");
  const cards = page.locator(".pk .card");
  const soon = es.comercial[examples.proximamente.temporadas[0]!.estado];
  await expect(cards.first()).toContainText(soon);
  await expect(cards.last()).toContainText(soon);
  await expect(cards.nth(1)).toContainText("2027");
  await expect(cards.nth(1)).toContainText(es.comercial[examples.sinFechas.temporadas[0]!.estado]);
  await expect(page.locator("[data-precio], [data-salida], [data-pick-salida]")).toHaveCount(0);
  await expect(page.locator(".pk")).not.toContainText(/null|undefined|sin precios/i);
});

for (const [locale, { comercial: labels }] of Object.entries({ es, en, fr, de })) {
  test(`agenda ${locale}: ordered dates, public prices only, no overflow`, async ({ page }) => {
    const response = await page.goto(`/${locale}/experiencias/agua`);
    expect(await response!.text()).not.toMatch(/987654321|9[.,\s]876[.,\s]543|precioCentavos/);
    await expect(page.locator("[data-temporada]")).toHaveCount(3);
    await expect(page.locator(".pk .card").first().locator("[data-temporada]")).toHaveCount(examples.sinTemporada.temporadas.length);
    await expect(row(page, "draft")).toHaveCount(0);
    await expect(row(page, "one")).toContainText(labels.disponible);
    await expect(row(page, "one")).toContainText(/MXN/);
    await expect(row(page, "sold")).toContainText(labels.agotada);
    await expect(row(page, "private")).toContainText(labels.ultimos_lugares);
    await expect(row(page, "private").locator("[data-precio]")).toHaveCount(0);
    await expect(row(page, "cross")).toContainText(/USD/);
    await expect(row(page, "cross")).toContainText(String(year+1));
    await expect(row(page, "closed")).toContainText(labels.cerrada);
    for (const ref of ["closed", "sold"]) await expect(pick(page, ref)).toHaveCount(0);
    expect(await page.locator("[data-salida]").evaluateAll(nodes => nodes.map(n => Number(n.getAttribute("data-salida")))))
      .toEqual(["one","sold","private","cross","closed"].map(ref => trips[ref]));
    for (const [width,height] of sizes) {
      await page.setViewportSize({ width,height });
      await expect(pick(page,"one")).toBeVisible();
      expect(await page.locator(".pk, [data-salida]").evaluateAll(nodes =>
        nodes.filter(n => n.scrollWidth > n.clientWidth + 1 || n.getBoundingClientRect().right > innerWidth+1)
          .map(n => n.outerHTML.slice(0,100)))).toEqual([]);
      if (locale === "es" && [390,1440].includes(width)) {
        await snapshot(page.locator(".pk"), `agenda-${width}`);
        await snapshot(page.locator(".card").filter({ has: row(page,"one") }), `detalle-${width}`);
      }
    }
  });
}

test("progressive disclosure keeps cancelled and historical editions readable without a CTA", async ({ page }) => {
  const refs = ["cancelada", "finalizada"];
  queryLocal(`
    INSERT INTO paquete_salidas (temporada_id, referencia, inicio, fin, estado, visible, creado_en, actualizado_en)
    SELECT temporada_id,'extra-' || estado_extra,'${year}-10-' || dia,'${year}-10-' || dia,estado_extra,1,${stamp}
    FROM paquete_salidas CROSS JOIN (SELECT 12 dia,'cancelada' estado_extra UNION ALL SELECT 15,'finalizada')
    WHERE id=${trips.one};
  `);
  try {
    await page.goto("/es/experiencias/agua");
    const season = page.locator("[data-temporada]").filter({ has: row(page,"one") });
    for (const [index,ref] of refs.entries()) {
      const disclosure = season.locator("details").nth(index);
      const trip = disclosure.locator("[data-salida]");
      await expect(trip).toBeHidden();
      await disclosure.locator("summary").press("Enter");
      await expect(trip).toBeVisible();
      await expect(trip).toContainText(ref === "cancelada" ? es.comercial.cancelada : es.comercial.finalizada);
      await expect(trip.locator("[data-pick-salida]")).toHaveCount(0);
    }
  } finally {
    queryLocal(`DELETE FROM paquete_salidas WHERE referencia LIKE 'extra-%' AND temporada_id IN (${owned})`);
  }
});

async function selectOne(page: Page) {
  await page.goto("/es/experiencias/agua");
  await expect(page.locator("[data-resumen-salida]")).toHaveCount(0);
  await pick(page,"one").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-resumen-salida]")).toBeFocused();
  await expect(page.locator("#solicitar")).toBeInViewport();
  await expect(page.locator("[data-resumen-salida]")).toContainText("Pecios y arrecife");
  await expect(page.locator("[data-resumen-salida]")).toContainText("MXN");
  await expect(page.locator("#x-lle, #x-sal")).toHaveCount(0);
  await page.locator("#x-nom").fill(name);
  await page.locator("#x-cor").fill("delivered@resend.dev");
}

test("change season, remove a departure and change package without losing contact", async ({ page }) => {
  await page.setViewportSize({ width:390,height:844 });
  await selectOne(page);
  const summary = page.locator("[data-resumen-salida]");
  await snapshot(page.locator("#solicitar"), "seleccion-390");
  await page.locator("[data-change-salida]").click();
  await expect(summary).toHaveCount(0);
  await expect(page.locator("#x-lle")).toBeVisible();
  await pick(page,"cross").click();
  await expect(summary).toContainText("USD");
  await expect(summary).toContainText(`${tag}2`);
  await expect(summary).not.toContainText("MXN");
  await expect(page.locator("#x-nom")).toHaveValue(name);
  await page.locator("#x-pkg").selectOption("mar-abierto");
  await expect(summary).toHaveCount(0);
  await expect(page.locator("#x-cor")).toHaveValue("delivered@resend.dev");
});

test("availability changes after selection: show sold out, keep contact, never submit a replacement", async ({ page }) => {
  await selectOne(page);
  const id = trips.one;
  queryLocal(`UPDATE paquete_salidas SET plazas=0 WHERE id=${id}`);
  try {
    const result = page.waitForResponse("**/api/solicitud");
    await page.locator("#solicitar button[type=submit]").click();
    expect((await result).status()).toBe(400);
    await expect(page.locator("[data-error-salida]")).toBeVisible();
    await expect(row(page,"one")).toContainText(es.comercial.agotada);
    await expect(pick(page,"one")).toHaveCount(0);
    await expect(page.locator("#x-nom")).toHaveValue(name);
    await expect(page.locator("#x-cor")).toHaveValue("delivered@resend.dev");
    expect(queryLocal(`SELECT id FROM solicitudes WHERE salida_id=${id}`)).toEqual([]);
    await snapshot(page.locator("#solicitar"),"agotada-al-enviar");
    await pick(page,"private").click();
    await expect(page.locator("[data-resumen-salida]")).toContainText(es.comercial.ultimos_lugares);
    await expect(page.locator("[data-resumen-salida] [data-precio]")).toHaveCount(0);
    await expect(page.locator("#x-nom")).toHaveValue(name);
  } finally {
    queryLocal(`UPDATE paquete_salidas SET plazas=NULL WHERE id=${id}`);
  }
});

test("capacity shrinks before submission: explain the shortage and preserve data", async ({ page }) => {
  await selectOne(page);
  queryLocal(`UPDATE paquete_salidas SET plazas=1 WHERE id=${trips.one}`);
  try {
    const result = page.waitForResponse("**/api/solicitud");
    await page.locator("#solicitar button[type=submit]").click();
    expect((await result).status()).toBe(400);
    await expect(page.locator("[data-error-salida]")).toHaveText(es.comercial.capacidad);
    await expect(page.locator("#x-nom")).toHaveValue(name);
    expect(queryLocal(`SELECT id FROM solicitudes WHERE salida_id=${trips.one}`)).toEqual([]);
  } finally {
    queryLocal(`UPDATE paquete_salidas SET plazas=NULL WHERE id=${trips.one}`);
  }
});

test("one-day inquiry: no lodging preflight, no dates sent, canonical interval stored, details in panel", async ({ page }) => {
  const checks: string[] = [];
  page.on("request", request => {
    if (request.url().includes("/api/disponibilidad")) checks.push(request.url());
  });
  await selectOne(page);
  await page.locator('[data-step="-1"]').click();
  await page.locator("#x-msg").fill("Prueba local de agenda");
  await snapshot(page.locator("#solicitar"),"seleccion-1440");
  const sent = page.waitForRequest("**/api/solicitud");
  await page.locator("#solicitar button[type=submit]").click();
  const payload = (await sent).postDataJSON();
  expect(payload).toMatchObject({ salida_id: trips.one, paquete:key, origen:"experiencias-agua" });
  expect(payload).not.toHaveProperty("llegada");
  expect(payload).not.toHaveProperty("salida");
  await expect(page).toHaveURL(/\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/);
  await expect(page.locator("body")).toContainText(name);
  await expect(page.locator("body")).toContainText("Pecios y arrecife");
  await expect(page.locator("body")).toContainText(es.comercial.recibida);
  expect(checks).toEqual([]);
  const id = new URL(page.url()).searchParams.get("id");
  expect(queryLocal(`SELECT paquete,salida_id,llegada,salida,huespedes FROM solicitudes WHERE id='${id}'`))
    .toEqual([{ paquete:key,salida_id:trips.one,llegada:date(one.inicio),salida:date(one.fin),huespedes:1 }]);
  expect(queryLocal(`SELECT plazas FROM paquete_salidas WHERE id=${trips.one}`)).toEqual([{ plazas:null }]);
  await page.goto("/panel");
  await page.locator(`[data-solicitudes] a[href^="/panel/solicitudes/${id}"]`).click();
  await expect(page.locator("body")).toContainText("Pecios y arrecife");
  await expect(page.locator("body")).toContainText(`${tag}1`);
  await expect(page.locator("body")).toContainText("Prueba local de agenda");
});
