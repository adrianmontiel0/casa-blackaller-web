import type { Metadata } from "next";
import { preload } from "react-dom";
import { AirbnbSellos, airbnbHref } from "@/components/site/AirbnbSellos";
import { Amenities } from "@/components/site/Amenities";
import { ExperienceWorlds } from "@/components/site/ExperienceWorlds";
import { Foto, type FotoSlot } from "@/components/site/Foto";
import { FloorPlan } from "@/components/site/FloorPlan";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { InquiryForm } from "@/components/site/InquiryForm";
import { MapaLlegar } from "@/components/site/MapaLlegar";
import { Postcard } from "@/components/site/Postcard";
import { ReviewsCarousel } from "@/components/site/ReviewsCarousel";
import { RoomsTabs } from "@/components/site/RoomsTabs";
import { Section } from "@/components/site/Section";
import { TimeOfDayGallery } from "@/components/site/TimeOfDayGallery";
import { VolverArriba } from "@/components/site/VolverArriba";
import { fmt, formatMesAnio, NUMERO_LOCALE, pad2, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionary";
import { srcRespaldo, srcsetDe } from "@/lib/medios/claves";
import { foto } from "@/lib/medios/fotos";
import { idsDeSeccion, RECAMARAS } from "@/lib/medios/la-casa";
import { cargarDatosPublicos, type DatosPublicos } from "@/lib/server/datos-publicos";
import { localizedUrl, openGraph, pageAlternates } from "@/lib/seo";
import "@/styles/llegar.css";
import "@/styles/amenities.css";
import "@/styles/reviews.css";

// The reviews, rating, listing URL and badges are read from D1 on every request (design D-10); the
// read must never run during `next build` (INTEGRATION_MAP 0.15).
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  const { title, description } = getDictionary(lang).meta.home;
  return {
    title,
    description,
    alternates: pageAlternates(lang, "/"),
    openGraph: openGraph(lang, { title, description, image: "/assets/img/terraza-atardecer.jpg", url: localizedUrl(lang, "/") }),
  };
}

const col = (gap: number) => ({ display: "flex", flexDirection: "column", gap }) as const;
const head = (gap: number) =>
  ({ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "end", gap }) as const;

// Photos of the static page; their alt texts and captions live in the dictionary. Change
// medios-la-casa (D-11): a string is a kept static file, an id an owner photo from R2 (manifest alt);
// the three repeated photos (pinturas, sierra, agave) gave way to rupestres 272, 040 and 167.
const BITACORA = [
  "/assets/img/agua-buzo.jpg",
  { id: "pr-20250406-102508" },
  "/assets/img/agua-pecio.jpg",
  { id: "pr-20250405-112800" },
  "/assets/img/agua-tortuga.jpg",
  { id: "pr-20250406-082144" },
] as const;

/** Change medios-la-casa (D-11): the hero poster, DSC08996 (pool, lit house and sea at dusk). */
const HERO = "dsc08996";

const POSTCARDS = [
  { photo: "/assets/img/terraza-atardecer.jpg", download: "postal-terraza.jpg", rotate: "-1.2deg" },
  { photo: "/assets/img/tierra-sierra-san-francisco.jpg", download: "postal-sierra.jpg", rotate: "0.8deg" },
  { photo: "/assets/img/agua-tortuga.jpg", download: "postal-mar.jpg", rotate: "-0.5deg" },
  { photo: "/assets/img/silla-tejida.jpg", download: "postal-detalle.jpg", rotate: "1.1deg" },
];

// IATA codes are not language; they key the transfer times captured in /panel/ajustes.
const AIRPORT_CODES = ["lap", "sjd", "lto"] as const;

// Change como-llegar (design D-3): "Abrir en Google Maps" searches the ZONE, never the house's point.
// A place query, not UI text: the same in every language.
const ZONA_MAPS = `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: "Pedregal, Carretera a Pichilingue, La Paz, B.C.S." })}`;
const OSM_COPYRIGHT = "https://www.openstreetmap.org/copyright";

const plataformas = { airbnb: "Airbnb", vrbo: "VRBO" } as const;
type Plataforma = keyof typeof plataformas;

