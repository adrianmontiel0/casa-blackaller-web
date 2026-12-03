// @not-prod-safe — Phase 5 cross-layer journey (a). Writes to the LOCAL D1 of :8787 (dev bypass).
// EN visitor on /en/experiencias/tierra picks "Cave paintings" → stepper 3 → submits → /en/gracias shows
// their data → the owner sees it first in /panel → opens it → sets respondida → the estado filter
// shows it. D1 is asserted after every step; both recorder emails are asserted from the Worker log.
// Groups spanned: 3/4 (site shell, experience page), 5 (inquiry API, email), 6 (form, gracias),
// 7 (panel list, detail, estado, Access guard under dev bypass).
import { expect, test } from "@playwright/test";
import { queryLocal, recorderLines, witness, WORKER_LOG } from "./support";

test.setTimeout(120_000);

test("journey (a): EN tierra inquiry → gracias → /panel newest-first → respondida → filter", async ({ page }) => {
  const run = Date.now().toString(36);
  const nombre = `Integracion A ${run}`;
  const correo = `phase5-a-${run}@example.com`;

  // 1. Public experience page, package pick.
  const res0 = await page.goto("/en/experiencias/tierra");
  expect(res0?.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const card = page.locator(".card", { hasText: "Cave paintings" });
  const pick = card.getByRole("button", { name: "Request information" });
  await witness(pick, "button", ["type", "button"]);
  await pick.click();
  const select = page.locator('select[name="paquete"]');
  await expect(select).toHaveValue("pinturas-rupestres");
  await expect(page.locator("#solicitar")).toBeInViewport();

  // 2. Fill the information form (real clicks / fills).
  const form = page.getByRole("form", { name: "Information request" });
  const more = form.getByRole("button", { name: "One more person" });
  await witness(more, "button", ["type", "button"]);
  await more.click();
  await expect(form.locator("output.disp")).toHaveText("3");
  for (const [label, value] of [
    ["arrival", "2027-10-04"],
    ["departure", "2027-10-08"],
    ["name", nombre],
    ["email", correo],
    ["message", "Phase 5 integration journey A"],
  ] as const) {
    const field = form.getByLabel(label, { exact: true });
    // The date fields are the site's own picker (change ajustes-formularios-fechas D-1): a text
    // combobox that takes a typed ISO date; the message is the auto-growing textarea (D-11).
    const fecha = label === "arrival" || label === "departure";
    await witness(field, label === "message" ? "textarea" : "input", fecha ? ["role", "combobox"] : undefined);
    if (fecha) await expect(field).toHaveAttribute("data-campo-fecha", "");
    await field.fill(value);
  }
  const submit = form.getByRole("button", { name: "Request information" });
  await witness(submit, "button", ["type", "submit"]);
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/solicitud") && r.request().method() === "POST", { timeout: 30_000 }),
    submit.click(),
  ]);
  expect(response.status()).toBe(200);
  const sent = response.request().postDataJSON() as Record<string, unknown>;
  expect(sent).toMatchObject({ origen: "experiencias-tierra", idioma: "en", paquete: "pinturas-rupestres", huespedes: 3 });
  const { id } = (await response.json()) as { id: string };
  expect(id).toMatch(/^[A-Za-z0-9_-]{21}$/);

  // 3. gracias shows the guest's data, read on the server from D1 by ?id.
  await expect(page).toHaveURL(new RegExp(`/en/gracias\\?id=${id}$`));
  await expect(page.getByText("request received", { exact: true })).toBeVisible();
  const postcard = page.locator("main, body").first();
  await expect(postcard).toContainText(nombre);
  await expect(postcard).toContainText(correo);
  await expect(postcard).toContainText("arrival 2027-10-04 · departure 2027-10-08");
  await expect(postcard).toContainText("3 guests");

  // D1 after submit.
  expect(
    queryLocal(
      `SELECT origen, idioma, nombre, correo, llegada, salida, huespedes, paquete, propuesta_slug, estado, correo_error FROM solicitudes WHERE id = '${id}'`,
    ),
  ).toEqual([
    {
      origen: "experiencias-tierra",
      idioma: "en",
      nombre,
      correo,
      llegada: "2027-10-04",
      salida: "2027-10-08",
      huespedes: 3,
      paquete: "pinturas-rupestres",
      propuesta_slug: null,
      estado: "nueva",
      correo_error: "mock_testing_authorized",
    },
  ]);

  // Email: both sends succeeded through the authorized recorder (correo_error above, from D1).
  // The per-template / per-idioma witness reads the Worker log, available only when the Phase 5
  // runner captures it (INTEGRATION_WORKER_LOG); a plain `npx playwright test` skips this step only.
  await (WORKER_LOG ? test.step : test.step.skip)("mail recorder witness (Worker log)", async () => {
    const mail = await recorderLines(id, 2);
    expect(mail.some((l) => /template=guest idioma=en to=@example\.com/.test(l)), mail.join("\n")).toBe(true);
    expect(mail.some((l) => /template=owner idioma=es to=@/.test(l)), mail.join("\n")).toBe(true);
    expect(mail.join("\n")).not.toContain(nombre);
    expect(mail.join("\n")).not.toContain(`phase5-a-${run}`);
  });

  // 4. Owner: /panel lists it first (newest first).
  const panel = await page.goto("/panel");
  expect(panel?.status()).toBe(200);
  // Newest first, race-free under parallel workers: every row above ours was created after ours
  // (only other specs' later inserts can precede it), the list is sorted descending, and our row's
  // data-creado-en is the D1 creado_en.
  const rows = page.locator("[data-solicitudes] tbody tr");
  const mine = rows.filter({ has: page.locator("td[data-col=nombre]", { hasText: nombre }) });
  await expect(mine).toHaveCount(1);
  await expect(mine.locator("td[data-col=estado]")).toHaveText("nueva");
  await expect(mine.locator("td[data-col=idioma]")).toHaveText("en");
  const stamps = await rows.evaluateAll((trs) => trs.map((tr) => tr.getAttribute("data-creado-en") ?? ""));
  expect(stamps).toEqual([...stamps].sort().reverse());
  const myStamp = (await mine.getAttribute("data-creado-en"))!;
  expect(queryLocal(`SELECT creado_en FROM solicitudes WHERE id = '${id}'`)).toEqual([{ creado_en: myStamp }]);
  const index = stamps.indexOf(myStamp);
  for (const above of stamps.slice(0, index)) expect(above > myStamp).toBe(true);
  expect(Number(queryLocal(`SELECT COUNT(*) AS n FROM solicitudes WHERE creado_en > '${myStamp}'`)[0]?.["n"])).toBeGreaterThanOrEqual(index);

  // 5. Open the detail.
  const link = mine.getByRole("link", { name: nombre });
  await witness(link, "a", ["href", new RegExp(`/panel/solicitudes/${id}`)]);
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/panel/solicitudes/${id}`));
  await expect(page.getByRole("heading", { level: 1, name: nombre })).toBeVisible();

  // 6. Set respondida.
  const estado = page.getByLabel("Cambiar estado");
  await witness(estado, "select", ["name", "estado"]);
  await estado.selectOption("respondida");
  const guardar = page.getByRole("button", { name: "Guardar" });
  await witness(guardar, "button", ["type", "submit"]);
  const detalle = page.url();
  const [post] = await Promise.all([
    page.waitForResponse((r) => r.url().includes(`/panel/solicitudes/${id}/estado`) && r.request().method() === "POST"),
    guardar.click(),
  ]);
  // Change ajustes-formularios-fechas D-8: with JavaScript the status is saved in place — the same
  // form-urlencoded body through enviarPanel (Accept: application/json) answered 200 {id, estado}
  // instead of the no-JS 303; the page shows "Estado guardado." and re-reads the stored value.
  expect(post.status()).toBe(200);
  expect(post.request().headers()["accept"]).toContain("application/json");
  expect(post.request().postData()).toBe("estado=respondida");
  expect(await post.json()).toEqual({ id, estado: "respondida" });
  await expect(page.locator("[data-estado-form]").getByRole("status")).toHaveText("Estado guardado.");
  await expect(page.locator("[data-estado-form]").locator('[role="alert"]')).toHaveCount(0);
  expect(page.url()).toBe(detalle);
  await expect(page.locator("[data-estado-actual]")).toHaveText("respondida");
  expect(queryLocal(`SELECT estado FROM solicitudes WHERE id = '${id}'`)).toEqual([{ estado: "respondida" }]);

  // 7. The estado filter shows it.
  await page.goto("/panel");
  const fEstado = page.locator("#f-estado");
  await witness(fEstado, "select", ["name", "estado"]);
  await fEstado.selectOption("respondida");
  const filtrar = page.getByRole("button", { name: "Filtrar" });
  await witness(filtrar, "button", ["type", "submit"]);
  await filtrar.click();
  await expect(page).toHaveURL(/\/panel\?estado=respondida/);
  const filtered = page.locator("[data-solicitudes] tbody tr");
  await expect(filtered.filter({ has: page.locator("td[data-col=nombre]", { hasText: nombre }) })).toHaveCount(1);
  for (const cell of await filtered.locator("td[data-col=estado]").allTextContents()) expect(cell).toBe("respondida");
});
