import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { AirbnbSellos, airbnbHref } from "@/components/site/AirbnbSellos";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { InquiryForm, type PropuestaPrefill } from "@/components/site/InquiryForm";
import { Section } from "@/components/site/Section";
import { getDb } from "@/db/client";
import { getPropuestaBySlug } from "@/db/propuestas";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { cargarDatosPublicos } from "@/lib/server/datos-publicos";
import { localizedUrl, openGraph, pageAlternates } from "@/lib/seo";
import { isPropuestaPublic } from "@/lib/validation/propuesta";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ propuesta?: string | string[] }> };

/** `?propuesta=<slug>` of an active, unexpired proposal → the reservar prefill (R07-2, OQ-4); else none.
 * NULL fechas / personas leave those fields empty / at the default; the slug is always kept. */
async function propuestaPrefill(slug: string | undefined): Promise<PropuestaPrefill | null> {
  if (!slug) return null;
  try {
    const { env } = await getCloudflareContext({ async: true });
    if (!env.DB) return null;
    const p = await getPropuestaBySlug(getDb(env.DB), slug);
    if (!p || !isPropuestaPublic(p, new Date())) return null;
    // An active proposal always confirms as origen=propuesta with its slug; only stored fields prefill.
    return { slug: p.slug, llegada: p.fechas?.llegada, salida: p.fechas?.salida, huespedes: p.personas ?? null };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  const { title, description } = getDictionary(lang).meta.reservar;
  return {
    title,
    description,
    alternates: pageAlternates(lang, "/reservar"),
    openGraph: openGraph(lang, { title, description, image: "/assets/img/silla-tejida.jpg", url: localizedUrl(lang, "/reservar") }),
  };
}

const CARD = {
  display: "flex",
  flexDirection: "column",
  gap: 10,
  padding: "22px 24px",
  borderRadius: 4,
  backgroundColor: "#EFE4DA",
  textDecoration: "none",
} as const;

/** reservar.html of the static site (docs/ROUTE_MAP.md §6). */
export default async function ReservarPage({ params, searchParams }: Props) {
  const lang = (await params).lang as Locale;
  const raw = (await searchParams).propuesta;
  const prefill = await propuestaPrefill(Array.isArray(raw) ? raw[0] : raw);
  // Listing URL and badges from D1 (design D-10, D-12); VACIO (today's placeholders) on any failure.
  const { airbnb } = await cargarDatosPublicos(lang);
  const dict = getDictionary(lang);
  const t = dict.reservar;
  const tarjetaAirbnb = (
    <a {...airbnbHref(airbnb.url)} style={CARD}>
      <span className="mono" style={{ color: "#5D4A50" }}>
        {t.airbnbKicker}
      </span>
      <span className="disp h3">{t.airbnbTitle}</span>
      <span className="mono">{airbnb.url ? dict.home.reviews.airbnbLink : t.airbnbValue}</span>
    </a>
  );
  return (
    <>
      <div className="res">
        <aside className="side">
          <img src="/assets/img/silla-tejida.jpg" alt={t.sideAlt} />
          <div className="veil"></div>
          <div className="txt">
            <p className="mono" style={{ opacity: 0.9 }}>
              {t.kicker}
            </p>
            <p className="disp h2">{t.sideTitle}</p>
            <p className="small" style={{ opacity: 0.9, maxWidth: "26em" }}>
              {t.sideText}
            </p>
          </div>
        </aside>
        <Section as="main" c="#F6F1EB" style={{ paddingTop: 0 }}>
          <Header lang={lang} t={dict.chrome} variant="light" />
          <div
            className="pad"
            style={{
              maxWidth: 820,
              paddingTop: "clamp(40px,5cqw,80px)",
              display: "flex",
              flexDirection: "column",
              gap: "clamp(40px,4cqw,56px)",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              <p className="mono" style={{ color: "#5D4A50" }}>
                {t.eyebrow}
              </p>
              <h1 className="disp h1">{t.title}</h1>
            </div>
            <InquiryForm lang={lang} t={dict.form} origen="reservar" prefill={prefill} />
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: 16,
                paddingTop: 36,
                borderTop: "1px solid rgba(42,40,41,.18)",
              }}
            >
              <a href="#whatsapp" style={CARD}>
                <span className="mono" style={{ color: "#5D4A50" }}>
                  {t.whatsappKicker}
                </span>
                <span className="disp h3">{t.whatsappTitle}</span>
                <span className="mono">{t.whatsappValue}</span>
              </a>
              {/* With a badge on, the card and the badges share one grid cell (column); else today's markup. */}
              {airbnb.superanfitrion || airbnb.luxe ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {tarjetaAirbnb}
                  <AirbnbSellos t={dict.sellos} url={airbnb.url} superanfitrion={airbnb.superanfitrion} luxe={airbnb.luxe} />
                </div>
              ) : (
                tarjetaAirbnb
              )}
            </div>
          </div>
        </Section>
      </div>
      <Footer lang={lang} dict={dict} c="#3A2F33" />
    </>
  );
}
