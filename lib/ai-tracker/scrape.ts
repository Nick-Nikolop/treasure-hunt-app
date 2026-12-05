import "server-only"
import { networkId } from "@/lib/ai-tracker/token"

/**
 * Full-page (document) requests per network over the last minute. A real visitor loads one document and then
 * moves around with client navigation, so many documents or many different pages in a minute is a crawl.
 * Kept in memory per server instance (no ids stored), good enough to catch a scraper in the act.
 */
const WINDOW_MS = 60_000
const MAX_KEYS = 5000
const FAST_DOCS = 25
const WIDE_PATHS = 12

const seen = new Map<string, { t: number; path: string }[]>()

const BROWSER_UA = /Mozilla\/5\.0 .*(Chrome|Firefox|Safari|Edg)\//
const PREVIEW_BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|skype|embedly|compatible;/i

export type ScrapeFinding = { reason: "fast_crawl" | "spoofed_browser"; severity: "watch" | "high"; signals: string[] }

function ipOf(h: Headers) {
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || null
}

export function detectScrape(h: Headers, path: string | null): ScrapeFinding | null {
  // Client navigations / prefetches are not document loads.
  if (h.get("rsc") || h.get("next-router-prefetch") || h.get("next-router-state-tree")) return null
  const dest = h.get("sec-fetch-dest")
  if (dest && dest !== "document") return null

  const ua = h.get("user-agent") ?? ""
  const signals: string[] = []

  // Claims to be a normal browser but sends none of the headers every modern browser sends: a script.
  if (BROWSER_UA.test(ua) && !PREVIEW_BOT.test(ua) && !h.get("sec-fetch-mode") && !h.get("accept-language")) {
    signals.push("no_browser_headers")
  }

  // Production always has an IP; the fallback only matters locally.
  const key = networkId(ipOf(h) ?? "no-ip")
  let fast: ScrapeFinding | null = null
  if (key) {
    const now = Date.now()
    const list = (seen.get(key) ?? []).filter((e) => now - e.t < WINDOW_MS)
    list.push({ t: now, path: path ?? "" })
    seen.delete(key)
    seen.set(key, list.slice(-200))
    if (seen.size > MAX_KEYS) {
      const oldest = seen.keys().next().value
      if (oldest) seen.delete(oldest)
    }
    const distinct = new Set(list.map((e) => e.path)).size
    if (list.length >= FAST_DOCS || distinct >= WIDE_PATHS) {
      fast = {
        reason: "fast_crawl",
        severity: "high",
        signals: [...signals, `docs_per_min:${list.length}`, `pages_per_min:${distinct}`],
      }
    }
  }
  if (fast) return fast
  if (signals.length) return { reason: "spoofed_browser", severity: "watch", signals }
  return null
}
