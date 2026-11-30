import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Section } from "@/components/site/Section";
import { getDb } from "@/db/client";
import { getPropuestaBySlug } from "@/db/propuestas";
import type { Propuesta } from "@/db/schema";
import { fmt, isLocale, pad2, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { openGraph } from "@/lib/seo";
import { isPropuestaPublic } from "@/lib/validation/propuesta";

// Read per request from D1 by the unguessable slug (R07). noindex (meta here, X-Robots-Tag in
// next.config.ts), never in the sitemap, linked from no site page.
export const dynamic = "force-dynamic";
export const dynamicParams = true;

/** OBS-1: keep the line breaks the owner types in incluye / no incluye / a day's texto. */
const PRE_LINE = { whiteSpace: "pre-line" } as const;

type Props = { params: Promise<{ lang: string; slug: string }> };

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

/** "1 — 4 may 2027" (same month) or "28 abr — 4 may 2027", in the proposal's language. */
function fechasText({ llegada, salida }: { llegada: string; salida: string }, idioma: Locale): string {
  const locale = INTL[idioma];
  const a = date(llegada);
  const b = date(salida);
  const full = (d: Date) => d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const dayMonth = (d: Date) => d.toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const day = (d: Date) => d.toLocaleDateString(locale, { day: "numeric", timeZone: "UTC" });
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return `${full(a)} — ${full(b)}`;
  if (a.getUTCMonth() !== b.getUTCMonth()) return `${dayMonth(a)} — ${full(b)}`;
  return `${day(a)} — ${full(b)}`;
}

const fechaText = (iso: string, idioma: Locale) =>
  date(iso).toLocaleDateString(INTL[idioma], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Integer centavos → "$ 10,000 MXN" with the proposal idioma's grouping (SR-ED-02: de "$ 10.000 MXN",
 * fr "$ 10 000 MXN"; es-MX and en-US both group with commas). Two decimals only when there are centavos.
 */
function money({ monto, moneda }: { monto: number; moneda: string }, idioma: Locale): string {
  const cents = monto % 100 !== 0;
  const value = (monto / 100).toLocaleString(INTL[idioma], { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 });
  return `$ ${value} ${moneda}`;
}

async function loadPropuesta(slug: string): Promise<Propuesta | null> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch {
    return null;
  }
  if (!env.DB) return null;
  return getPropuestaBySlug(getDb(env.DB), slug);
}

/**
 * Private proposal (propuesta-privada.html, docs/ROUTE_MAP.md §7, R07). The chrome (header chip, menu,
 * footer) follows the route language; the proposal body follows its stored idioma (labels from that
 * dictionary, values from D1). A NULL content column renders the template's [placeholder] (P-02),
 * which is how the parity fixture reproduces the static template. Unknown slug → 404; expired
 * (America/Mazatlan) or inactive → a friendly message, contact [placeholders], a reservar link and
 * no amount anywhere. No Reservar CTA in the header.
 */
