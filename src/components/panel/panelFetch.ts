// The ONE send path of every client action of the extended panel (design D-13 "Failed or refused
// saves", AD-33). In a deployed environment Cloudflare Access answers a request from an expired
// session at the edge with a cross-origin redirect; followed, it would fail on CORS / CSP and look
// like a network error. So the request never follows redirects (`redirect: "manual"`: a browser
// resolves it as an `opaqueredirect` response) and each response class maps to what the panel shows:
//   ok       — 2xx, with the JSON body;
//   sesion   — opaqueredirect, an unfollowed 3xx, 401 or 403 → `comun.sesionCaducada`;
//   red      — a thrown fetch (network TypeError, abort) → `comun.errorRed`;
//   rechazo  — any other non-2xx, with the JSON body (field errors, read_only, sync_failed, …).
// No component changes what it displays before `ok: true` (no optimistic state).
import panel from "@/i18n/panel.json";

export type Motivo = "sesion" | "red" | "rechazo";
export type Clase = "ok" | Motivo;
export type DatosPanel = Record<string, unknown>;
export type RespuestaPanel = { ok: true; data: DatosPanel } | { ok: false; motivo: Motivo; status: number; data: DatosPanel | null };

/** Pure: the class of a response from its `type` and `status` alone. */
export function clasificarRespuesta({ type, status }: { type: string; status: number }): Clase {
  if (type === "opaqueredirect") return "sesion";
  if (type === "error") return "red";
  if (status >= 200 && status < 300) return "ok";
  if ((status >= 300 && status < 400) || status === 401 || status === 403) return "sesion";
  return "rechazo";
}

async function cuerpoJson(res: Response): Promise<DatosPanel | null> {
  try {
    const data: unknown = await res.json();
    return data !== null && typeof data === "object" && !Array.isArray(data) ? (data as DatosPanel) : null;
  } catch {
    return null;
  }
}

/**
 * Sends one panel action. `body` is sent as JSON (POST); `formulario` as an
 * `application/x-www-form-urlencoded` body (POST; the request-status form, change
 * ajustes-formularios-fechas D-8); a DELETE, or a POST without either, is sent with no body (the
 * route's preamble reads it as `{}`). Every call sends `Accept: application/json`, so a route that
 * also serves the no-JS form post (303) answers JSON here.
 */
export async function enviarPanel(
  path: string,
  opciones: { method?: "POST" | "DELETE"; body?: unknown; formulario?: URLSearchParams } = {},
): Promise<RespuestaPanel> {
  const method = opciones.method ?? "POST";
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: string | URLSearchParams | undefined;
  if (method === "POST" && opciones.formulario !== undefined) {
    body = opciones.formulario;
  } else if (method === "POST" && opciones.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opciones.body);
  }
  let res: Response;
  try {
    res = await fetch(path, { method, redirect: "manual", credentials: "same-origin", headers, ...(body !== undefined ? { body } : {}) });
  } catch {
    return { ok: false, motivo: "red", status: 0, data: null };
  }
  const clase = clasificarRespuesta(res);
  if (clase === "ok") return { ok: true, data: (await cuerpoJson(res)) ?? {} };
  return { ok: false, motivo: clase, status: res.status, data: clase === "rechazo" ? await cuerpoJson(res) : null };
}

/**
 * The alert text of a failed action: `comun.sesionCaducada` / `comun.errorRed` for those classes;
 * for a `rechazo` the component maps the body (field errors, …) and falls back to `comun.rechazo`.
 */
export function textoFallo(motivo: Motivo): string {
  return motivo === "sesion" ? panel.comun.sesionCaducada : motivo === "red" ? panel.comun.errorRed : panel.comun.rechazo;
}

/** The `fields` object of a 400 body, or an empty one. */
export function camposDe(data: DatosPanel | null): Record<string, string> {
  const f = data?.["fields"];
  if (f === null || typeof f !== "object" || Array.isArray(f)) return {};
  return Object.fromEntries(Object.entries(f as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string"));
}
