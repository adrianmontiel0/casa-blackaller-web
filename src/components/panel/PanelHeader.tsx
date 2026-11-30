import Link from "next/link";
import t from "@/i18n/panel.json";

/** Persistent panel header (R06): the logo and the Solicitudes / Propuestas sections (each page re-runs the Access guard). */
export function PanelHeader({ active }: { active: "solicitudes" | "propuestas" }) {
  const underline = (on: boolean) => (on ? undefined : { borderBottomColor: "transparent" });
  return (
    <header className="hdr pad wrap" style={{ color: "#2A2829" }}>
      <Link href="/panel" aria-label={t.nav.logo}>
        <img src="/assets/img/logo-horizontal.png" alt="" style={{ width: 188, height: "auto" }} />
      </Link>
      <nav aria-label={t.nav.label} style={{ display: "flex", gap: 28, alignItems: "center" }}>
        <Link className="lnk" href="/panel" style={underline(active === "solicitudes")} aria-current={active === "solicitudes" ? "page" : undefined}>
          {t.nav.solicitudes}
        </Link>
        <Link className="lnk" href="/panel/propuestas" style={underline(active === "propuestas")} aria-current={active === "propuestas" ? "page" : undefined}>
          {t.nav.propuestas}
        </Link>
      </nav>
      <span className="mono" style={{ color: "#5D4A50" }}>
        {t.nav.kicker}
      </span>
    </header>
  );
}
