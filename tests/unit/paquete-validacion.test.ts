// @prod-safe — pure functions only: validation, key derivation and the display/fallback rule; no I/O.
// Change paquetes-panel (design D-2, D-4, D-5): the panel body of a package (Spanish required, every
// other language and the three details optional, length caps, control characters), the order body,
// the stable key from the Spanish name, the per-field Spanish fallback, and the inquiry's paquete
// FORMAT (existence in D1 is the handler's step 9a, tests/unit/solicitud-paquete.test.ts).
import { describe, expect, it } from "vitest";
import { paquetePublico } from "@/db/paquetes";
import { getDictionary } from "@/i18n/dictionary";
import { AUN_NO_SE, etiquetaPaquete, esClave, isPaquete, paqueteLabel, PAQUETE_KEYS } from "@/lib/paquetes";
import {
  claveBase,
  COLUMNAS_TEXTO,
  mundoDeOrigen,
  PAQUETE_LIMITS,
  parseOrden,
  parsePaquete,
  textoEn,
  type ColumnaPaquete,
} from "@/lib/validation/paquete";
import { parseSolicitud } from "@/lib/validation/solicitud";

const vacio = Object.fromEntries(COLUMNAS_TEXTO.map((c) => [c, ""])) as Record<ColumnaPaquete, string>;
const valido = { ...vacio, mundo: "agua", activo: true, nombre_es: "Snorkel en la bahía", descripcion_es: "Una mañana tranquila en el agua." };

