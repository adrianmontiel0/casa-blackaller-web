import { getAjustes, setDatosLlegada, setDatosPago } from "@/db/ajustes";
import type { Ajustes } from "@/db/schema";
import { parseDatosLlegada, type DatosLlegada } from "@/lib/validation/llegada";
import { parseDatosPago, type DatosPago } from "@/lib/validation/pago";
import type { AccessDeps } from "./access";
import { json } from "./http";
import { PANEL_MAX_BODY_BYTES, ok, preamble, withDb } from "./panel-http";
import type { PanelEnv } from "./panel-solicitudes";

// Panel payment data (Run 4 item 8, design D-2, D-3). One JSON mutation:
//   POST /panel/ajustes/guardar  body {banco, beneficiario, clabe, whatsapp}
//     → 200 the saved values {banco, beneficiario, clabe, whatsapp} (each a string or null)
//     → 400 {error:"validation", fields} (banco / beneficiario "too_long" | "invalid"; clabe "invalid"
//       for a wrong length or control digit; whatsapp "invalid"; form "invalid" for a non-object body)
//       — nothing written
//   POST /panel/ajustes/llegada  body {lap, sjd, lto, mapa, indicaciones}   (change como-llegar, D-4, D-5)
//     → 200 the saved values {lap, sjd, lto, mapa, indicaciones} (each a string or null)
//     → 400 {error:"validation", fields} (lap / sjd / lto / mapa / indicaciones "too_long" | "invalid";
//       mapa "invalid" for anything but an https Google Maps link) — nothing written
// Pipeline (shared, ./panel-http): Access guard (401/403) · POST only (405) · same origin (403) ·
// 16 KiB body (413) · JSON (400) · validation (400) · DB binding (503) · D1 (500).

/** The stored payment columns of the `ajustes` row (the 200 body and the panel page's initial values). */
export function valoresPago(a: Pick<Ajustes, "pago_banco" | "pago_beneficiario" | "pago_clabe" | "pago_whatsapp">): DatosPago {
  return { banco: a.pago_banco, beneficiario: a.pago_beneficiario, clabe: a.pago_clabe, whatsapp: a.pago_whatsapp };
}

export async function handleAjustesPagoGuardar(req: Request, env: PanelEnv, deps: AccessDeps): Promise<Response> {
  const pre = await preamble(req, env, deps, { metodos: ["POST"], maxBytes: PANEL_MAX_BODY_BYTES });
  if (pre instanceof Response) return pre;
  const parsed = parseDatosPago(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  return withDb(
    env,
    async (db) => {
      await setDatosPago(db, parsed.data, new Date());
      return ok(valoresPago(await getAjustes(db)));
    },
    "panel ajustes",
  );
}

/** The stored "cómo llegar" columns (the 200 body and the panel page's initial values). Panel only. */
export function valoresLlegada(
  a: Pick<Ajustes, "traslado_lap" | "traslado_sjd" | "traslado_lto" | "ubicacion_url" | "ubicacion_indicaciones">,
): DatosLlegada {
  return { lap: a.traslado_lap, sjd: a.traslado_sjd, lto: a.traslado_lto, mapa: a.ubicacion_url, indicaciones: a.ubicacion_indicaciones };
}

export async function handleAjustesLlegadaGuardar(req: Request, env: PanelEnv, deps: AccessDeps): Promise<Response> {
  const pre = await preamble(req, env, deps, { metodos: ["POST"], maxBytes: PANEL_MAX_BODY_BYTES });
  if (pre instanceof Response) return pre;
  const parsed = parseDatosLlegada(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  return withDb(
    env,
    async (db) => {
      await setDatosLlegada(db, parsed.data, new Date());
      return ok(valoresLlegada(await getAjustes(db)));
    },
    "panel ajustes llegada",
  );
}
