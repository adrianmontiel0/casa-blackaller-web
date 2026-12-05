import type { Metadata } from "next";
import { Footer } from "@/components/site/Footer";
import { GaleriaFotos } from "@/components/site/GaleriaFotos";
import { Header } from "@/components/site/Header";
import { Section } from "@/components/site/Section";
import { VolverArriba } from "@/components/site/VolverArriba";
import { fmt, pad2, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { srcRespaldo } from "@/lib/medios/claves";
import { seccionesCasa } from "@/lib/medios/la-casa";
import { localizedUrl, openGraph, pageAlternates } from "@/lib/seo";
import "@/styles/la-casa.css";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  const { title, description } = getDictionary(lang).meta.laCasa;
  // OG: the first photo of the tour (Alberca), its 1200 px JPG from the media route.
  const portada = seccionesCasa(lang)[0]?.fotos[0];
  return {
    title,
    description,
    alternates: pageAlternates(lang, "/la-casa"),
    openGraph: openGraph(lang, { title, description, image: portada ? srcRespaldo(portada) : "/assets/img/casa-fachada.jpg", url: localizedUrl(lang, "/la-casa") }),
  };
}

/**
 * /[lang]/la-casa (change medios-la-casa, design D-4; owner clarification of run cb8llegar): the whole
 * house as an editorial photo tour in the order of the owner's Airbnb listing tour. Each section: its
 * number, title, one line of the listing's own amenities for that space, and a mosaic of its photos
 * that opens a lightbox paging through that section. An index of the sections sits beside them
 * (sticky on wide screens). Every photo is lazy except the first. Static content: no D1 read.
 */
export default async function LaCasaPage({ params }: Props) {
  const lang = (await params).lang as Locale;
  const dict = getDictionary(lang);
  const t = dict.laCasa;
  const secciones = seccionesCasa(lang).filter((s) => s.fotos.length > 0);
  const total = pad2(secciones.length);
  return (
    <>
      <Section c="#F6F1EB" tab={t.tab} style={{ paddingTop: 0 }}>
        <Header lang={lang} t={dict.chrome} variant="light" activeCasa />
        <div className="pad wrap">
          <div className="lc-intro">
            <p className="mono" style={{ color: "#5D4A50" }}>
              {t.kicker}
            </p>
            <h1 className="disp">{t.title}</h1>
            <p className="mono" style={{ color: "#5D4A50", lineHeight: 1.9 }}>
              {t.lead}
            </p>
          </div>
          <div className="lc">
            <nav className="lc-indice" aria-label={t.indice}>
              <ol>
                {secciones.map((s, k) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`}>
                      <span>{t.secciones[s.id].titulo}</span>
                      <span className="mono">{pad2(k + 1)}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="lc-secciones">
              {secciones.map((s, k) => {
                const texto = t.secciones[s.id];
                return (
                  <section key={s.id} id={s.id} className="lc-sec" aria-labelledby={`${s.id}-titulo`} data-seccion={s.id}>
                    <div className="lc-cab">
                      <p className="mono">
                        {fmt(t.contadorSeccion, { n: pad2(k + 1), total })}
                        {" · "}
                        {s.fotos.length === 1 ? t.foto : fmt(t.fotos, { n: s.fotos.length })}
                      </p>
                      <h2 className="disp h2" id={`${s.id}-titulo`}>
                        {texto.titulo}
                      </h2>
                      {"linea" in texto ? <p className="mono linea">{texto.linea}</p> : null}
                    </div>
                    <GaleriaFotos fotos={s.fotos} seccion={texto.titulo} t={t.galeria} prioridadPrimera={k === 0} />
                  </section>
                );
              })}
              <div className="lc-cierre">
                <p className="mono" style={{ color: "#5D4A50" }}>
                  {t.lead}
                </p>
                <a className="btn btn-ink" href={`/${lang}/reservar`}>
                  {t.reservar}
                </a>
              </div>
            </div>
          </div>
        </div>
      </Section>
      <Footer lang={lang} dict={dict} c="#3A2F33" />
      {/* Change navegacion-home (design D-4): the long tour's way back to the top. */}
      <VolverArriba etiqueta={dict.chrome.volverArriba} />
    </>
  );
}