const campos = (body: unknown) => {
  const r = parsePaquete(body);
  if (r.ok) throw new Error("expected a refusal");
  return r.fields;
};
const datos = (body: unknown) => {
  const r = parsePaquete(body);
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.fields)}`);
  return r.data;
};

describe("parsePaquete", () => {
  it("accepts Spanish nombre + descripción alone; every empty optional text is stored as NULL", () => {
    const d = datos(valido);
    expect(d.mundo).toBe("agua");
    expect(d.activo).toBe(true);
    expect(d.nombre_es).toBe("Snorkel en la bahía");
    for (const c of COLUMNAS_TEXTO.filter((c) => c !== "nombre_es" && c !== "descripcion_es")) expect(d[c], c).toBeNull();
  });

  it("treats missing and null optional fields like empty ones, and trims every text", () => {
    const d = datos({ mundo: "tierra", activo: false, nombre_es: "  Cañón  ", descripcion_es: " Texto. ", duracion_es: "  medio día ", nivel_en: null });
    expect(d).toMatchObject({ mundo: "tierra", activo: false, nombre_es: "Cañón", descripcion_es: "Texto.", duracion_es: "medio día", nivel_en: null, incluye_de: null });
  });

  it("requires the Spanish nombre and descripción (missing, empty or blank)", () => {
    expect(campos({ ...valido, nombre_es: "" })).toEqual({ nombre_es: "required" });
    expect(campos({ ...valido, descripcion_es: "   " })).toEqual({ descripcion_es: "required" });
    const sin: Record<string, unknown> = { ...valido };
    delete sin["nombre_es"];
    delete sin["descripcion_es"];
    expect(campos(sin)).toEqual({ nombre_es: "required", descripcion_es: "required" });
  });

  it("does not require any English, French or German text", () => {
    expect(parsePaquete({ ...valido, nombre_en: "", nombre_fr: "", nombre_de: "", descripcion_en: "" }).ok).toBe(true);
  });

  it("caps every field in every language at its limit (too_long one past it)", () => {
    for (const c of COLUMNAS_TEXTO) {
      const campo = c.slice(0, c.lastIndexOf("_")) as keyof typeof PAQUETE_LIMITS;
      const max = PAQUETE_LIMITS[campo];
      expect(parsePaquete({ ...valido, [c]: "a".repeat(max) }).ok, `${c} at ${max}`).toBe(true);
      expect(campos({ ...valido, [c]: "a".repeat(max + 1) }), c).toEqual({ [c]: "too_long" });
    }
    expect(PAQUETE_LIMITS).toEqual({ nombre: 80, descripcion: 400, duracion: 60, nivel: 60, incluye: 200 });
  });

  it("refuses line breaks outside descripción and control characters anywhere", () => {
    expect(campos({ ...valido, nombre_es: "Uno\nDos" })).toEqual({ nombre_es: "invalid" });
    expect(campos({ ...valido, incluye_fr: "a\tb" })).toEqual({ incluye_fr: "invalid" });
    expect(campos({ ...valido, descripcion_en: "a\u0007b" })).toEqual({ descripcion_en: "invalid" });
    expect(datos({ ...valido, descripcion_es: "Línea uno.\nLínea dos." }).descripcion_es).toBe("Línea uno.\nLínea dos.");
  });

  it("refuses an unknown world, a non-boolean activo, a non-string text and a non-object body", () => {
    expect(campos({ ...valido, mundo: "aire" })).toEqual({ mundo: "invalid" });
    expect(campos({ ...valido, activo: "si" })).toEqual({ activo: "invalid" });
    expect(campos({ ...valido, nivel_es: 3 })).toEqual({ nivel_es: "invalid" });
    expect(campos([])).toEqual({ form: "invalid" });
    expect(campos(null)).toEqual({ form: "invalid" });
  });

  it("ignores unknown keys (clave, orden and id are never taken from the body)", () => {
    const d = datos({ ...valido, clave: "otra", orden: 99, id: 5 }) as Record<string, unknown>;
    expect(d["clave"]).toBeUndefined();
    expect(d["orden"]).toBeUndefined();
  });
});

describe("parseOrden", () => {
  it("accepts one world and a non-empty list of distinct positive integers", () => {
    expect(parseOrden({ mundo: "tierra", ids: [3, 1, 2] })).toEqual({ mundo: "tierra", ids: [3, 1, 2] });
  });
  it("refuses a bad world, an empty list, repeats, non-integers and non-objects", () => {
    for (const body of [{ mundo: "x", ids: [1] }, { mundo: "agua", ids: [] }, { mundo: "agua", ids: [1, 1] }, { mundo: "agua", ids: [1.5] }, { mundo: "agua", ids: [0] }, { mundo: "agua", ids: ["1"] }, { ids: [1] }, [], null])
      expect(parseOrden(body), JSON.stringify(body)).toBeNull();
  });
});

describe("claveBase (the stable key of a new package)", () => {
  it("is the lowercase ASCII slug of the Spanish name", () => {
    expect(claveBase("Volcán de las Tres Vírgenes")).toBe("volcan-de-las-tres-virgenes");
    expect(claveBase("  Buceo nocturno · 2 tanques! ")).toBe("buceo-nocturno-2-tanques");
    expect(claveBase("Señor Ñandú")).toBe("senor-nandu");
  });
  it("stays within 60 characters without a trailing dash, and is always a valid key", () => {
    const k = claveBase(`${"palabra ".repeat(20)}fin`);
    expect(k.length).toBeLessThanOrEqual(60);
    expect(k.endsWith("-")).toBe(false);
    expect(esClave(k)).toBe(true);
  });
  it("falls back to 'paquete' when nothing survives, and never produces aun-no-se", () => {
    expect(claveBase("¡¿?!")).toBe("paquete");
    expect(claveBase("Aún no sé")).toBe("paquete");
  });
});

describe("textoEn / paquetePublico (design D-4: per-field Spanish fallback)", () => {
  const fila = {
    clave: "prueba",
    nombre_es: "Snorkel",
    nombre_en: "Snorkelling",
    nombre_fr: null,
    nombre_de: "   ",
    descripcion_es: "Descripción.",
    descripcion_en: null,
    duracion_es: "medio día",
    duracion_en: "half a day",
    nivel_es: null,
    nivel_en: null,
    incluye_es: "equipo",
    incluye_en: null,
  };
  it("uses the page language when captured, else Spanish (blank counts as empty)", () => {
    expect(textoEn(fila, "nombre", "en")).toBe("Snorkelling");
    expect(textoEn(fila, "nombre", "fr")).toBe("Snorkel");
    expect(textoEn(fila, "nombre", "de")).toBe("Snorkel");
    expect(textoEn(fila, "nivel", "en")).toBeNull();
  });
  it("lists only the captured details, in the order duración · nivel · incluye", () => {
    expect(paquetePublico(fila, "en")).toEqual({ clave: "prueba", nombre: "Snorkelling", descripcion: "Descripción.", detalles: ["half a day", "equipo"] });
    expect(paquetePublico(fila, "es").detalles).toEqual(["medio día", "equipo"]);
    expect(paquetePublico({ clave: "x", nombre_es: "A", descripcion_es: "B" }, "fr").detalles).toEqual([]);
  });
});

describe("inquiry paquete (format only; D1 existence is step 9a of the handler)", () => {
  const base = { nombre: "Ana", correo: "ana@example.com", llegada: "2027-03-10", salida: "2027-03-14", origen: "experiencias-agua", idioma: "es" };
  const paquete = (v: unknown) => {
    const r = parseSolicitud({ ...base, paquete: v });
    return r.ok ? r.data.paquete : r.fields["paquete"];
  };
  it("accepts any well-formed key (the original six, aun-no-se, a new panel key) and stores '' as null", () => {
    for (const key of PAQUETE_KEYS) expect(paquete(key)).toBe(key);
    expect(paquete("buceo-nocturno-2")).toBe("buceo-nocturno-2");
    expect(paquete("")).toBeNull();
  });
  it("refuses a label, uppercase, spaces, a non-string and an over-long key with 'unknown'", () => {
    for (const v of ["Pinturas rupestres", "Mar-Abierto", "mar_abierto", "-x", 5, "a".repeat(81)]) expect(paquete(v), String(v)).toBe("unknown");
  });
  it("maps the experience origins to their world, the stay forms to none", () => {
    expect(mundoDeOrigen("experiencias-agua")).toBe("agua");
    expect(mundoDeOrigen("experiencias-tierra")).toBe("tierra");
    expect(mundoDeOrigen("reservar")).toBeNull();
  });
});

describe("labels of stored keys (backward compatibility, design D-5)", () => {
  const es = getDictionary("es");
  it("prefers the D1 name, then the dictionary label of an original key, then the key itself", () => {
    expect(etiquetaPaquete("mar-abierto", es, "Mar abierto (nuevo nombre)")).toBe("Mar abierto (nuevo nombre)");
    expect(etiquetaPaquete("mar-abierto", es)).toBe("Mar abierto");
    expect(etiquetaPaquete(AUN_NO_SE, getDictionary("en"))).toBe(getDictionary("en").form.aunNoSe);
    expect(etiquetaPaquete("buceo-nocturno", es)).toBe("buceo-nocturno");
  });
  it("keeps the six original keys and their labels in all four languages", () => {
    expect(isPaquete("pinturas-rupestres")).toBe(true);
    expect(isPaquete("buceo-nocturno")).toBe(false);
    expect(paqueteLabel("pinturas-rupestres", getDictionary("en"))).toBe("Cave paintings");
  });
});
