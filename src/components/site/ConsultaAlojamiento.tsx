import type { Dictionary } from "@/i18n/dictionary";
import type { DatosPublicos } from "@/lib/server/datos-publicos";
import { AirbnbSellos } from "./AirbnbSellos";

type Props = {
  datos: Pick<DatosPublicos, "airbnb" | "vrbo">;
  dict: Pick<Dictionary, "reservar" | "sellos">;
  conSellos?: boolean;
};

// D1 URLs already passed urlPublica. Drop any review selectors from a pasted listing.
function anuncio(url: string | null) {
  if (!url) return null;
  const { origin, pathname } = new URL(url);
  return origin + pathname.replace(/\/reviews(?:\/\d+)?\/?$/, "");
}

export function ConsultaAlojamiento({ datos, dict, conSellos = false }: Props) {
  const { airbnb, vrbo } = datos;
  const urls = { airbnb: anuncio(airbnb.url), vrbo: anuncio(vrbo.url) };
  const sellos = conSellos && (airbnb.superanfitrion || airbnb.luxe);
  if (!urls.airbnb && !urls.vrbo && !sellos) return null;

  const t = dict.reservar;
  return (
    <div style={{ borderTop: "1px solid rgba(42,40,41,.18)", paddingTop: 22 }}>
      {(urls.airbnb || urls.vrbo) && (
        <>
          <p className="small">{t.consulta}</p>
          <span hidden id="consulta-nueva-pestana">{dict.sellos.nuevaPestana}</span>
          <div style={{ display: "flex", flexWrap: "wrap", columnGap: 24 }}>
            {(["airbnb", "vrbo"] as const).map((key) => {
              const href = urls[key];
              return href ? (
                <a
                  key={key}
                  data-consulta={key}
                  className="mono"
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-describedby="consulta-nueva-pestana" title={dict.sellos.nuevaPestana}
                  style={{ display: "inline-flex", alignItems: "center", minHeight: 44, textUnderlineOffset: 4 }}
                >
                  {t[key]}
                  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" style={{ marginLeft: 6 }}>
                    <path d="M2 10 10 2M2 2h8v8" fill="none" stroke="currentColor" />
                  </svg>
                </a>
              ) : null;
            })}
          </div>
        </>
      )}
      {sellos && <AirbnbSellos t={dict.sellos} url={urls.airbnb} superanfitrion={airbnb.superanfitrion} luxe={airbnb.luxe} />}
    </div>
  );
}
