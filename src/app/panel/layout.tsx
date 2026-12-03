import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import t from "@/i18n/panel.json";
import { fontVariables } from "@/styles/fonts";
import "@/styles/font-map.css";
// Form states, textareas and the date picker (change ajustes-formularios-fechas, design D-9), after styles.css.
import "@/styles/forms.css";

// The panel document (R06): Spanish, noindex (also X-Robots-Tag, next.config.ts), the site's own
// stylesheet and fonts (RD-31). The Cloudflare Access guard runs in every page, not here: a throw
// from this layout would land above panel/unauthorized.tsx and panel/forbidden.tsx and render Next's
// built-in English 401/403 instead of the Spanish screens (7.3, reviewer-g1).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: t.meta.title,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#E7D2C3" };

export default async function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={fontVariables}>
      <body>
        <div className="cb">{children}</div>
      </body>
    </html>
  );
}
