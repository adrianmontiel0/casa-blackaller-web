// @not-prod-safe — creates its own 2032-09 proposals in the LOCAL :8787 D1 through the guarded panel
// route (dev bypass), seeds one row by SQL and deletes only its own rows. The public page is read only.
// Change propuesta-documento-anticipo (task 4.3; design D-7, D-8, D-12): every scenario of the
// propuesta-documento spec, the public scenarios of propuesta-contenido-opcional and of
// propuesta-anticipo, and axe (WCAG 2.1 A/AA) on the document. Real Worker, real D1 (P-07).
import { inflateSync } from "node:zlib";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { queryLocal } from "./integration/support";

test.describe.configure({ mode: "serial" });

const GRUPOS = ["Familia Documento", "E2E Documento"];
const limpiar = () =>
  queryLocal(
    `DELETE FROM propuestas WHERE fechas LIKE '%"2032-09-%' AND (${GRUPOS.map((g) => `grupo LIKE '${g}%'`).join(" OR ")});` +
      // The NULL-fechas row of the placeholders test (it has no window, so it is found by its grupo).
      "DELETE FROM propuestas WHERE fechas IS NULL AND grupo = 'E2E Documento sin datos';",
  );

/** The complete proposal of the spec scenario "Order and values". */
const COMPLETA = {
  grupo: "Familia Documento",
  idioma: "es",
  llegada: "2032-09-04",
  salida: "2032-09-07",
  personas: 6,
  vigente_hasta: "2032-08-31",
  itinerario: [
    { titulo: "Llegada", texto: "Check-in desde las 15:00.\nCena en la terraza." },
    { titulo: "Salida", texto: "Desayuno sin prisa." },
  ],
  conceptos: [
    { concepto: "Hospedaje · 3 noches", monto: 6000, moneda: "MXN" },
    { concepto: "Traslados", monto: 4000, moneda: "MXN" },
  ],
  incluye: "Hospedaje",
  no_incluye: "Vuelos",
  anticipo_pct: 50,
};

/** Test data setup only (not the flow under test): the real guarded create route, dev bypass. */
async function crear(request: APIRequestContext, baseURL: string, over: Record<string, unknown> = {}) {
  const res = await request.post("/panel/propuestas/crear", { headers: { Origin: baseURL }, data: { ...COMPLETA, ...over } });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()) as { id: number; slug: string };
}

const secciones = (page: Page) =>
  page.locator("[data-propuesta-doc] [data-doc-seccion]").evaluateAll((els) => els.map((e) => e.getAttribute("data-doc-seccion")));

/**
 * The text of a Chromium (Skia) PDF: inflates every FlateDecode stream, reads each font's ToUnicode
 * CMap, and decodes the hex glyph strings of the Tj / TJ operators page by page with the font set
 * by Tf. Enough for the PDFs page.pdf() writes; no dependency.
 */
