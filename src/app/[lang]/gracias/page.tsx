import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { Header } from "@/components/site/Header";
import { ConfirmationPostcard, type ConfirmationFields } from "@/components/site/Postcard";
import { PrintButton, ShareButton } from "@/components/site/PostcardShare";
import { Section } from "@/components/site/Section";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { getDb } from "@/db/client";
import { getPostcardById } from "@/db/solicitudes";
import { safeErrorSummary } from "@/lib/server/log";
import { openGraph } from "@/lib/seo";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ id?: string | string[] }> };

// Read per request by ?id (OQ-2): never prerendered or cached.
export const dynamic = "force-dynamic";

const EMPTY: ConfirmationFields = { nombre: null, correo: null, telefono: null, llegada: null, salida: null, huespedes: null, fecha: null };

/** Postmark date: creado_en formatted es-MX in La Paz time, as the static page formatted "today" (OQ-18). */
const postmark = (iso: string) =>
  new Date(iso).toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Mazatlan" });

/** The postcard of `id`, or the template placeholders for a missing / unknown / malformed id (P-02). */
async function postcardFields(id: string | undefined, lang: Locale): Promise<ConfirmationFields & { experiencia?: string }> {
  if (!id) return EMPTY;
  let db;
  try {
    const { env } = await getCloudflareContext({ async: true });
    if (!env.DB) return EMPTY;
    db = getDb(env.DB);
  } catch {
    return EMPTY;
  }
  let row;
  try {
    row = await getPostcardById(db, id, lang);
  } catch (err) {
    // A D1 failure must not turn the confirmation into an error page: show the template and log only
    // the shared log-safe summary (never the error object: a Drizzle message carries the bound id).
    console.error(`gracias: postcard read failed: ${safeErrorSummary(err)}`);
    return EMPTY;
  }
  if (!row) return EMPTY;
  return {
    nombre: row.nombre,
    experiencia: row.experiencia,
    correo: row.correo,
    telefono: row.telefono,
    llegada: row.llegada, // stay dates stay raw ISO (OQ-18)
    salida: row.salida,
    huespedes: row.huespedes === null ? null : String(row.huespedes),
    fecha: postmark(row.creado_en),
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  const { title, description } = getDictionary(lang).meta.gracias;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: openGraph(lang, { title, description, image: "/assets/img/terraza-atardecer.jpg" }),
  };
}

/**
 * gracias.html of the static site (docs/ROUTE_MAP.md §7). The postcard is read on the server by the
 * unguessable `?id` (R05-5, OQ-2, OQ-18); no personal data travels in the URL. Compartir shares the
 * home URL, never this page (OQ-2). No footer, no privacy link (parity). noindex (OQ-21).
 */
export default async function GraciasPage({ params, searchParams }: Props) {
  const lang = (await params).lang as Locale;
  const raw = (await searchParams).id;
  const fields = await postcardFields(Array.isArray(raw) ? raw[0] : raw, lang);
  const dict = getDictionary(lang);
  const t = fields.experiencia ? {
    ...dict.gracias,
    text1: [dict.comercial.recibida, fields.experiencia, dict.email.guest.confirm].join(" · "),
    datesLine: fields.llegada === fields.salida ? "{llegada}" : "{llegada} — {salida}",
    guestsLine: `${dict.form.personas} · {n}`,
  } : dict.gracias;
  return (
    <Section c="#E7D2C3" style={{ paddingTop: 0, minHeight: 1200 }}>
      <Header lang={lang} t={dict.chrome} variant="light" />
      <div className="pad wrap">
        <p className="mono" style={{ textAlign: "center", color: "#5D4A50", marginTop: 24 }}>
          {t.received}
        </p>
        <ConfirmationPostcard
          fields={fields}
          t={t}
        />
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14, marginTop: 64 }}>
          <PrintButton className="btn btn-ink">{t.print}</PrintButton>
          <ShareButton className="btn btn-line" url={`/${lang}/`} title={t.shareTitle} copiedLabel={dict.home.postales.copied} failedLabel={dict.home.postales.copyFailed}>
            {t.share}
          </ShareButton>
          <a className="btn btn-line" href={`/${lang}`}>
            {t.back}
          </a>
        </div>
      </div>
    </Section>
  );
}
