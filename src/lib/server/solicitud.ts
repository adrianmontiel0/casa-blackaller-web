import { hayEmpalme } from "@/db/bloqueos";
import { getDb } from "@/db/client";
import { obtenerTemporada, salidaPublica } from "@/db/comercial";
import { todayInMazatlan } from "@/lib/fechas";
import { paquetePorClave } from "@/db/paquetes";
import { propuestaIdPorSlug } from "@/db/propuestas";
import { insertSolicitud, setCorreoError } from "@/db/solicitudes";
import { AUN_NO_SE, mundoDeOrigen, textoEn } from "@/lib/validation/paquete";
import { IDIOMAS, parseSolicitud, type Idioma, type SolicitudInput } from "@/lib/validation/solicitud";
import { guestEmail, ownerEmail, type EmailContext } from "./email-templates";
import { readSolicitudEnv, type SolicitudEnv } from "./env";
import { isHoneypotFilled } from "./honeypot";
import { json, readBody, sameOrigin } from "./http";
import { newId } from "./ids";
import { formatFrom, sendEmail, type MailRecorder, type SendResult } from "./resend";
import { verifyTurnstile } from "./turnstile";
import { safeErrorSummary } from "./log";

// POST /api/solicitud core (RD-11: extends the step order and IntakeDeps of
// T/src/lib/server/reservations.ts). Pure: bindings and secrets arrive in `env`, every network call
// goes through `deps.fetch`, so the handler test drives it against real local D1 and the real
// Turnstile siteverify. The order is fixed by the inquiry-api spec and stops at the first failure:
//  1 method · 2 same origin · 3 size · 4 JSON · 5 zod · 6 bindings/secrets (503) · 7 Turnstile
//  · 8 honeypot · 9 propuesta_slug · 9b availability (adm-2.7) · 10 INSERT (500) · 11 two emails
//  · 12 correo_error · 13 200 {id}
// Step 9b (design D-8): except for scheduled expeditions, any block over [llegada, salida) → 400 {llegada:"no_disponible"};
// with a propuesta_slug, that proposal's own block and Airbnb's echo of it are excluded (D-7,
// NULL-safe). A read error fails closed (500 storage), like step 9. It sits after Turnstile.
// Step 9a (change paquetes-panel, design D-5): a paquete other than "aun-no-se" must be a package
// stored in D1 (`paquetes.clave`) and, from an experience form, of that page's world → else 400
// {paquete:"unknown"}. A hidden package is still accepted (the visitor may have loaded the page before
// the owner hid it). The six original keys were seeded under the same keys (migration 0006), so the
// old forms and every stored request keep working. A read error fails closed (500 storage).

export type SolicitudDeps = {
  fetch: typeof fetch;
  /** Receives the emails when RESEND_API_KEY is absent outside production (P-07, OQ-16). */
  recorder?: MailRecorder;
  now?: () => Date;
};

/** What `correo_error` stores for the two send results; null when both went out. */
export function correoError(owner: SendResult, guest: SendResult): string | null {
  if (owner.ok && guest.ok) return owner.recorded && guest.recorded ? "mock_testing_authorized" : null;
  const reason = (r: SendResult) => (r.ok ? "ok" : r.error);
  return `owner:${reason(owner)};guest:${reason(guest)}`;
}

