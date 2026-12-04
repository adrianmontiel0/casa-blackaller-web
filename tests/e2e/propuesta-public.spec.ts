// @not-prod-safe — creates proposals in the LOCAL D1 through the guarded panel route (dev bypass).
// R07-3 / R07-4 / task 8.4: the public proposal page renders from D1 in the stored idioma, chrome in
// the route language; unknown → 404; expired or inactive → friendly message without any amount;
// noindex and never in the sitemap. Read-only on the public side.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WRANGLER = path.join(ROOT, "node_modules/.bin/wrangler");
/** Read-only SELECT on the local D1, issued after the HTTP responses (pattern of api-solicitud.spec). */
function queryLocal(sql: string): Record<string, unknown>[] {
  const out = execFileSync(WRANGLER, ["d1", "execute", "DB", "--local", "--json", "--command", sql], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, CI: "1" },
  });
  return (JSON.parse(out) as { results: Record<string, unknown>[] }[])[0]?.results ?? [];
}
import { todayInMazatlan } from "../../src/lib/validation/propuesta.ts";

/** A date offset from TODAY IN LA PAZ (America/Mazatlan), the zone isPropuestaPublic compares in. */
const iso = (offsetDays: number) => {
  const today = new Date(`${todayInMazatlan(new Date())}T12:00:00Z`);
  return new Date(today.getTime() + offsetDays * 86_400_000).toISOString().slice(0, 10);
};

/** Test data setup only (not the flow under test): the real guarded create route, dev bypass. */
async function createPropuesta(request: APIRequestContext, baseURL: string, over: Record<string, unknown> = {}) {
  const res = await request.post("/panel/propuestas/crear", {
    headers: { Origin: baseURL },
    data: {
      grupo: "Grupo Prueba",
      idioma: "es",
      llegada: "2027-05-01",
      salida: "2027-05-04",
      personas: 6,
      vigente_hasta: iso(30),
      incluye: "Hospedaje y desayunos.",
      no_incluye: "Vuelos.",
      itinerario: [
        { titulo: "Llegada", texto: "Tarde libre en la terraza." },
        { titulo: "Fosa", texto: "Práctica en la fosa." },
        { titulo: "Mar abierto", texto: "Dos inmersiones." },
        { titulo: "Salida", texto: "Desayuno sin prisa." },
      ],
      conceptos: [
        { concepto: "Hospedaje", monto: 1000, moneda: "MXN" },
        { concepto: "Buceo", monto: 2000, moneda: "MXN" },
        { concepto: "Desayunos", monto: 3000, moneda: "MXN" },
        { concepto: "Traslados", monto: 4000, moneda: "MXN" },
      ],
      ...over,
    },
  });
  expect(res.status()).toBe(200);
  return (await res.json()) as { id: number; slug: string; url: string };
}

