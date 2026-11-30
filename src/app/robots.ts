import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// OQ-21: crawling is allowed so the per-page noindex (meta + X-Robots-Tag) on gracias, proposals,
// /panel and /api is seen; the sitemap lists only the public pages.
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/" }], sitemap: `${SITE_URL}/sitemap.xml` };
}
