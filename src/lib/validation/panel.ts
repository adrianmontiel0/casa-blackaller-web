import { ESTADOS, ORIGENES, type Estado, type Origen } from "./solicitud";

// Panel query and form values (RD-28). The list state lives in the URL query (R06: estado, origen,
// page), so Volver can return to it; unknown values fall back to "all" / page 1 instead of erroring.

export type ListQuery = { estado: Estado | null; origen: Origen | null; page: number };

export const isEstado = (v: unknown): v is Estado => typeof v === "string" && (ESTADOS as readonly string[]).includes(v);
export const isOrigen = (v: unknown): v is Origen => typeof v === "string" && (ORIGENES as readonly string[]).includes(v);

export function parseListQuery(params: URLSearchParams): ListQuery {
  const estado = params.get("estado");
  const origen = params.get("origen");
  const raw = params.get("page") ?? "";
  const page = /^\d+$/.test(raw) ? Math.max(1, Number(raw)) : 1;
  return { estado: isEstado(estado) ? estado : null, origen: isOrigen(origen) ? origen : null, page };
}
