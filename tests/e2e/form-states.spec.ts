// @not-prod-safe — submits inquiries that the Worker stores in the LOCAL D1 of `npm run preview`.
// R05 / task 6.2: client constraints with inline errors (values kept), the sending state (button
// disabled, label unchanged, one POST), one generic .mono error on 403 with retry, the optional home
// guests field, and the honeypot path. Happy paths hit the real Worker + local D1; page.route is used
// to delay a real request (continue), to empty the Turnstile token of a real request so the Worker
// itself answers 403 (continue with postData), or to force the 429 / 5xx / network error paths.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page, type Response, type Route } from "@playwright/test";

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
const es = JSON.parse(readFileSync(path.join(ROOT, "src/i18n/es.json"), "utf8"));
const unique = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;

function countPosts(page: Page) {
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/solicitud") && r.method() === "POST") posts.push(r.postData() ?? "");
  });
  return posts;
}

async function fillReservar(page: Page, correo: string | null) {
  await page.getByLabel("nombre").fill("Ana Prueba");
  if (correo !== null) await page.getByLabel("correo").fill(correo);
  await page.getByLabel("llegada").fill("2027-03-10");
  await page.getByLabel("salida").fill("2027-03-14");
  await page.getByLabel("mensaje").fill("Viajamos en marzo.");
}

test.describe.configure({ mode: "serial" });
// Submissions wait for the real Cloudflare Turnstile token (external network, a few seconds under
// parallel load) and the real siteverify call: navigation is awaited through the POST response, never
// with a short fixed URL timeout (root cause of the double-submit flake, trace of flake-before-1).
test.setTimeout(60_000);
const solicitudPost = (page: Page) =>
  page.waitForResponse((r) => r.url().endsWith("/api/solicitud") && r.request().method() === "POST", { timeout: 30_000 });

/** Continue the browser's POST to the real Worker with an empty Turnstile token (coverage map: real backend 403). */
function rejectTurnstile(route: Route) {
  const body = route.request().postDataJSON() as Record<string, unknown>;
  return route.continue({ postData: JSON.stringify({ ...body, turnstileToken: "" }) });
}

/** The 403 came from the real Worker's Turnstile check: its body and the headers only src/lib/server/http.ts sets. */
async function expectRealTurnstile403(res: Response) {
  expect(res.status()).toBe(403);
  expect(await res.json()).toEqual({ error: "turnstile" });
  expect(res.headers()["x-robots-tag"]).toBe("noindex");
  expect(res.headers()["cache-control"]).toBe("no-store");
}

test("R05-7: no correo → inline error on correo, the other values kept, no POST", async ({ page }) => {
  const posts = countPosts(page);
  await page.goto("/es/reservar");
  await fillReservar(page, null);
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.locator("#r-cor-error")).toHaveText(es.form.errors.required);
  await expect(page.locator("#r-cor-error")).not.toHaveAttribute("role", "alert");
  await expect(page.getByLabel("correo")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("correo")).toBeFocused();
  await expect(page.locator("form [data-form-errors] [data-resumen]")).toHaveText(es.form.resumen.faltanUno);
  await expect(page.getByLabel("nombre")).toHaveValue("Ana Prueba");
  await expect(page.getByLabel("llegada")).toHaveValue("2027-03-10");
  await expect(page.getByLabel("salida")).toHaveValue("2027-03-14");
  await expect(page.getByLabel("mensaje")).toHaveValue("Viajamos en marzo.");
  expect(posts).toEqual([]);
  await expect(page).toHaveURL(/\/es\/reservar$/);
});

test("double submit: the button is disabled with its label unchanged and exactly one POST is sent", async ({ page }) => {
  const posts = countPosts(page);
  // Delay the real request so the pending state is observable; it then continues to the real Worker.
  await page.route("**/api/solicitud", async (route) => {
    await new Promise((r) => setTimeout(r, 1200));
    await route.continue();
  });
  await page.goto("/es/reservar");
  await fillReservar(page, unique("double"));
  const submit = page.getByRole("button", { name: "Enviar solicitud" });
  const response = solicitudPost(page);
  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(submit).toHaveText(es.form.enviar);
  await submit.click({ force: true });
  expect((await response).status()).toBe(200);
  await expect(page).toHaveURL(/\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/);
  expect(posts.length).toBe(1);
});

