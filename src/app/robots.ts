import type { MetadataRoute } from "next";
import { siteUrl } from "@/shared/lib/site-url";

/**
 * Crawl the shop; keep everything personal or transactional out of the index.
 *
 * /order/* is deliberately blocked: those URLs carry an access token that is the only
 * thing standing between a stranger and someone's address and phone number, so they
 * must never end up in a search result.
 */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api", "/auth", "/account", "/cart", "/checkout", "/order"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
