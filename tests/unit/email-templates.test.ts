// @prod-safe — pure template rendering; Resend calls go through an injected fetch stub, nothing is sent.
// inquiry-api "Owner and guest emails through Resend over fetch" (task 5.4; R05-8 at the template
// level). The Resend fetch below is the only authorized mock (P-07: email sending only).
import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { LOCALES } from "@/i18n/config";
import { escapeHtml, guestEmail, ownerEmail, type EmailContext } from "@/lib/server/email-templates";
import { RESEND_URL, logRecorder, sendEmail, type OutgoingEmail } from "@/lib/server/resend";
import { afterEach, vi } from "vitest";
import type { SolicitudInput } from "@/lib/validation/solicitud";

const CURRENCY = /[$€£]|\b(MXN|USD|EUR|pesos?|dollars?|d[oó]lares)\b/i;
const EMOJI = /\p{Extended_Pictographic}/u;

const ctx: EmailContext = {
  id: "V1StGXR8_Z5jdHi6B-myT",
  siteUrl: "http://localhost:8787",
  ownerEmail: "delivered@resend.dev",
  from: "Casa Blackaller <[placeholder]>",
};

const input = (over: Partial<SolicitudInput> = {}): SolicitudInput => ({
  nombre: "Ann Test",
  correo: "delivered@resend.dev",
  telefono: null,
  llegada: "2027-03-10",
  salida: "2027-03-14",
  huespedes: null,
  origen: "reservar",
  idioma: "en",
  paquete: null,
  propuesta_slug: null,
  mensaje: null,
  turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
  sitio_web: "",
  ...over,
});

/** Sentences of the Spanish guest email (email.guest.* plus the reused gracias copy). */
function spanishSentences(): string[] {
  const es = getDictionary("es");
  return [...Object.values(es.email.guest), es.gracias.text1, es.gracias.text2, es.gracias.thanks].filter(
    (s) => s.length > 12,
  );
}

describe("guestEmail", () => {
  it("is in English for idioma en: en subject, the en confirm sentence, no Spanish, no prices (R05-8)", () => {
    const en = getDictionary("en");
    const mail = guestEmail(input(), ctx);
    expect(mail.subject).toBe(en.email.guest.subject);
    expect(mail.to).toBe("delivered@resend.dev");
    expect(mail.from).toBe(ctx.from);
    for (const body of [mail.html, mail.text]) {
      expect(body).toContain(en.email.guest.confirm);
      expect(body).toContain("Ann Test");
      expect(body).not.toMatch(CURRENCY);
      expect(body).not.toMatch(EMOJI);
      for (const sentence of spanishSentences()) expect(body, sentence).not.toContain(sentence);
    }
    expect(mail.html).toMatch(/^<!doctype html><html lang="en">/);
    expect(mail.html).toContain('src="http://localhost:8787/assets/img/isotipo.png"');
    expect(mail.html).toContain("#F6F1EB");
  });

  it("uses the subject and confirm sentence of each language", () => {
    for (const idioma of LOCALES) {
      const dict = getDictionary(idioma);
      const mail = guestEmail(input({ idioma }), ctx);
      expect(mail.subject, idioma).toBe(dict.email.guest.subject);
      expect(mail.html, idioma).toContain(escapeHtml(dict.email.guest.confirm));
      expect(mail.text, idioma).toContain(dict.email.guest.confirm);
      expect(mail.html, idioma).not.toMatch(CURRENCY);
    }
  });

  it("escapes every guest value in the HTML and keeps the raw text in the text part", () => {
    const nombre = '<script>alert(1)</script> & "Ana"';
    const mail = guestEmail(input({ nombre, mensaje: "<b>hola</b>", huespedes: 3 }), ctx);
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).not.toContain("<b>hola</b>");
    expect(mail.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Ana&quot;");
    expect(mail.html).toContain("&lt;b&gt;hola&lt;/b&gt;");
    expect(mail.text).toContain(nombre);
  });
});