function pdfText(buf: Buffer): string {
  const bin = buf.toString("latin1");
  const objs = new Map<string, { dict: string; stream: string }>();
  for (const m of bin.matchAll(/(\d+) 0 obj\s*([\s\S]*?)endobj/g)) {
    const body = m[2]!;
    const si = body.indexOf("stream");
    if (si < 0) {
      objs.set(m[1]!, { dict: body, stream: "" });
      continue;
    }
    let start = si + 6;
    if (body[start] === "\r") start++;
    if (body[start] === "\n") start++;
    const raw = Buffer.from(body.slice(start, body.lastIndexOf("endstream")), "latin1");
    const dict = body.slice(0, si);
    let stream = "";
    try {
      stream = (/FlateDecode/.test(dict) ? inflateSync(raw) : raw).toString("latin1");
    } catch {
      stream = "";
    }
    objs.set(m[1]!, { dict, stream });
  }
  const cmap = (id: string) => {
    const s = objs.get(id)?.stream ?? "";
    const map = new Map<number, string>();
    for (const b of s.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
      for (const p of b[1]!.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g))
        map.set(parseInt(p[1]!, 16), Buffer.from(p[2]!, "hex").swap16().toString("utf16le"));
    for (const b of s.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
      for (const p of b[1]!.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
        const lo = parseInt(p[1]!, 16);
        const dst = parseInt(p[3]!, 16);
        for (let g = lo; g <= parseInt(p[2]!, 16); g++) map.set(g, String.fromCodePoint(dst + g - lo));
      }
    for (const b of s.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
      for (const p of b[1]!.matchAll(/<([0-9a-fA-F]+)>\s*<[0-9a-fA-F]+>\s*\[([^\]]*)\]/g))
        [...p[2]!.matchAll(/<([0-9a-fA-F]+)>/g)].forEach((d, k) =>
          map.set(parseInt(p[1]!, 16) + k, Buffer.from(d[1]!, "hex").swap16().toString("utf16le")),
        );
    return map;
  };
  let out = "";
  for (const { dict } of objs.values()) {
    if (!/\/Type \/Page\b/.test(dict)) continue;
    const fonts = new Map<string, Map<number, string>>();
    for (const f of (dict.match(/\/Font <<([\s\S]*?)>>/)?.[1] ?? "").matchAll(/\/(\w+) (\d+) 0 R/g)) {
      const tu = objs.get(f[2]!)?.dict.match(/\/ToUnicode (\d+) 0 R/)?.[1];
      fonts.set(f[1]!, tu ? cmap(tu) : new Map());
    }
    const contents = dict.match(/\/Contents (?:\[([^\]]*)\]|(\d+) 0 R)/);
    const ids = contents?.[1] ? [...contents[1].matchAll(/(\d+) 0 R/g)].map((x) => x[1]!) : contents?.[2] ? [contents[2]] : [];
    for (const id of ids) {
      let font = new Map<number, string>();
      for (const t of (objs.get(id)?.stream ?? "").matchAll(/\/(\w+) [\d.]+ Tf|<([0-9a-fA-F]*)> ?Tj|\[([^\]]*)\] ?TJ|(ET)/g)) {
        if (t[1]) font = fonts.get(t[1]) ?? new Map();
        const hexes = t[2] !== undefined ? [t[2]] : t[3] !== undefined ? [...t[3].matchAll(/<([0-9a-fA-F]*)>/g)].map((x) => x[1]!) : [];
        for (const h of hexes) for (let i = 0; i < h.length; i += 4) out += font.get(parseInt(h.slice(i, i + 4), 16)) ?? "";
        if (t[4]) out += "\n";
      }
    }
  }
  return out;
}

let completa = { id: 0, slug: "" };

test.beforeAll(async ({ request, baseURL }) => {
  limpiar();
  completa = await crear(request, baseURL!);
});
test.afterAll(() => limpiar());

