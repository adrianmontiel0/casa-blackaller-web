import { sql } from "drizzle-orm";
import { estadosSalida, estadosTemporada } from "@/lib/comercial";
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { ORIGENES_BLOQUEO, TIPOS_AIRBNB } from "@/lib/validation/bloqueo";
import { ESTADOS_TRADUCCION, IDIOMAS_RESENA } from "@/lib/validation/resena";
import { RESULTADOS_PAGO_STRIPE } from "@/lib/pago";
import { MUNDOS } from "@/lib/validation/paquete";
import { ESTADOS, IDIOMAS, ORIGENES } from "@/lib/validation/solicitud";

// D1 schema (RD-24, design "Data model"). Migrations are generated from this file by
// `npm run db:generate` (drizzle-kit) into migrations/ and applied by wrangler
// (`npm run db:migrate:local`). Column names are the Spanish names of R05 / R07.

export { ESTADOS, IDIOMAS, ORIGENES, type Estado, type Idioma, type Origen } from "@/lib/validation/solicitud";

const inList = (column: string, values: readonly string[]) =>
  sql.raw(`${column} IN (${values.map((v) => `'${v}'`).join(", ")})`);

/** One inquiry from any public form (R05 §Backend), plus the email outcome (`correo_error`). */
export const solicitudes = sqliteTable(
  "solicitudes",
  {
    /** nanoid(21), URL-safe and unguessable (OQ-1). */
    id: text("id").primaryKey(),
    /** ISO-8601 UTC. */
    creado_en: text("creado_en").notNull(),
    origen: text("origen", { enum: ORIGENES }).notNull(),
    idioma: text("idioma", { enum: IDIOMAS }).notNull(),
    nombre: text("nombre").notNull(),
    correo: text("correo").notNull(),
    telefono: text("telefono"),
    /** ISO date YYYY-MM-DD. */
    llegada: text("llegada").notNull(),
    /** Exclusive checkout for stays. With salidaId, inclusive expedition end (may equal llegada). */
    salida: text("salida").notNull(),
    /** 1–24 or null (OQ-11). */
    huespedes: integer("huespedes"),
    /** Stable package key (OQ-10, src/lib/paquetes.ts). */
    paquete: text("paquete"),
    salidaId: integer("salida_id").references(() => paqueteSalidas.id, { onDelete: "restrict" }),
    /** propuestas.slug, checked by the handler. */
    propuesta_slug: text("propuesta_slug"),
    mensaje: text("mensaje"),
    estado: text("estado", { enum: ESTADOS }).notNull().default("nueva"),
    /** null, `mock_testing_authorized`, or `owner:<reason>;guest:<reason>`. */
    correo_error: text("correo_error"),
  },
  (t) => [
    check("solicitudes_origen_check", inList("origen", ORIGENES)),
    check("solicitudes_idioma_check", inList("idioma", IDIOMAS)),
    check("solicitudes_estado_check", inList("estado", ESTADOS)),
    index("solicitudes_creado_en_idx").on(t.creado_en),
    index("solicitudes_salida_id_idx").on(t.salidaId),
    index("solicitudes_paquete_idx").on(t.paquete),
    index("solicitudes_estado_creado_en_idx").on(t.estado, t.creado_en),
    index("solicitudes_origen_creado_en_idx").on(t.origen, t.creado_en),
  ],
);