describe("ownerEmail", () => {
  const full = input({
    nombre: "Ana Prueba",
    correo: "ana.prueba@example.com",
    telefono: "+52 612 000 0000",
    huespedes: 3,
    paquete: "pinturas-rupestres",
    mensaje: "Viaje de prueba",
    origen: "experiencias-tierra",
    idioma: "en",
    propuesta_slug: "abc123abc123abc123abc123",
  });

  it("goes to OWNER_EMAIL, replies to the guest and carries every field plus the panel link", () => {
    const mail = ownerEmail(full, ctx);
    expect(mail.to).toBe(ctx.ownerEmail);
    expect(mail.replyTo).toBe("ana.prueba@example.com");
    expect(mail.from).toBe(ctx.from);
    for (const body of [mail.html, mail.text]) {
      for (const value of [
        "Ana Prueba",
        "ana.prueba@example.com",
        "+52 612 000 0000",
        "2027-03-10",
        "2027-03-14",
        "3",
        "Pinturas rupestres",
        "Viaje de prueba",
        "experiencias-tierra",
        "en",
        "abc123abc123abc123abc123",
        "http://localhost:8787/panel/solicitudes/V1StGXR8_Z5jdHi6B-myT",
      ]) {
        expect(body, value).toContain(value);
      }
      expect(body).not.toMatch(CURRENCY);
      expect(body).not.toMatch(EMOJI);
    }
    expect(mail.subject).toContain("Ana Prueba");
  });

  it("strips control characters from the subject and caps the interpolated name", () => {
    const hostile = `Ana\r\nBcc: x@evil.example\u0000\t\u2028${"a".repeat(300)}`;
    const mail = ownerEmail(input({ nombre: hostile, idioma: "es" }), ctx);
    expect(mail.subject).not.toMatch(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/);
    expect(mail.subject.startsWith("Nueva solicitud · Ana Bcc: x@evil.example")).toBe(true);
    const name = mail.subject.slice("Nueva solicitud · ".length, mail.subject.lastIndexOf(" · "));
    expect(name.length).toBeLessThanOrEqual(80);
    expect(name.endsWith("…")).toBe(true);
    expect(mail.subject.endsWith(" · 2027-03-10")).toBe(true);
  });

  it("prints no null or undefined for empty optional fields", () => {
    const mail = ownerEmail(input({ idioma: "es" }), ctx);
    for (const body of [mail.html, mail.text, mail.subject]) expect(body).not.toMatch(/\b(null|undefined)\b/);
  });
});

describe("sendEmail", () => {
  const email: OutgoingEmail = { from: ctx.from, to: "delivered@resend.dev", replyTo: ctx.ownerEmail, subject: "s", html: "<p>h</p>", text: "h" };

  type Sent = { url: string; init: RequestInit };
  /** Email-only mock (P-07): stands in for api.resend.com. */
  const resendStub = (status: number, sent: Sent[]): typeof fetch => async (url, init) => {
    sent.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(status === 200 ? { id: "email-id" } : { message: "invalid" }), { status });
  };

  it("records the email outside production when there is no key", async () => {
    const recorded: OutgoingEmail[] = [];
    const sent: Sent[] = [];
    const result = await sendEmail({ fetch: resendStub(200, sent), siteEnv: "development", recorder: (e) => recorded.push(e) }, email);
    expect(result).toEqual({ ok: true, error: null, recorded: true });
    expect(recorded).toEqual([email]);
    expect(sent).toHaveLength(0);
  });

  it("treats an unset siteEnv as production: no key → no_api_key, nothing recorded", async () => {
    const recorded: OutgoingEmail[] = [];
    const sent: Sent[] = [];
    const result = await sendEmail({ fetch: resendStub(200, sent), recorder: (e) => recorded.push(e) }, email);
    expect(result).toEqual({ ok: false, error: "no_api_key" });
    expect(recorded).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  it("refuses to fake a send in production without a key", async () => {
    const recorded: OutgoingEmail[] = [];
    const sent: Sent[] = [];
    const result = await sendEmail({ fetch: resendStub(200, sent), siteEnv: "production", recorder: (e) => recorded.push(e) }, email);
    expect(result).toEqual({ ok: false, error: "no_api_key" });
    expect(recorded).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  it("POSTs to Resend with the bearer key and the JSON body", async () => {
    const sent: Sent[] = [];
    const result = await sendEmail({ fetch: resendStub(200, sent), apiKey: "re_test_key", siteEnv: "development" }, email);
    expect(result).toEqual({ ok: true, error: null, recorded: false });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe(RESEND_URL);
    const headers = new Headers(sent[0]?.init.headers);
    expect(headers.get("authorization")).toBe("Bearer re_test_key");
    expect(headers.get("content-type")).toMatch(/application\/json/);
    expect(JSON.parse(String(sent[0]?.init.body))).toEqual({
      from: email.from,
      to: [email.to],
      reply_to: email.replyTo,
      subject: email.subject,
      html: email.html,
      text: email.text,
    });
  });

  it("returns the failure reason on a Resend error or a network failure", async () => {
    expect(await sendEmail({ fetch: resendStub(422, []), apiKey: "re_test_key" }, email)).toEqual({ ok: false, error: "resend_422" });
    const broken: typeof fetch = async () => {
      throw new TypeError("fetch failed");
    };
    expect(await sendEmail({ fetch: broken, apiKey: "re_test_key" }, email)).toEqual({ ok: false, error: "network" });
  });
});

describe("logRecorder (dev mail recorder)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs id, template, language and recipient domain only, never the guest's name or address", () => {
    const lines: string[] = [];
    vi.spyOn(console, "info").mockImplementation((...args: unknown[]) => void lines.push(args.map(String).join(" ")));
    const guest = input({ nombre: "Ana Prueba", correo: "ana.prueba@example.com", idioma: "fr" });
    logRecorder(ownerEmail(guest, ctx));
    logRecorder(guestEmail(guest, ctx));
    expect(lines).toEqual([
      `mail recorder (mock_testing_authorized): solicitud=${ctx.id} template=owner idioma=es to=@resend.dev`,
      `mail recorder (mock_testing_authorized): solicitud=${ctx.id} template=guest idioma=fr to=@example.com`,
    ]);
    for (const line of lines) {
      expect(line).not.toContain("Ana");
      expect(line).not.toContain("ana.prueba");
    }
  });
});
