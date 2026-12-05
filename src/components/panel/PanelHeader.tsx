import Link from "next/link";
import t from "@/i18n/panel.json";

export type PanelSeccion = "solicitudes" | "propuestas" | "calendario" | "resenas" | "airbnb" | "ajustes" | "paquetes";

/**
 * The sections in header order (design D-13; Ajustes, Run 4 D-2; Paquetes next to Ajustes, change
 * paquetes-panel D-2); labels from panel.json `nav`.
 */
const SECCIONES: readonly { key: PanelSeccion; href: string }[] = [
  { key: "solicitudes", href: "/panel" },
  { key: "propuestas", href: "/panel/propuestas" },
  { key: "calendario", href: "/panel/calendario" },
  { key: "resenas", href: "/panel/resenas" },
  { key: "airbnb", href: "/panel/airbnb" },
  { key: "ajustes", href: "/panel/ajustes" },
  { key: "paquetes", href: "/panel/paquetes" },
];

/**
 * Persistent panel header (R06, extended by R09–R11): the logo and the seven sections (each page
 * re-runs the Access guard). It wraps instead of overflowing (design D-13): one line at 1440 as
 * before; at tablet and phone widths the logo, the links and the kicker move onto further lines.
 */
export function PanelHeader({ active }: { active: PanelSeccion }) {
  const underline = (on: boolean) => (on ? undefined : { borderBottomColor: "transparent" });
  return (
    <header className="hdr pad wrap" style={{ color: "#2A2829", flexWrap: "wrap", rowGap: 14 }}>
      <Link href="/panel" aria-label={t.nav.logo}>
        <img src="/assets/img/logo-horizontal.png" alt="" style={{ width: 188, height: "auto" }} />
      </Link>
      <nav aria-label={t.nav.label} style={{ display: "flex", flexWrap: "wrap", columnGap: 28, rowGap: 10, alignItems: "center" }}>
        {SECCIONES.map(({ key, href }) => (
          <Link key={key} className="lnk" href={href} style={underline(active === key)} aria-current={active === key ? "page" : undefined}>
            {t.nav[key]}
          </Link>
        ))}
      </nav>
      <span className="mono" style={{ color: "#5D4A50" }}>
        {t.nav.kicker}
      </span>
    </header>
  );
}
