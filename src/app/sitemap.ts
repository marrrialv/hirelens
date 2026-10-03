import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";

/**
 * The public pages, for crawlers.
 *
 * Only what a stranger can read. No app routes, no sign-in — a sitemap that
 * lists /dashboard invites a crawler to a page that will redirect it, which is
 * noise for them and nothing for us.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]) => ({
    url: `${origin}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });
  return [
    page("/", 1, "weekly"),
    page("/example", 0.9, "monthly"),
    page("/pricing", 0.8, "monthly"),
    page("/contact", 0.4, "yearly"),
    page("/privacy", 0.3, "yearly"),
    page("/terms", 0.3, "yearly"),
  ];
}
