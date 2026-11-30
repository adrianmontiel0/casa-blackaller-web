import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_URL } from "@/lib/seo";

// Root layout. The document itself (<html lang>, fonts) is rendered per language by
// src/app/[lang]/layout.tsx so `lang` follows the route (R02). This layer links the single global
// stylesheet, byte-identical to the static site (RD-1); rendering it here makes its precedence
// group the first one React meets, so it precedes src/styles/font-map.css in <head>.
// metadataBase comes from NEXT_PUBLIC_SITE_URL (OQ-17) so every metadata URL is absolute.
export const metadata: Metadata = { metadataBase: new URL(SITE_URL) };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-css-tags -- RD-1: the static stylesheet is linked byte-identical from public/, not bundled. */}
      <link rel="stylesheet" href="/assets/css/styles.css" precedence="default" />
      {children}
    </>
  );
}