test("a forced 403 shows one generic .mono error above the submit row, keeps the values and allows a retry", async ({ page }) => {
  // The first POST reaches the real Worker with its Turnstile token emptied, so the 403 is the Worker's.
  await page.route("**/api/solicitud", rejectTurnstile, { times: 1 });
  await page.goto("/es/reservar");
  const correo = unique("forbidden");
  await fillReservar(page, correo);
  const submit = page.getByRole("button", { name: "Enviar solicitud" });
  const rejected = solicitudPost(page);
  await submit.click();
  await expectRealTurnstile403(await rejected);
  expect(queryLocal(`SELECT id FROM solicitudes WHERE correo = '${correo}'`)).toEqual([]);
  const error = page.locator("form [data-form-error]");
  await expect(error).toHaveText(es.form.errors.generic);
  await expect(error).toHaveClass(/\bmono\b/);
  // Change ajustes-formularios-fechas (design D-7): the warning sits in the form's single alert
  // `[data-form-errors]`, in the error colour; that block's grid row directly precedes the submit row.
  const alerta = page.locator("form [data-form-errors]");
  await expect(alerta).toHaveAttribute("role", "alert");
  await expect(page.locator("form [role=alert]")).toHaveCount(1);
  await expect(alerta.locator("[data-form-error]")).toHaveText(es.form.errors.generic);
  await expect(error).toHaveCSS("color", "rgb(154, 59, 38)");
  expect(
    await alerta.evaluate((el) => el.closest(".full")?.nextElementSibling?.querySelector('button[type="submit"]') !== null),
  ).toBe(true);
  await expect(page.getByLabel("correo")).toHaveValue(correo);
  await expect(page.getByLabel("nombre")).toHaveValue("Ana Prueba");
  await expect(submit).toBeEnabled();
  const retry = solicitudPost(page);
  await submit.click();
  expect((await retry).status()).toBe(200);
  await expect(page).toHaveURL(/\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/);
  expect(queryLocal(`SELECT id FROM solicitudes WHERE correo = '${correo}'`)).toHaveLength(1);
});

for (const [label, fail] of [
  // 429: the Worker has no rate limiter of its own; a 429 can only come from Cloudflare in front of it,
  // so it is forced here (an error path, never a happy path).
  ["a forced 429", (route: Route) => route.fulfill({ status: 429, json: { error: "rate_limited" } })],
  ["a forced 500", (route: Route) => route.fulfill({ status: 500, json: { error: "storage" } })],
  ["a forced 503", (route: Route) => route.fulfill({ status: 503, json: { error: "unavailable" } })],
  ["a network failure", (route: Route) => route.abort("failed")],
] as const) {
  test(`${label} shows the generic error and keeps every value`, async ({ page }) => {
    await page.route("**/api/solicitud", fail);
    await page.goto("/es/reservar");
    const correo = unique("error");
    await fillReservar(page, correo);
    const submit = page.getByRole("button", { name: "Enviar solicitud" });
    await submit.click();
    await expect(page.locator("form [data-form-error]")).toHaveText(es.form.errors.generic, { timeout: 30_000 });
    await expect(page.locator("form [data-form-errors] [data-form-error]")).toHaveCSS("color", "rgb(154, 59, 38)");
    await expect(page.getByLabel("nombre")).toHaveValue("Ana Prueba");
    await expect(page.getByLabel("correo")).toHaveValue(correo);
    await expect(page.getByLabel("llegada")).toHaveValue("2027-03-10");
    await expect(page.getByLabel("salida")).toHaveValue("2027-03-14");
    await expect(page.getByLabel("mensaje")).toHaveValue("Viajamos en marzo.");
    await expect(submit).toBeEnabled();
    await expect(page).toHaveURL(/\/es\/reservar$/);
  });
}

