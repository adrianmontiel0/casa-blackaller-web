import type { Sentencia } from "@/db/bloqueos";
import type { Db } from "@/db/client";
import { getPropuestaById, setConfirmada } from "@/db/propuestas";
import type { Choque } from "@/lib/validation/bloqueo";
import { choquesDePropuesta } from "./disponibilidad";

// The one confirmation write of a proposal (change pago-propuesta, design D-9), extracted from
// handlePropuestaConfirmada so the Access-guarded panel button and the signature-verified Stripe
// webhook block the dates identically: the proposal must exist and have dates, no night of its range
// may be taken by a manual block, an Airbnb event or another confirmed proposal (its own block and
// Airbnb's echo of it excluded, design D-5 of propuesta-documento-anticipo), and then `confirmada`
// and its `bloqueos` row (origen 'propuesta') are written in ONE D1 batch, together with `extra`.

export type Confirmacion =
  | { resultado: "ok" }
  | { resultado: "not_found" }
  | { resultado: "sin_fechas" }
  | { resultado: "ocupada"; choques: Choque[] };

/** Confirms proposal `id` at `now`; nothing is written unless the result is `ok`. */
export async function confirmarPropuesta(db: Db, id: number, now: Date, extra: readonly Sentencia[] = []): Promise<Confirmacion> {
  const p = await getPropuestaById(db, id);
  if (!p) return { resultado: "not_found" };
  if (p.fechas === null) return { resultado: "sin_fechas" };
  const choques = await choquesDePropuesta(db, p.fechas, { excluirPropuestaId: id });
  if (choques.length > 0) return { resultado: "ocupada", choques };
  const r = await setConfirmada(db, id, true, now, extra);
  return r === "ok" ? { resultado: "ok" } : { resultado: r };
}
