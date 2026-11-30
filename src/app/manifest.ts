import type { MetadataRoute } from "next";

// R04-1: web manifest served by Next as /manifest.webmanifest. Icons are generated from the
// unchanged isotipo.png by scripts/generate-icons.ts; theme colour is the brand sand (OQ-27).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Casa Blackaller",
    short_name: "Casa Blackaller",
    start_url: "/",
    display: "browser",
    background_color: "#F6F1EB",
    theme_color: "#E7D2C3",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
