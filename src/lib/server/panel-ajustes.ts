import { getAjustes, setDatosPago } from "@/db/ajustes";
import type { Ajustes } from "@/db/schema";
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