test("no hero photo: one ivory document with only the logo, no shadow or gradient, Confirmar kept", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/es/p/${completa.slug}`);
  await expect(page.locator('img[src*="agua-buzo"]')).toHaveCount(0);
  await expect(page.locator("figure")).toHaveCount(0);
  const srcs = await page.locator("[data-propuesta-doc] img").evaluateAll((els) => els.map((e) => e.getAttribute("src")));
  expect(srcs.length).toBeGreaterThan(0);
  for (const src of srcs) expect(src).toMatch(/logo-horizontal\.png$/);
  const fondo = await page.locator("[data-propuesta-doc]").evaluate((a) => getComputedStyle(a.closest(".sec")!).backgroundColor);
  expect(fondo).toBe("rgb(246, 241, 235)");
  const decor = await page.locator("[data-propuesta-doc]").evaluate((a) =>
    [a, ...a.querySelectorAll("*")].flatMap((e) => {
      const s = getComputedStyle(e);
      return s.boxShadow !== "none" || s.backgroundImage !== "none" || (s.backdropFilter ?? "none") !== "none" ? [e.outerHTML.slice(0, 80)] : [];
    }),
  );
  expect(decor).toEqual([]);
  // Josefin Sans for the h1, Courier Prime for the labels; 1 px charcoal-alpha lines.
  expect(await page.locator("[data-propuesta-doc] h1").evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/Josefin Sans/);
  expect(await page.locator("[data-doc-seccion=datos] .mono").first().evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/Courier Prime/);
  await expect(page.locator("[data-doc-seccion=conceptos] .price").first()).toHaveCSS("border-top", "1px solid rgba(42, 40, 41, 0.2)");
  await expect(page.getByRole("link", { name: "Confirmar propuesta" })).toHaveAttribute("href", `/es/reservar?propuesta=${completa.slug}`);
  await expect(page.locator("header.hdr")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
});

test("the sections come in the fixed order with the stored values", async ({ page }) => {
  await page.goto(`/es/p/${completa.slug}`);
  expect(await secciones(page)).toEqual(["encabezado", "datos", "itinerario", "conceptos", "incluye", "anticipo"]);
  const enc = page.locator("[data-doc-seccion=encabezado]");
  expect(await enc.evaluate((e) => e.tagName)).toBe("SECTION");
  await expect(enc.locator("header")).toHaveCount(0);
  await expect(enc.getByText("Casa Blackaller", { exact: true })).toBeVisible();
  await expect(enc.getByText("propuesta para", { exact: true })).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("Familia Documento");
  await expect(enc.locator("[data-doc-idioma]")).toHaveText("español");
  await expect(enc.locator("[data-doc-vigencia]")).toHaveText("31 de agosto de 2032");
  await expect(page.locator("[data-meta=llegada]")).toHaveText("4 de septiembre de 2032");
  await expect(page.locator("[data-meta=salida]")).toHaveText("7 de septiembre de 2032");
  await expect(page.locator("[data-meta=noches]")).toHaveText("3");
  await expect(page.locator("[data-meta=personas]")).toHaveText("6");
  await expect(page.getByRole("heading", { level: 2, name: "2 días." })).toBeVisible();
  // Owner request on the 4.6 screenshots: the conceptos heading reads «Inversión», not «Precios de esta propuesta».
  await expect(page.getByRole("heading", { level: 2, name: "Inversión", exact: true })).toBeVisible();
  // Owner decision at the 4.6 gate: no «montos e impuestos · por definir con el cliente» line under the total.
  const documento = (await page.locator("[data-propuesta-doc]").innerText()).toLowerCase();
  expect(documento).not.toContain("montos e impuestos");
  expect(documento).not.toContain("por definir con el cliente");
  await expect(page.locator(".day")).toHaveCount(2);
  await expect(page.locator("[data-doc-total]")).toContainText("$ 10,000 MXN");
  await expect(page.locator("[data-doc-seccion=conceptos] .price").getByText("$ 6,000 MXN", { exact: true })).toBeVisible();
});

test("body in the proposal's language, chrome in the route's", async ({ page, request, baseURL }) => {
  const en = await crear(request, baseURL!, { idioma: "en", grupo: "E2E Documento en" });
  await page.goto(`/es/p/${en.slug}`);
  const doc = page.locator("[data-propuesta-doc]");
  await expect(doc).toHaveAttribute("lang", "en");
  for (const label of ["proposal for", "arrival", "departure", "nights", "guests", "valid until", "Download PDF", "to pay now", "balance"]) {
    await expect(doc.getByText(label, { exact: true }), label).toBeVisible();
  }
  await expect(doc.locator("[data-doc-idioma]")).toHaveText("english");
  await expect(doc.getByRole("heading", { level: 2, name: "Your stay", exact: true })).toBeVisible();
  await expect(doc).not.toContainText("amounts and taxes");
  await expect(page.locator("[data-meta=llegada]")).toHaveText("September 4, 2032");
  await expect(doc.getByText("propuesta para", { exact: true })).toHaveCount(0);
  await expect(page.locator("footer").getByText("aviso de privacidad")).toBeVisible();
});

test("without payment data (visual-reset) the forma de pago section renders nothing after the anticipo section", async ({ page }) => {
  await page.goto(`/es/p/${completa.slug}`);
  expect((await secciones(page)).at(-1)).toBe("anticipo");
  await expect(page.locator("[data-forma-pago]")).toHaveCount(0);
  expect(await page.locator("[data-propuesta-doc] > *").last().getAttribute("data-doc-seccion")).toBe("anticipo");
  const texto = (await page.locator("[data-propuesta-doc]").innerText()).toLowerCase();
  for (const prohibido of ["forma de pago", "transferencia", "clabe", "stripe"]) expect(texto).not.toContain(prohibido);
});

test("Descargar PDF opens the print dialog once", async ({ page }) => {
  let llamadas = 0;
  await page.exposeFunction("__contarImpresion", () => {
    llamadas += 1;
  });
  // Observed, not faked: the real window.print still runs after the call is counted.
  await page.addInitScript(() => {
    const original = window.print.bind(window);
    window.print = () => {
      void (window as unknown as { __contarImpresion: () => Promise<void> }).__contarImpresion();
      original();
    };
  });
  await page.goto(`/es/p/${completa.slug}`);
  const boton = page.locator("[data-doc-seccion=encabezado] [data-descargar-pdf]");
  await expect(boton).toHaveText("Descargar PDF");
  expect(await boton.evaluate((e) => e.tagName)).toBe("BUTTON");
  expect(await boton.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/Courier Prime/);
  await page.getByRole("button", { name: "Descargar PDF" }).click();
  await expect.poll(() => llamadas).toBe(1);
});

test("print: no site chrome, logo shown, sections kept whole, A4 and Letter PDFs", async ({ page }) => {
  await page.goto(`/es/p/${completa.slug}`);
  await expect(page.locator("[data-doc-logo]")).toBeHidden();
  await page.emulateMedia({ media: "print" });
  for (const sel of ["header.hdr", "footer", "[data-descargar-pdf]", "[data-doc-acciones]"]) {
    await expect(page.locator(sel).first(), sel).toHaveCSS("display", "none");
  }
  await expect(page.locator("[data-doc-logo]")).toBeVisible();
  await expect(page.locator("[data-doc-logo]")).toHaveAttribute("src", "/assets/img/logo-horizontal.png");
  for (const s of await page.locator("[data-doc-seccion]").all()) await expect(s).toHaveCSS("break-inside", "avoid");
  await expect(page.locator(".day").first()).toHaveCSS("break-inside", "avoid");
  await expect(page.locator("[data-propuesta-doc] .price").first()).toHaveCSS("break-inside", "avoid");
  // The site's entrance fade (.reveal, opacity 0 until .in, 1.2 s transition) must not hide a heading in
  // print, whether the reader never scrolled to it or prints while it is still fading in.
  for (const h of await page.locator("[data-propuesta-doc] h2").all()) {
    await h.evaluate((e) => e.classList.remove("in"));
    expect(await h.evaluate((e) => [e.classList.contains("reveal"), getComputedStyle(e).opacity])).toEqual([true, "1"]);
  }
  for (const format of ["A4", "Letter"] as const) {
    const texto = pdfText(await page.pdf({ format }));
    expect(texto, format).toContain("Familia Documento");
    expect(texto, format).toContain("$ 10,000 MXN");
    expect(texto, format).toContain("2 días.");
    expect(texto, format).toContain("Inversión");
    expect(texto, format).toContain("Hospedaje");
    expect(texto, format).not.toContain("Descargar PDF");
    expect(texto, format).not.toContain("Confirmar propuesta");
    expect(texto, format).not.toContain("montos e impuestos");
  }
});

test("a proposal without itinerary, incluye or no incluye leaves no trace of them", async ({ page, request, baseURL }) => {
  const vacia = await crear(request, baseURL!, { grupo: "E2E Documento vacía", itinerario: [], incluye: "", no_incluye: "" });
  expect(queryLocal(`SELECT itinerario, incluye, no_incluye FROM propuestas WHERE id = ${vacia.id}`)).toEqual([
    { itinerario: "[]", incluye: null, no_incluye: null },
  ]);
  await page.goto(`/es/p/${vacia.slug}`);
  await expect(page.locator('[data-doc-seccion="itinerario"]')).toHaveCount(0);
  await expect(page.locator('[data-doc-seccion="incluye"]')).toHaveCount(0);
  await expect(page.locator(".day")).toHaveCount(0);
  const texto = (await page.locator("[data-propuesta-doc]").innerText()).toLowerCase();
  expect(texto).not.toContain("incluye");
  expect(await secciones(page)).toEqual(["encabezado", "datos", "conceptos", "anticipo"]);
});

test("only incluye present: its block without the no incluye label", async ({ page, request, baseURL }) => {
  const solo = await crear(request, baseURL!, { grupo: "E2E Documento incluye", incluye: "Hospedaje", no_incluye: "" });
  await page.goto(`/es/p/${solo.slug}`);
  const sec = page.locator('[data-doc-seccion="incluye"]');
  await expect(sec.getByText("incluye", { exact: true })).toBeVisible();
  await expect(sec.getByText("Hospedaje", { exact: true })).toBeVisible();
  await expect(sec.getByText("no incluye", { exact: true })).toHaveCount(0);
});

test("anticipo 30 % with a due date", async ({ page, request, baseURL }) => {
  const p = await crear(request, baseURL!, { grupo: "E2E Documento 30", anticipo_pct: 30, saldo_fecha: "2032-09-01" });
  await page.goto(`/es/p/${p.slug}`);
  const sec = page.locator('[data-doc-seccion="anticipo"]');
  for (const t of ["anticipo · 30 %", "$ 3,000 MXN", "a pagar ahora", "saldo", "$ 7,000 MXN", "fecha límite 1 de septiembre de 2032"]) {
    await expect(sec.getByText(t, { exact: true }), t).toBeVisible();
  }
});

test("a proposal seeded without deposit reads 50 % and no due date", async ({ page }) => {
  const slug = `e2edocumentosembrada${Date.now().toString(36)}`.slice(0, 24);
  const T = "2026-12-03T00:00:00.000Z";
  queryLocal(
    "INSERT INTO propuestas (slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, incluye, no_incluye, vigente_hasta, creado_en, actualizado_en, activa) " +
      `VALUES ('${slug}', 'es', 'E2E Documento sembrada', '{"llegada":"2032-09-20","salida":"2032-09-23"}', 4, 3, '[]', ` +
      `'[{"concepto":"Hospedaje","monto":1000000,"moneda":"MXN"}]', '{"monto":1000000,"moneda":"MXN"}', NULL, NULL, '2032-08-31', '${T}', '${T}', 1);`,
  );
  expect(queryLocal(`SELECT anticipo_pct, saldo_fecha FROM propuestas WHERE slug = '${slug}'`)).toEqual([{ anticipo_pct: 50, saldo_fecha: null }]);
  await page.goto(`/es/p/${slug}`);
  const sec = page.locator('[data-doc-seccion="anticipo"]');
  await expect(sec.getByText("anticipo · 50 %", { exact: true })).toBeVisible();
  await expect(sec.getByText("$ 5,000 MXN", { exact: true })).toHaveCount(2);
  await expect(sec).not.toContainText("fecha límite");
});

test("anticipo 100 %: the whole total and no saldo", async ({ page, request, baseURL }) => {
  const p = await crear(request, baseURL!, { grupo: "E2E Documento 100", anticipo_pct: 100 });
  await page.goto(`/es/p/${p.slug}`);
  const sec = page.locator('[data-doc-seccion="anticipo"]');
  await expect(sec.getByText("anticipo · 100 %", { exact: true })).toBeVisible();
  await expect(sec.getByText("$ 10,000 MXN", { exact: true })).toBeVisible();
  await expect(sec).not.toContainText("saldo");
});

test("NULL fechas, conceptos and total: bracketed placeholders, no anticipo section, no crash", async ({ page }) => {
  const slug = `e2edocsindatos${Date.now().toString(36)}`.padEnd(24, "0").slice(0, 24);
  const T = "2026-12-03T00:00:00.000Z";
  queryLocal(
    "INSERT INTO propuestas (slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, incluye, no_incluye, vigente_hasta, creado_en, actualizado_en, activa) " +
      `VALUES ('${slug}', 'es', 'E2E Documento sin datos', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2032-08-31', '${T}', '${T}', 1);`,
  );
  const response = await page.goto(`/es/p/${slug}`);
  expect(response?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveText("E2E Documento sin datos");
  await expect(page.locator("[data-meta=llegada]")).toHaveText("[fecha]");
  await expect(page.locator("[data-meta=salida]")).toHaveText("[fecha]");
  await expect(page.locator("[data-meta=noches]")).toHaveText("[n]");
  await expect(page.locator("[data-meta=personas]")).toHaveText("[n]");
  await expect(page.locator("[data-doc-total]")).toContainText("$ [monto] MXN");
  expect(await secciones(page)).toEqual(["encabezado", "datos", "conceptos"]);
  await expect(page.locator("[data-doc-monto]")).toHaveCount(0);
  await expect(page.locator(".day")).toHaveCount(0);
});

test("an anticipo in USD keeps USD in every amount", async ({ page, request, baseURL }) => {
  const p = await crear(request, baseURL!, {
    grupo: "E2E Documento USD",
    conceptos: [
      { concepto: "Hospedaje", monto: 600, moneda: "USD" },
      { concepto: "Traslados", monto: 400, moneda: "USD" },
    ],
    anticipo_pct: 30,
  });
  await page.goto(`/es/p/${p.slug}`);
  await expect(page.locator("[data-doc-total]")).toContainText("$ 1,000 USD");
  const sec = page.locator('[data-doc-seccion="anticipo"]');
  await expect(sec.getByText("anticipo · 30 %", { exact: true })).toBeVisible();
  await expect(sec.getByText("$ 300 USD", { exact: true })).toBeVisible();
  await expect(sec.getByText("$ 700 USD", { exact: true })).toBeVisible();
  await expect(sec).not.toContainText("MXN");
});

test("the document passes axe (WCAG 2.1 A/AA) on screen at desktop and phone width", async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(`/es/p/${completa.slug}`);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  }
});
