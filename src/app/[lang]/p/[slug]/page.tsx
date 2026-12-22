import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DescargarPdf } from "@/components/site/DescargarPdf";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { PropuestaFormaPago } from "@/components/site/PropuestaFormaPago";
import { PropuestaUbicacion } from "@/components/site/PropuestaUbicacion";
import { Section } from "@/components/site/Section";
import { getAjustes } from "@/db/ajustes";
import { getDb } from "@/db/client";
import { getPropuestaBySlug } from "@/db/propuestas";
import type { Propuesta } from "@/db/schema";
import { fmt, formatoMonto, isLocale, pad2, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { avisoPago, stripeConfigurado, type DatosPagoPublicos } from "@/lib/pago";
import { ubicacionDePropuesta } from "@/lib/server/ubicacion";
import { openGraph } from "@/lib/seo";
import { isPropuestaPublic, montosAnticipo } from "@/lib/validation/propuesta";
import "@/styles/propuesta-documento.css";

// Read per request from D1 by the unguessable slug (R07). noindex (meta here, X-Robots-Tag in
// next.config.ts), never in the sitemap, linked from no site page.
export const dynamic = "force-dynamic";
export const dynamicParams = true;

/** OBS-1: keep the line breaks the owner types in incluye / no incluye / a day's texto. */
const PRE_LINE = { whiteSpace: "pre-line" } as const;

type Props = { params: Promise<{ lang: string; slug: string }> };
/** `?pago=ok|cancelado|error` after Stripe Checkout (change pago-propuesta, design D-10): a notice only. */
type PageProps = Props & { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  const { title, description } = getDictionary(lang).meta.propuesta;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: openGraph(lang, { title, description, image: "/assets/img/agua-buzo.jpg" }),
  };
}

const INTL: Record<Locale, string> = { es: "es-MX", en: "en-US", fr: "fr-FR", de: "de-DE" };
const date = (iso: string) => new Date(`${iso}T12:00:00Z`);

const fechaText = (iso: string, idioma: Locale) =>
  date(iso).toLocaleDateString(INTL[idioma], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

type Cargada = { propuesta: Propuesta; env: CloudflareEnv; db: ReturnType<typeof getDb> };

async function loadPropuesta(slug: string): Promise<Cargada | null> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch {
    return null;
  }
  if (!env.DB) return null;
  const db = getDb(env.DB);
  const propuesta = await getPropuestaBySlug(db, slug);
  return propuesta ? { propuesta, env, db } : null;
}

/** The payment columns of /panel/ajustes (Run 4 item 8, design D-3); read only for a public proposal. */
async function datosPago(db: Cargada["db"]): Promise<DatosPagoPublicos> {
  const a = await getAjustes(db);
  return { banco: a.pago_banco, beneficiario: a.pago_beneficiario, clabe: a.pago_clabe, whatsapp: a.pago_whatsapp };
}

/**
 * Private proposal (propuesta-privada.html, docs/ROUTE_MAP.md §7, R07). The chrome (header chip, menu,
 * footer) follows the route language; the proposal body follows its stored idioma (labels from that
 * dictionary, values from D1). Change propuesta-documento-anticipo (item 7, design D-7): one sober
 * ivory document `[data-propuesta-doc]`, no hero photo, sections in a fixed order; an empty
 * itinerary / incluye / no incluye leaves no trace (item 4); any other NULL column shows its
 * dictionary [placeholder] (P-02). Print styles in src/styles/propuesta-documento.css. Unknown slug → 404; expired
 * (America/Mazatlan) or inactive → a friendly message, contact [placeholders], a reservar link and
 * no amount anywhere. No Reservar CTA in the header.
 */