/** A private proposal (R07 §Detalle). JSON columns are stored as TEXT. */
export const propuestas = sqliteTable(
  "propuestas",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** nanoid(24), unguessable. */
    slug: text("slug").notNull().unique(),
    idioma: text("idioma", { enum: IDIOMAS }).notNull(),
    grupo: text("grupo"),
    /** JSON `{llegada, salida}` (ISO dates). */
    fechas: text("fechas", { mode: "json" }).$type<{ llegada: string; salida: string }>(),
    personas: integer("personas"),
    noches: integer("noches"),
    /** JSON `[{titulo, texto}]`. */
    itinerario: text("itinerario", { mode: "json" }).$type<{ titulo: string; texto: string }[]>(),
    /** JSON `[{concepto, monto (integer centavos), moneda}]`. */
    conceptos: text("conceptos", { mode: "json" }).$type<{ concepto: string; monto: number; moneda: "MXN" | "USD" }[]>(),
    /** JSON `{monto, moneda}`. */
    total: text("total", { mode: "json" }).$type<{ monto: number; moneda: "MXN" | "USD" }>(),
    incluye: text("incluye"),
    no_incluye: text("no_incluye"),
    /** ISO date, compared in America/Mazatlan. */
    vigente_hasta: text("vigente_hasta"),
    creado_en: text("creado_en").notNull(),
    actualizado_en: text("actualizado_en").notNull(),
    activa: integer("activa", { mode: "boolean" }).notNull().default(true),
    /**
     * Confirmed booking (design D-1): materialised as one `bloqueos` row (origen 'propuesta') written
     * in the same db.batch as the flag. Independent of `activa`; a duplicate starts unconfirmed.
     */
    confirmada: integer("confirmada", { mode: "boolean" }).notNull().default(false),
    /**
     * Deposit percentage 1..100 (change propuesta-documento-anticipo, design D-2). Existing rows read
     * 50 through the DEFAULT; the range is enforced by parsePropuesta, the only writer (no CHECK:
     * drizzle-kit would rebuild the table).
     */
    anticipo_pct: integer("anticipo_pct").notNull().default(50),
    /** ISO date the saldo is due, or null (always null at 100 %). Informative only. */
    saldo_fecha: text("saldo_fecha"),
  },
  () => [check("propuestas_idioma_check", inList("idioma", IDIOMAS))],
);

/**
 * The single occupancy table (design D-1): manual blocks, imported Airbnb events and confirmed
 * proposals. Each covers the nights [llegada, salida) (design D-2). No foreign keys (project
 * convention); `propuesta_id` is UNIQUE so a confirmation is an upsert.
 */
export const bloqueos = sqliteTable(
  "bloqueos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    origen: text("origen", { enum: ORIGENES_BLOQUEO }).notNull(),
    /** ISO date YYYY-MM-DD (first night). */
    llegada: text("llegada").notNull(),
    /** ISO date YYYY-MM-DD (free departure day), after llegada. */
    salida: text("salida").notNull(),
    /** Internal note (<= 500), manual blocks only; never exported, never public. */
    nota: text("nota"),
    /** iCal UID of an imported event (informational). */
    uid: text("uid"),
    /** Set iff origen = 'propuesta'. */
    propuesta_id: integer("propuesta_id").unique(),
    /** Set iff origen = 'airbnb' (design D-3 / D-17 classification). */
    tipo_airbnb: text("tipo_airbnb", { enum: TIPOS_AIRBNB }),
    creado_en: text("creado_en").notNull(),
    actualizado_en: text("actualizado_en").notNull(),
  },
  (t) => [
    check("bloqueos_origen_check", inList("origen", ORIGENES_BLOQUEO)),
    check("bloqueos_rango_check", sql`salida > llegada`),
    check("bloqueos_propuesta_check", sql`(origen = 'propuesta') = (propuesta_id IS NOT NULL)`),
    check("bloqueos_tipo_airbnb_check", inList("tipo_airbnb", TIPOS_AIRBNB)),
    check("bloqueos_airbnb_check", sql`(origen = 'airbnb') = (tipo_airbnb IS NOT NULL)`),
    index("bloqueos_llegada_salida_idx").on(t.llegada, t.salida),
    index("bloqueos_origen_idx").on(t.origen),
  ],
);

/**
 * Nights the owner freed on the site, kept so Airbnb's echo of them is not re-imported (design
 * D-17). Not an occupancy table: only the sync reads it.
 */
export const liberaciones = sqliteTable(
  "liberaciones",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    llegada: text("llegada").notNull(),
    salida: text("salida").notNull(),
    creado_en: text("creado_en").notNull(),
  },
  (t) => [check("liberaciones_rango_check", sql`salida > llegada`), index("liberaciones_salida_idx").on(t.salida)],
);

/**
 * Singleton settings row (id = 1, seeded by migration 0001 with a random export token). Every setter
 * writes only its own column group plus actualizado_en (design D-1).
 */