test("paquete end to end: a tierra package pick is stored as its stable key", async ({ page }) => {
  await page.goto("/es/experiencias/tierra");
  await page.locator(".card", { hasText: "Volcán de las Tres Vírgenes" }).getByRole("button", { name: "Solicitar información" }).click();
  const form = page.locator("#solicitar form");
  await form.getByLabel("llegada").fill("2027-09-01");
  await form.getByLabel("salida").fill("2027-09-05");
  await form.getByLabel("nombre").fill("Ana Prueba");
  await form.getByLabel("correo").fill(unique("paquete"));
  const response = solicitudPost(page);
  await form.getByRole("button", { name: "Solicitar información" }).click();
  expect((await response).status()).toBe(200);
  const { id } = (await (await response).json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  expect(queryLocal(`SELECT paquete, origen, huespedes FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { paquete: "volcan-tres-virgenes", origen: "experiencias-tierra", huespedes: 2 },
  ]);
});

test("home huéspedes: 30 → inline error and no POST; empty → stored as NULL", async ({ page }) => {
  const posts = countPosts(page);
  await page.goto("/es/");
  const form = page.locator("#reservar form");
  await form.getByLabel("nombre").fill("Ana Prueba");
  const correo = unique("home");
  await form.getByLabel("correo").fill(correo);
  await form.getByLabel("llegada").fill("2027-03-10");
  await form.getByLabel("salida").fill("2027-03-14");
  await form.getByLabel("huéspedes").fill("30");
  await form.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.locator("#h-hue-error")).toHaveText(es.form.errors.out_of_range);
  expect(posts).toEqual([]);

  await form.getByLabel("huéspedes").fill("");
  const [response] = await Promise.all([solicitudPost(page), form.getByRole("button", { name: "Enviar solicitud" }).click()]);
  expect(response.status()).toBe(200);
  const { id } = (await response.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  expect(queryLocal(`SELECT huespedes, origen, idioma FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { huespedes: null, origen: "inicio", idioma: "es" },
  ]);
});

test("a filled honeypot still lands on gracias with placeholders and stores nothing", async ({ page }) => {
  await page.goto("/es/reservar");
  await fillReservar(page, unique("honeypot"));
  // A bot fills every field, including the hidden one.
  await page.locator('input[name="sitio_web"]').evaluate((el: HTMLInputElement) => {
    el.value = "https://spam.example";
  });
  const [response] = await Promise.all([solicitudPost(page), page.getByRole("button", { name: "Enviar solicitud" }).click()]);
  expect(response.status()).toBe(200);
  const { id } = (await response.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  await expect(page.getByText("[Nombre]", { exact: true })).toBeVisible();
  await expect(page.locator('[data-q="llegada"]')).toHaveText("[dd/mm]");
  await expect(page.locator('[data-q="huespedes"]')).toHaveText("[n]");
  expect(queryLocal(`SELECT COUNT(*) AS n FROM solicitudes WHERE id = '${id}'`)).toEqual([{ n: 0 }]);
});

// Interaction gate round 2: the honeypot on every other form instance (the test above is reservar's).
for (const [path, formSel, button] of [
  ["/es/", "#reservar form", "Enviar solicitud"],
  ["/es/experiencias/agua", "#solicitar form", "Solicitar información"],
  ["/es/experiencias/tierra", "#solicitar form", "Solicitar información"],
  ["/es/reservar?propuesta=paritypropuestafixture01", "form.fgrid", "Enviar solicitud"],
] as const) {
  test(`a filled honeypot on ${path} lands on gracias with placeholders and stores nothing`, async ({ page }) => {
    await page.goto(path);
    const form = page.locator(formSel);
    const correo = unique("honeypot-form");
    await form.getByLabel("nombre").fill("Ana Prueba");
    await form.getByLabel("correo").fill(correo);
    await form.getByLabel("llegada").fill("2027-03-10");
    await form.getByLabel("salida").fill("2027-03-14");
    // A bot fills every field, including this form's hidden one (not reachable by a person).
    await form.locator('input[name="sitio_web"]').evaluate((el: HTMLInputElement) => {
      el.value = "https://spam.example";
    });
    const [response] = await Promise.all([solicitudPost(page), form.getByRole("button", { name: button }).click()]);
    expect(response.status()).toBe(200);
    const body = response.request().postDataJSON() as Record<string, unknown>;
    expect(body["sitio_web"]).toBe("https://spam.example");
    if (path.includes("propuesta=")) expect([body["origen"], body["propuesta_slug"]]).toEqual(["propuesta", "paritypropuestafixture01"]);
    const { id } = (await response.json()) as { id: string };
    await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
    await expect(page.getByText("[Nombre]", { exact: true })).toBeVisible();
    expect(queryLocal(`SELECT COUNT(*) AS n FROM solicitudes WHERE id = '${id}' OR correo = '${correo}'`)).toEqual([{ n: 0 }]);
  });
}

// SR-IX-03: teléfono and mensaje typed through the UI are stored; the whole agua form submits.
test("reservar: teléfono and mensaje typed by the guest are stored and teléfono is on the postcard", async ({ page }) => {
  await page.goto("/es/reservar");
  await fillReservar(page, unique("tel-r"));
  await page.getByLabel("teléfono").fill("+52 612 111 2233");
  await page.getByLabel("mensaje").fill("Llegamos tarde el primer día.");
  const [response] = await Promise.all([solicitudPost(page), page.getByRole("button", { name: "Enviar solicitud" }).click()]);
  expect(response.status()).toBe(200);
  const { id } = (await response.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  await expect(page.locator('[data-q="telefono"]')).toHaveText("+52 612 111 2233");
  expect(queryLocal(`SELECT telefono, mensaje, origen FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { telefono: "+52 612 111 2233", mensaje: "Llegamos tarde el primer día.", origen: "reservar" },
  ]);
});

test("home: teléfono and mensaje typed by the guest are stored", async ({ page }) => {
  await page.goto("/es/");
  const form = page.locator("#reservar form");
  await form.getByLabel("nombre").fill("Ana Prueba");
  await form.getByLabel("correo").fill(unique("tel-h"));
  await form.getByLabel("teléfono").fill("+52 612 444 5566");
  await form.getByLabel("llegada").fill("2027-04-10");
  await form.getByLabel("salida").fill("2027-04-12");
  await form.getByLabel("mensaje").fill("Somos dos.");
  const [response] = await Promise.all([solicitudPost(page), form.getByRole("button", { name: "Enviar solicitud" }).click()]);
  expect(response.status()).toBe(200);
  const { id } = (await response.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  expect(queryLocal(`SELECT telefono, mensaje, origen FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { telefono: "+52 612 444 5566", mensaje: "Somos dos.", origen: "inicio" },
  ]);
});

test("agua: the whole form submits through Solicitar información with its paquete and mensaje", async ({ page }) => {
  await page.goto("/es/experiencias/agua");
  const form = page.locator("#solicitar form");
  await form.getByLabel("paquete").selectOption("mar-abierto");
  await form.getByLabel("llegada").fill("2027-10-01");
  await form.getByLabel("salida").fill("2027-10-04");
  await form.getByLabel("nombre").fill("Ana Agua");
  await form.getByLabel("correo").fill(unique("agua"));
  await form.getByLabel("mensaje").fill("Tenemos certificación Open Water.");
  const [response] = await Promise.all([solicitudPost(page), form.getByRole("button", { name: "Solicitar información" }).click()]);
  expect(response.status()).toBe(200);
  const { id } = (await response.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  expect(queryLocal(`SELECT origen, paquete, llegada, salida, nombre, mensaje FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { origen: "experiencias-agua", paquete: "mar-abierto", llegada: "2027-10-01", salida: "2027-10-04", nombre: "Ana Agua", mensaje: "Tenemos certificación Open Water." },
  ]);
});

test("tierra: mensaje typed by the guest is stored", async ({ page }) => {
  await page.goto("/es/experiencias/tierra");
  const form = page.locator("#solicitar form");
  await form.getByLabel("llegada").fill("2027-11-01");
  await form.getByLabel("salida").fill("2027-11-03");
  await form.getByLabel("nombre").fill("Ana Tierra");
  await form.getByLabel("correo").fill(unique("tierra"));
  await form.getByLabel("mensaje").fill("Nos interesan las pinturas.");
  const [response] = await Promise.all([solicitudPost(page), form.getByRole("button", { name: "Solicitar información" }).click()]);
  expect(response.status()).toBe(200);
  const { id } = (await response.json()) as { id: string };
  expect(queryLocal(`SELECT origen, mensaje FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { origen: "experiencias-tierra", mensaje: "Nos interesan las pinturas." },
  ]);
});

// Interaction gate round 2: the tierra paquete select operated directly (not through a card).
test("tierra: the paquete chosen in the select itself is stored", async ({ page }) => {
  await page.goto("/es/experiencias/tierra");
  const form = page.locator("#solicitar form");
  await form.getByLabel("paquete").selectOption("sierra-de-la-laguna");
  await form.getByLabel("llegada").fill("2027-11-05");
  await form.getByLabel("salida").fill("2027-11-08");
  await form.getByLabel("nombre").fill("Ana Tierra");
  await form.getByLabel("correo").fill(unique("tierra-paquete"));
  const [response] = await Promise.all([solicitudPost(page), form.getByRole("button", { name: "Solicitar información" }).click()]);
  expect(response.status()).toBe(200);
  expect((response.request().postDataJSON() as Record<string, unknown>)["paquete"]).toBe("sierra-de-la-laguna");
  const { id } = (await response.json()) as { id: string };
  await expect(page).toHaveURL(new RegExp(`/es/gracias\\?id=${id}$`));
  expect(queryLocal(`SELECT paquete, origen FROM solicitudes WHERE id = '${id}'`)).toEqual([
    { paquete: "sierra-de-la-laguna", origen: "experiencias-tierra" },
  ]);
});

test("client after_llegada: salida on the llegada date → inline error on salida, no POST", async ({ page }) => {
  const posts = countPosts(page);
  await page.goto("/es/reservar");
  await fillReservar(page, unique("after"));
  await page.getByLabel("salida").fill("2027-03-10");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.locator("#r-sal-error")).toHaveText(es.form.errors.after_llegada);
  await expect(page.getByLabel("salida")).toBeFocused();
  expect(posts).toEqual([]);
});

// Interaction gate round 1: the sending state and the generic error on every other form (not only
// reservar): the first POST is held, then sent to the real Worker with an empty Turnstile token (real
// 403); the retry reaches the real Worker + D1 untouched.
for (const [path, formSel, button] of [
  ["/es/", "#reservar form", "Enviar solicitud"],
  ["/es/experiencias/agua", "#solicitar form", "Solicitar información"],
  ["/es/experiencias/tierra", "#solicitar form", "Solicitar información"],
  ["/es/reservar?propuesta=paritypropuestafixture01", "form.fgrid", "Enviar solicitud"],
] as const) {
  test(`sending state, generic 403 error and retry on ${path}`, async ({ page }) => {
    const posts = countPosts(page);
    let first = true;
    await page.route("**/api/solicitud", async (route) => {
      if (!first) return route.continue();
      first = false;
      await new Promise((r) => setTimeout(r, 1200));
      await rejectTurnstile(route);
    });
    await page.goto(path);
    const form = page.locator(formSel);
    const correo = unique("states");
    await form.getByLabel("nombre").fill("Ana Prueba");
    await form.getByLabel("correo").fill(correo);
    await form.getByLabel("llegada").fill("2027-03-10");
    await form.getByLabel("salida").fill("2027-03-14");
    const submit = form.getByRole("button", { name: button });
    const rejected = solicitudPost(page);
    await submit.click();
    await expect(submit).toBeDisabled();
    await expect(submit).toHaveText(button);
    await submit.click({ force: true });
    await expectRealTurnstile403(await rejected);
    const error = form.locator("[data-form-errors][role=alert] [data-form-error]");
    await expect(error).toHaveText(es.form.errors.generic, { timeout: 30_000 });
    await expect(error).toHaveClass(/\bmono\b/);
    expect(posts.length).toBe(1);
    await expect(form.getByLabel("nombre")).toHaveValue("Ana Prueba");
    await expect(form.getByLabel("correo")).toHaveValue(correo);
    await expect(submit).toBeEnabled();
    const retry = solicitudPost(page);
    await submit.click();
    const res = await retry;
    expect(res.status()).toBe(200);
    if (path.includes("propuesta=")) {
      const body = res.request().postDataJSON() as Record<string, unknown>;
      expect([body["origen"], body["propuesta_slug"]]).toEqual(["propuesta", "paritypropuestafixture01"]);
    }
    await expect(page).toHaveURL(/\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/);
    expect(posts.length).toBe(2);
  });
}

// Server 400 → inline error on the field (InquiryForm fields mapping): a mensaje over the server's
// 2,000-character limit (the textarea has no maxlength, as in the static markup) is a real 400.
// element_ids: home__form-inicio__…, reservar__form-reservar__error-en-linea-campo__1,
// exp-agua__…, exp-tierra__form-solicitar__error-en-linea-campo__1 (propuesta confirm: propuesta-confirm.spec).
for (const [path, formSel, button, msgId] of [
  ["/es/", "#reservar form", "Enviar solicitud", "h-msg"],
  ["/es/reservar", "form.fgrid", "Enviar solicitud", "r-msg"],
  ["/es/experiencias/agua", "#solicitar form", "Solicitar información", "x-msg"],
  ["/es/experiencias/tierra", "#solicitar form", "Solicitar información", "x-msg"],
] as const) {
  test(`server 400 on ${path}: an over-long mensaje shows the inline error under mensaje, no generic error`, async ({ page }) => {
    await page.goto(path);
    const form = page.locator(formSel);
    await form.getByLabel("nombre").fill("Ana Prueba");
    await form.getByLabel("correo").fill(unique("400"));
    await form.getByLabel("llegada").fill("2027-03-10");
    await form.getByLabel("salida").fill("2027-03-14");
    await form.getByLabel("mensaje").fill("x".repeat(2001));
    const [response] = await Promise.all([solicitudPost(page), form.getByRole("button", { name: button }).click()]);
    expect(response.status()).toBe(400);
    expect(((await response.json()) as { fields?: Record<string, string> }).fields).toEqual({ mensaje: "too_long" });
    await expect(page.locator(`#${msgId}-error`)).toHaveText(es.form.errors.too_long);
    await expect(page.locator(`#${msgId}`)).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(`#${msgId}`)).toHaveAttribute("data-area-texto", "");
    await expect(page.locator(`#${msgId}`)).toBeFocused();
    await expect(page.locator("[data-form-error]")).toHaveCount(0);
    await expect(form.locator("[data-form-errors] a[data-error-link]")).toHaveText([es.form.mensaje]);
    await expect(page).toHaveURL(new RegExp(`${path.replace(/\/$/, "")}/?$`));
  });
}

test.describe("without JavaScript (RD-50)", () => {
  test.use({ javaScriptEnabled: false });

  test("each form shows the noscript notice in the mono note style", async ({ page }) => {
    for (const path of ["/es/reservar", "/es/", "/es/experiencias/agua"]) {
      await page.goto(path);
      const notice = page.locator("form.fgrid").getByText(es.form.noscript, { exact: true });
      await expect(notice, path).toBeVisible();
      await expect(notice).toHaveClass(/\bmono\b/);
    }
  });
});
