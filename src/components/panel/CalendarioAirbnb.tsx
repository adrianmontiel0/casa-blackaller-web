"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { fmt } from "@/i18n/config";
import panel from "@/i18n/panel.json";
import { CopyButton } from "./PropuestaActions";
import { camposDe, enviarPanel, textoFallo, type RespuestaPanel } from "./panelFetch";

const t = panel.calendario;
const ti = t.importar;
const ts = t.sync;
const te = t.exportar;
const LINK_BUTTON = { background: "none", borderTop: 0, borderLeft: 0, borderRight: 0, cursor: "pointer" } as const;
const RULE = "1px solid rgba(42,40,41,.18)";

type DetalleFijo = Exclude<keyof typeof ts.detalle, "http" | "http403" | "http429">;
const PLANTILLAS: ReadonlySet<string> = new Set(["http", "http403", "http429"]);

/**
 * Panel copy of a sync error detail (design D-1): every fixed code has its own text; `http_<status>`
 * goes through the `http` template, plus the hint for 403 / 429 (Airbnb refusing the request, D-4).
 * The panel never shows a raw code.
 */
export function textoDetalle(detalle: string | null | undefined): string {
  if (!detalle) return "";
  const http = /^http_(\d{3})$/.exec(detalle);
  if (http) {
    const base = fmt(ts.detalle.http, { status: http[1] ?? "" });
    if (http[1] === "403") return `${base} ${ts.detalle.http403}`;
    if (http[1] === "429") return `${base} ${ts.detalle.http429}`;
    return base;
  }
  // Own fixed-code keys only: never the `http*` templates, never an inherited Object property.
  return Object.hasOwn(ts.detalle, detalle) && !PLANTILLAS.has(detalle) ? ts.detalle[detalle as DetalleFijo] : "";
}

/** The last recorded sync, formatted on the server in America/Mazatlan. */
export type UltimaSync = { en: string; resultado: "ok" | "error"; eventos: number | null; detalle: string | null } | null;

type Mensaje = { tipo: "ok" | "error"; texto: string } | null;

