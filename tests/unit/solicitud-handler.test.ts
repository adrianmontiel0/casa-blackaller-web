// @not-prod-safe — writes solicitudes / propuestas rows into the test-only local D1 (.wrangler/state-test).
// inquiry-api handler (task 5.5) against REAL local D1 (Miniflare via getPlatformProxy) and the REAL
// Turnstile siteverify with Cloudflare's test secrets. Only email is mocked (P-07): the mail
// recorder when RESEND_API_KEY is absent, and a Resend stand-in for the 422 case.
import { inspect } from "node:util";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { handleSolicitud, type SolicitudDeps } from "@/lib/server/solicitud";
import type { SolicitudEnv } from "@/lib/server/env";
import { RESEND_URL, type OutgoingEmail } from "@/lib/server/resend";
import { SITEVERIFY_URL } from "@/lib/server/turnstile";
import { safeErrorSummary } from "@/lib/server/log";
import { countRows, getFreshMigratedD1, getTestD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const PASS_SECRET = "1x0000000000000000000000000000000AA";
const FAIL_SECRET = "2x0000000000000000000000000000000AA";
const TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
const SITE = "http://localhost:8787";
const URL_ = `${SITE}/api/solicitud`;
const ID = /^[A-Za-z0-9_-]{21}$/;
/** Header value meaning "send no such header". */
const OMIT = "\u0000omit";
/** A real key in the environment switches R05-1 to real Resend sends (delivered@resend.dev). */
const REAL_KEY = process.env["RESEND_API_KEY"] || undefined;

let d1: TestD1;
let empty: TestD1;
beforeAll(async () => {
  [d1, empty] = await Promise.all([getTestD1(), getUnmigratedD1()]);
});
afterAll(async () => {
  await Promise.all([d1?.dispose(), empty?.dispose()]);
});

const payload = (over: Record<string, unknown> = {}) => ({
  nombre: "Ana Prueba",
  correo: "delivered@resend.dev",
  llegada: "2027-03-10",
  salida: "2027-03-14",
  huespedes: 2,
  origen: "reservar",
  idioma: "es",
  turnstileToken: TEST_TOKEN,
  sitio_web: "",
  ...over,
});

const env = (over: Partial<SolicitudEnv> = {}): SolicitudEnv => ({
  DB: d1.db,
  TURNSTILE_SECRET: PASS_SECRET,
  RESEND_API_KEY: REAL_KEY,
  OWNER_EMAIL: "delivered@resend.dev",
  FROM_EMAIL: REAL_KEY ? (process.env["FROM_EMAIL"] ?? "onboarding@resend.dev") : "[placeholder]",
  FROM_NAME: "Casa Blackaller",
  SITE_ENV: "development",
  NEXT_PUBLIC_SITE_URL: SITE,
  ...over,
});

type Net = { url: string; body: string };
type Harness = { deps: SolicitudDeps; recorded: OutgoingEmail[]; resend: Net[]; siteverify: Net[] };

/**
 * deps for one request. Every non-Resend URL (siteverify) goes to the real network and is logged;
 * Resend calls go to the real network too, unless `resendStatus` stands in for Resend (email only).
 */
function harness(resendStatus?: (email: { to: string[] }) => number): Harness {
  const h: Harness = { deps: { fetch }, recorded: [], resend: [], siteverify: [] };
  h.deps = {
    recorder: (email) => h.recorded.push(email),
    fetch: async (input, init) => {
      const url = String(input);
      const body = typeof init?.body === "string" ? init.body : "";
      if (url === RESEND_URL) {
        h.resend.push({ url, body });
        if (resendStatus) return new Response("{}", { status: resendStatus(JSON.parse(body) as { to: string[] }) });
      } else if (url === SITEVERIFY_URL) {
        h.siteverify.push({ url, body: init?.body instanceof FormData ? String(init.body.get("remoteip")) : "" });
      }
      return fetch(input, init);
    },
  };
  return h;
}

function request(body: unknown, init: { method?: string; headers?: Record<string, string>; raw?: string } = {}): Request {
  const method = init.method ?? "POST";
  return new Request(URL_, {
    method,
    headers: Object.fromEntries(
      Object.entries({ "Content-Type": "application/json", Origin: SITE, "cf-connecting-ip": "203.0.113.7", ...init.headers }).filter(
        ([, v]) => v !== OMIT,
      ),
    ),
    ...(method === "GET" ? {} : { body: init.raw ?? JSON.stringify(body) }),
  });
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  return (await res.json()) as Record<string, unknown>;
}

const solicitud = (id: string) =>
  d1.db.prepare("SELECT * FROM solicitudes WHERE id = ?").bind(id).first<Record<string, unknown>>();

describe("POST /api/solicitud handler", () => {
  it("R05-1: stores a valid inquiry with estado 'nueva' and sends the owner and guest emails", async () => {
    const before = await countRows(d1.db, "solicitudes");
    const h = harness();
    const res = await handleSolicitud(request(payload()), env(), h.deps);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    const body = await readJson(res);
    expect(Object.keys(body)).toEqual(["id"]);
    const id = String(body["id"]);
    expect(id).toMatch(ID);

    expect(await countRows(d1.db, "solicitudes")).toBe(before + 1);
    const row = await solicitud(id);
    expect(row).toMatchObject({
      id,
      estado: "nueva",
      origen: "reservar",
      idioma: "es",
      nombre: "Ana Prueba",
      correo: "delivered@resend.dev",
      llegada: "2027-03-10",
      salida: "2027-03-14",
      huespedes: 2,
      telefono: null,
      paquete: null,
      propuesta_slug: null,
      mensaje: null,
    });
    expect(String(row?.["creado_en"])).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(h.siteverify).toEqual([{ url: SITEVERIFY_URL, body: "203.0.113.7" }]);

    if (REAL_KEY) {
      expect(h.resend).toHaveLength(2);
      expect(row?.["correo_error"]).toBeNull();
    } else {
      expect(row?.["correo_error"]).toBe("mock_testing_authorized");
      expect(h.resend).toHaveLength(0);
      expect(h.recorded).toHaveLength(2);
      const [owner, guest] = h.recorded;
      expect(owner?.to).toBe("delivered@resend.dev");
      expect(owner?.replyTo).toBe("delivered@resend.dev");
      expect(owner?.html).toContain(`${SITE}/panel/solicitudes/${id}`);
      expect(owner?.from).toBe("Casa Blackaller <[placeholder]>");
      expect(guest?.to).toBe("delivered@resend.dev");
      expect(guest?.subject).toBe("Recibimos tu solicitud · Casa Blackaller");
    }
  });

  it("R05-8: idioma en → the recorded guest send uses the en.json subject and no Spanish sentence", async () => {
    const en = getDictionary("en");
    const es = getDictionary("es");
    const h = harness();
    const res = await handleSolicitud(
      request(payload({ idioma: "en", nombre: "Ann Test", correo: "ann.test@example.com" })),
      env({ RESEND_API_KEY: undefined }),
      h.deps,
    );
    expect(res.status).toBe(200);
    expect(h.recorded).toHaveLength(2);
    const guest = h.recorded.find((m) => m.to === "ann.test@example.com");
    const owner = h.recorded.find((m) => m.to === "delivered@resend.dev");
    expect(guest?.subject).toBe(en.email.guest.subject);
    const spanish = [...Object.values(es.email.guest), es.gracias.text1, es.gracias.text2, es.gracias.thanks].filter((t) => t.length > 12);
    for (const body of [guest?.html ?? "", guest?.text ?? ""]) {
      expect(body).toContain(en.email.guest.confirm);
      for (const sentence of spanish) expect(body, sentence).not.toContain(sentence);
    }
    expect(owner?.subject.startsWith("Nueva solicitud · Ann Test")).toBe(true);
  });

  it("R05-2: salida before llegada → 400 on salida, nothing stored, nothing sent", async () => {
    const before = await countRows(d1.db, "solicitudes");
    const h = harness();
    const res = await handleSolicitud(request(payload({ llegada: "2027-03-14", salida: "2027-03-10" })), env(), h.deps);
    expect(res.status).toBe(400);
    expect(await readJson(res)).toEqual({ error: "validation", fields: { salida: "after_llegada" } });
    expect(await countRows(d1.db, "solicitudes")).toBe(before);
    expect(h.recorded).toHaveLength(0);
    expect(h.siteverify).toHaveLength(0);
  });

  it("rejects huéspedes 25 and an unknown propuesta_slug with field errors and no row", async () => {
    const before = await countRows(d1.db, "solicitudes");
    const h = harness();
    const r1 = await handleSolicitud(request(payload({ huespedes: 25 })), env(), h.deps);
    expect(r1.status).toBe(400);
    expect(await readJson(r1)).toEqual({ error: "validation", fields: { huespedes: "out_of_range" } });

    const r2 = await handleSolicitud(
      request(payload({ origen: "propuesta", propuesta_slug: "no-existe-no-existe-0000" })),
      env(),
      h.deps,
    );
    expect(r2.status).toBe(400);
    expect(await readJson(r2)).toEqual({ error: "validation", fields: { propuesta_slug: "unknown" } });
    expect(await countRows(d1.db, "solicitudes")).toBe(before);
    expect(h.recorded).toHaveLength(0);
  });

  it("accepts an existing propuesta_slug and stores it", async () => {
    const slug = `handler-slug-${Date.now()}`.padEnd(24, "x").slice(0, 24);
    await d1.db
      .prepare("INSERT INTO propuestas (slug, idioma, creado_en, actualizado_en) VALUES (?, 'es', ?, ?)")
      .bind(slug, new Date().toISOString(), new Date().toISOString())
      .run();
    const res = await handleSolicitud(request(payload({ origen: "propuesta", propuesta_slug: slug })), env(), harness().deps);
    expect(res.status).toBe(200);
    const row = await solicitud(String((await readJson(res))["id"]));
    expect(row).toMatchObject({ origen: "propuesta", propuesta_slug: slug });
  });

  it("R05-3: the always-fail Turnstile secret → 403, nothing stored, nothing sent", async () => {
    const before = await countRows(d1.db, "solicitudes");
    const h = harness();
    const res = await handleSolicitud(request(payload()), env({ TURNSTILE_SECRET: FAIL_SECRET }), h.deps);
    expect(res.status).toBe(403);
    expect(await readJson(res)).toEqual({ error: "turnstile" });
    expect(h.siteverify).toHaveLength(1);
    expect(await countRows(d1.db, "solicitudes")).toBe(before);
    expect(h.recorded).toHaveLength(0);
    expect(h.resend).toHaveLength(0);
  });

  it("R05-3: an empty token → 403 without calling siteverify", async () => {
    const before = await countRows(d1.db, "solicitudes");
    const h = harness();
    const res = await handleSolicitud(request(payload({ turnstileToken: "" })), env(), h.deps);
    expect(res.status).toBe(403);
    expect(await readJson(res)).toEqual({ error: "turnstile" });
    expect(h.siteverify).toHaveLength(0);
    expect(await countRows(d1.db, "solicitudes")).toBe(before);
  });

  it("R05-4: a filled honeypot → 200 with a plausible id, no row, no email", async () => {
    const correo = `honeypot-${Date.now()}@example.com`;
    const before = await countRows(d1.db, "solicitudes");
    const h = harness();
    const res = await handleSolicitud(request(payload({ correo, sitio_web: "http://spam.example" })), env(), h.deps);
    expect(res.status).toBe(200);
    const body = await readJson(res);
    expect(Object.keys(body)).toEqual(["id"]);
    expect(String(body["id"])).toMatch(ID);
    expect(await countRows(d1.db, "solicitudes", "id = ?", body["id"])).toBe(0);
    expect(await countRows(d1.db, "solicitudes", "correo = ?", correo)).toBe(0);
    expect(await countRows(d1.db, "solicitudes")).toBe(before);
    expect(h.recorded).toHaveLength(0);
    expect(h.resend).toHaveLength(0);
  });

  it("checks Turnstile before the honeypot", async () => {
    const res = await handleSolicitud(
      request(payload({ sitio_web: "http://spam.example" })),
      env({ TURNSTILE_SECRET: FAIL_SECRET }),
      harness().deps,
    );
    expect(res.status).toBe(403);
  });

  it("keeps the inquiry and answers 200 when Resend rejects the guest send", async () => {
    const h = harness((email) => (email.to[0] === "ana.huesped@example.com" ? 422 : 200));
    const res = await handleSolicitud(
      request(payload({ correo: "ana.huesped@example.com" })),
      env({ RESEND_API_KEY: "re_test_key", FROM_EMAIL: "[placeholder]" }),
      h.deps,
    );
    expect(res.status).toBe(200);
    const id = String((await readJson(res))["id"]);
    expect(h.resend).toHaveLength(2);
    expect(h.recorded).toHaveLength(0);
    const row = await solicitud(id);
    expect(row?.["estado"]).toBe("nueva");
    expect(row?.["correo_error"]).toBe("owner:ok;guest:resend_422");
  });

  it("answers 405 to other methods", async () => {
    const res = await handleSolicitud(request(null, { method: "GET" }), env(), harness().deps);
    expect(res.status).toBe(405);
    expect(await readJson(res)).toEqual({ error: "method" });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("answers 403 origin to a cross-origin POST", async () => {
    const h = harness();
    const res = await handleSolicitud(request(payload(), { headers: { Origin: "https://otro.example" } }), env(), h.deps);
    expect(res.status).toBe(403);
    expect(await readJson(res)).toEqual({ error: "origin" });
    expect(h.siteverify).toHaveLength(0);
  });

  it("answers 403 origin when the Origin header is missing or null", async () => {
    for (const origin of [OMIT, "null"]) {
      const h = harness();
      const correo = `no-origin-${Date.now()}@example.com`;
      const res = await handleSolicitud(request(payload({ correo }), { headers: { Origin: origin } }), env(), h.deps);
      expect(res.status, origin).toBe(403);
      expect(await readJson(res)).toEqual({ error: "origin" });
      expect(h.siteverify).toHaveLength(0);
      expect(await countRows(d1.db, "solicitudes", "correo = ?", correo)).toBe(0);
    }
  });

  it("fails closed when SITE_ENV is unset: no Resend key → 503, nothing stored or recorded", async () => {
    const correo = `site-env-unset-${Date.now()}@example.com`;
    const before = await countRows(d1.db, "solicitudes");
    const h = harness();
    const res = await handleSolicitud(request(payload({ correo })), env({ SITE_ENV: undefined, RESEND_API_KEY: undefined }), h.deps);
    expect(res.status).toBe(503);
    expect(await readJson(res)).toEqual({ error: "unavailable" });
    expect(await countRows(d1.db, "solicitudes", "correo = ?", correo)).toBe(0);
    expect(await countRows(d1.db, "solicitudes")).toBe(before);
    expect(h.recorded).toHaveLength(0);
    expect(h.siteverify).toHaveLength(0);
  });

  it("with SITE_ENV unset and a key, sends through Resend and never uses the recorder", async () => {
    const h = harness(() => 200);
    const res = await handleSolicitud(
      request(payload()),
      env({ SITE_ENV: undefined, RESEND_API_KEY: "re_test_key", FROM_EMAIL: "[placeholder]" }),
      h.deps,
    );
    expect(res.status).toBe(200);
    expect(h.resend).toHaveLength(2);
    expect(h.recorded).toHaveLength(0);
    expect((await solicitud(String((await readJson(res))["id"])))?.["correo_error"]).toBeNull();
  });

  it("answers 413 to a body over 16 KiB", async () => {
    const res = await handleSolicitud(request(payload({ mensaje: "m".repeat(17 * 1024) })), env(), harness().deps);
    expect(res.status).toBe(413);
    expect(await readJson(res)).toEqual({ error: "too_large" });
  });

  it("answers 400 invalid_json to a malformed body", async () => {
    const res = await handleSolicitud(request(null, { raw: "{nombre:" }), env(), harness().deps);
    expect(res.status).toBe(400);
    expect(await readJson(res)).toEqual({ error: "invalid_json" });
  });

  it("answers 503 when a binding or secret is missing, before any effect", async () => {
    const cases: Partial<SolicitudEnv>[] = [
      { DB: undefined },
      { TURNSTILE_SECRET: undefined },
      { OWNER_EMAIL: undefined },
      { FROM_EMAIL: undefined },
      { SITE_ENV: "production", RESEND_API_KEY: undefined },
    ];
    for (const over of cases) {
      const h = harness();
      const res = await handleSolicitud(request(payload()), env(over), h.deps);
      expect(res.status, JSON.stringify(Object.keys(over))).toBe(503);
      expect(await readJson(res)).toEqual({ error: "unavailable" });
      expect(h.siteverify).toHaveLength(0);
      expect(h.recorded).toHaveLength(0);
    }
  });

  it("answers 500 storage when the D1 insert fails (real D1 without tables), sending nothing", async () => {
    const h = harness();
    const res = await handleSolicitud(request(payload()), env({ DB: empty.db }), h.deps);
    expect(res.status).toBe(500);
    expect(await readJson(res)).toEqual({ error: "storage" });
    expect(h.recorded).toHaveLength(0);
  });

  it("verifies Turnstile before touching D1", async () => {
    const res = await handleSolicitud(request(payload()), env({ DB: empty.db, TURNSTILE_SECRET: FAIL_SECRET }), harness().deps);
    expect(res.status).toBe(403);
  });
});

describe("availability step (task adm-2.7; design D-7, D-8, D-17, D-18)", () => {
  // Month window 2031-02 on the shared test D1 (design D-15): only this block's own rows, removed after each test.
  const T = "2026-11-30T00:00:00.000Z";
  const slugs: string[] = [];
  afterEach(async () => {
    await d1.db.batch([
      d1.db.prepare("DELETE FROM bloqueos WHERE llegada LIKE '2031-02-%'"),
      d1.db.prepare("DELETE FROM liberaciones WHERE llegada LIKE '2031-02-%'"),
      d1.db.prepare("DELETE FROM solicitudes WHERE llegada LIKE '2031-02-%'"),
      ...slugs.splice(0).map((s) => d1.db.prepare("DELETE FROM propuestas WHERE slug = ?").bind(s)),
    ]);
  });
  const bloque = (origen: string, llegada: string, salida: string, extra: Record<string, unknown> = {}) => {
    const row: Record<string, unknown> = { origen, llegada, salida, creado_en: T, actualizado_en: T, ...extra };
    if (origen === "airbnb" && !("tipo_airbnb" in row)) row["tipo_airbnb"] = "no_disponible";
    const keys = Object.keys(row);
    return d1.db.prepare(`INSERT INTO bloqueos (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`).bind(...Object.values(row)).run();
  };
  /** A confirmed proposal 2031-02-20..24 with its materialised block; returns its slug. */
  const propuestaConfirmada = async () => {
    const slug = `disp${Date.now()}${Math.floor(Math.random() * 1e6)}`.padEnd(24, "x").slice(0, 24);
    slugs.push(slug);
    const r = await d1.db
      .prepare("INSERT INTO propuestas (slug, idioma, fechas, confirmada, creado_en, actualizado_en) VALUES (?, 'es', ?, 1, ?, ?) RETURNING id")
      .bind(slug, JSON.stringify({ llegada: "2031-02-20", salida: "2031-02-24" }), T, T)
      .first<{ id: number }>();
    await bloque("propuesta", "2031-02-20", "2031-02-24", { propuesta_id: r!.id });
    return slug;
  };
  const rows = (where: string, ...b: unknown[]) => countRows(d1.db, "solicitudes", where, ...b);
  const NO_DISPONIBLE = { error: "validation", fields: { llegada: "no_disponible" } };

  it("an overlapping stay → 400 no_disponible, nothing stored or sent; the departure day is free", async () => {
    await bloque("manual", "2031-02-10", "2031-02-14", { nota: "Renta WhatsApp – familia López" });
    const h = harness();
    const r1 = await handleSolicitud(request(payload({ llegada: "2031-02-12", salida: "2031-02-16" })), env(), h.deps);
    expect(r1.status).toBe(400);
    expect(await readJson(r1)).toEqual(NO_DISPONIBLE);
    expect(await rows("llegada = '2031-02-12'")).toBe(0);
    expect(h.recorded).toHaveLength(0);
    expect(h.resend).toHaveLength(0);
    const r2 = await handleSolicitud(request(payload({ llegada: "2031-02-14", salida: "2031-02-16" })), env(), harness().deps);
    expect(r2.status).toBe(200);
    expect(await rows("id = ?", (await readJson(r2))["id"])).toBe(1);
  });

  it("the inquiry's own confirmed proposal does not block it, before and after Airbnb echoes it", async () => {
    const slug = await propuestaConfirmada();
    const enviar = () =>
      handleSolicitud(request(payload({ origen: "propuesta", propuesta_slug: slug, llegada: "2031-02-20", salida: "2031-02-24" })), env(), harness().deps);
    const r1 = await enviar();
    expect(r1.status).toBe(200);
    expect(await rows("id = ?", (await readJson(r1))["id"])).toBe(1);
    await bloque("airbnb", "2031-02-20", "2031-02-24");
    const r2 = await enviar();
    expect(r2.status).toBe(200);
    expect(await rows("id = ? AND propuesta_slug = ?", (await readJson(r2))["id"], slug)).toBe(1);
  });

  it.each([
    ["a manual block", "manual", {}],
    ["an Airbnb reservation", "airbnb", { tipo_airbnb: "reserva" }],
    ["an Airbnb not-available block outside the proposal's nights", "airbnb", { tipo_airbnb: "no_disponible" }],
  ])("a valid propuesta_slug never hides %s → 400 no_disponible, no row", async (_l, origen, extra) => {
    const slug = await propuestaConfirmada();
    await bloque(origen, "2031-02-10", "2031-02-14", extra);
    const res = await handleSolicitud(
      request(payload({ origen: "propuesta", propuesta_slug: slug, llegada: "2031-02-12", salida: "2031-02-16" })),
      env(),
      harness().deps,
    );
    expect(res.status).toBe(400);
    expect(await readJson(res)).toEqual(NO_DISPONIBLE);
    expect(await rows("llegada = '2031-02-12'")).toBe(0);
  });

  it("an imported not-available night with no site block behind it counts as occupied (design D-18)", async () => {
    await bloque("airbnb", "2031-02-05", "2031-02-09");
    const res = await handleSolicitud(request(payload({ llegada: "2031-02-06", salida: "2031-02-08" })), env(), harness().deps);
    expect(res.status).toBe(400);
    expect(await readJson(res)).toEqual(NO_DISPONIBLE);
    expect(await rows("llegada = '2031-02-06'")).toBe(0);
  });
});

/** Every console line written while `run` executes, objects fully inspected (nested causes too). */
async function captureLogs(run: () => Promise<unknown>): Promise<string[]> {
  const lines: string[] = [];
  const grab = (...args: unknown[]) => void lines.push(args.map((a) => (typeof a === "string" ? a : inspect(a, { depth: 8 }))).join(" "));
  const spies = (["error", "warn", "info", "log"] as const).map((m) => vi.spyOn(console, m).mockImplementation(grab));
  try {
    await run();
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
  return lines;
}

const CANARY = {
  nombre: "Zyxwa Qorvel",
  correo: "pii.canary.7731@example.com",
  telefono: "+52 555 7731 9902",
  mensaje: "mensaje-canario-7731",
};
const CANARY_FRAGMENTS = [...Object.values(CANARY), "Zyxwa", "Qorvel", "pii.canary", "7731 9902", "canario-7731"];
const expectNoCanary = (lines: string[]) => {
  for (const line of lines) for (const c of CANARY_FRAGMENTS) expect(line, `log line leaks "${c}": ${line.slice(0, 200)}`).not.toContain(c);
};

describe("log safety (no personal data in server logs)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("a failed D1 read (real unmigrated D1) logs the D1 failure but none of the submitted values", async () => {
    let res: Response | undefined;
    const lines = await captureLogs(async () => {
      res = await handleSolicitud(request(payload(CANARY)), env({ DB: empty.db }), harness().deps);
    });
    expect(res?.status).toBe(500);
    // adm-2.7: without a slug the first D1 read is now the availability step (design D-8), before the insert.
    expect(lines.some((l) => /solicitud: availability check failed: .*no such table/i.test(l)), lines.join("\n")).toBe(true);
    expectNoCanary(lines);
  });

  it("a failed INSERT (real D1 whose solicitudes table is gone; range free, no slug) logs the D1 failure but no submitted value", async () => {
    // adm-2.7 review round 1: the availability step now reads D1 before the insert, so the insert's
    // own log line is reached only on a database where bloqueos exists and the insert genuinely fails.
    const roto = await getFreshMigratedD1();
    let res: Response | undefined;
    let lines: string[] = [];
    try {
      await roto.db.prepare("DROP TABLE solicitudes").run();
      lines = await captureLogs(async () => {
        res = await handleSolicitud(request(payload(CANARY)), env({ DB: roto.db }), harness().deps);
      });
    } finally {
      await roto.dispose();
    }
    expect(res?.status).toBe(500);
    expect(await res?.json()).toEqual({ error: "storage" });
    expect(lines.some((l) => /solicitud: insert failed: .*no such table: solicitudes/i.test(l)), lines.join("\n")).toBe(true);
    expect(lines.some((l) => l.includes("availability check failed")), lines.join("\n")).toBe(false);
    expectNoCanary(lines);
  });

  it("a failed propuesta lookup logs no submitted value", async () => {
    let res: Response | undefined;
    const lines = await captureLogs(async () => {
      res = await handleSolicitud(
        request(payload({ ...CANARY, origen: "propuesta", propuesta_slug: "abcdefghijklmnopqrstuvwx" })),
        env({ DB: empty.db }),
        harness().deps,
      );
    });
    expect(res?.status).toBe(500);
    expect(lines.length).toBeGreaterThan(0);
    expectNoCanary(lines);
  });

  it("a Resend error body that echoes the recipient is not logged", async () => {
    let res: Response | undefined;
    const echo = JSON.stringify({ statusCode: 422, name: "validation_error", message: `Invalid \`to\` field: ${CANARY.correo}` });
    const h = harness();
    h.deps.fetch = async (input, init) =>
      String(input).includes("api.resend.com") ? new Response(echo, { status: 422 }) : fetch(input, init);
    const lines = await captureLogs(async () => {
      res = await handleSolicitud(request(payload(CANARY)), env({ RESEND_API_KEY: "re_test_key", FROM_EMAIL: "[placeholder]" }), h.deps);
    });
    expect(res?.status).toBe(200);
    expect(lines.some((l) => l.includes("resend: 422 validation_error"))).toBe(true);
    expectNoCanary(lines);
  });

  it("safeErrorSummary keeps name and cause, drops SQL, params and quoted literals", () => {
    const cause = Object.assign(new Error("D1_ERROR: no such table: solicitudes: SQLITE_ERROR"), { name: "Error" });
    const drizzle = Object.assign(new Error(`Failed query: insert into "solicitudes" values (?, ?)\nparams: ${CANARY.nombre},${CANARY.correo}`), {
      name: "DrizzleQueryError",
      cause,
    });
    const s = safeErrorSummary(drizzle);
    expect(s).toBe("DrizzleQueryError: D1_ERROR: no such table: solicitudes: SQLITE_ERROR");
    expect(safeErrorSummary(new Error(`CHECK constraint failed: x = '${CANARY.nombre}'`))).toBe("Error: CHECK constraint failed: x = '?'");
    expect(safeErrorSummary(new Error(`boom params: ${CANARY.correo}`))).toBe("Error: boom");
    expect(safeErrorSummary(Object.assign(new TypeError("fetch failed"), { code: "ECONNREFUSED" }))).toBe("TypeError [ECONNREFUSED]: fetch failed");
    expect(safeErrorSummary({ nombre: CANARY.nombre })).toBe("non-error object");
    expect(safeErrorSummary(`raw ${CANARY.correo}`)).toBe("non-error string");
    expect(safeErrorSummary(new Error("x".repeat(1000))).length).toBeLessThanOrEqual(300);
  });

  it("masks double-quoted literals, emails and phone-shaped tokens in synthetic causes (RD-53)", () => {
    const cause = new Error(
      `UNIQUE constraint failed: "${CANARY.nombre}" ${CANARY.correo} ${CANARY.telefono} (612) 000-0000 6120000000 +1.415.555.0100`,
    );
    const s = safeErrorSummary(Object.assign(new Error("Failed query: insert ..."), { name: "DrizzleQueryError", cause }));
    // Space-separated numbers join one digit run until the next "+": two masked runs here.
    expect(s).toBe('DrizzleQueryError: UNIQUE constraint failed: "?" [email] [phone] [phone]');
    expect(s).not.toMatch(/\d/);
    for (const c of [...CANARY_FRAGMENTS, "612", "000-0000", "6120000000", "415.555"]) expect(s).not.toContain(c);
    expect(safeErrorSummary(new Error("call ana.prueba@example.com at 612-000-0000"))).toBe("Error: call [email] at [phone]");
    expect(safeErrorSummary(new Error('D1_ERROR: no such table: solicitudes "x"'))).toBe('Error: D1_ERROR: no such table: solicitudes "?"');
    expect(safeErrorSummary(new Error("SQLITE_ERROR code 1 in statement 23"))).toBe("Error: SQLITE_ERROR code 1 in statement 23");
  });
});
