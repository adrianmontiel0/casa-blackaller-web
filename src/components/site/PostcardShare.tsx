"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

/**
 * "Compartir": opens the Web Share sheet with the title and the absolute URL of `url` (resolved
 * against the page), or copies the URL when sharing is unavailable (main.js [data-share] block).
 */
export function ShareButton({
  url,
  title,
  copiedLabel,
  failedLabel,
  className,
  style,
  children,
}: {
  url: string;
  title: string;
  /** Text the button shows once the URL was copied (dictionary `home.postales.copied`). */
  copiedLabel: string;
  /** Text when the clipboard refuses the copy (`home.postales.copyFailed`): the guest copies by hand. */
  failedLabel: string;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const share = () => {
    const absolute = new URL(url, window.location.href).href;
    if (navigator.share) {
      navigator.share({ title, url: absolute }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(absolute).then(
        () => setState("copied"),
        () => setState("failed"),
      );
    }
  };
  return (
    <button type="button" className={className} data-share={url} data-title={title} style={style} onClick={share}>
      {state === "copied" ? copiedLabel : state === "failed" ? failedLabel : children}
    </button>
  );
}

/** "Descargar postal" on gracias: prints the page (the print stylesheet hides chrome and buttons). */
export function PrintButton({ className, children }: { className: string; children: ReactNode }) {
  return (
    <button type="button" className={className} data-print onClick={() => window.print()}>
      {children}
    </button>
  );
}
