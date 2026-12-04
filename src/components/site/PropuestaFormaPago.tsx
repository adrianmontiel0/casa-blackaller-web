import type { Propuesta } from "@/db/schema";
import { fmt, formatoMonto, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import { folioPropuesta, gruposClabe, hayTransferencia, puedePagarConTarjeta, urlWhatsapp, type AvisoPago, type DatosPagoPublicos } from "@/lib/pago";
import type { Monto } from "@/lib/validation/propuesta";

export type PropuestaFormaPagoProps = {
  /** The stored proposal the document renders. */
  propuesta: Propuesta;
  /** The anticipo to pay now (`montosAnticipo` of the total), or null when the proposal has no total. */
  anticipo: Monto | null;
  /** The payment data captured in /panel/ajustes (NULL = not captured). */
  datos: DatosPagoPublicos;
  /** Stripe keys configured on the server (`stripeConfigurado`). */
  stripe: boolean;
  /** The proposal is still within its vigencia (`isPropuestaPublic`). */
  vigente: boolean;
  /** The proposal's language: texts, amounts and the WhatsApp message. */
  idioma: Locale;
  /** The route language, sent with the card payment so Stripe returns to the same page. */
  lang: Locale;
  /** `propuesta.formaPago` of the proposal's dictionary. */
  t: Dictionary["propuesta"]["formaPago"];
  /**
   * `?pago=` after Stripe Checkout (change pago-propuesta, design D-10): a notice only. `ok` says the
   * payment is being processed and replaces the card button (no second charge while the webhook is
   * on its way); it never confirms. A confirmada proposal shows its note and no notice.
   */
  aviso?: AvisoPago | null;
};

const AVISO_TEXTO = { ok: "avisoOk", cancelado: "avisoCancelado", error: "avisoError" } as const;

/**
 * "Forma de pago" of the proposal document, after the anticipo section (Run 4 item 8; design D-4 ..
 * D-8). Each part has its own condition and nothing is invented when data is missing:
 *   - card button: `puedePagarConTarjeta` (Stripe configured · vigente · not confirmada · anticipo > 0
 *     in MXN); a form POSTing to /api/propuestas/<slug>/pago. A confirmada proposal shows "Reserva
 *     confirmada" in its place.
 *   - bank transfer: only with banco + beneficiario + CLABE; the reference is the folio (D-6) and the
 *     amount the anticipo.
 *   - WhatsApp receipt button: only with a number; the message names the folio in the proposal's language.
 * With none of them the section is not rendered at all. Print (D-8): the two buttons are hidden;
 * the transfer data, the folio and the confirmation note are printed.
 */
export function PropuestaFormaPago({ propuesta, anticipo, datos, stripe, vigente, idioma, lang, t, aviso = null }: PropuestaFormaPagoProps) {
  const folio = folioPropuesta(propuesta.id);
  const avisoVisible = propuesta.confirmada ? null : aviso;
  const tarjeta = avisoVisible !== "ok" && puedePagarConTarjeta({ stripe, vigente, confirmada: propuesta.confirmada, anticipo });
  const transferencia = hayTransferencia(datos) ? datos : null;
  const whatsapp = datos.whatsapp;
  if (!tarjeta && !propuesta.confirmada && !transferencia && !whatsapp && !avisoVisible) return null;
  // Only the buttons would print: the whole section stays out of the PDF.
  const imprimible = Boolean(transferencia) || propuesta.confirmada;

  return (
    <section data-doc-seccion="forma-pago" data-pago-imprimible={imprimible ? undefined : "no"}>
      <h2 className="disp">{t.titulo}</h2>

      {avisoVisible && (
        <p className="small" role="status" data-pago-aviso={avisoVisible}>
          {t[AVISO_TEXTO[avisoVisible]]}
        </p>
      )}

      {propuesta.confirmada ? (
        <p className="mono" data-pago-confirmada="">
          {t.confirmada}
        </p>
      ) : tarjeta ? (
        <form data-pago-tarjeta="" method="post" action={`/api/propuestas/${encodeURIComponent(propuesta.slug)}/pago`}>
          <input type="hidden" name="lang" value={lang} />
          <button className="btn btn-ink" type="submit">
            {t.tarjeta}
          </button>
          <p className="mono">{t.tarjetaNota}</p>
        </form>
      ) : null}

      {transferencia && (
        <div data-pago-transferencia="">
          <p className="mono" data-pago-subtitulo="">
            {t.transferencia}
          </p>
          <dl>
            <div data-pago-dato="banco">
              <dt className="mono">{t.banco}</dt>
              <dd className="small">{transferencia.banco}</dd>
            </div>
            <div data-pago-dato="beneficiario">
              <dt className="mono">{t.beneficiario}</dt>
              <dd className="small">{transferencia.beneficiario}</dd>
            </div>
            <div data-pago-dato="clabe">
              <dt className="mono">{t.clabe}</dt>
              {/* Groups are separate spans with no text between them: selecting and copying gives the 18 digits. */}
              <dd className="disp" data-pago-clabe={transferencia.clabe}>
                {gruposClabe(transferencia.clabe).map((g, k) => (
                  <span key={k}>{g}</span>
                ))}
              </dd>
            </div>
            <div data-pago-dato="referencia">
              <dt className="mono">{t.referencia}</dt>
              <dd className="disp" data-pago-folio="">
                {folio}
              </dd>
            </div>
            {anticipo && (
              <div data-pago-dato="monto">
                <dt className="mono">{t.monto}</dt>
                <dd className="disp">{formatoMonto(anticipo, idioma)}</dd>
              </div>
            )}
          </dl>
          <p className="small" data-pago-nota-referencia="">
            {fmt(t.referenciaNota, { folio })}
          </p>
        </div>
      )}

      {whatsapp && (
        <a
          className="btn btn-line"
          data-pago-whatsapp=""
          href={urlWhatsapp(whatsapp, fmt(t.mensajeWhatsapp, { folio }))}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t.whatsapp}
        </a>
      )}
    </section>
  );
}
