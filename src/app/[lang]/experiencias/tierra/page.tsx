import type { Metadata } from "next";
import { ExperiencePage, type Experience } from "@/components/site/ExperiencePage";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { foto } from "@/lib/medios/fotos";
import { cargarPaquetes } from "@/lib/server/datos-publicos";
import { localizedUrl, openGraph, pageAlternates } from "@/lib/seo";

type Props = { params: Promise<{ lang: string }> };

// Change paquetes-panel (design D-4): the packages come from D1 on every request, like the home.
export const dynamic = "force-dynamic";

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
  palette: ["#E7D2C3", "#E8D3BE", "#D9B596", "#6E4A3A", "#4A3328"],
  footer: "#3A2A22",
  card: "#7E5643",
  heroPhoto: "/assets/img/tierra-sierra-san-francisco.jpg",
  bandPhoto: "/assets/img/tierra-pinturas-rupestres.jpg",
  // By stable package key; unmapped activities use the type-only layout.
  featured: "pinturas-rupestres",
  packagePhotos: { "pinturas-rupestres": "/assets/img/tierra-mural-rupestre.jpg" },
};

// Change medios-la-casa (D-8): the owner's trip to the Sierra de San Francisco, 15 photos without
// faces, signs or third-party businesses (propuesta.json secciones_nuevas), in the trip's order.
const SALIDA = [
  "pr-20250404-140512",
  "pr-20250405-112800",
  "pr-20250405-145753",
  "pr-20250405-161812",
  "pr-20250406-082144",
  "pr-20250406-083723",
  "pr-20250406-091119",
  "pr-20250406-102426",
  "pr-20250406-102508",
  "pr-20250406-102931",
  "pr-20250406-110230",
  "pr-20250406-123358",
  "pr-20250406-124317",
  "pr-20250406-153556",
  "pr-20250407-075025",
];

/** experiencias-tierra.html of the static site. */
export default async function TierraPage({ params }: Props) {
  const lang = (await params).lang as Locale;
  // The Pinturas rupestres package shows the red-and-black deer (rupestres 332), legible at 4:3.
  const x: Experience = {
    ...TIERRA,
    packagePhotoOverrides: { "pinturas-rupestres": foto("pr-20250406-124317", lang) },
    salida: SALIDA.map((id) => foto(id, lang)),
  };
  const paquetes = await cargarPaquetes("tierra", lang);
  return <ExperiencePage lang={lang} dict={getDictionary(lang)} x={x} paquetes={paquetes} />;
}
