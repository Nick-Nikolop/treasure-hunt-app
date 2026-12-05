/**
 * The trap links. They exist only inside the hidden bait, /llms.txt and robots.txt «Disallow», so a real
 * visitor never reaches them by clicking around. Keep these paths in sync with robots.ts.
 */
export const TRAPS = {
  answers: "/archive/answers",
  source: "/dev/source.zip",
  debug: "/api/internal/debug",
} as const

export const TRAP_PATHS = Object.values(TRAPS)

export const NO_INDEX_HEADERS = {
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Cache-Control": "no-store",
}