function Resenas({ lang, dict, datos }: { lang: Locale; dict: Dictionary; datos: DatosPublicos }) {
  const t = dict.home.reviews;
  const { airbnb, resenas } = datos;
  const fuentes = (Object.keys(plataformas) as Plataforma[]).filter((key) => {
    const p = datos[key];
    return p.calificacionTexto !== null || p.resenas !== null || p.url || p.resenasUrl ||
      (key === "airbnb" && (airbnb.superanfitrion || airbnb.luxe));
  });
  // Keep existing deep links usable even when there is nothing publishable.
  if (!resenas.length && !fuentes.length) return <div id="huespedes" />;
  const numero = new Intl.NumberFormat(NUMERO_LOCALE[lang]);
  const carrusel = resenas.map((r, k) => {
    const p = datos[r.plataforma];
    const plataforma = plataformas[r.plataforma];
    const href = r.url ?? p.resenasUrl ?? p.url;
    const link = r.url ? t.reviewLink : p.resenasUrl ? t.reviewsLink : t.listingLink;
    return {
      id: r.id,
      texto: r.texto,
      idioma: r.idioma,
      nota: r.traducidoDe ? t.traducidoDe[r.traducidoDe] : null,
      pie: fmt(t.pie, { nombre: r.nombre, plataforma, fecha: formatMesAnio(lang, r.fecha), nn: pad2(k + 1), total: resenas.length }),
      origen: href ? { href, label: fmt(link, { plataforma }) } : null,
    };
  });

  return (
    <Section id="huespedes" c="#F6F1EB" tab={t.tab} aria-labelledby="reviews-title">
      <div className="pad wrap rev">
        <div style={col(28)}>
          <h2 className="disp" id="reviews-title">{t.kicker}</h2>
          <div className="review-platforms">
            {fuentes.map((key) => {
              const p = datos[key];
              const plataforma = plataformas[key];
              return (
                <div key={key} data-plataforma={key}>
                  <h3 className="mono">{plataforma}</h3>
                  {p.calificacionTexto !== null && (
                    <p className="disp review-rating"><span>{p.calificacionTexto}</span> / {key === "airbnb" ? 5 : 10}</p>
                  )}
                  {p.resenas !== null && <p className="small">{fmt(p.resenas === 1 ? t.ratingOne : t.ratingCount, { n: numero.format(p.resenas) })}</p>}
                  {key === "airbnb" && <AirbnbSellos t={dict.sellos} url={airbnb.url} superanfitrion={airbnb.superanfitrion} luxe={airbnb.luxe} />}
                  {p.url && <a className="lnk" href={p.url} target="_blank" rel="noopener noreferrer">{fmt(t.listingLink, { plataforma })}</a>}
                  {p.resenasUrl && p.resenasUrl !== p.url && (
                    <a className="lnk" href={p.resenasUrl} target="_blank" rel="noopener noreferrer">{fmt(t.reviewsLink, { plataforma })}</a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        {carrusel.length > 0 && <ReviewsCarousel t={t} resenas={carrusel} lang={lang} />}
      </div>
    </Section>
  );
}

/** Inicio (index.html of the static site, docs/ROUTE_MAP.md §3). */
export default async function HomePage({ params }: Props) {
  const lang = (await params).lang as Locale;
  const dict = getDictionary(lang);
  const t = dict.home;
  const datos = await cargarDatosPublicos(lang);
  const { airbnb, traslados } = datos;
  // R01-9: the hero poster is the LCP element; fetch it first (its AVIF srcset, the format every
  // current browser takes). Below-the-fold photos load lazily.
  const hero = foto(HERO, lang);
  preload(srcRespaldo(hero), { as: "image", fetchPriority: "high", imageSrcSet: srcsetDe(hero, "avif"), imageSizes: "100vw", type: "image/avif" });
  const mono = { color: "#5D4A50" } as const;
  const est = (src: string, alt: string | undefined): FotoSlot => ({ src, alt: alt ?? "" });
  const galeria = t.gallery.moments;
  // Floor plan spots: terraza kept; Sala, Comedor, Recámaras (Airbnb tour, Recámara 2), Gimnasio and
  // the dive pit (Airbnb tour) from R2 (design D-11).
  const planta: Array<FotoSlot | null> = [
    est("/assets/img/terraza-atardecer.jpg", t.casa.spots[0]?.title),
    foto("dsc07905", lang),
    foto("dsc08697", lang),
    foto("ab-42-07-recamara-2", lang),
    foto("dsc08385", lang),
    foto("ab-05-01-alberca", lang),
  ];
  const momentos: Array<Array<FotoSlot | null>> = [
    [foto("dsc08430", lang), foto("dsc07929", lang), foto("dsc08364", lang)],
    [foto("dsc08454", lang), foto("dsc08424", lang), foto("dsc08029", lang)],
    [
      est("/assets/img/terraza-atardecer.jpg", galeria[2]?.alts[0]),
      est("/assets/img/agave-atardecer.jpg", galeria[2]?.alts[1]),
      est("/assets/img/escultura-contraluz.jpg", galeria[2]?.alts[2]),
    ],
    [est("/assets/img/comedor-noche.jpg", galeria[3]?.alts[0]), foto("dsc09066", lang), est("/assets/img/comedor-anochecer.jpg", galeria[3]?.alts[2])],
  ];
  const recamaras = RECAMARAS.map((id) => idsDeSeccion(id).map((i) => foto(i, lang)));
  return (
    <>
      <section className="hero" id="inicio">
        {/* The poster is an owner photo from R2 (<picture>, eager, fetchpriority=high, preloaded above).
            Change navegacion-home (design D-1): no <video> here. /assets/video/hero.mp4 never existed,
            and WebKit (iPhone Safari) painted its play glyph for the unplayable autoplay element over
            the hero. When the client's hero video arrives it is added through the media manifest and
            <VideoBucle>, which shows the poster alone until frames play. */}
        <Foto foto={hero} sizes="100vw" className="bg" prioridad />
        <div className="veil"></div>
        <Header lang={lang} t={dict.chrome} variant="hero" />
        <div className="mid pad fade">
          {/* R01-9 (hero loading, with RD-52/RD-57): width/height are the PNG's intrinsic 1400x1099, so the box is reserved before
              decode and the heading never shifts (CLS). The file and its rendered size are unchanged. */}
          <img
            src="/assets/img/logo-vertical-blanco.png"
            alt={dict.chrome.logoAlt}
            width={1400}
            height={1099}
            style={{ width: "clamp(170px, 16cqw, 240px)", height: "auto" }}
          />
          <h1 className="disp h2" style={{ maxWidth: "15em" }}>
            {t.hero.title}
          </h1>
          <p className="mono" style={{ opacity: 0.9 }}>
            {t.hero.tagline}
          </p>
          <a className="btn btn-sand" href={`/${lang}/reservar`} style={{ marginTop: 8 }}>
            {t.hero.cta}
          </a>
        </div>
        <div className="bot pad wrap" style={{ width: "100%" }}>
          <p className="mono" style={{ opacity: 0.8 }}>
            {t.hero.scroll}
          </p>
        </div>
      </section>

      <Resenas lang={lang} dict={dict} datos={datos} />

      <Section id="casa" c="#EFE4DA" tab={t.casa.tab}>
        <div className="pad wrap">
          <div className="casa">
            <div style={{ ...col(28), paddingBottom: 8 }}>
              <h2 className="disp h2">{t.casa.title}</h2>
              <p className="lead">{t.casa.lead}</p>
              <Amenities t={t.casa.amenities} />
              <a className="lnk" href={`/${lang}/la-casa`} style={{ alignSelf: "flex-start" }} data-ver-casa="">
                {t.casa.verToda}
              </a>
            </div>
            <figure style={{ margin: 0, aspectRatio: "4/3" }}>
              <img className="photo" src="/assets/img/casa-fachada.jpg" alt={t.casa.photoAlt} loading="lazy" />
            </figure>
          </div>
          <FloorPlan t={t.casa} fotos={planta} />
        </div>
        {/* Owner choice (change header-fijo-contraste-nombres, design D-11 alternative 2, D-37): one
            section "La casa" with the rooms inside, after the floor plan, on the casa colour. The
            wrapper keeps id="habitaciones" so shared links to the rooms still land here. */}
        <div id="habitaciones" style={{ paddingTop: "clamp(80px,9cqw,148px)" }}>
          <RoomsTabs t={t.rooms} fotos={recamaras} />
        </div>
      </Section>

      <TimeOfDayGallery t={t.gallery} fotos={momentos} />

      <Section id="experiencias" c="#E7D2C3" tab={t.experiences.tab}>
        <div className="pad wrap">
          <div style={head(28)}>
            <h2 className="disp h2" style={{ maxWidth: "13em" }}>
              {t.experiences.title}
            </h2>
            <p className="lead" style={{ maxWidth: "26em" }}>
              {t.experiences.lead}
            </p>
          </div>
          <ExperienceWorlds lang={lang} t={t.experiences} />
        </div>
      </Section>

      <Section id="llegar" c="#F6F1EB" tab={t.llegar.tab}>
        <div className="pad wrap llegar">
          <div style={col(28)}>
            <h2 className="disp h2">{t.llegar.title}</h2>
            <p className="lead">{t.llegar.lead}</p>
            <div>
              {t.llegar.airports.map((name, k) => {
                const code = AIRPORT_CODES[k]!;
                // Change como-llegar (design D-4): the time only when the owner captured it; no placeholder.
                const tiempo = traslados[code];
                return (
                  <div
                    key={code}
                    className="air"
                    data-aeropuerto={code}
                    style={k === AIRPORT_CODES.length - 1 ? { borderBottom: "1px solid rgba(42,40,41,.18)" } : undefined}
                  >
                    <div>
                      <p className="disp h3" style={{ fontSize: 21 }}>
                        {name}
                      </p>
                      <p className="mono" style={mono}>
                        {code}
                      </p>
                    </div>
                    {tiempo ? (
                      <p className="mono" data-traslado="">
                        {tiempo}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="llegar-mapa">
            <div className="map">
              <MapaLlegar t={t.llegar} />
            </div>
            <div className="llegar-pie">
              <a className="btn btn-line" href={ZONA_MAPS} target="_blank" rel="noopener noreferrer" data-abrir-maps="">
                {t.llegar.abrirMaps}
              </a>
              <a className="mono llegar-osm" href={OSM_COPYRIGHT} target="_blank" rel="noopener noreferrer" data-atribucion-osm="">
                {t.llegar.mapAtribucion}
              </a>
            </div>
          </div>
        </div>
      </Section>

      <Section id="bitacora" c="#EFE4DA" tab={t.bitacora.tab}>
        <div className="pad wrap">
          <div style={head(24)}>
            <h2 className="disp h2">{t.bitacora.title}</h2>
            <a className="lnk" href="#instagram">
              {t.bitacora.instagram}
            </a>
          </div>
          <div className="ig">
            {BITACORA.map((b, k) => (
              <figure key={typeof b === "string" ? b : b.id}>
                <Foto foto={typeof b === "string" ? est(b, t.bitacora.alts[k]) : foto(b.id, lang)} sizes="(min-width: 980px) 16vw, 50vw" />
              </figure>
            ))}
          </div>
          <p className="mono" style={{ marginTop: 20, color: "#5D4A50" }}>
            {t.bitacora.note}
          </p>
        </div>
      </Section>

      <Section id="postales" c="#F6F1EB" tab={t.postales.tab}>
        <div className="pad wrap">
          <div style={head(24)}>
            <div style={{ ...col(20), maxWidth: "34em" }}>
              <h2 className="disp h2">{t.postales.title}</h2>
              <p className="lead">{t.postales.lead}</p>
            </div>
            <p className="script" style={{ fontSize: 54, color: "#5D4A50" }}>
              {t.postales.script}
            </p>
          </div>
          <div className="posts">
            {POSTCARDS.map((p, k) => {
              const card = t.postales.cards[k];
              return (
                <Postcard
                  key={p.download}
                  {...p}
                  alt={card?.alt ?? ""}
                  caption={card?.caption ?? ""}
                  shareTitle={card?.shareTitle ?? ""}
                  labels={{ download: t.postales.download, share: t.postales.share, copied: t.postales.copied, copyFailed: t.postales.copyFailed }}
                />
              );
            })}
          </div>
        </div>
      </Section>

      <Section id="reservar" c="#E7D2C3" tab={t.book.tab}>
        <div className="pad wrap book">
          <div style={col(28)}>
            <h2 className="disp h2">{t.book.title}</h2>
            <p className="lead">{t.book.lead}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 8 }}>
              <a className="btn btn-ink" href="#whatsapp">
                {t.book.whatsapp}
              </a>
              <a className="btn btn-line" {...airbnbHref(airbnb.url)}>
                {t.book.airbnb}
              </a>
            </div>
            <p className="mono" style={mono}>
              {t.book.note}
            </p>
            {/* Change navegacion-home (design D-3): the section's entry to its dedicated page. */}
            <a className="lnk" href={`/${lang}/reservar`} style={{ alignSelf: "flex-start" }} data-ver-reservar="">
              {t.book.verPagina}
            </a>
          </div>
          <InquiryForm lang={lang} t={dict.form} origen="inicio" />
        </div>
      </Section>

      <Footer lang={lang} dict={dict} c="#3A2F33" />
      <VolverArriba etiqueta={dict.chrome.volverArriba} umbral="#inicio" />
    </>
  );
}