test("an active proposal renders its itinerary, conceptos and total; noindex (R07-1 public half, R07-4)", async ({ page, request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!);
  const response = await page.goto(`/es/p/${slug}`);
  expect(response?.status()).toBe(200);
  expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByText("propuesta privada · enlace no listado")).toBeVisible();
  // Change propuesta-documento-anticipo (item 7): "propuesta para" above the grupo h1.
  await expect(page.locator("[data-doc-seccion=encabezado]").getByText("propuesta para", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Grupo Prueba");
  for (const titulo of ["Llegada", "Fosa", "Mar abierto", "Salida"]) {
    await expect(page.locator(".day").filter({ hasText: titulo })).toHaveCount(1);
  }
  await expect(page.locator(".day")).toHaveCount(4);
  for (const amount of ["$ 1,000 MXN", "$ 2,000 MXN", "$ 3,000 MXN", "$ 4,000 MXN"]) {
    await expect(page.locator(".price").getByText(amount, { exact: true })).toBeVisible();
  }
  await expect(page.locator("[data-doc-total]").getByText("$ 10,000 MXN", { exact: true })).toBeVisible();
  await expect(page.locator("[data-meta=personas]")).toHaveText("6");
  await expect(page.locator("[data-meta=noches]")).toHaveText("3");
});

test("RD-54: a 3-day land proposal is titled by its grupo and day count, with no diving template text", async ({ page, request, baseURL }) => {
  const grupo = `Familia Tierra ${Date.now().toString(36)}`;
  const { slug } = await createPropuesta(request, baseURL!, {
    grupo,
    llegada: "2027-06-10",
    salida: "2027-06-12",
    itinerario: [
      { titulo: "Llegada", texto: "Cena en la terraza." },
      { titulo: "Sierra", texto: "Caminata por la mañana." },
      { titulo: "Salida", texto: "Desayuno sin prisa." },
    ],
    conceptos: [
      { concepto: "Hospedaje", monto: 1000, moneda: "MXN" },
      { concepto: "Caminata guiada", monto: 500, moneda: "MXN" },
    ],
  });
  await page.goto(`/es/p/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(grupo);
  await expect(page.getByRole("heading", { level: 2, name: "3 días." })).toBeVisible();
  await expect(page.locator(".day")).toHaveCount(3);
  const body = await page.locator("main, body").first().innerText();
  expect(body).not.toMatch(/buceo/i);
  expect(body).not.toContain("Cuatro días, a buen ritmo.");
  // The proposal's idioma, not the route language, picks the pattern.
  await page.goto(`/en/p/${slug}`);
  await expect(page.getByRole("heading", { level: 2, name: "3 días." })).toBeVisible();
});

test("RD-54: an English proposal uses the English day-count pattern", async ({ page, request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!, { idioma: "en" });
  await page.goto(`/es/p/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Grupo Prueba");
  await expect(page.getByRole("heading", { level: 2, name: "4 days." })).toBeVisible();
});

test("OBS-1: line breaks typed in incluye, no incluye and a day's texto are kept (pre-line)", async ({ page, request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!, {
    incluye: "Hospedaje frente al mar\nDesayuno diario\nTraslado al aeropuerto",
    no_incluye: "Vuelos internacionales\nPropinas",
    itinerario: [
      { titulo: "Llegada", texto: "Check-in\nCena en la terraza" },
      { titulo: "Salida", texto: "Desayuno sin prisa." },
    ],
  });
  await page.goto(`/es/p/${slug}`);
  for (const [text, lines] of [
    ["Hospedaje frente al mar", ["Hospedaje frente al mar", "Desayuno diario", "Traslado al aeropuerto"]],
    ["Vuelos internacionales", ["Vuelos internacionales", "Propinas"]],
    ["Check-in", ["Check-in", "Cena en la terraza"]],
  ] as const) {
    // Case-sensitive, anchored on the first line (string hasText is case-insensitive: "frente al mar"
    // also matched the footer's "Frente al Mar de Cortés").
    const el = page.locator("p.small", { hasText: new RegExp(`^${text}`) });
    await expect(el).toHaveCount(1);
    await expect(el).toHaveCSS("white-space", "pre-line");
    expect((await el.innerText()).split("\n").map((l) => l.trim())).toEqual([...lines]);
  }
});

// Group-8 SR (fechas per idioma) + SR-ED-02 (amount grouping per idioma). Literals, so both fail if
// the dates or formatoMonto ignore the proposal's idioma; es and en keep "$ 10,000 MXN". Change
// propuesta-documento-anticipo: the one `fechas` value became llegada / salida as long dates.
for (const [idioma, llegada, total] of [
  ["es", "1 de mayo de 2027", "$ 10,000 MXN"],
  ["en", "May 1, 2027", "$ 10,000 MXN"],
  ["fr", "1 mai 2027", "$ 10\u202f000 MXN"],
  ["de", "1. Mai 2027", "$ 10.000 MXN"],
] as const) {
  test(`a ${idioma} proposal formats its fechas and amounts in ${idioma}`, async ({ page, request, baseURL }) => {
    const { slug } = await createPropuesta(request, baseURL!, { idioma });
    await page.goto(`/es/p/${slug}`);
    await expect(page.locator("[data-meta=llegada]")).toHaveText(llegada);
    await expect(page.locator("[data-doc-total]").getByText(total, { exact: true })).toBeVisible();
  });
}

test("SR-IX-01: the minimal proposal header logo goes home in the route language", async ({ page, request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!);
  await page.goto(`/en/p/${slug}`);
  await page.locator("header").getByRole("link", { name: "Casa Blackaller — home" }).click();
  await expect(page).toHaveURL(/\/en\/?$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("an unknown slug is a 404 (R07-3)", async ({ page }) => {
  expect((await page.goto("/es/p/doesnotexist000000000000"))?.status()).toBe(404);
});

for (const [label, over] of [
  ["expired", { vigente_hasta: iso(-1) }],
  ["inactive", {}],
] as const) {
  test(`an ${label} proposal shows the friendly message and no amount anywhere in the HTML (R07-3)`, async ({ page, request, baseURL }) => {
    const created = await createPropuesta(request, baseURL!, {
      ...over,
      conceptos: [
        { concepto: "Hospedaje", monto: 1000, moneda: "MXN" },
        { concepto: "Buceo", monto: 2000, moneda: "MXN" },
      ],
    });
    if (label === "inactive") {
      const res = await request.post(`/panel/propuestas/${created.id}/activa`, { headers: { Origin: baseURL! }, data: { activa: false } });
      expect(res.status()).toBe(200);
    }
    const response = await page.goto(`/es/p/${created.slug}`);
    expect(response?.status()).toBe(200);
    const raw = await response!.text();
    // Framework artefacts that are not amounts: the next/font @font-face CSS (inlined in <style> and
    // again in the RSC payload; its unicode-range lists hold U+2000-206F) and RSC row references
    // ("$2"). Everything else in the raw HTML is checked.
    const html = raw
      .replace(/<style[^>]*>[\s\S]*?<\/style>/g, "")
      .replace(/unicode-range:[^;}]*/g, "")
      .replace(/\\?"\$\d+/g, "");
    for (const forbidden of ["1,000", "2,000", "1000", "2000", "MXN", "USD"]) expect(html, forbidden).not.toContain(forbidden);
    expect(html).not.toMatch(/\$\s?\d/);
    await expect(page.locator("[data-propuesta-no-disponible]")).toBeVisible();
    await expect(page.locator("[data-propuesta-no-disponible]").getByText("[correo de reservaciones]")).toBeVisible();
    // SR-IX-02 / group-8 minor: the link is clicked and lands on the plain reservar form (no prefill).
    await page.getByRole("link", { name: "Ir a reservar" }).click();
    await expect(page).toHaveURL(/\/es\/reservar$/);
    await expect(page.getByLabel("llegada")).toHaveValue("");
    await expect(page.locator("form output.disp")).toHaveText("2");
  });
}

test("the footer language changes the chrome only; the proposal stays in its idioma (R07-4)", async ({ page, request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!);
  await page.goto(`/es/p/${slug}`);
  await page.locator("footer").getByRole("button", { name: "english" }).click();
  await expect(page).toHaveURL(new RegExp(`/en/p/${slug}$`));
  await expect(page.locator("footer").getByText("privacy notice")).toBeVisible();
  await expect(page.getByText("private proposal · unlisted link")).toBeVisible();
  await expect(page.locator(".day").filter({ hasText: "Tarde libre en la terraza." })).toHaveCount(1);
  await expect(page.locator("[data-propuesta-doc]").getByText("propuesta para", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Grupo Prueba");
  // The stored conceptos stay in the proposal's idioma too (not the route's template text).
  await expect(page.locator(".price").getByText("Traslados", { exact: true })).toBeVisible();
});

test("the sitemap never lists a proposal (R07-4)", async ({ request, baseURL }) => {
  const { slug } = await createPropuesta(request, baseURL!);
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).not.toContain(slug);
  expect(xml).not.toContain("/p/");
  expect(queryLocal(`SELECT COUNT(*) AS n FROM propuestas WHERE slug = '${slug}'`)).toEqual([{ n: 1 }]);
});
