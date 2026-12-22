import type { Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { MenuProvider, MobileMenu } from "@/components/site/MobileMenu";
import { isLocale, LOCALES } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { Reveal } from "@/components/site/useReveal";
import { fontVariables } from "@/styles/fonts";
import "@/styles/font-map.css";
// Form states, textareas and the date picker (change ajustes-formularios-fechas, design D-9), after styles.css.
import "@/styles/forms.css";
// The fixed public header: dock / bar states, transitions, anchor offset, print (change header-fijo-contraste-nombres, design D-1).
import "@/styles/header.css";
import "@/styles/marca.css";
// The owner's photos and video: <Foto>, galleries, lightbox, looping video (change medios-la-casa).
import "@/styles/medios.css";
// Home navigation: reduced-motion scroll guard and the "Volver arriba" button (change navegacion-home).
import "@/styles/navegacion.css";

// es, en, fr and de are prerendered; any other first segment is a 404 (R02, OQ-23).
export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export const viewport: Viewport = { themeColor: "#E7D2C3" };

export default async function LangLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang).chrome;
  return (
    <html lang={lang} className={fontVariables}>
      <body>
        <div className="cb">
          <MenuProvider>
            <MobileMenu lang={lang} t={t} />
            {children}
          </MenuProvider>
          <Reveal />
        </div>
      </body>
    </html>
  );
}
