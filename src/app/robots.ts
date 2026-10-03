import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";

/**
 * What crawlers may index.
 *
 * The marketing surface and the worked example are public and meant to be
 * found. Everything behind sign-in is a person's own analyses and must not
 * appear in a search result even if a crawler somehow holds a session — so the
 * app and API paths are disallowed here *and* marked noindex in the app
 * layout, because robots.txt is advisory and the meta tag is not.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard",
          "/applications",
          "/analysis",
          "/analyze",
          "/compare",
          "/interview",
          "/inbox",
          "/settings",
          "/profile",
          "/onboarding",
          "/extension",
          "/api/",
        ],
      },
    ],
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
