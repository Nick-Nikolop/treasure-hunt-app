import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/seo"
import { TRAP_PATHS } from "@/lib/ai-tracker/traps"

// Public marketing page is indexable; auth + in-app + API routes are kept out
// of the index. The sitemap is advertised for faster discovery.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          // Needs its own entry: the closing-ceremony board sits at /standings,
          // outside /admin, so the rule above no longer covers it. That board is
          // PUBLIC now (no login) yet stays listed here on purpose, because it
          // names individual players: open to anyone with the link, but not
          // crawled into search results.
          "/standings",
          "/journal",
          "/leaderboard",
          "/teams",
          "/next-hunt",
          "/sign-in",
          "/sign-up",
          "/reset-password",
          "/api/",
          // AI Tracker traps: listed so polite crawlers stay away; whatever ignores this is worth knowing about.
          ...TRAP_PATHS,
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