export const ajustes = sqliteTable(
  "ajustes",
  {
    id: integer("id").primaryKey(),
    ical_import_url: text("ical_import_url"),
    ical_export_token: text("ical_export_token").notNull(),
    sync_ultima_en: text("sync_ultima_en"),
    sync_ultimo_resultado: text("sync_ultimo_resultado", { enum: ["ok", "error"] }),
    /** SyncDetalle (src/lib/validation/calendario.ts). */
    sync_ultimo_detalle: text("sync_ultimo_detalle"),
    sync_ultimos_eventos: integer("sync_ultimos_eventos"),
    /** Hundredths: 4.98 is 498. */
    airbnb_calificacion: integer("airbnb_calificacion"),
    airbnb_resenas: integer("airbnb_resenas"),
    airbnb_url: text("airbnb_url"),
    sello_superanfitrion: integer("sello_superanfitrion", { mode: "boolean" }).notNull().default(false),
    sello_luxe: integer("sello_luxe", { mode: "boolean" }).notNull().default(false),
    actualizado_en: text("actualizado_en").notNull(),
    /**
     * Payment data the owner captures in /panel/ajustes (Run 4 item 8, design D-3). NULL = not
     * captured: the proposal's transfer block needs banco + beneficiario + CLABE, its WhatsApp button
     * the number (D-4). Validated by parseDatosPago (src/lib/validation/pago.ts), the only writer.
     */
    pago_banco: text("pago_banco"),
    pago_beneficiario: text("pago_beneficiario"),
    /** 18 digits with a valid control digit. */
    pago_clabe: text("pago_clabe"),
    /** Digits only, country code included (10–15). */
    pago_whatsapp: text("pago_whatsapp"),
    /**
     * "Cómo llegar" (change como-llegar, design D-4): the transfer time from each airport, short free
     * text the owner captures ("25 min"). NULL = not captured: the home shows the airport without a time.
     */
    traslado_lap: text("traslado_lap"),
    traslado_sjd: text("traslado_sjd"),
    traslado_lto: text("traslado_lto"),
    /**
     * The house's exact location (change como-llegar, design D-5): a Google Maps link (https,
     * google.com/maps · maps.app.goo.gl · goo.gl/maps) and the access directions (multiline). PRIVATE:
     * read only for a confirmada proposal (src/lib/server/ubicacion.ts); never by the public loaders.
     * Validated by parseDatosLlegada (src/lib/validation/llegada.ts), the only writer.
     */
    ubicacion_url: text("ubicacion_url"),
    ubicacion_indicaciones: text("ubicacion_indicaciones"),
    airbnb_resenas_url: text("airbnb_resenas_url"),
    vrbo_url: text("vrbo_url"),
    vrbo_resenas_url: text("vrbo_resenas_url"),
    vrbo_calificacion: integer("vrbo_calificacion"),
    vrbo_resenas: integer("vrbo_resenas"),
  },
  () => [
    check("vrbo_calificacion_check", sql`vrbo_calificacion BETWEEN 0 AND 1000`),
    check("vrbo_resenas_check", sql`vrbo_resenas >= 0`),
    check("ajustes_singleton_check", sql`id = 1`),
    check("ajustes_sync_resultado_check", sql`sync_ultimo_resultado IN ('ok', 'error')`),
    check("ajustes_calificacion_check", sql`airbnb_calificacion BETWEEN 0 AND 500`),
    check("ajustes_resenas_check", sql`airbnb_resenas >= 0`),
  ],
);

/**
 * Stripe payments received by the webhook (Run 4 item 8, design D-9; change pago-propuesta). One row
 * per paid Checkout Session: `event_id` and `session_id` make a repeated delivery a no-op, and the
 * row is inserted in the SAME D1 batch as the proposal's confirmation (src/lib/server/pago-stripe.ts),
 * so a payment is never recorded without its confirmation or confirmed twice. `resultado` says what
 * the webhook did: `confirmada` (it confirmed the proposal), `ya_confirmada` (it was confirmed
 * already), or a refusal kept for the owner: `monto_distinto`, `moneda_distinta`, `ocupada`,
 * `sin_fechas`, `sin_propuesta`. `monto` is integer centavos as Stripe charged it.
 */
