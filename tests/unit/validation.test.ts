// @prod-safe — pure: Zod parsing of in-memory payloads; no network, no storage.
// inquiry-api "Zod validation of the inquiry payload" (task 5.2): limits per OQ-22, salida after
// llegada reported on `salida`, huéspedes 1–24 or null (OQ-11), stable package keys (OQ-10).
import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
import { LOCALES } from "@/i18n/config";
import { PAQUETE_KEYS, isPaquete, paqueteLabel } from "@/lib/paquetes";
import { parseSolicitud } from "@/lib/validation/solicitud";

const valid = {
  nombre: "Ana Prueba",
  correo: "delivered@resend.dev",
  llegada: "2027-03-10",
  salida: "2027-03-14",
  huespedes: 2,
  origen: "reservar",
  idioma: "es",
  turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
  sitio_web: "",
};

const omit = (obj: Record<string, unknown>, ...keys: string[]) =>
  Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));

const fieldsOf = (payload: unknown) => {
  const r = parseSolicitud(payload);
  return r.ok ? {} : r.fields;
};
const dataOf = (payload: unknown) => {
  const r = parseSolicitud(payload);
  if (!r.ok) throw new Error(`unexpected validation error ${JSON.stringify(r.fields)}`);
  return r.data;
};

describe("parseSolicitud", () => {
  it("accepts the R05-1 payload and normalises optional fields to null", () => {
    expect(dataOf(valid)).toEqual({
      nombre: "Ana Prueba",
      correo: "delivered@resend.dev",
      telefono: null,
      llegada: "2027-03-10",
      salida: "2027-03-14",
      huespedes: 2,
      origen: "reservar",
      idioma: "es",
      paquete: null,
      propuesta_slug: null,
      mensaje: null,
      turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      sitio_web: "",
    });
  });

  it("reports salida before llegada on the salida field only (R05-2)", () => {
    expect(fieldsOf({ ...valid, llegada: "2027-03-14", salida: "2027-03-10" })).toEqual({ salida: "after_llegada" });
  });

  it("requires salida strictly after llegada", () => {
    expect(fieldsOf({ ...valid, salida: "2027-03-10" })).toEqual({ salida: "after_llegada" });
  });

  it("rejects huéspedes outside 1–24 or not an integer", () => {
    for (const huespedes of [25, 0, -1, 2.5, "muchos"]) {
      expect(fieldsOf({ ...valid, huespedes, origen: "experiencias-agua" }), String(huespedes)).toHaveProperty("huespedes");
    }
    expect(dataOf({ ...valid, huespedes: 24, origen: "experiencias-tierra" }).huespedes).toBe(24);
    expect(dataOf({ ...valid, huespedes: 1 }).huespedes).toBe(1);
  });

  // Change medios-la-casa (D-9): the house sleeps 10 (owner's listing); experience groups keep 24.
  it("caps a stay at 10 guests and leaves experience groups at 24", () => {
    for (const origen of ["inicio", "reservar", "propuesta"] as const) {
      expect(dataOf({ ...valid, origen, huespedes: 10 }).huespedes, origen).toBe(10);
      expect(fieldsOf({ ...valid, origen, huespedes: 11 }), origen).toEqual({ huespedes: "out_of_range" });
    }
    for (const origen of ["experiencias-agua", "experiencias-tierra"] as const) {
      expect(dataOf({ ...valid, origen, huespedes: 11 }).huespedes, origen).toBe(11);
      expect(dataOf({ ...valid, origen, huespedes: 24 }).huespedes, origen).toBe(24);
    }
  });

  it("stores an empty or missing huéspedes as null (OQ-11)", () => {
    expect(dataOf({ ...valid, huespedes: "" }).huespedes).toBeNull();
    expect(dataOf({ ...valid, huespedes: null }).huespedes).toBeNull();
    expect(dataOf(omit(valid, "huespedes")).huespedes).toBeNull();
    expect(dataOf({ ...valid, huespedes: "3" }).huespedes).toBe(3);
  });

  // Change paquetes-panel (design D-5): zod checks the key FORMAT only; whether the key names a
  // package of the form's world is the handler's D1 check (tests/unit/solicitud-paquete.test.ts).
  it("accepts only well-formed package keys", () => {
    expect(dataOf({ ...valid, paquete: "paquete-inventado" }).paquete).toBe("paquete-inventado");
    expect(fieldsOf({ ...valid, paquete: "Pinturas rupestres" })).toEqual({ paquete: "unknown" });
    for (const key of PAQUETE_KEYS) expect(dataOf({ ...valid, paquete: key }).paquete).toBe(key);
    expect(dataOf({ ...valid, paquete: "" }).paquete).toBeNull();
  });

  it("enforces the OQ-22 length limits", () => {
    expect(fieldsOf({ ...valid, nombre: "" })).toHaveProperty("nombre");
    expect(fieldsOf({ ...valid, nombre: "   " })).toHaveProperty("nombre");
    expect(fieldsOf({ ...valid, nombre: "a".repeat(121) })).toHaveProperty("nombre");
    expect(dataOf({ ...valid, nombre: "a".repeat(120) }).nombre).toHaveLength(120);

    expect(fieldsOf({ ...valid, correo: "no-es-correo" })).toHaveProperty("correo");
    expect(fieldsOf({ ...valid, correo: "" })).toHaveProperty("correo");
    const local = "a".repeat(64);
    const longMail = `${local}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(59)}.mx`; // 255 chars
    expect(longMail).toHaveLength(255);
    expect(fieldsOf({ ...valid, correo: longMail })).toEqual({ correo: "too_long" });
    expect(dataOf({ ...valid, correo: longMail.slice(1) }).correo).toHaveLength(254);

    expect(fieldsOf({ ...valid, telefono: "1".repeat(41) })).toHaveProperty("telefono");
    expect(dataOf({ ...valid, telefono: "1".repeat(40) }).telefono).toHaveLength(40);
    expect(dataOf({ ...valid, telefono: "" }).telefono).toBeNull();

    expect(fieldsOf({ ...valid, mensaje: "m".repeat(2001) })).toHaveProperty("mensaje");
    expect(dataOf({ ...valid, mensaje: "m".repeat(2000) }).mensaje).toHaveLength(2000);
  });

  it("requires origen and idioma from their closed lists", () => {
    expect(fieldsOf({ ...valid, origen: "otro" })).toHaveProperty("origen");
    expect(fieldsOf({ ...valid, idioma: "pt" })).toHaveProperty("idioma");
    for (const origen of ["inicio", "reservar", "experiencias-agua", "experiencias-tierra", "propuesta"]) {
      expect(dataOf({ ...valid, origen }).origen).toBe(origen);
    }
    for (const idioma of LOCALES) expect(dataOf({ ...valid, idioma }).idioma).toBe(idioma);
  });

  it("requires real ISO calendar dates", () => {
    expect(fieldsOf({ ...valid, llegada: "2027-02-30" })).toHaveProperty("llegada");
    expect(fieldsOf({ ...valid, llegada: "10/03/2027" })).toHaveProperty("llegada");
    expect(fieldsOf({ ...valid, salida: "" })).toHaveProperty("salida");
    expect(fieldsOf(omit(valid, "llegada"))).toHaveProperty("llegada");
  });

  it("passes propuesta_slug through for the handler's existence check", () => {
    expect(dataOf({ ...valid, origen: "propuesta", propuesta_slug: "abc123abc123abc123abc123" }).propuesta_slug).toBe(
      "abc123abc123abc123abc123",
    );
    expect(dataOf({ ...valid, propuesta_slug: "" }).propuesta_slug).toBeNull();
  });

  it("defaults turnstileToken and sitio_web to empty strings (OQ-12)", () => {
    const data = dataOf(omit(valid, "turnstileToken", "sitio_web"));
    expect(data.turnstileToken).toBe("");
    expect(data.sitio_web).toBe("");
  });

  it("trims text fields", () => {
    expect(dataOf({ ...valid, nombre: "  Ana  ", correo: " delivered@resend.dev " })).toMatchObject({
      nombre: "Ana",
      correo: "delivered@resend.dev",
    });
  });

  it("rejects a non-object body", () => {
    expect(parseSolicitud(null).ok).toBe(false);
    expect(parseSolicitud([valid]).ok).toBe(false);
  });
});

describe("paquetes", () => {
  it("has the seven OQ-10 stable keys", () => {
    expect([...PAQUETE_KEYS]).toEqual([
      "bautismo-de-buceo",
      "pecios-y-arrecife",
      "mar-abierto",
      "sierra-de-la-laguna",
      "pinturas-rupestres",
      "volcan-tres-virgenes",
      "aun-no-se",
    ]);
    expect(isPaquete("pinturas-rupestres")).toBe(true);
    expect(isPaquete("Pinturas rupestres")).toBe(false);
  });

  it("labels each key from the dictionary of the language", () => {
    expect(paqueteLabel("pinturas-rupestres", getDictionary("es"))).toBe("Pinturas rupestres");
    expect(paqueteLabel("pinturas-rupestres", getDictionary("en"))).toBe("Cave paintings");
    expect(paqueteLabel("bautismo-de-buceo", getDictionary("es"))).toBe("Bautismo de buceo");
    expect(paqueteLabel("aun-no-se", getDictionary("es"))).toBe(getDictionary("es").form.aunNoSe);
    for (const lang of LOCALES) {
      for (const key of PAQUETE_KEYS) expect(paqueteLabel(key, getDictionary(lang)), `${lang} ${key}`).toMatch(/\S/);
    }
  });
});
