import { fmt, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import type { FotoDatos } from "@/lib/medios/claves";
import type { VideoDatos } from "@/lib/medios/fotos";
import type { PaquetePublico } from "@/lib/server/datos-publicos";
import type { FotoSlot } from "./Foto";
import { Footer } from "./Footer";
import { GaleriaFotos } from "./GaleriaFotos";
import { Header } from "./Header";
import { InquiryForm } from "./InquiryForm";
import { PackageCards } from "./PackageCard";
import { Section } from "./Section";
import { VideoBucle } from "./VideoBucle";

/**
 * Design data of one experience page (colours and photos; every word lives in the dictionary under
 * `experience.<slug>`). experiencias-agua.html and experiencias-tierra.html share the layout.
 */
export type Experience = {
  slug: "agua" | "tierra";
  /** Section colours: hero, band, centre, packages, form. */
  palette: [string, string, string, string, string];
  footer: string;
  card: string;
  heroPhoto: string;
  bandPhoto: string;
  /** Change medios-la-casa (D-7): a muted looping video over its poster in place of bandPhoto. */
  bandVideo?: VideoDatos;
  /**
   * Package photos by stable key (change paquetes-panel, design D-4): a static file (alt = the package
   * title) or an owner photo from R2. A package without an entry (one added in the panel) shows the
   * grain placeholder with the white isotipo.
   */
  packagePhotos: Partial<Record<string, string | FotoSlot>>;
  /** Change medios-la-casa (D-8): the photo strip "la salida a las pinturas" after the band (tierra). */
  salida?: FotoDatos[];
};

/** The intro switch's fixed order (change navegacion-home, design D-10). */
const MUNDOS = ["agua", "tierra"] as const;

/** Experience page template (agua / tierra), docs/ROUTE_MAP.md §4–§5. */
export function ExperiencePage({ lang, dict, x, paquetes }: { lang: Locale; dict: Dictionary; x: Experience; paquetes: readonly PaquetePublico[] }) {
  const [heroC, bandC, pointsC, packagesC, formC] = x.palette;
  const t = dict.experience;
  const page = t[x.slug];
  const col = (gap: number) => ({ display: "flex", flexDirection: "column", gap }) as const;
  // Change paquetes-panel (design D-4): the world's ACTIVE packages from D1 in the owner's order, each
  // in the page language with the Spanish fallback; `value` is the stable key (OQ-10).
  const packages = paquetes.map((p) => {
    const src = x.packagePhotos[p.clave];
    const photo: FotoSlot | null = typeof src === "string" ? { src, alt: p.nombre } : (src ?? null);
    return { value: p.clave, title: p.nombre, text: p.descripcion, details: p.detalles, ...(photo ? { photo } : {}) };
  });
  // The second card starts selected, as in the static page (the first when there is only one).
  const inicial = Math.min(1, packages.length - 1);
  return (
    <>
      <Section c={heroC} style={{ paddingTop: 0 }}>
        <Header lang={lang} t={dict.chrome} variant="light" activeExperiencias />
        <div className="pad wrap" style={{ paddingTop: "clamp(48px,6cqw,96px)" }}>
          <div className="intro">
            <div style={col(26)}>
              <p className="mono" style={{ color: "#5D4A50" }}>
                {fmt(t.breadcrumb, { slug: page.title.toLowerCase() })}
              </p>
              <h1 className="disp" style={{ fontSize: "clamp(72px, 10cqw, 156px)", lineHeight: 0.95 }}>
                {page.title}
              </h1>
            </div>
            <div style={{ ...col(28), paddingBottom: 14 }}>
              <p className="lead">{page.lead}</p>
              {/* Change navegacion-home (design D-10, owner clarification 2026-12-04): the two worlds
                  always in the same order, Agua then Tierra, so the buttons never swap places; the
                  current page is the ink button with aria-current="page" in its fixed slot. The
                  "temperatura de esta página" label and its colour strip (a mockup annotation) left. */}
              <nav className="switch" aria-label={dict.chrome.nav.experiencias}>
                {MUNDOS.map((m) => (
                  <a
                    key={m}
                    className={m === x.slug ? "btn btn-ink" : "btn btn-line"}
                    href={`/${lang}/experiencias/${m}`}
                    aria-current={m === x.slug ? "page" : undefined}
                    style={{ minHeight: 44 }}
                  >
                    {t[m].title}
                  </a>
                ))}
              </nav>
            </div>
          </div>
          <figure style={{ margin: "clamp(56px,6cqw,88px) 0 0", aspectRatio: "21/9" }}>
            <img className="photo" src={x.heroPhoto} alt={page.heroAlt} />
          </figure>
        </div>
      </Section>

      <Section c={bandC} tab={page.bandTab}>
        <div className="pad wrap band">
          <div style={col(26)}>
            <h2 className="disp h2">{page.bandTitle}</h2>
            <p className="lead">{page.bandLead}</p>
          </div>
          <figure style={{ margin: 0, aspectRatio: "16/10" }}>
            {x.bandVideo ? (
              <VideoBucle video={x.bandVideo} sizes="(min-width: 980px) 55vw, 100vw" />
            ) : (
              <img className="photo" src={x.bandPhoto} alt={page.bandAlt} />
            )}
          </figure>
        </div>
      </Section>

      {x.salida && x.slug === "tierra" ? (
        <Section c={bandC} id="salida" style={{ paddingTop: 0 }}>
          <div className="pad wrap">
            <h2 className="disp h2">{dict.experience.tierra.salida.title}</h2>
            <GaleriaFotos fotos={x.salida} seccion={dict.experience.tierra.salida.region} t={dict.laCasa.galeria} variante="tira" />
          </div>
        </Section>
      ) : null}

      <Section c={pointsC} tab={page.pointsTab}>
        <div className="pad wrap">
          <h2 className="disp h2">{page.pointsTitle}</h2>
          <div className="pts">
            {page.points.map((point) => (
              <div key={point.label} className="pt">
                <p className="mono">{point.label}</p>
                <p className="small">{point.text}</p>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* No active package in this world: no Paquetes section, and the request tab takes its number. */}
      {packages.length > 0 ? (
        <Section c={packagesC} tab={page.packagesTab} style={{ color: "#F6F1EB" }}>
          <div className="pad wrap">
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "end", gap: 24 }}>
              <h2 className="disp h2">{t.packagesTitle}</h2>
              <p className="mono" style={{ opacity: 0.8 }}>
                {t.packagesNote}
              </p>
            </div>
            <PackageCards
              packages={packages}
              initial={inicial}
              cardColor={x.card}
              t={{
                packageNumber: t.packageNumber,
                cta: dict.form.solicitar,
                photoPending: dict.chrome.photoPending,
              }}
            />
          </div>
        </Section>
      ) : null}

      <Section id="solicitar" c={formC} tab={packages.length > 0 ? page.requestTab : page.requestTabSinPaquetes} extraClass="dark" style={{ color: "#F6F1EB" }}>
        <div className="pad wrap intro" style={{ alignItems: "start" }}>
          <div style={col(26)}>
            <h2 className="disp h2">{t.requestTitle}</h2>
            <p className="lead">{t.requestLead}</p>
          </div>
          <InquiryForm
            lang={lang}
            t={dict.form}
            origen={`experiencias-${x.slug}`}
            packages={packages.map((p) => ({ key: p.value, label: p.title }))}
            selectedPackage={packages[inicial]?.value}
          />
        </div>
      </Section>

      <Footer lang={lang} dict={dict} c={x.footer} />
    </>
  );
}
