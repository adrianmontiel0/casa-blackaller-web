"use client";

import { createContext, useContext, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { PaqueteComercial, SalidaPublica, TemporadaPublica } from "@/db/comercial";
import { fmt, pad2, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import { AUN_NO_SE } from "@/lib/paquetes";
import { Foto, type FotoSlot } from "./Foto";
import { InquiryForm } from "./InquiryForm";

// Dates and optional prices are formatted by the server, outside the client bundle.
type Departure = Omit<SalidaPublica, "inicio" | "fin" | "precio"> & { fecha: string; tarifa: string | null };
type Season = Omit<TemporadaPublica, "salidas"> & { salidas: Departure[] };
type Package = Omit<PaqueteComercial, "temporadas"> & {
  temporadas: Season[];
  photo: FotoSlot | null;
  fallback: FotoSlot | null;
};
type Copy = Dictionary["comercial"];
type Choice = { key: string; id?: number; issue?: "capacity" | "unknown" };
type Selection = {
  packages: Package[];
  t: Copy;
  choice: Choice;
  choose: (choice: Choice) => void;
  sending: boolean;
  setSending: (value: boolean) => void;
};

const SelectionContext = createContext<Selection | null>(null);

function useSelection() {
  const selection = useContext(SelectionContext);
  if (!selection) throw new Error("Missing PackageSelection");
  return selection;
}

export function PackageSelection({ packages, featured, t, children }: {
  packages: Package[];
  featured: string;
  t: Copy;
  children: ReactNode;
}) {
  const [choice, choose] = useState<Choice>({ key: packages.some(p => p.clave === featured) ? featured : AUN_NO_SE });
  const [sending, setSending] = useState(false);
  return (
    <SelectionContext.Provider value={{ choice, choose, packages, t, sending, setSending }}>
      {children}
    </SelectionContext.Provider>
  );
}

function reveal(id: string) {
  requestAnimationFrame(() => {
    const node = document.getElementById(id);
    node?.focus({ preventScroll: true });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node?.scrollIntoView({ block: "start", behavior: reduce ? "instant" : "smooth" });
  });
}

function seasonName(season: Season, t: Copy) {
  return [season.etiqueta || (season.anio ? t.temporada : ""), season.anio].filter(Boolean).join(" ");
}

function DepartureDetails({ item, t }: { item: Departure; t: Copy }) {
  return (
    <>
      <p className="small agenda-date">{item.fecha}</p>
      <p className="mono">{t[item.estado]}</p>
      {item.tarifa && <p data-precio="" className="small">{item.tarifa}</p>}
    </>
  );
}

function Agenda({ season, nextId }: { season: Season; nextId: number | null }) {
  const { t, choice, choose, sending } = useSelection();
  const name = seasonName(season, t);
  const current = season.salidas.filter(s => s.estado !== "finalizada");
  const previous = season.salidas.filter(s => s.estado === "finalizada");
  const row = (s: Departure) => (
    <div data-salida={s.id} className="agenda-row" key={s.id}>
      {s.id === nextId && <p className="mono">{t.proxima_salida}</p>}
      <DepartureDetails item={s} t={t} />
      {s.notas && <p className="small">{s.notas}</p>}
      {s.admiteSolicitudes && (
        <button
          className="agenda-action mono"
          type="button"
          disabled={sending}
          aria-pressed={choice.id === s.id && !choice.issue}
          aria-label={[t.solicitar, s.fecha, s.notas].filter(Boolean).join(" · ")}
          data-pick-salida={s.id}
          onClick={() => {
            choose({ key: s.clave, id: s.id });
            reveal("x-resumen");
          }}
        >
          {t.solicitar}
        </button>
      )}
    </div>
  );
  return (
    <section className="agenda" data-temporada={season.id}>
      {name && <h4 className="mono">{name}</h4>}
      {season.estado !== "abierta" ? <p className="lead">{t[season.estado]}</p> :
        !current.length && <p className="small">{t.sin_fechas}</p>}
      {season.notas && <p className="small">{season.notas}</p>}
      {current.slice(0, 3).map(row)}
      {current.length > 3 && (
        <details>
          <summary className="mono">{t.masFechas}</summary>
          {current.slice(3).map(row)}
        </details>
      )}
      {previous.length > 0 && (
        <details>
          <summary className="mono">{t.historial}</summary>
          {previous.map(row)}
        </details>
      )}
    </section>
  );
}

/** An owner override may be unavailable locally. Only the same package's original is eligible. */
function PackagePhoto({ photo, fallback }: { photo: FotoSlot; fallback: FotoSlot | null }) {
  const [failed, setFailed] = useState(false);
  const source = failed ? fallback : photo;
  if (!source) return null;
  return (
    <div
      className="img"
      onErrorCapture={() => setFailed(true)}
      ref={node => {
        const img = node?.querySelector("img");
        if (img?.complete && !img.naturalWidth) setFailed(true);
      }}
    >
      <Foto foto={source} sizes="(min-width: 980px) 30vw, 100vw" />
    </div>
  );
}

export function PackageCards({ cardColor, packageNumber, cta }: {
  cardColor: string;
  packageNumber: string;
  cta: string;
}) {
  const { packages, choice, choose, sending } = useSelection();
  return (
    <div className="pk">
      {packages.map((p, k) => (
        <article
          key={p.clave}
          className={p.clave === choice.key ? "card on" : "card"}
          data-pkg={k}
          id={`pkg-${p.clave}`}
          tabIndex={-1}
          style={{ "--k": cardColor } as CSSProperties}
        >
          {p.photo && <PackagePhoto photo={p.photo} fallback={p.fallback} />}
          <p className="mono">{fmt(packageNumber, { nn: pad2(k + 1) })}</p>
          <h3 className="disp h3">{p.nombre}</h3>
          {p.descripcion && <p className="small" style={{ whiteSpace: "pre-line" }}>{p.descripcion}</p>}
          {p.detalles.length > 0 && <p className="mono" data-pkg-detalles="">{p.detalles.join(" · ")}</p>}
          {p.temporadas.map(season => <Agenda key={season.id} season={season} nextId={p.proximaSalidaId} />)}
          <button
            type="button"
            className="btn btn-line"
            data-pick-pkg={p.clave}
            disabled={sending}
            onClick={() => {
              choose({ key: p.clave });
              reveal("x-pkg");
            }}
          >
            {cta}
          </button>
        </article>
      ))}
    </div>
  );
}

/** Keep the form mounted across selection changes and server refreshes, including an empty catalogue. */
export function PackageInquiry({ lang, t, mundo }: { lang: Locale; t: Dictionary["form"]; mundo: PaqueteComercial["mundo"] }) {
  const { t: copy, packages, choice, choose, sending, setSending } = useSelection();
  const router = useRouter();
  const pkg = packages.find(p => p.clave === choice.key);
  const season = pkg?.temporadas.find(p => p.salidas.some(s => s.id === choice.id));
  const item = season?.salidas.find(s => s.id === choice.id);
  const stale = choice.id !== undefined && (!item?.admiteSolicitudes || !!choice.issue);
  const summary = choice.id !== undefined && (
    <div className="full agenda" tabIndex={-1} id="x-resumen" data-resumen-salida="">
      <p className="mono">{copy.resumen}</p>
      {pkg && <h3 className="disp h3">{pkg.nombre}</h3>}
      {season && <p className="mono">{seasonName(season, copy)}</p>}
      {item && !stale && <DepartureDetails item={item} t={copy} />}
      {stale && <p className="small" role="alert" data-error-salida="">{choice.issue === "capacity" ? copy.capacidad : copy.noDisponible}</p>}
      <button
        type="button"
        className="agenda-action mono"
        data-change-salida=""
        disabled={sending}
        onClick={() => {
          choose({ key: pkg?.clave ?? AUN_NO_SE });
          reveal(pkg ? `pkg-${pkg.clave}` : "x-pkg");
        }}
      >
        {copy.cambiar}
      </button>
    </div>
  );
  return (
    <InquiryForm
      lang={lang}
      t={t}
      origen={`experiencias-${mundo}`}
      packages={packages.map(p => ({ key: p.clave, label: p.nombre }))}
      selectedPackage={pkg?.clave ?? AUN_NO_SE}
      onPackageChange={key => choose({ key })}
      onSending={setSending}
      departure={choice.id === undefined ? undefined : {
        id: choice.id,
        plazas: stale ? null : item?.plazas ?? null,
        limitText: copy.limite,
        summary,
        stale,
        unavailable: issue => {
          choose({ ...choice, issue });
          reveal("x-resumen");
          router.refresh();
        },
      }}
    />
  );
}