export async function handleSolicitud(req: Request, env: SolicitudEnv, deps: SolicitudDeps): Promise<Response> {
  if (req.method !== "POST") return json(405, { error: "method" });
  if (!sameOrigin(req)) return json(403, { error: "origin" });
  const raw = await readBody(req);
  if (raw === null) return json(413, { error: "too_large" });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "invalid_json" });
  }
  const parsed = parseSolicitud(body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  const input = parsed.data;

  const ready = readSolicitudEnv(env);
  if (!ready) return json(503, { error: "unavailable" });

  const human = await verifyTurnstile(deps.fetch, ready.turnstileSecret, input.turnstileToken, req.headers.get("cf-connecting-ip"));
  if (!human) return json(403, { error: "turnstile" });

  // A filled honeypot looks like a success to the bot: a fresh id, nothing stored, nothing sent.
  if (isHoneypotFilled(input.sitio_web)) return json(200, { id: newId() });

  const db = getDb(ready.db);
  let excluirPropuestaId: number | undefined;
  if (input.propuesta_slug !== null) {
    let propuestaId: number | null;
    try {
      propuestaId = await propuestaIdPorSlug(db, input.propuesta_slug);
    } catch (err) {
      console.error(`solicitud: propuesta lookup failed: ${safeErrorSummary(err)}`);
      return json(500, { error: "storage" });
    }
    if (propuestaId === null) return json(400, { error: "validation", fields: { propuesta_slug: "unknown" } });
    excluirPropuestaId = propuestaId;
  }

  let paqueteNombres: Partial<Record<Idioma, string>> | undefined;
  if (input.paquete !== null && input.paquete !== AUN_NO_SE) {
    let fila: Awaited<ReturnType<typeof paquetePorClave>>;
    try {
      fila = await paquetePorClave(db, input.paquete);
    } catch (err) {
      console.error(`solicitud: paquete lookup failed: ${safeErrorSummary(err)}`);
      return json(500, { error: "storage" });
    }
    const mundo = mundoDeOrigen(input.origen);
    if (fila === null || (mundo !== null && fila.mundo !== mundo)) {
      return json(400, { error: "validation", fields: input.salida_id ? { salida_id: "unknown" } : { paquete: "unknown" } });
    }
    const elegido = fila;
    paqueteNombres = Object.fromEntries(IDIOMAS.map((l) => [l, textoEn(elegido, "nombre", l) ?? elegido.nombre_es]));
  }

  const id = newId();
  const now = (deps.now ?? (() => new Date()))();
  let solicitud: SolicitudInput;
  let temporada: EmailContext["temporada"];
  if (input.salida_id !== undefined) {
    try {
      const salida = await salidaPublica(db, input.salida_id, todayInMazatlan(now));
      if (!salida?.admiteSolicitudes || salida.clave !== input.paquete || salida.mundo !== mundoDeOrigen(input.origen)) {
        return json(400, { error: "validation", fields: { salida_id: "unknown" } });
      }
      if (input.huespedes === null || (salida.plazas !== null && input.huespedes > salida.plazas)) {
        return json(400, { error: "validation", fields: { salida_id: "capacity" } });
      }
      const periodo = await obtenerTemporada(db, salida.temporadaId);
      if (!periodo) return json(400, { error: "validation", fields: { salida_id: "unknown" } });
      temporada = { etiqueta: periodo.etiqueta, anio: periodo.anio };
      solicitud = { ...input, llegada: salida.inicio, salida: salida.fin };
    } catch (err) {
      console.error(`solicitud: salida lookup failed: ${safeErrorSummary(err)}`);
      return json(500, { error: "storage" });
    }
  } else {
    solicitud = input;
    try {
      const ocupado = await hayEmpalme(db, input.llegada, input.salida, excluirPropuestaId === undefined ? {} : { excluirPropuestaId });
      if (ocupado) return json(400, { error: "validation", fields: { llegada: "no_disponible" } });
    } catch (err) {
      console.error(`solicitud: availability check failed: ${safeErrorSummary(err)}`);
      return json(500, { error: "storage" });
    }
  }
  try {
    if (!(await insertSolicitud(db, toRow(solicitud, id, now)))) {
      return json(400, { error: "validation", fields: { salida_id: "unknown" } });
    }
  } catch (err) {
    console.error(`solicitud: insert failed: ${safeErrorSummary(err)}`);
    return json(500, { error: "storage" });
  }

  const ctx: EmailContext = {
    id,
    siteUrl: ready.siteUrl,
    ownerEmail: ready.ownerEmail,
    from: formatFrom(ready.fromName, ready.fromEmail),
    temporada,
    ...(paqueteNombres ? { paqueteNombres } : {}),
  };
  const transport = { fetch: deps.fetch, apiKey: ready.resendApiKey, siteEnv: ready.siteEnv, recorder: deps.recorder };
  const owner = await sendEmail(transport, ownerEmail(solicitud, ctx));
  const guest = await sendEmail(transport, guestEmail(solicitud, ctx));

  // The inquiry is already stored: an email failure is recorded on the row, never surfaced.
  const outcome = correoError(owner, guest);
  if (outcome !== null) {
    if (outcome !== "mock_testing_authorized") console.error(`solicitud: ${id} email ${outcome}`);
    try {
      await setCorreoError(db, id, outcome);
    } catch (err) {
      console.error(`solicitud: ${id} correo_error update failed: ${safeErrorSummary(err)}`);
    }
  }
  return json(200, { id });
}

function toRow(s: SolicitudInput, id: string, now: Date) {
  return {
    id,
    creado_en: now.toISOString(),
    origen: s.origen,
    idioma: s.idioma,
    nombre: s.nombre,
    correo: s.correo,
    telefono: s.telefono,
    llegada: s.llegada,
    salida: s.salida,
    huespedes: s.huespedes,
    paquete: s.paquete,
    salidaId: s.salida_id ?? null,
    propuesta_slug: s.propuesta_slug,
    mensaje: s.mensaje,
  };
}
