import type { Dictionary } from "@/i18n/dictionary";
import { ShareButton } from "./PostcardShare";

const LINK_STYLE = { fontSize: 11 } as const;
const SHARE_STYLE = {
  fontSize: 11,
  background: "none",
  borderTop: 0,
  borderLeft: 0,
  borderRight: 0,
  color: "inherit",
  cursor: "pointer",
} as const;

/**
 * Home postcard `.post` (#postales). "Descargar" downloads the full-size image under the static
 * file name; "Compartir" shares its absolute URL. No server-side `.reveal` (OQ-26).
 */
export function Postcard({
  photo,
  alt,
  caption,
  download,
  shareTitle,
  rotate,
  labels,
}: {
  photo: string;
  alt: string;
  caption: string;
  download: string;
  shareTitle: string;
  rotate: string;
  labels: { download: string; share: string; copied: string; copyFailed: string };
}) {
  return (
    <article className="post" style={{ transform: `rotate(${rotate})` }}>
      <div className="img">
        <img className="photo" src={photo} alt={alt} loading="lazy" />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <p className="mono">{caption}</p>
        <img className="marca-oscura" src="/assets/img/isotipo.png" alt="" style={{ width: 26, opacity: 0.7 }} loading="lazy" />
      </div>
      <div style={{ display: "flex", gap: 18 }}>
        <a className="lnk" href={photo} download={download} style={LINK_STYLE}>
          {labels.download}
        </a>
        <ShareButton
          className="lnk"
          url={photo}
          title={shareTitle}
          copiedLabel={labels.copied}
          failedLabel={labels.copyFailed}
          style={SHARE_STYLE}
        >
          {labels.share}
        </ShareButton>
      </div>
    </article>
  );
}

export type ConfirmationFields = {
  nombre: string | null;
  correo: string | null;
  telefono: string | null;
  llegada: string | null;
  salida: string | null;
  huespedes: string | null;
  /** Postmark date. Masked in parity captures ([data-today]). */
  fecha: string | null;
};

/**
 * Gracias confirmation postcard (`.stage` with `.front` photo and `.back` card). A missing field
 * renders the template's [placeholder] (P-02); group 6 fills them from the solicitud by id.
 */
export function ConfirmationPostcard({ fields, t }: { fields: ConfirmationFields; t: Dictionary["gracias"] }) {
  const small = { fontSize: 11 } as const;
  const [paraBefore = "", paraAfter = ""] = t.para.split("{nombre}");
  return (
    <div className="stage">
      <div className="front" aria-hidden="true">
        <img className="photo" src="/assets/img/terraza-atardecer.jpg" alt="" style={{ borderRadius: 0 }} />
      </div>
      <article className="back fade" aria-label={t.postcardLabel}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <p className="script" style={{ fontSize: "clamp(54px, 5cqw, 72px)", color: "#5D4A50" }}>
            {t.thanks}
          </p>
          <p className="disp h3" style={{ fontSize: "clamp(26px, 2.4cqw, 34px)" }}>
            <span data-q="nombre">{fields.nombre ?? t.namePlaceholder}</span>
          </p>
          <p className="small" style={{ maxWidth: "24em" }}>
            {t.text1}
          </p>
          <p className="small" style={{ maxWidth: "24em" }}>
            {t.text2}
          </p>
          <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: 14 }}>
            <img className="marca-oscura" src="/assets/img/isotipo.png" alt="" style={{ width: 34 }} />
            <p className="script" style={{ fontSize: 40 }}>
              {t.signature}
            </p>
          </div>
        </div>
        <div className="rule"></div>
        <div style={{ position: "relative", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <div className="stamp">
              <img className="marca-oscura" src="/assets/img/isotipo.png" alt={t.stampAlt} style={{ width: "100%" }} />
            </div>
          </div>
          <div className="pm" style={{ right: 64, top: 64 }}>
            <span className="mono" style={small}>
              {t.postmark1}
            </span>
            <span className="mono" style={small} data-today>
              {fields.fecha ?? t.datePlaceholder}
            </span>
            <span className="mono" style={small}>
              {t.postmark3}
            </span>
          </div>
          <div className="addr mono">
            <p>
              {paraBefore}
              <span data-q="nombre">{fields.nombre ?? t.nombrePlaceholder}</span>
              {paraAfter}
            </p>
            <p>
              <span data-q="correo">{fields.correo ?? t.correoPlaceholder}</span>
              {" · "}
              <span data-q="telefono">{fields.telefono ?? t.telefonoPlaceholder}</span>
            </p>
            <p>
              <DatesLine
                template={t.datesLine}
                llegada={fields.llegada ?? t.datePlaceholderShort}
                salida={fields.salida ?? t.datePlaceholderShort}
              />
            </p>
            <p>
              <GuestsLine template={t.guestsLine} n={fields.huespedes ?? t.guestsPlaceholder} />
            </p>
          </div>
        </div>
      </article>
    </div>
  );
}

/** "llegada {llegada} · salida {salida}" with each value in its own `data-q` span (word order per language). */
function DatesLine({ template, llegada, salida }: { template: string; llegada: string; salida: string }) {
  return (
    <>
      {template.split(/(\{llegada\}|\{salida\})/).map((part, k) =>
        part === "{llegada}" ? (
          <span key={k} data-q="llegada">
            {llegada}
          </span>
        ) : part === "{salida}" ? (
          <span key={k} data-q="salida">
            {salida}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** "{n} huéspedes" with the count in its `data-q` span. */
function GuestsLine({ template, n }: { template: string; n: string }) {
  return (
    <>
      {template.split(/(\{n\})/).map((part, k) =>
        part === "{n}" ? (
          <span key={k} data-q="huespedes">
            {n}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}
