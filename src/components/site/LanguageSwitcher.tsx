"use client";

import type { CSSProperties } from "react";
import { LOCALES, switchLocaleHref, type Locale } from "@/i18n/config";

/**
 * `.lang` selector group (R02-2). Header and menu groups show the short codes, the footer group the
 * language names (static markup). Each option opens the same page in that language, keeping the
 * gracias `?id` and the Confirmar form's `?propuesta` (switchLocaleHref). The options stay
 * <button>s because styles.css styles `.lang button` (parity); the current language carries `.on`
 * and aria-pressed="true".
 */
export function LanguageSwitcher({
  lang,
  groupLabel,
  names,
  variant = "short",
  extraClass,
  style,
}: {
  lang: Locale;
  groupLabel: string;
  names: Record<Locale, string>;
  variant?: "short" | "long";
  extraClass?: string;
  style?: CSSProperties;
}) {
  const go = (target: Locale) => {
    if (target === lang) return;
    // A full navigation: <html lang>, fonts and metadata belong to the target locale's document.
    window.location.assign(switchLocaleHref(window.location.pathname, window.location.search, target));
  };
  return (
    <div className={extraClass ? `lang ${extraClass}` : "lang"} role="group" aria-label={groupLabel} style={style}>
      {LOCALES.map((code) => (
        <button
          key={code}
          className={code === lang ? "on" : undefined}
          aria-pressed={code === lang ? "true" : "false"}
          lang={code}
          onClick={() => go(code)}
        >
          {variant === "long" ? names[code] : code}
        </button>
      ))}
    </div>
  );
}
