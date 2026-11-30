"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import panel from "@/i18n/panel.json";

const t = panel.propuestas.list;
const LINK_BUTTON = { background: "none", borderTop: 0, borderLeft: 0, borderRight: 0, cursor: "pointer" } as const;

/** "Copiar": copies the absolute public URL; the button then reads "Copiado". */
export function CopyButton({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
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
          setState("copied");
        } catch {
          setState("failed");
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
