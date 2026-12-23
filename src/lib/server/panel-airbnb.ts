import { getAjustes, setAirbnb } from "@/db/ajustes";
import type { Ajustes } from "@/db/schema";
import { pad2 } from "@/i18n/config";
import { parseAirbnb } from "@/lib/validation/airbnb";
import type { AccessDeps } from "./access";
import { json } from "./http";
import { PANEL_MAX_BODY_BYTES, ok, preamble, withDb } from "./panel-http";
import type { PanelEnv } from "./panel-solicitudes";

// POST /panel/airbnb/guardar saves both platforms atomically and returns the persisted values.
// Pipeline (shared, ./panel-http): Access guard (401/403) · POST only (405) · same origin (403) ·
// 16 KiB body (413) · JSON (400) · validation (400) · DB binding (503) · D1 (500).

/** The Airbnb values as the panel shows them: the rating as a plain decimal string (`"4.98"`). */
export type ValoresAirbnb = {
  calificacion: string | null;
  resenas: number | null;
  url: string | null;
  resenasUrl: string | null;
  vrboCalificacion: string | null;
  vrboResenas: number | null;
  vrboUrl: string | null;
  vrboResenasUrl: string | null;
  superanfitrion: boolean;
  luxe: boolean;
};

/** Hundredths → the form's decimal text: 498 → "4.98", 500 → "5.00" (integer math, no float). */
const decimal = (centesimas: number) => `${Math.trunc(centesimas / 100)}.${pad2(centesimas % 100)}`;

/** The stored Airbnb columns of the `ajustes` row (the 200 body and the panel page's initial values). */
export function valoresAirbnb(a: Ajustes): ValoresAirbnb {
  return {
    calificacion: a.airbnb_calificacion === null ? null : decimal(a.airbnb_calificacion),
    resenas: a.airbnb_resenas,
    url: a.airbnb_url,
    resenasUrl: a.airbnb_resenas_url,
    vrboCalificacion: a.vrbo_calificacion === null ? null : decimal(a.vrbo_calificacion),
    vrboResenas: a.vrbo_resenas,
    vrboUrl: a.vrbo_url,
    vrboResenasUrl: a.vrbo_resenas_url,
    superanfitrion: a.sello_superanfitrion,
    luxe: a.sello_luxe,
  };
}

export async function handleAirbnbGuardar(req: Request, env: PanelEnv, deps: AccessDeps): Promise<Response> {
  const pre = await preamble(req, env, deps, { metodos: ["POST"], maxBytes: PANEL_MAX_BODY_BYTES });
  if (pre instanceof Response) return pre;
  const parsed = parseAirbnb(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  return withDb(
    env,
    async (db) => {
      await setAirbnb(db, parsed.data, new Date());
      return ok(valoresAirbnb(await getAjustes(db)));
    },
    "panel airbnb",
  );
}
