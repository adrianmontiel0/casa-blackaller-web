import Link from "next/link";
import { fmt } from "@/i18n/config";
import panel from "@/i18n/panel.json";
import { nochesDelMes, type OrigenBloqueo } from "@/lib/validation/bloqueo";

const t = panel.calendario;
const MESES = panel.resenas.meses;

/** A block as the grid needs it: its origin and its nights [llegada, salida). */
export type BloqueoGrid = { origen: OrigenBloqueo; llegada: string; salida: string };

/** Display order of a night's origins (design D-13): the first one colours the cell. */
const ORDEN: readonly OrigenBloqueo[] = ["manual", "airbnb", "propuesta"];
const TRATO: Record<OrigenBloqueo, { background: string; color: string }> = {
  manual: { background: "#2A2829", color: "#F6F1EB" },
  airbnb: { background: "#E7D2C3", color: "#2A2829" },
  propuesta: { background: "#5D4A50", color: "#F6F1EB" },
};
const RULE = "1px solid rgba(42,40,41,.18)";

/** `YYYY-MM` plus `n` months (negative allowed), on UTC parts — never `new Date(local)` (design D-2). */
export function mesMas(mes: string, n: number): string {
  const [y, m] = mes.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The range the page reads for its three months: [first day of `mes`, first day of `mes` + 3). */
export function rangoDeMeses(mes: string): { desde: string; hasta: string } {
  return { desde: `${mes}-01`, hasta: `${mesMas(mes, 3)}-01` };
}

/** The origins occupying one night, in display order. */
export function origenesDe(fecha: string, bloqueos: readonly BloqueoGrid[]): OrigenBloqueo[] {
  const hay = new Set(bloqueos.filter((b) => b.llegada <= fecha && fecha < b.salida).map((b) => b.origen));
  return ORDEN.filter((o) => hay.has(o));
}

function Mes({ mes, bloqueos }: { mes: string; bloqueos: readonly BloqueoGrid[] }) {
  const [y, m] = mes.split("-").map(Number) as [number, number];
  const noches = nochesDelMes(mes);
  // Monday first: getUTCDay() is 0 for Sunday.
  const hueco = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  return (
    <section aria-label={fmt(t.mesTitulo, { mes: MESES[m - 1] ?? mes, anio: y })} style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
      <h2 className="disp h3">{fmt(t.mesTitulo, { mes: MESES[m - 1] ?? mes, anio: y })}</h2>
      <div data-mes={mes} style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }}>
        {t.diasSemana.map((d, i) => (
          <div key={`h${i}`} className="mono" aria-hidden="true" style={{ textAlign: "center", color: "#5D4A50" }}>
            {d}
          </div>
        ))}
        {Array.from({ length: hueco }, (_, i) => (
          <div key={`v${i}`} aria-hidden="true" />
        ))}
        {noches.map((fecha) => {
          const origenes = origenesDe(fecha, bloqueos);
          const primero = origenes[0];
          return (
            <div
              key={fecha}
              data-fecha={fecha}
              {...(primero ? { "data-origen": origenes.join(" "), title: origenes.map((o) => t.leyenda[o]).join(" + ") } : {})}
              className="mono"
              style={{
                minHeight: 34,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: RULE,
                ...(primero ? { ...TRATO[primero], borderColor: TRATO[primero].background } : {}),
              }}
            >
              {Number(fecha.slice(8))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/**
 * The panel calendar grid (R09, design D-13): three consecutive months from `mes` — always the value
 * `mesValido` returned (design D-2) — Monday first, each night carrying `data-fecha` and its origins
 * in `data-origen`; previous / next month links; a text legend in `[data-leyenda]`.
 */
export function CalendarioMeses({ mes, bloqueos }: { mes: string; bloqueos: readonly BloqueoGrid[] }) {
  const meses = [mes, mesMas(mes, 1), mesMas(mes, 2)];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <nav aria-label={t.meses} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 18 }}>
        <Link className="lnk" href={`/panel/calendario?mes=${mesMas(mes, -1)}`}>
          {t.mesAnterior}
        </Link>
        <Link className="lnk" href={`/panel/calendario?mes=${mesMas(mes, 1)}`}>
          {t.mesSiguiente}
        </Link>
      </nav>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 28 }}>
        {meses.map((m) => (
          <Mes key={m} mes={m} bloqueos={bloqueos} />
        ))}
      </div>
      <div data-leyenda="" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 24px" }}>
        <span className="mono" style={{ color: "#5D4A50" }}>
          {t.leyenda.titulo}
        </span>
        {(["manual", "airbnb", "propuesta"] as const).map((o) => (
          <span key={o} className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span aria-hidden="true" style={{ width: 14, height: 14, display: "inline-block", background: TRATO[o].background }} />
            {t.leyenda[o]}
          </span>
        ))}
        <span className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span aria-hidden="true" style={{ width: 14, height: 14, display: "inline-block", border: RULE }} />
          {t.leyenda.libre}
        </span>
      </div>
    </div>
  );
}