export const pagos_stripe = sqliteTable(
  "pagos_stripe",
  {
    event_id: text("event_id").primaryKey(),
    session_id: text("session_id").notNull().unique(),
    propuesta_id: integer("propuesta_id"),
    monto: integer("monto").notNull(),
    /** ISO 4217 in upper case, as Stripe reported it (MXN). */
    moneda: text("moneda").notNull(),
    resultado: text("resultado", { enum: RESULTADOS_PAGO_STRIPE }).notNull(),
    creado_en: text("creado_en").notNull(),
  },
  (t) => [check("pagos_stripe_resultado_check", inList("resultado", RESULTADOS_PAGO_STRIPE)), index("pagos_stripe_propuesta_idx").on(t.propuesta_id)],
);

/** Guest reviews entered by hand (design D-1, R10). */
export const resenas = sqliteTable(
  "resenas",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** <= 60 characters. */
    nombre: text("nombre").notNull(),
    /** YYYY-MM. */
    fecha: text("fecha").notNull(),
    /** <= 2000 characters. */
    texto: text("texto").notNull(),
    idioma_original: text("idioma_original", { enum: IDIOMAS_RESENA }).notNull(),
    visible: integer("visible", { mode: "boolean" }).notNull().default(true),
    orden: integer("orden").notNull(),
    creado_en: text("creado_en").notNull(),
    actualizado_en: text("actualizado_en").notNull(),
    /** NULL until the owner confirms a legacy source. Keep historical nombre private. */
    plataforma: text("plataforma", { enum: ["airbnb", "vrbo"] }),
    iniciales: text("iniciales"),
    url: text("url"),
  },
  (t) => [
    check("resenas_plataforma_check", sql`plataforma IN ('airbnb','vrbo')`),
    check("resenas_idioma_original_check", inList("idioma_original", IDIOMAS_RESENA)),
    index("resenas_visible_orden_idx").on(t.visible, t.orden),
  ],
);

/** One translation of a review per site language (design D-1, D-9). Removed with its review. */
export const resena_traducciones = sqliteTable(
  "resena_traducciones",
  {
    resena_id: integer("resena_id").notNull(),
    idioma: text("idioma", { enum: IDIOMAS }).notNull(),
    texto: text("texto"),
    estado: text("estado", { enum: ESTADOS_TRADUCCION }).notNull(),
    actualizado_en: text("actualizado_en").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.resena_id, t.idioma] }),
    check("resena_traducciones_idioma_check", inList("idioma", IDIOMAS)),
    check("resena_traducciones_estado_check", inList("estado", ESTADOS_TRADUCCION)),
  ],
);

/**
 * Experience packages edited in /panel/paquetes (change paquetes-panel, design D-1). `clave` is the
 * stable key the paquete select submits and `solicitudes.paquete` stores (OQ-10); it is derived once
 * from the Spanish name and never changes. One column per text field and site language: Spanish
 * nombre/descripcion are required, everything else is NULL when not captured (the public page then
 * falls back to Spanish, or hides a detail never captured; no machine translation). `orden` is the
 * position inside its world. Migration 0006 seeds the six packages of the original site under their
 * original keys. Validated by parsePaquete (src/lib/validation/paquete.ts), the only writer.
 */
export const paquetes = sqliteTable(
  "paquetes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    clave: text("clave").notNull().unique(),
    mundo: text("mundo", { enum: MUNDOS }).notNull(),
    nombre_es: text("nombre_es").notNull(),
    nombre_en: text("nombre_en"),
    nombre_fr: text("nombre_fr"),
    nombre_de: text("nombre_de"),
    descripcion_es: text("descripcion_es").notNull(),
    descripcion_en: text("descripcion_en"),
    descripcion_fr: text("descripcion_fr"),
    descripcion_de: text("descripcion_de"),
    duracion_es: text("duracion_es"),
    duracion_en: text("duracion_en"),
    duracion_fr: text("duracion_fr"),
    duracion_de: text("duracion_de"),
    nivel_es: text("nivel_es"),
    nivel_en: text("nivel_en"),
    nivel_fr: text("nivel_fr"),
    nivel_de: text("nivel_de"),
    incluye_es: text("incluye_es"),
    incluye_en: text("incluye_en"),
    incluye_fr: text("incluye_fr"),
    incluye_de: text("incluye_de"),
    activo: integer("activo", { mode: "boolean" }).notNull().default(true),
    orden: integer("orden").notNull(),
    creado_en: text("creado_en").notNull(),
    actualizado_en: text("actualizado_en").notNull(),
  },
  (t) => [check("paquetes_mundo_check", inList("mundo", MUNDOS)), index("paquetes_mundo_activo_orden_idx").on(t.mundo, t.activo, t.orden)],
);

