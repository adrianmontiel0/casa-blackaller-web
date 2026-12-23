import type { Metadata } from "next";
import { ExperiencePage, type Experience } from "@/components/site/ExperiencePage";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { video } from "@/lib/medios/fotos";
import { cargarPaquetes } from "@/lib/server/datos-publicos";
import { localizedUrl, openGraph, pageAlternates } from "@/lib/seo";

type Props = { params: Promise<{ lang: string }> };

// Change paquetes-panel (design D-4): the packages come from D1 on every request, like the home.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  const { title, description } = getDictionary(lang).meta.agua;
  return {
    title,
    description,
    alternates: pageAlternates(lang, "/experiencias/agua"),
    openGraph: openGraph(lang, { title, description, image: "/assets/img/agua-tortuga.jpg", url: localizedUrl(lang, "/experiencias/agua") }),
  };
}

// Colours and photos of experiencias-agua.html; the words live in the dictionary (experience.agua).
const AGUA: Experience = {
  slug: "agua",
  featured: "pecios-y-arrecife",
  palette: ["#E7D2C3", "#DCE4E3", "#B4C8CA", "#2E4A53", "#22393F"],
  footer: "#1B2E33",
  card: "#3D5F6A",
  heroPhoto: "/assets/img/agua-tortuga.jpg",
  bandPhoto: "/assets/img/agua-pecio.jpg",
  // By stable package key (the three original packages); a package added in the panel has no photo yet.
  packagePhotos: {
    "bautismo-de-buceo": "/assets/img/agua-buzo.jpg",
    "pecios-y-arrecife": "/assets/img/agua-pecio.jpg",
    "mar-abierto": "/assets/img/agua-tortuga.jpg",
  },
};

/** experiencias-agua.html of the static site. */
export default async function AguaPage({ params }: Props) {
  const lang = (await params).lang as Locale;
  // Change medios-la-casa (D-7): the band plays GX010354 (divers) in a muted loop over its poster.
  const paquetes = await cargarPaquetes("agua", lang);
  return <ExperiencePage lang={lang} dict={getDictionary(lang)} x={{ ...AGUA, bandVideo: video("gx010354", lang) }} paquetes={paquetes} />;
}
