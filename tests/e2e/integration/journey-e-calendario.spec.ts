// @not-prod-safe — creates a manual block through the panel and inquiries through the public form in the LOCAL :8787 D1; deletes only its own 2031-08 rows.
// Phase 5 cross-layer journey (e), R09-1 end to end (task adm-7.3; design D-6, D-8, D-15 item 1) on
// the real :8787 preview Worker, its real local D1 and the real Turnstile test keys (P-07): the owner
// blocks 2031-08-10..14 in /panel/calendario (dev Access bypass) → the block shows in the grid and in
// its own list row → the shown Airbnb export URL serves it as "No disponible" without the private note
// → a guest asking for 2031-08-12 is refused in the public form with no row stored → the departure
// day 2031-08-14 is accepted and reaches gracias. Change ajustes-formularios-fechas (task 4.4): the
// date fields are the site's own picker (text combobox, design D-1), and the public picker strikes the
// block's nights from the real GET /api/disponibilidad?desde&hasta (design D-5) before the refusal.
// Window 2031-08 only (design D-15 item 1). /panel/calendario?mes=2031-08 also renders September and
// October (other files' windows), so the note and every row assertion are scoped to the block's own
// row li[data-llegada="2031-08-10"] and every night assertion to [data-mes="2031-08"].
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { queryLocal, ROOT, witness } from "./support";

test.describe.configure({ mode: "serial" });
// The public submits wait for the real Turnstile token and the real siteverify call.
test.setTimeout(120_000);

const NOTA = "Renta WhatsApp – familia López";
const NO_DISPONIBLE = "Esas fechas no están disponibles. Prueba con otras o escríbenos.";
const SITE = readFileSync(path.join(ROOT, ".env.preview"), "utf8").match(/^NEXT_PUBLIC_SITE_URL=(.+)$/m)?.[1] ?? "https://sitio-pendiente.invalid";
const correo = `e2e-journey-e-${Date.now().toString(36)}@example.com`;

function limpiar() {
  queryLocal(
    "DELETE FROM bloqueos WHERE llegada LIKE '2031-08-%'; DELETE FROM liberaciones WHERE llegada LIKE '2031-08-%'; " +
      "DELETE FROM solicitudes WHERE llegada LIKE '2031-08-%';",
  );
}
test.beforeAll(limpiar);
test.afterAll(limpiar);

const noche = (page: Page, fecha: string) => page.locator(`[data-mes="2031-08"] [data-fecha="${fecha}"]`);
const filasAgosto = () => queryLocal("SELECT origen, llegada, salida, nota FROM bloqueos WHERE llegada LIKE '2031-08-%' ORDER BY id");
const solicitudesDe = (c: string) => queryLocal(`SELECT id, llegada, salida, origen FROM solicitudes WHERE correo = '${c}'`);

/** Code-path witness (v0.9.32): every request the journey's pages send to the implementing handlers. */
const observadas: string[] = [];
const modos: ("noches" | "rango")[] = [];
function observar(page: Page) {
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (/^\/(panel\/calendario\/bloqueos|api\/disponibilidad|api\/solicitud)$/.test(u.pathname)) observadas.push(`${r.method()} ${u.pathname}`);
    // The two modes of /api/disponibilidad: the submit pre-check (llegada/salida) and the picker's nights (desde/hasta).
    if (u.pathname === "/api/disponibilidad") modos.push(u.searchParams.has("desde") ? "noches" : "rango");
  });
}

