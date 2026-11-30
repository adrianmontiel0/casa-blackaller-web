import type { Metadata } from "next";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Section } from "@/components/site/Section";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { localizedUrl, openGraph, pageAlternates } from "@/lib/seo";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  const { title, description } = getDictionary(lang).meta.privacidad;
  return {
    title,
    description,
    alternates: pageAlternates(lang, "/aviso-de-privacidad"),
    openGraph: openGraph(lang, {
      title,
      description,
      image: "/assets/img/terraza-atardecer.jpg",
      url: localizedUrl(lang, "/aviso-de-privacidad"),
    }),
  };
}

/**
 * Privacy notice (R03, LFPDPPP). Existing classes only (.sec, .pad.wrap, .disp, .mono, .small); the
 * notice body keeps a 68ch measure. Every legal datum is a [placeholder] from the dictionary (P-02);
 * a lawyer must review the text before publishing (README).
 */
export default async function PrivacyPage({ params }: Props) {
  const lang = (await params).lang as Locale;
  const dict = getDictionary(lang);
  const t = dict.privacy;
  return (
    <>
      <Section c="#F6F1EB" style={{ paddingTop: 0 }}>
        <Header lang={lang} t={dict.chrome} variant="light" />
        <div className="pad wrap" style={{ paddingTop: "clamp(40px,5cqw,80px)" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <p className="mono" style={{ color: "#5D4A50" }}>
              {t.kicker}
            </p>
            <h1 className="disp h1">{t.title}</h1>
            <p className="lead">{t.intro}</p>
            <p className="mono" style={{ color: "#5D4A50" }}>
              {t.updated}
            </p>
          </div>
          <div
            data-privacy
            style={{
              maxWidth: "68ch",
              marginTop: "clamp(48px,5cqw,72px)",
              display: "flex",
              flexDirection: "column",
              gap: 40,
            }}
          >
            {Object.entries(t.sections).map(([id, section]) => (
              <section key={id} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <h2 id={id} className="disp h3">
                  {section.title}
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {section.body.map((paragraph) => (
                    <p key={paragraph} className="small">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </Section>
      <Footer lang={lang} dict={dict} c="#3A2F33" />
    </>
  );
}
