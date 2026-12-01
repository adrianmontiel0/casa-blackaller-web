import { getAjustes, setAirbnb } from "@/db/ajustes";
import type { Ajustes } from "@/db/schema";
import { pad2 } from "@/i18n/config";
import { parseAirbnb } from "@/lib/validation/airbnb";
import type { AccessDeps } from "./access";
import { json } from "./http";
import { PANEL_MAX_BODY_BYTES, ok, preamble, withDb } from "./panel-http";
import type { PanelEnv } from "./panel-solicitudes";

// Panel Airbnb data (task adm-4.1; airbnb-sellos spec; design D-7, D-12). One JSON mutation:
//   POST /panel/airbnb/guardar  body {calificacion, resenas, url, superanfitrion, luxe}
//     → 200 the saved values {calificacion: "4.98" | null, resenas, url, superanfitrion, luxe}
//     → 400 {error:"validation", fields} (calificacion "out_of_range" | "invalid", resenas, url,
//       superanfitrion, luxe "invalid"; form "invalid" for a non-object body) — nothing written
// Pipeline (shared, ./panel-http): Access guard (401/403) · POST only (405) · same origin (403) ·
// 16 KiB body (413) · JSON (400) · validation (400) · DB binding (503) · D1 (500).

/** The Airbnb values as the panel shows them: the rating as a plain decimal string (`"4.98"`). */
export type ValoresAirbnb = {
  calificacion: string | null;
  resenas: number | null;
  url: string | null;
  superanfitrion: boolean;
  luxe: boolean;
};

/** Hundredths → the form's decimal text: 498 → "4.98", 500 → "5.00" (integer math, no float). */
const decimal = (centesimas: number) => `${Math.trunc(centesimas / 100)}.${pad2(centesimas % 100)}`;

/** The stored Airbnb columns of the `ajustes` row (the 200 body and the panel page's initial values). */
export function valoresAirbnb(a: Pick<Ajustes, "airbnb_calificacion" | "airbnb_resenas" | "airbnb_url" | "sello_superanfitrion" | "sello_luxe">): ValoresAirbnb {
  return {
    calificacion: a.airbnb_calificacion === null ? null : decimal(a.airbnb_calificacion),
    resenas: a.airbnb_resenas,
    url: a.airbnb_url,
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
