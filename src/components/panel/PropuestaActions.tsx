"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import panel from "@/i18n/panel.json";
import { camposDe, enviarPanel, textoFallo } from "./panelFetch";

const t = panel.propuestas.list;
const LINK_BUTTON = { background: "none", borderTop: 0, borderLeft: 0, borderRight: 0, cursor: "pointer" } as const;

/**
 * "Copiar": copies the absolute URL; the button then reads "Copiado". The result is kept together
 * with the URL it was for, so when `url` changes (the export link regenerated and re-read) the
 * button reads "Copiar" again instead of claiming a copy of a URL that was never copied.
 */
export function CopyButton({ url }: { url: string }) {
  const [resultado, setResultado] = useState<{ url: string; state: "copied" | "failed" } | null>(null);
  const state = resultado?.url === url ? resultado.state : "idle";
  return (
    <button
      type="button"
      className="lnk"
      style={LINK_BUTTON}
      onClick={async () => {
        // A denied or missing clipboard (permissions, non-secure context) must not fail silently:
        // the label asks for a manual copy of the URL link shown beside the button.
        try {
          await navigator.clipboard.writeText(url);
          setResultado({ url, state: "copied" });
        } catch {
          setResultado({ url, state: "failed" });
        }
      }}
    >
      {state === "copied" ? t.copiado : state === "failed" ? t.copiaManual : t.copiar}
    </button>
  );
}

/**
 * Row actions of the proposal list (R07): Duplicar (copies every field with a new slug, then opens
 * the copy's edit form) and Desactivar / Reactivar (each after a confirmation). Both call the guarded
 * JSON route handlers under /panel/propuestas/<id>.
 */
export function PropuestaRowActions({ id, activa }: { id: number; activa: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function post(path: string, body?: unknown): Promise<Record<string, unknown> | null> {
    setBusy(true);
    setError(false);
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!res.ok) throw new Error(String(res.status));
      return data;
    } catch {
      setError(true);
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 }}>
      <button
        type="button"
        className="lnk"
        style={LINK_BUTTON}
        disabled={busy}
        onClick={async () => {
          const copy = await post(`/panel/propuestas/${id}/duplicar`);
          if (copy?.["id"]) router.push(`/panel/propuestas/${String(copy["id"])}/editar`);
        }}
      >
        {t.duplicar}
      </button>
      <button
        type="button"
        className="lnk"
        style={LINK_BUTTON}
        disabled={busy}
        onClick={async () => {
          if (!window.confirm(activa ? t.confirmDesactivar : t.confirmReactivar)) return;
          if (await post(`/panel/propuestas/${id}/activa`, { activa: !activa })) router.refresh();
        }}
      >
        {activa ? t.desactivar : t.reactivar}
      </button>
      {error && (
        <span className="mono" role="alert">
          {t.error}
        </span>
      )}
    </div>
  );
}

const tc = panel.propuestas.confirmar;

/**
 * "Confirmar reserva" / "Quitar confirmación" on the proposal edit page (R09-4, design D-1, D-13): a
 * confirmed proposal's nights are one `propuesta` block of the calendar and of the .ics export. The
 * state shown is the server's (`confirmada` prop) and changes only after a 2xx, through
 * `enviarPanel`. Without dates the button is disabled and the reason is shown.
 */
export function ConfirmarReserva({ id, confirmada, tieneFechas }: { id: number; confirmada: boolean; tieneFechas: boolean }) {
  const router = useRouter();
  // The ref, not the `busy` state, is the double-submit guard: a second click in the same render
  // still reads the stale state (the pattern of every other panel control, useEnvio).
  const enCurso = useRef(false);
  const [busy, setBusy] = useState(false);
  const [alerta, setAlerta] = useState<string | null>(null);

  async function cambiar() {
    if (enCurso.current) return;
    enCurso.current = true;
    setBusy(true);
    setAlerta(null);
    let r: Awaited<ReturnType<typeof enviarPanel>>;
    try {
      r = await enviarPanel(`/panel/propuestas/${id}/confirmada`, { body: { confirmada: !confirmada } });
    } finally {
      enCurso.current = false;
      setBusy(false);
    }
    if (r.ok) {
      router.refresh();
      return;
    }
    if (r.motivo === "rechazo" && camposDe(r.data)["fechas"]) setAlerta(tc.errors.fechas);
    else if (r.motivo === "rechazo" && r.status === 404) setAlerta(tc.errors.not_found);
    else setAlerta(textoFallo(r.motivo));
  }

  return (
    <section aria-label={tc.titulo} data-confirmar-reserva={confirmada ? "confirmada" : "sin-confirmar"} aria-busy={busy} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <p className="mono" style={{ color: "#5D4A50" }}>
        {tc.titulo}
      </p>
      <p className="small" data-estado-reserva="">
        {confirmada ? tc.confirmada : tc.sinConfirmar}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
        <button
          type="button"
          className={confirmada ? "btn btn-line" : "btn btn-ink"}
          disabled={busy || (!tieneFechas && !confirmada)}
          aria-describedby={!tieneFechas && !confirmada ? "confirmar-sin-fechas" : undefined}
          onClick={cambiar}
        >
          {busy ? panel.comun.guardando : confirmada ? tc.quitar : tc.confirmar}
        </button>
      </div>
      {!tieneFechas && !confirmada && (
        <p id="confirmar-sin-fechas" className="mono" style={{ color: "#5D4A50" }}>
          {tc.sinFechas}
        </p>
      )}
      {alerta && (
        <p className="mono" role="alert">
          {alerta}
        </p>
      )}
    </section>
  );
}
