"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Same targets as the static main.js reveal block (RD-5).
const TARGETS = ".sec h2, .sec figure, .post, .card, .world";

/**
 * Entrance fades (P-05: opacity and a small translate, never the scroll position). `.reveal` is
 * added only here, after hydration, so server markup is visible without JavaScript (OQ-26). With
 * `prefers-reduced-motion: reduce` nothing is added.
 */
export function useReveal() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>(TARGETS));
    els.forEach((el) => el.classList.add("reveal"));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);
}

/** Mount point for the hook in the [lang] layout; renders nothing. */
export function Reveal() {
  useReveal();
  return null;
}