function useEnvio() {
  const enCurso = useRef(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  async function enviar(accion: string, path: string, opciones: Parameters<typeof enviarPanel>[1] = {}): Promise<RespuestaPanel | null> {
    if (enCurso.current) return null;
    enCurso.current = true;
    setOcupado(accion);
    try {
      return await enviarPanel(path, opciones);
    } finally {
      enCurso.current = false;
      setOcupado(null);
    }
  }
  return { ocupado, enviar };
}

function Aviso({ m, data }: { m: Mensaje; data: string }) {
  if (!m) return null;
  return (
    <p className="mono" role={m.tipo === "ok" ? "status" : "alert"} {...{ [`data-${data}`]: m.tipo }} style={{ overflowWrap: "anywhere" }}>
      {m.texto}
    </p>
  );
}

/**
 * Airbnb calendar connection (R09, design D-5, D-6, D-13, D-17, D-18): the import URL (saved, shown
 * only masked, cleared in two steps), "Sincronizar ahora" with its result and the last-sync line, and
 * the export URL with Copiar and a two-step "Regenerar enlace". Every action goes through
 * `enviarPanel`; what is shown changes only after a 2xx, then the page data is re-read.
 */
export function CalendarioAirbnb({ mascara, exportUrl, ultima }: { mascara: string | null; exportUrl: string; ultima: UltimaSync }) {
  const router = useRouter();
  const { ocupado, enviar } = useEnvio();
  const [url, setUrl] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [quitar, setQuitar] = useState(false);
  const [regenerar, setRegenerar] = useState(false);
  const [mImport, setMImport] = useState<Mensaje>(null);
  const [mSync, setMSync] = useState<Mensaje>(null);
  const [mExport, setMExport] = useState<Mensaje>(null);

  async function guardarUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // An empty value would clear the URL: clearing is only the explicit two-step "Quitar URL".
    if (url.trim() === "") {
      setUrlError(ti.errors.required);
      setMImport(null);
      return;
    }
    const r = await enviar("guardar", "/panel/calendario/importar", { body: { url } });
    if (!r) return;
    if (r.ok) {
      setUrl("");
      setUrlError(null);
      setMImport({ tipo: "ok", texto: ti.guardada });
      router.refresh();
      return;
    }
    const campos = r.motivo === "rechazo" ? camposDe(r.data) : {};
    if (campos["url"]) {
      setUrlError(ti.errors.invalid);
      setMImport(null);
    } else {
      setUrlError(null);
      setMImport({ tipo: "error", texto: textoFallo(r.motivo) });
    }
  }

  async function quitarUrl() {
    const r = await enviar("quitar", "/panel/calendario/importar", { body: { url: "" } });
    if (!r) return;
    if (r.ok) {
      setQuitar(false);
      setMImport({ tipo: "ok", texto: ti.quitada });
      setMSync(null);
      router.refresh();
      return;
    }
    setMImport({ tipo: "error", texto: textoFallo(r.motivo) });
  }

  async function sincronizar() {
    const r = await enviar("sync", "/panel/calendario/sincronizar");
    if (!r) return;
    if (r.ok) {
      setMSync({ tipo: "ok", texto: fmt(ts.ok, { eventos: Number(r.data["eventos"] ?? 0) }) });
      router.refresh();
      return;
    }
    const error = r.data?.["error"];
    if (r.motivo === "rechazo" && error === "no_url") setMSync({ tipo: "error", texto: ts.sinUrl });
    else if (r.motivo === "rechazo" && error === "sync_superseded") setMSync({ tipo: "error", texto: ts.superado });
    else if (r.motivo === "rechazo" && error === "sync_failed") {
      setMSync({ tipo: "error", texto: fmt(ts.fallo, { detalle: textoDetalle(String(r.data?.["detalle"] ?? "")) }).trim() });
      // The failure is recorded (sync_*): re-read the last-sync line.
      router.refresh();
    } else setMSync({ tipo: "error", texto: textoFallo(r.motivo) });
  }

  async function regenerarEnlace() {
    const r = await enviar("token", "/panel/calendario/token");
    if (!r) return;
    if (r.ok) {
      setRegenerar(false);
      setMExport({ tipo: "ok", texto: te.regenerado });
      router.refresh();
      return;
    }
    setMExport({ tipo: "error", texto: textoFallo(r.motivo) });
  }

  const pasos = (lista: readonly string[]) => (
    <ol className="small" style={{ margin: 0, paddingLeft: 22, display: "flex", flexDirection: "column", gap: 8, maxWidth: "48em" }}>
      {lista.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ol>
  );

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", gap: 48 }}>
      <section aria-label={ti.titulo} data-importar="" style={{ display: "flex", flexDirection: "column", gap: 22, paddingTop: 24, borderTop: RULE, minWidth: 0 }}>
        <h2 className="disp h3">{ti.titulo}</h2>
        {pasos(ti.pasos)}
        <p className="mono" data-ajustes-airbnb="" style={{ color: "#5D4A50", maxWidth: "60em" }}>
          {ti.ajustesAirbnb}
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span className="mono" style={{ color: "#5D4A50" }}>
            {ti.actual}
          </span>
          {mascara ? (
            <span className="mono" data-import-mascara="" style={{ overflowWrap: "anywhere" }}>
              {mascara}
            </span>
          ) : (
            <span className="mono" data-import-ninguna="">
              {ti.ninguna}
            </span>
          )}
        </div>
        <form aria-label={ti.titulo} onSubmit={guardarUrl} noValidate aria-busy={ocupado === "guardar"} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="fld">
            <label htmlFor="ical-url">{ti.url}</label>
            <input
              id="ical-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              {...(urlError ? { "aria-invalid": true, "aria-describedby": "ical-url-error" } : {})}
            />
            {urlError && (
              <p id="ical-url-error" className="mono" role="alert">
                {urlError}
              </p>
            )}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
            <button className="btn btn-ink" type="submit" disabled={ocupado !== null}>
              {ocupado === "guardar" ? panel.comun.guardando : ti.guardar}
            </button>
            {mascara &&
              (quitar ? (
                <>
                  <span className="mono" data-quitar-aviso="" style={{ color: "#5D4A50" }}>
                    {ti.quitarAviso}
                  </span>
                  <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={quitarUrl}>
                    {ocupado === "quitar" ? panel.comun.guardando : ti.confirmar}
                  </button>
                  <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={() => setQuitar(false)}>
                    {panel.comun.cancelar}
                  </button>
                </>
              ) : (
                <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={() => setQuitar(true)}>
                  {ti.quitar}
                </button>
              ))}
          </div>
          <Aviso m={mImport} data="importar-mensaje" />
        </form>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }} aria-busy={ocupado === "sync"}>
          <h3 className="mono" style={{ color: "#5D4A50" }}>
            {ts.titulo}
          </h3>
          <div data-sync-ultima="" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {ultima ? (
              <>
                <p className="mono">{fmt(ts.ultima, { fecha: ultima.en })}</p>
                <p className="mono" data-sync-resultado={ultima.resultado}>
                  {ultima.resultado === "ok"
                    ? fmt(ts.resultadoOk, { eventos: ultima.eventos ?? 0 })
                    : fmt(ts.resultadoError, { detalle: textoDetalle(ultima.detalle) }).trim()}
                </p>
              </>
            ) : (
              <p className="mono">{ts.nunca}</p>
            )}
          </div>
          <button className="btn btn-line" type="button" style={{ alignSelf: "flex-start" }} disabled={ocupado !== null} onClick={sincronizar}>
            {ocupado === "sync" ? ts.sincronizando : ts.boton}
          </button>
          <Aviso m={mSync} data="sync-mensaje" />
        </div>
      </section>
      <section aria-label={te.titulo} data-exportar="" style={{ display: "flex", flexDirection: "column", gap: 22, paddingTop: 24, borderTop: RULE, minWidth: 0 }}>
        <h2 className="disp h3">{te.titulo}</h2>
        {pasos(te.pasos)}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }} aria-busy={ocupado === "token"}>
          <span className="mono" style={{ color: "#5D4A50" }}>
            {te.enlace}
          </span>
          <span className="mono" data-export-url="" style={{ overflowWrap: "anywhere" }}>
            {exportUrl}
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
            <CopyButton url={exportUrl} />
            {regenerar ? (
              <>
                <span className="mono" style={{ color: "#5D4A50" }}>
                  {te.regenerarAviso}
                </span>
                <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={regenerarEnlace}>
                  {ocupado === "token" ? panel.comun.guardando : te.confirmar}
                </button>
                <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={() => setRegenerar(false)}>
                  {panel.comun.cancelar}
                </button>
              </>
            ) : (
              <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={() => setRegenerar(true)}>
                {te.regenerar}
              </button>
            )}
          </div>
          <Aviso m={mExport} data="export-mensaje" />
        </div>
      </section>
    </div>
  );
}