test("journey (e): a panel block reaches the grid, the Airbnb export and the public form (R09-1)", async ({ page, context, request }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  observar(page);

  await test.step("the owner blocks 2031-08-10..14 with a note in /panel/calendario", async () => {
    await page.goto("/panel/calendario?mes=2031-08");
    await expect(page.locator("[data-mes]").first()).toHaveAttribute("data-mes", "2031-08");
    const form = page.locator("form[data-nuevo-bloqueo]");
    await expect(form.locator('input[type="date"]')).toHaveCount(0);
    const llegada = form.getByLabel("llegada");
    await witness(llegada, "input", ["role", "combobox"]);
    await expect(llegada).toHaveAttribute("type", "text");
    await expect(llegada).toHaveAttribute("data-campo-fecha", "");
    await llegada.fill("2031-08-10");
    const salida = form.getByLabel("salida");
    await witness(salida, "input", ["role", "combobox"]);
    await expect(salida).toHaveAttribute("type", "text");
    await salida.fill("2031-08-14");
    const nota = form.getByLabel("nota (solo la ves tú)");
    await witness(nota, "textarea");
    await nota.fill(NOTA);
    const guardar = form.getByRole("button", { name: "Bloquear fechas" });
    await witness(guardar, "button", ["type", "submit"]);
    const [res] = await Promise.all([
      page.waitForResponse((r) => new URL(r.url()).pathname === "/panel/calendario/bloqueos" && r.request().method() === "POST"),
      guardar.click(),
    ]);
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ empalme: false });
    await expect(form.getByRole("status")).toHaveText("Bloqueo guardado.");
    expect(filasAgosto()).toEqual([{ origen: "manual", llegada: "2031-08-10", salida: "2031-08-14", nota: NOTA }]);
  });

  await test.step("the block is visible in the grid and in its own list row, with its note", async () => {
    const row = page.locator('ul[data-bloqueos-manuales] li[data-llegada="2031-08-10"]');
    await expect(row).toHaveAttribute("data-salida", "2031-08-14");
    await expect(row.getByText(NOTA)).toBeVisible();
    for (const d of [10, 11, 12, 13]) await expect(noche(page, `2031-08-${d}`)).toHaveAttribute("data-origen", /\bmanual\b/);
    await expect(noche(page, "2031-08-14")).not.toHaveAttribute("data-origen", /.*/);
  });

  await test.step("the shown export URL serves the block as 'No disponible', without the note", async () => {
    const exportar = page.locator("[data-exportar]");
    const shown = (await exportar.locator("[data-export-url]").innerText()).trim();
    const copiar = exportar.getByRole("button", { name: "Copiar" });
    await witness(copiar, "button");
    await copiar.click();
    await expect(exportar.getByRole("button", { name: "Copiado" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(shown);
    // The token is read from D1 right before fetching (design D-15 item 2); nothing regenerates it in e2e.
    const token = String(queryLocal("SELECT ical_export_token AS t FROM ajustes WHERE id = 1")[0]?.["t"]);
    expect(token).toMatch(/^[A-Za-z0-9_-]{32,64}$/);
    expect(shown).toBe(`${SITE.replace(/\/+$/, "")}/calendario/${token}.ics`);
    // The shown origin is NEXT_PUBLIC_SITE_URL (a non-resolving placeholder locally, design D-6): Airbnb's
    // request for the same path is made against this Worker.
    const ics = await request.get(new URL(shown).pathname);
    expect(ics.status()).toBe(200);
    expect(ics.headers()["content-type"]).toContain("text/calendar");
    const body = await ics.text();
    const evento = body.split("BEGIN:VEVENT").find((v) => v.includes("DTSTART;VALUE=DATE:20310810"));
    expect(evento, "a VEVENT starting 2031-08-10").toBeTruthy();
    expect(evento).toContain("DTEND;VALUE=DATE:20310814");
    expect(evento).toContain("SUMMARY:No disponible");
    expect(body).not.toContain("López");
    expect(body).not.toContain("Renta");
  });

  await test.step("a guest asking for 2031-08-12 is refused in the form; no row, values kept", async () => {
    await page.goto("/es/reservar");
    for (const [sel, value, tipo] of [
      ["#r-nom", "Ana Prueba", undefined],
      ["#r-cor", correo, undefined],
      // The site's own picker (change ajustes-formularios-fechas D-1): text comboboxes that accept a typed ISO date.
      ["#r-lle", "2031-08-12", "combobox"],
      ["#r-sal", "2031-08-16", "combobox"],
    ] as const) {
      const input = page.locator(sel);
      await witness(input, "input", tipo ? ["role", tipo] : undefined);
      await input.fill(value);
    }
    // The picker opened from llegada shows August 2031 with the block's nights 10–13 struck and not
    // selectable, read from the real nights endpoint; the departure morning 14 stays free.
    const [noches] = await Promise.all([
      page.waitForResponse((r) => new URL(r.url()).pathname === "/api/disponibilidad" && new URL(r.url()).searchParams.has("desde")),
      page.locator("#r-lle").click(),
    ]);
    expect(noches.status()).toBe(200);
    expect(((await noches.json()) as { ocupadas: string[] }).ocupadas).toEqual(
      expect.arrayContaining(["2031-08-10", "2031-08-11", "2031-08-12", "2031-08-13"]),
    );
    const cal = page.locator("#r-lle-calendario");
    await expect(cal).toBeVisible();
    for (const d of [10, 11, 12, 13]) {
      const b = cal.locator(`[data-fecha="2031-08-${d}"]`);
      await expect(b).toHaveAttribute("aria-disabled", "true");
      await expect(b).toHaveAttribute("data-ocupada", "");
      await expect(b).toHaveCSS("text-decoration-line", "line-through");
    }
    await expect(cal.locator('[data-fecha="2031-08-14"]')).not.toHaveAttribute("data-ocupada", /.*/);
    await expect(cal.locator('[data-fecha="2031-08-14"]')).not.toHaveAttribute("aria-disabled", /.*/);
    await page.keyboard.press("Escape");
    await expect(cal).toBeHidden();
    await expect(page.locator("#r-lle")).toHaveValue("2031-08-12");
    await expect(page.locator("#r-sal")).toHaveValue("2031-08-16");
    const enviar = page.getByRole("button", { name: "Enviar solicitud" });
    await witness(enviar, "button", ["type", "submit"]);
    const posts: string[] = [];
    const onReq = (r: { url(): string; method(): string }) => {
      if (new URL(r.url()).pathname === "/api/solicitud" && r.method() === "POST") posts.push(r.url());
    };
    page.on("request", onReq);
    const [check] = await Promise.all([page.waitForResponse((r) => new URL(r.url()).pathname === "/api/disponibilidad" && new URL(r.url()).searchParams.has("llegada")), enviar.click()]);
    expect(await check.json()).toEqual({ disponible: false });
    await expect(page.locator("#r-lle-error")).toHaveText(NO_DISPONIBLE);
    await expect(page.locator("#r-lle")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#r-lle")).toHaveValue("2031-08-12");
    await expect(page.locator("#r-cor")).toHaveValue(correo);
    await expect(enviar).toBeEnabled();
    await expect(page).toHaveURL(/\/es\/reservar$/);
    page.off("request", onReq);
    expect(posts).toEqual([]);
    expect(solicitudesDe(correo)).toEqual([]);
  });

  await test.step("the block's departure day 2031-08-14 is accepted and reaches gracias", async () => {
    const llegada = page.locator("#r-lle");
    await witness(llegada, "input", ["role", "combobox"]);
    await llegada.fill("2031-08-14");
    const enviar = page.getByRole("button", { name: "Enviar solicitud" });
    await witness(enviar, "button", ["type", "submit"]);
    const [post] = await Promise.all([
      page.waitForResponse((r) => new URL(r.url()).pathname === "/api/solicitud" && r.request().method() === "POST", { timeout: 60_000 }),
      enviar.click(),
    ]);
    expect(post.status()).toBe(200);
    const { id } = (await post.json()) as { id: string };
    await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`), { timeout: 30_000 });
    expect(solicitudesDe(correo)).toEqual([{ id, llegada: "2031-08-14", salida: "2031-08-16", origen: "reservar" }]);
  });

  // Code-path witness: each implementing handler was reached by the UI, not only asserted on.
  expect(observadas).toEqual(
    expect.arrayContaining(["POST /panel/calendario/bloqueos", "GET /api/disponibilidad", "POST /api/solicitud"]),
  );
  // One pre-check per submit (two submits); the picker's nights read at least once.
  expect(modos.filter((m) => m === "rango")).toHaveLength(2);
  expect(modos.filter((m) => m === "noches").length).toBeGreaterThanOrEqual(1);
});