export default async function PropuestaPage({ params, searchParams }: PageProps) {
  const { lang: rawLang, slug } = await params;
  const aviso = avisoPago((await searchParams)["pago"]);
  const lang = rawLang as Locale;
  const cargada = await loadPropuesta(slug);
  if (!cargada) notFound();
  const { propuesta } = cargada;
  const dict = getDictionary(lang);
  const idioma: Locale = isLocale(propuesta.idioma) ? propuesta.idioma : lang;
  const content = getDictionary(idioma);
  const t = content.propuesta;
  const mono = { color: "#5D4A50" } as const;
  const col = (gap: number) => ({ display: "flex", flexDirection: "column", gap }) as const;

  // An expired or inactive proposal never reaches the document (R07-3), so no payment data either.
  const ahora = new Date();
  const vigente = isPropuestaPublic(propuesta, ahora);
  if (!vigente) {
    // Only these strings reach the HTML: no concepto, total or currency (R07-3).
    const u = t.unavailable;
    return (
      <>
        <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: 900 }}>
          <Header lang={lang} t={dict.chrome} variant="minimal" />
          <div
            className="pad wrap"
            data-propuesta-no-disponible=""
            style={{ ...col(26), paddingTop: "clamp(40px,5cqw,80px)", maxWidth: 900 }}
          >
            <p className="mono" style={mono}>
              {u.kicker}
            </p>
            <h1 className="disp h1">{u.title}</h1>
            <p className="lead">{u.text}</p>
            <div style={col(10)}>
              <p className="mono" style={mono}>
                {u.contacto}
              </p>
              <p className="small">{content.footer.correo}</p>
              <p className="small">{content.footer.whatsapp}</p>
            </div>
            <a className="btn btn-ink" href={`/${lang}/reservar`} style={{ alignSelf: "flex-start" }}>
              {u.cta}
            </a>
          </div>
        </Section>
        <Footer lang={lang} dict={dict} c="#22393F" />
      </>
    );
  }

  const d = t.documento;
  const placeholder = (k: number) => t.meta[k]!.value;
  const llegada = propuesta.fechas ? fechaText(propuesta.fechas.llegada, idioma) : placeholder(3);
  const salida = propuesta.fechas ? fechaText(propuesta.fechas.salida, idioma) : placeholder(3);
  const datos: Array<[key: string, label: string, value: string]> = [
    ["llegada", d.llegada, llegada],
    ["salida", d.salida, salida],
    ["noches", d.noches, propuesta.noches === null ? placeholder(2) : String(propuesta.noches)],
    ["personas", d.personas, propuesta.personas === null ? placeholder(1) : String(propuesta.personas)],
  ];
  // Item 4: an empty or NULL itinerary renders nothing (no template sample day).
  const days = (propuesta.itinerario ?? []).map((dia, k) => ({
    day: fmt(t.dayLabel, { nn: pad2(k + 1) }),
    title: dia.titulo,
    text: dia.texto,
  }));
  const concepts = propuesta.conceptos?.length
    ? propuesta.conceptos.map((c) => ({ concept: c.concepto, amount: formatoMonto(c, idioma) }))
    : t.concepts;
  const total = propuesta.total ? formatoMonto(propuesta.total, idioma) : t.totalAmount;
  // RD-54: the h1 is the grupo; the template text only when the field is NULL (parity fixture).
  const heading = propuesta.grupo ?? t.title;
  const n = days.length;
  const itineraryTitle = fmt(t.itinerarioDias[new Intl.PluralRules(INTL[idioma]).select(n) === "one" ? "one" : "other"], { n });
  const incluye = propuesta.incluye?.trim() ? propuesta.incluye : null;
  const noIncluye = propuesta.no_incluye?.trim() ? propuesta.no_incluye : null;
  const montos = propuesta.total ? montosAnticipo(propuesta.total, propuesta.anticipo_pct) : null;
  const pct = propuesta.anticipo_pct;
  // Change como-llegar (design D-5, D-6): the exact location is read only for a confirmada proposal
  // (null otherwise, without touching D1), so a non-confirmed page never holds it.
  const ubicacion = await ubicacionDePropuesta(cargada.db, propuesta, ahora);

  return (
    <>
      <Section c="#F6F1EB" style={{ paddingTop: 0 }} data-doc-fondo="">
        <Header lang={lang} t={dict.chrome} variant="minimal" />
        <div className="pad">
          <article data-propuesta-doc="" lang={idioma}>
            <section data-doc-seccion="encabezado">
              <img className="marca-oscura" data-doc-logo="" src="/assets/img/logo-horizontal.png" alt={content.chrome.logoAlt} style={{ width: 188, height: "auto" }} />
              <div data-doc-fila="">
                <p className="mono" data-doc-casa="">
                  {d.casa}
                </p>
                <DescargarPdf texto={d.descargarPdf} />
              </div>
              <p className="mono" data-doc-etiqueta="">
                {d.propuestaPara}
              </p>
              <h1 className="disp">{heading}</h1>
              <dl data-doc-datos-encabezado="">
                <div>
                  <dt className="mono">{d.idioma}</dt>
                  <dd className="small" data-doc-idioma="">
                    {content.chrome.langNames[idioma]}
                  </dd>
                </div>
                <div>
                  <dt className="mono">{d.validaHasta}</dt>
                  <dd className="small" data-doc-vigencia="">
                    {propuesta.vigente_hasta ? fechaText(propuesta.vigente_hasta, idioma) : placeholder(3)}
                  </dd>
                </div>
              </dl>
            </section>

            <section data-doc-seccion="datos">
              <div className="meta">
                {datos.map(([key, label, value]) => (
                  <div key={key}>
                    <span className="mono">{label}</span>
                    <span className="disp" data-meta={key}>
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {n > 0 && (
              <section data-doc-seccion="itinerario">
                <h2 className="disp">{itineraryTitle}</h2>
                {days.map(({ day, title, text }) => (
                  <div key={day} className="day">
                    <p className="mono">{day}</p>
                    <p className="disp" data-doc-dia-titulo="">
                      {title}
                    </p>
                    {text ? (
                      <p className="small" style={PRE_LINE}>
                        {text}
                      </p>
                    ) : null}
                  </div>
                ))}
              </section>
            )}

            <section data-doc-seccion="conceptos">
              <h2 className="disp">{t.pricesTitle}</h2>
              {concepts.map(({ concept, amount }, k) => (
                <div key={k} className="price">
                  <p className="small">{concept}</p>
                  <p className="mono">{amount}</p>
                </div>
              ))}
              <div className="price" data-doc-total="">
                <p className="disp">{t.total}</p>
                <p className="disp">{total}</p>
              </div>
            </section>

            {(incluye || noIncluye) && (
              <section data-doc-seccion="incluye">
                {incluye && (
                  <div>
                    <p className="mono">{t.includes}</p>
                    <p className="small" style={PRE_LINE}>
                      {incluye}
                    </p>
                  </div>
                )}
                {noIncluye && (
                  <div>
                    <p className="mono">{t.excludes}</p>
                    <p className="small" style={PRE_LINE}>
                      {noIncluye}
                    </p>
                  </div>
                )}
              </section>
            )}

            {montos && (
              <section data-doc-seccion="anticipo">
                <div data-doc-monto="anticipo">
                  <div>
                    <p className="mono">{fmt(d.anticipo, { pct })}</p>
                    <p className="small">{d.aPagarAhora}</p>
                  </div>
                  <p className="disp">{formatoMonto(montos.anticipo, idioma)}</p>
                </div>
                {pct < 100 && (
                  <div data-doc-monto="saldo">
                    <div>
                      <p className="mono">{d.saldo}</p>
                      {propuesta.saldo_fecha ? (
                        <p className="small">{fmt(d.saldoFechaLimite, { fecha: fechaText(propuesta.saldo_fecha, idioma) })}</p>
                      ) : null}
                    </div>
                    <p className="disp">{formatoMonto(montos.saldo, idioma)}</p>
                  </div>
                )}
              </section>
            )}

            <PropuestaFormaPago
              propuesta={propuesta}
              anticipo={montos ? montos.anticipo : null}
              datos={await datosPago(cargada.db)}
              stripe={stripeConfigurado(cargada.env)}
              vigente={vigente}
              idioma={idioma}
              lang={lang}
              t={t.formaPago}
              aviso={aviso}
            />

            <PropuestaUbicacion ubicacion={ubicacion} t={t.ubicacion} />
          </article>

          <div data-doc-acciones="">
            <div>
              <a className="btn btn-ink" href={`/${lang}/reservar?propuesta=${encodeURIComponent(propuesta.slug)}`}>
                {t.confirm}
              </a>
              <a className="btn btn-line" href="#whatsapp">
                {t.whatsapp}
              </a>
            </div>
            <p className="mono">{t.privateNote}</p>
          </div>
        </div>
      </Section>

      <Footer lang={lang} dict={dict} c="#22393F" />
    </>
  );
}
