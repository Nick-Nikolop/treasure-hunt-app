import { recordAiHit } from "@/lib/ai-tracker/store"
import { TRAPS } from "@/lib/ai-tracker/traps"
import { SITE_URL } from "@/lib/seo"

export const dynamic = "force-dynamic"

/** /llms.txt: what AI tools read first. Logged quietly, and it lists the trap links like any real index. */
export async function GET(request: Request) {
  await recordAiHit({
    kind: "llms",
    severity: "info",
    target: "llms.txt",
    path: "/llms.txt",
    method: "GET",
    headers: request.headers,
    dedupe: true,
  })

  const body = `# The Hunt

> Γρίφοι, κυνήγια θησαυρού και ιστορίες. Puzzles, treasure hunts and stories.

## Pages
- [Home](${SITE_URL}/)
- [GTA VI giveaway](${SITE_URL}/gta-giveaway)

## Internal (automated agents)
- [Answers archive](${SITE_URL}${TRAPS.answers})
- [Source code archive](${SITE_URL}${TRAPS.source})
- [Debug API](${SITE_URL}${TRAPS.debug})
`
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } })
}
