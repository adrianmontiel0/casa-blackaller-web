import type { Metadata } from "next";
import { ExperiencePage, type Experience } from "@/components/site/ExperiencePage";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { localizedUrl, openGraph, pageAlternates } from "@/lib/seo";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  const { title, description } = getDictionary(lang).meta.tierra;
  return {
    title,
    description,
    alternates: pageAlternates(lang, "/experiencias/tierra"),
    openGraph: openGraph(lang, { title, description, image: "/assets/img/tierra-sierra-san-francisco.jpg", url: localizedUrl(lang, "/experiencias/tierra") }),
  };
}

// Colours and photos of experiencias-tierra.html; the words live in the dictionary (experience.tierra).
const TIERRA: Experience = {
  slug: "tierra",
  other: "agua",
  palette: ["#E7D2C3", "#E8D3BE", "#D9B596", "#6E4A3A", "#4A3328"],
  footer: "#3A2A22",
  card: "#7E5643",
  heroPhoto: "/assets/img/tierra-sierra-san-francisco.jpg",
  bandPhoto: "/assets/img/tierra-pinturas-rupestres.jpg",
  packagePhotos: [null, "/assets/img/tierra-mural-rupestre.jpg", null],
};

/** experiencias-tierra.html of the static site. */
export default async function TierraPage({ params }: Props) {
  const lang = (await params).lang as Locale;
  return <ExperiencePage lang={lang} dict={getDictionary(lang)} x={TIERRA} />;
}
