// @not-prod-safe — Phase 5 cross-layer journey (b). Writes to the LOCAL D1 of :8787 (dev bypass).
// Owner creates a proposal in /panel/propuestas/nueva (dates, 3 days, 2 conceptos MXN) → Copiar →
// the copied URL's path opens /es/p/<slug> → "Confirmar propuesta" → prefilled reservar → submit →
// gracias. D1 has origen=propuesta + the slug and the panel lists the new solicitud (origen filter).
// Groups spanned: 8 (proposal form, create route, public page, confirm), 5 (inquiry API + slug
// check), 6 (reservar prefill, gracias), 7 (panel list/detail), Access guard under dev bypass.
import { expect, test } from "@playwright/test";
import { inDays, queryLocal, recorderLines, witness, WORKER_LOG } from "./support";

test.setTimeout(150_000);

test("journey (b): panel proposal → copied URL → Confirmar → reservar → gracias → panel", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL! });
  const run = Date.now().toString(36);
  const grupo = `Integracion B ${run}`;
  const nombre = `Huesped B ${run}`;
  const correo = `phase5-b-${run}@example.com`;
  const before = Number(queryLocal("SELECT COUNT(*) AS n FROM propuestas")[0]?.["n"]);

  // 1. Panel → Nueva propuesta.
  await page.goto("/panel/propuestas");
  const nueva = page.getByRole("link", { name: "Nueva propuesta" });
  await witness(nueva, "a", ["href", "/panel/propuestas/nueva"]);
  await nueva.click();
  await expect(page).toHaveURL(/\/panel\/propuestas\/nueva$/);

  const fill = async (label: string, value: string, tag = "input", exact = false) => {
    const f = page.getByLabel(label, { exact });
    await witness(f, tag);
    await f.fill(value);
  };
  await fill("grupo", grupo);
  const idioma = page.getByLabel("idioma");
  await witness(idioma, "select");
  await idioma.selectOption("es");
  await fill("llegada", "2027-09-10");
  await fill("salida", "2027-09-12");
  await expect(page.getByLabel("noches")).toHaveValue("2");
  await fill("personas", "4");
  await fill("válida hasta", inDays(30));
  await fill("incluye", "Hospedaje y desayunos.", "textarea", true);
  await fill("no incluye", "Vuelos.", "textarea");
  const addDia = page.getByRole("button", { name: "Agregar día" });
  // Change propuesta-documento-anticipo (task 5.1, design D-1): the form starts with zero days, so
  // "Agregar día" is clicked once per day, day 1 included.
  for (let k = 0; k < 3; k++) {
    await witness(addDia, "button", ["type", "button"]);
    await addDia.click();
  }
  const DAYS = [
    ["Llegada B", "Cena en la terraza."],
    ["Sierra B", "Caminata temprano."],
    ["Salida B", "Desayuno sin prisa."],
  ];
  for (const [k, [titulo, texto]] of DAYS.entries()) {
    await fill(`título del día ${k + 1}`, titulo!);
    await fill(`texto del día ${k + 1}`, texto!, "textarea");
  }
  const addConcepto = page.getByRole("button", { name: "Agregar concepto" });
  await witness(addConcepto, "button", ["type", "button"]);
  await addConcepto.click();
  for (const [k, [concepto, monto]] of [["Hospedaje B", "4500"], ["Caminata B", "1250"]].entries()) {
    await fill(`concepto ${k + 1}`, concepto!, "input", true);
    await fill(`monto del concepto ${k + 1}`, monto!);
    const moneda = page.getByLabel(`moneda del concepto ${k + 1}`);
    await witness(moneda, "select");
    await moneda.selectOption("MXN");
  }
  await expect(page.getByLabel("total", { exact: true })).toHaveValue("5750");
  await expect(page.getByLabel("moneda del total")).toHaveValue("MXN");

  const guardar = page.getByRole("button", { name: "Guardar" });
  await witness(guardar, "button", ["type", "submit"]);
  const [created] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/panel/propuestas/crear") && r.request().method() === "POST"),
    guardar.click(),
  ]);
  expect(created.status()).toBe(200);
  const block = page.locator("[data-propuesta-url]");
  const link = block.locator("a");
  await expect(link).toHaveAttribute("href", /\/es\/p\/[A-Za-z0-9_-]{24}$/);
  const href = (await link.getAttribute("href"))!;
  const slug = href.split("/p/")[1]!;

  // D1 after create.
  // Race-free under parallel workers (other specs create proposals concurrently): this slug exists
  // exactly once and the table grew by at least this row.
  expect(queryLocal(`SELECT COUNT(*) AS n FROM propuestas WHERE slug = '${slug}'`)).toEqual([{ n: 1 }]);
  expect(Number(queryLocal("SELECT COUNT(*) AS n FROM propuestas")[0]?.["n"])).toBeGreaterThanOrEqual(before + 1);
  const [row] = queryLocal(`SELECT grupo, idioma, personas, noches, activa, itinerario, conceptos, total FROM propuestas WHERE slug = '${slug}'`);
  expect(row).toMatchObject({ grupo, idioma: "es", personas: 4, noches: 2, activa: 1 });
  expect(JSON.parse(String(row!["itinerario"])).length).toBe(3);
  expect(JSON.parse(String(row!["conceptos"])).length).toBe(2);
  expect(JSON.parse(String(row!["total"]))).toEqual({ monto: 575000, moneda: "MXN" });

  // 2. Copiar → clipboard holds the absolute URL.
  const copiar = block.getByRole("button", { name: "Copiar" });
  await witness(copiar, "button", ["type", "button"]);
  await copiar.click();
  await expect(block.getByRole("button", { name: "Copiado" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(href);

  // 3. Open the copied URL. Its origin is NEXT_PUBLIC_SITE_URL (a placeholder until the domain
  //    exists, no deployment): the same path is opened on the local Worker.
  const pathOnly = new URL(copied).pathname;
  expect(pathOnly).toBe(`/es/p/${slug}`);
  const pub = await page.goto(pathOnly);
  expect(pub?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(grupo);
  await expect(page.locator(".day")).toHaveCount(3);
  for (const amount of ["$ 4,500 MXN", "$ 1,250 MXN"]) await expect(page.locator(".price").getByText(amount, { exact: true })).toBeVisible();
  await expect(page.locator(".price").last().getByText("$ 5,750 MXN", { exact: true })).toBeVisible();

  // 4. Confirmar propuesta → prefilled reservar.
  const confirm = page.getByRole("link", { name: "Confirmar propuesta" });
  await witness(confirm, "a", ["href", `/es/reservar?propuesta=${slug}`]);
  await confirm.click();
  await expect(page).toHaveURL(new RegExp(`/es/reservar\\?propuesta=${slug}$`));
  await expect(page.getByLabel("llegada")).toHaveValue("2027-09-10");
  await expect(page.getByLabel("salida")).toHaveValue("2027-09-12");
  await expect(page.locator("form output.disp")).toHaveText("4");
  await fill("nombre", nombre);
  await fill("correo", correo);
  const enviar = page.getByRole("button", { name: "Enviar solicitud" });
  await witness(enviar, "button", ["type", "submit"]);
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/solicitud") && r.request().method() === "POST", { timeout: 30_000 }),
    enviar.click(),
  ]);
  expect(response.status()).toBe(200);
  expect(response.request().postDataJSON()).toMatchObject({ origen: "propuesta", propuesta_slug: slug, idioma: "es" });
  const { id } = (await response.json()) as { id: string };

  // 5. gracias.
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  await expect(page.locator("main, body").first()).toContainText(nombre);
  await expect(page.locator("main, body").first()).toContainText("llegada 2027-09-10 · salida 2027-09-12");

  // D1 after submit.
  expect(
    queryLocal(`SELECT origen, propuesta_slug, idioma, huespedes, llegada, salida, estado, correo_error FROM solicitudes WHERE id = '${id}'`),
  ).toEqual([
    {
      origen: "propuesta",
      propuesta_slug: slug,
      idioma: "es",
      huespedes: 4,
      llegada: "2027-09-10",
      salida: "2027-09-12",
      estado: "nueva",
      correo_error: "mock_testing_authorized",
    },
  ]);
  // Worker-log witness only under the Phase 5 runner (INTEGRATION_WORKER_LOG); see journey (a).
  await (WORKER_LOG ? test.step : test.step.skip)("mail recorder witness (Worker log)", async () => {
    const mail = await recorderLines(id, 2);
    expect(mail.some((l) => /template=guest idioma=es to=@example\.com/.test(l)), mail.join("\n")).toBe(true);
    expect(mail.some((l) => /template=owner idioma=es/.test(l)), mail.join("\n")).toBe(true);
  });

  // 6. The panel lists the new solicitud (origen filter through the UI) and its detail has the slug.
  await page.goto("/panel");
  const fOrigen = page.locator("#f-origen");
  await witness(fOrigen, "select", ["name", "origen"]);
  await fOrigen.selectOption("propuesta");
  const filtrar = page.getByRole("button", { name: "Filtrar" });
  await witness(filtrar, "button", ["type", "submit"]);
  await filtrar.click();
  await expect(page).toHaveURL(/origen=propuesta/);
  // Design D-15 item 1: scoped to this journey's own row (other e2e files store origen=propuesta
  // inquiries in the same D1 concurrently, so "the first row" is not necessarily ours).
  const own = page
    .locator("[data-solicitudes] tbody tr")
    .filter({ has: page.locator("td[data-col=nombre]", { hasText: new RegExp(`^${nombre}$`) }) });
  await expect(own).toHaveCount(1);
  await expect(own.locator("td[data-col=origen]")).toHaveText("propuesta");
  const open = own.getByRole("link", { name: nombre });
  await witness(open, "a", ["href", new RegExp(`/panel/solicitudes/${id}`)]);
  await open.click();
  await expect(page.locator("[data-detalle]")).toContainText(slug);
});
