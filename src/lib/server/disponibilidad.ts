import { hayEmpalme } from "@/db/bloqueos";
import { propuestaIdPorSlug } from "@/db/propuestas";
import { isCalendarDate, type FieldErrors } from "@/lib/validation/solicitud";
import { json } from "./http";
import { withDb } from "./panel-http";

// GET /api/disponibilidad?llegada=YYYY-MM-DD&salida=YYYY-MM-DD[&propuesta=<slug>] (task adm-2.8;
// design D-8, AD-15): the public form's pre-check. Answers ONLY {disponible} (no ranges, notes or
// names) through http.ts `json` (no-store, noindex). Same rule as the inquiry's server step: any block
// of any origin counts (D-18: Airbnb not-available nights too); with `propuesta` the slug resolves to
// the proposal id and that proposal's own block AND Airbnb's echo of it are excluded (D-7, NULL-safe);
// an unknown slug excludes nothing. 400 on invalid dates or a malformed slug; other methods 405.

/** A slug as the inquiry carries it (`propuesta_slug`, at most 64 characters), URL-safe characters. */
const SLUG_RE = /^[A-Za-z0-9_-]{1,64}$/;

export async function handleDisponibilidad(req: Request, env: Pick<CloudflareEnv, "DB">): Promise<Response> {
  if (req.method !== "GET") return json(405, { error: "method" });
  const q = new URL(req.url).searchParams;
  const llegada = q.get("llegada") ?? "";
  const salida = q.get("salida") ?? "";
  const propuesta = q.get("propuesta");
  const fields: FieldErrors = {};
  if (llegada === "") fields["llegada"] = "required";
  else if (!isCalendarDate(llegada)) fields["llegada"] = "invalid";
  if (salida === "") fields["salida"] = "required";
  else if (!isCalendarDate(salida)) fields["salida"] = "invalid";
  else if (fields["llegada"] === undefined && salida <= llegada) fields["salida"] = "after_llegada";
  if (propuesta !== null && !SLUG_RE.test(propuesta)) fields["propuesta"] = "invalid";
  if (Object.keys(fields).length > 0) return json(400, { error: "validation", fields });

  return withDb(
    env,
    async (db) => {
      const excluirPropuestaId = propuesta === null ? null : await propuestaIdPorSlug(db, propuesta);
      const ocupado = await hayEmpalme(db, llegada, salida, excluirPropuestaId === null ? {} : { excluirPropuestaId });
      return json(200, { disponible: !ocupado });
    },
    "disponibilidad",
  );
}
