import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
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
    /** ISO date YYYY-MM-DD, after llegada (checked by the zod schema). */
    salida: text("salida").notNull(),
    /** 1–24 or null (OQ-11). */
    huespedes: integer("huespedes"),
    /** Stable package key (OQ-10, src/lib/paquetes.ts). */
    paquete: text("paquete"),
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
  },
  () => [check("propuestas_idioma_check", inList("idioma", IDIOMAS))],
);

export type Solicitud = typeof solicitudes.$inferSelect;
export type NewSolicitud = typeof solicitudes.$inferInsert;
export type Propuesta = typeof propuestas.$inferSelect;