export const paqueteTemporadas = sqliteTable("paquete_temporadas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  paqueteId: integer("paquete_id").notNull().references(() => paquetes.id, { onDelete: "restrict" }),
  anio: integer("anio"),
  etiqueta: text("etiqueta").notNull().default(""),
  estado: text("estado", { enum: estadosTemporada }).notNull().default("borrador"),
  visible: integer("visible").notNull().default(0),
  notas: text("notas"),
  orden: integer("orden").notNull().default(0),
  creadoEn: text("creado_en").notNull(),
  actualizadoEn: text("actualizado_en").notNull(),
}, (t) => [
  check("temporada_estado", inList("estado", estadosTemporada)),
  check("temporada_anio", sql`(anio IS NULL AND estado IN ('borrador','proximamente','cerrada'))
    OR (typeof(anio) = 'integer' AND anio BETWEEN 1000 AND 9999)`),
  check("temporada_orden", sql`typeof(orden) = 'integer' AND orden >= 0`),
  check("temporada_visible", sql`visible IN (0,1)`),
  uniqueIndex("temporada_identidad").on(t.paqueteId, sql`coalesce(anio,0)`, sql`lower(trim(etiqueta))`),
  index("temporada_orden_idx").on(t.paqueteId, t.orden, t.anio),
]);

export const paqueteSalidas = sqliteTable("paquete_salidas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  temporadaId: integer("temporada_id").notNull().references(() => paqueteTemporadas.id, { onDelete: "restrict" }),
  referencia: text("referencia").notNull().default(""),
  inicio: text("inicio").notNull(),
  fin: text("fin").notNull(),
  capacidad: integer("capacidad"),
  plazas: integer("plazas"),
  estado: text("estado", { enum: estadosSalida }).notNull().default("borrador"),
  precioCentavos: integer("precio_centavos"),
  moneda: text("moneda", { enum: ["MXN", "USD"] }),
  modalidad: text("modalidad", { enum: ["persona", "grupo"] }),
  publicarPrecio: integer("publicar_precio").notNull().default(0),
  visible: integer("visible").notNull().default(0),
  notas: text("notas"),
  creadoEn: text("creado_en").notNull(),
  actualizadoEn: text("actualizado_en").notNull(),
}, (t) => [
  check("salida_estado", inList("estado", estadosSalida)),
  check("salida_fechas", sql`inicio IS date(inicio,'+0 days') AND fin IS date(fin,'+0 days') AND inicio <= fin`),
  check("salida_capacidad", sql`capacidad IS NULL OR (typeof(capacidad) = 'integer' AND capacidad BETWEEN 1 AND 9007199254740991)`),
  check("salida_plazas", sql`plazas IS NULL OR (typeof(plazas) = 'integer' AND plazas BETWEEN 0 AND coalesce(capacidad,9007199254740991))`),
  check("salida_visible", sql`visible IN (0,1) AND publicar_precio IN (0,1)`),
  check("salida_precio", sql`(precio_centavos IS NULL AND moneda IS NULL AND modalidad IS NULL AND publicar_precio = 0)
    OR (typeof(precio_centavos) = 'integer' AND precio_centavos BETWEEN 0 AND 9007199254740991
      AND moneda IS NOT NULL AND moneda IN ('MXN','USD') AND modalidad IS NOT NULL AND modalidad IN ('persona','grupo'))`),
  uniqueIndex("salida_identidad").on(t.temporadaId, t.inicio, t.fin, sql`lower(trim(referencia))`),
]);

export type Solicitud = typeof solicitudes.$inferSelect;
export type NewSolicitud = typeof solicitudes.$inferInsert;
export type Propuesta = typeof propuestas.$inferSelect;
export type Bloqueo = typeof bloqueos.$inferSelect;
export type LiberacionRow = typeof liberaciones.$inferSelect;
export type Ajustes = typeof ajustes.$inferSelect;
export type Resena = typeof resenas.$inferSelect;
export type ResenaTraduccion = typeof resena_traducciones.$inferSelect;
export type PagoStripe = typeof pagos_stripe.$inferSelect;
export type Paquete = typeof paquetes.$inferSelect;
