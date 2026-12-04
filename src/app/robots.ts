import type { MetadataRoute } from "next";
import { SITE_URL } from "~/lib/links/urls";

/** Everything but our own /api. Private event and club pages say noindex themselves. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
