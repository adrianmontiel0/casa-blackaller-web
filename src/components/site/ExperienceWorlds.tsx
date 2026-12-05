import type { CSSProperties } from "react";
import { pad2, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import { Tab } from "./Section";

type WorldsText = Dictionary["home"]["experiences"];

/**
 * Home `.exp`: the two experience worlds (agua, tierra), each with its own colour `--w`. Each article
 * carries its id (#agua, #tierra), the menu's anchors (change navegacion-home, design D-2), and its
 * button opens the world's own page.
 */
export function ExperienceWorlds({ lang, t }: { lang: Locale; t: WorldsText }) {
  const worlds = [
    { key: "agua", w: "#2E4A53", photo: "/assets/img/agua-tortuga.jpg", text: t.agua },
    { key: "tierra", w: "#6E4A3A", photo: "/assets/img/tierra-sierra-san-francisco.jpg", text: t.tierra },
  ] as const;
  return (
    <div className="exp">
      {worlds.map((world) => (
        <article key={world.key} id={world.key} className="world" style={{ "--w": world.w, color: "#F6F1EB" } as CSSProperties}>
          <Tab label={world.text.tab} style={{ "--c": world.w, left: 28 }} />
          <div className="img">
            <img className="photo" src={world.photo} alt={world.text.alt} loading="lazy" />
          </div>
          <h3 className="disp h2" style={{ fontSize: "clamp(30px, 2.8cqw, 42px)" }}>
            {world.text.title}
          </h3>
          <ul className="mono">
            {world.text.items.map((item, k) => (
              <li key={item}>
                <span>{item}</span>
                <span>{pad2(k + 1)}</span>
              </li>
            ))}
          </ul>
          <a
            className="btn btn-line"
            href={`/${lang}/experiencias/${world.key}`}
            style={{ alignSelf: "flex-start", color: "#F6F1EB" }}
          >
            {world.text.cta}
          </a>
        </article>
      ))}
    </div>
  );
}