export default async function PropuestaPage({ params }: Props) {
  const { lang: rawLang, slug } = await params;
  const lang = rawLang as Locale;
  const propuesta = await loadPropuesta(slug);
  if (!propuesta) notFound();
  const dict = getDictionary(lang);
  const idioma: Locale = isLocale(propuesta.idioma) ? propuesta.idioma : lang;
  const content = getDictionary(idioma);
  const t = content.propuesta;
  const mono = { color: "#5D4A50" } as const;
  const col = (gap: number) => ({ display: "flex", flexDirection: "column", gap }) as const;

  if (!isPropuestaPublic(propuesta, new Date())) {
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

  const meta: Array<[key: string, label: string, value: string]> = [
    ["fechas", t.meta[0]!.label, propuesta.fechas ? fechasText(propuesta.fechas, idioma) : t.meta[0]!.value],
    ["personas", t.meta[1]!.label, propuesta.personas === null ? t.meta[1]!.value : String(propuesta.personas)],
    ["noches", t.meta[2]!.label, propuesta.noches === null ? t.meta[2]!.value : String(propuesta.noches)],
    ["vigente", t.meta[3]!.label, propuesta.vigente_hasta ? fechaText(propuesta.vigente_hasta, idioma) : t.meta[3]!.value],
  ];
  const days = propuesta.itinerario?.length
    ? propuesta.itinerario.map((d, k) => ({ day: fmt(t.dayLabel, { nn: pad2(k + 1) }), title: d.titulo, text: d.texto }))
    : t.days;
  const concepts = propuesta.conceptos?.length
    ? propuesta.conceptos.map((c) => ({ concept: c.concepto, amount: money(c, idioma) }))
    : t.concepts;
  const total = propuesta.total ? money(propuesta.total, idioma) : t.totalAmount;
  const preparedFor = propuesta.grupo ? t.preparedFor.replace("[nombre del grupo]", propuesta.grupo) : t.preparedFor;
  // RD-54: headings from the data; the template text only when the field is NULL (parity fixture).
  const heading = propuesta.grupo ?? t.title;
  const n = propuesta.itinerario?.length ?? 0;
  const itineraryTitle = n
    ? fmt(t.itinerarioDias[new Intl.PluralRules(INTL[idioma]).select(n) === "one" ? "one" : "other"], { n })
    : t.itineraryTitle;

  return (
    <>
      <Section c="#F6F1EB" style={{ paddingTop: 0 }}>
        <Header lang={lang} t={dict.chrome} variant="minimal" />
        <div className="pad wrap" style={{ paddingTop: "clamp(40px,5cqw,80px)" }}>
          <p className="mono" style={mono}>
            {preparedFor}
          </p>
          <h1 className="disp h1" style={{ marginTop: 22, maxWidth: "12em" }}>
            {heading}
          </h1>
          <div className="meta">
            {meta.map(([key, label, value]) => (
              <div key={key}>
                <span className="mono" style={mono}>
                  {label}
                </span>
                <span className="disp h3" data-meta={key}>
                  {value}
                </span>
              </div>
            ))}
          </div>
          <figure style={{ margin: "clamp(56px,6cqw,88px) 0 0", aspectRatio: "21/9" }}>
            <img className="photo" src="/assets/img/agua-buzo.jpg" alt={t.heroAlt} />
          </figure>
        </div>
      </Section>

      <Section c="#DCE4E3" tab={t.itineraryTab}>
        <div className="pad wrap">
          <h2 className="disp h2" style={{ marginBottom: "clamp(32px,4cqw,56px)" }}>
            {itineraryTitle}
          </h2>
          {days.map(({ day, title, text }) => (
            <div key={day} className="day">
              <p className="mono" style={{ color: "#3D5F6A" }}>
                {day}
              </p>
              <p className="disp h3">{title}</p>
              <p className="small" style={PRE_LINE}>{text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section c="#2E4A53" tab={t.investmentTab} style={{ color: "#F6F1EB" }}>
        <div className="pad wrap two">
          <div>
            <h2 className="disp h2" style={{ marginBottom: "clamp(28px,3cqw,44px)" }}>
              {t.pricesTitle}
            </h2>
            {concepts.map(({ concept, amount }, k) => (
              <div key={k} className="price">
                <p className="small">{concept}</p>
                <p className="mono">{amount}</p>
              </div>
            ))}
            <div className="price" style={{ borderBottom: "1px solid rgba(246,241,235,.22)" }}>
              <p className="disp h3">{t.total}</p>
              <p className="disp h3">{total}</p>
            </div>
            <p className="mono" style={{ opacity: 0.75, marginTop: 20 }}>
              {t.amountsNote}
            </p>
          </div>
          <div style={col(28)}>
            <div style={col(12)}>
              <p className="mono" style={{ opacity: 0.75 }}>
                {t.includes}
              </p>
              <p className="small" style={PRE_LINE}>{propuesta.incluye ?? t.includesValue}</p>
            </div>
            <div style={col(12)}>
              <p className="mono" style={{ opacity: 0.75 }}>
                {t.excludes}
              </p>
              <p className="small" style={PRE_LINE}>{propuesta.no_incluye ?? t.excludesValue}</p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 8 }}>
              <a className="btn btn-sand" href={`/${lang}/reservar?propuesta=${encodeURIComponent(propuesta.slug)}`}>
                {t.confirm}
              </a>
              <a className="btn btn-line" href="#whatsapp" style={{ color: "#F6F1EB" }}>
                {t.whatsapp}
              </a>
            </div>
            <p className="mono" style={{ opacity: 0.75 }}>
              {t.privateNote}
            </p>
          </div>
        </div>
      </Section>

      <Footer lang={lang} dict={dict} c="#22393F" />
    </>
  );
}
