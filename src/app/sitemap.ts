import type { MetadataRoute } from "next";
import { SITE_URL } from "~/lib/links/urls";

/**
 * The home page only (decided 2026-12-04): the backend has no list of public events and clubs, so
 * they are found through shared links and their previews. Revisited at the launch quality pass (8.5).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/` }];
}
