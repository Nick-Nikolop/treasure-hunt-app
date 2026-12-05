import { recordAiHit } from "@/lib/ai-tracker/store"
import { isOwnHost } from "@/lib/ai-tracker/watch"

export const dynamic = "force-dynamic"

const EMPTY_GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64")

/**
 * Beacon from the script baked into every page's HTML. It only fires when that HTML is opened somewhere other
 * than the live site: a file saved with «Save as» / Ctrl+S, HTML copied out of DevTools, or a mirrored copy.
 * The `ref` says whose page it was copied from.
 */
async function handle(request: Request) {
  const url = new URL(request.url)
  const ref = url.searchParams.get("ref")
  const origin = (url.searchParams.get("o") ?? "").slice(0, 120)
  const path = (url.searchParams.get("p") ?? "").slice(0, 200)

  let where: "file" | "mirror" = "mirror"
  let host = ""
  if (/^(file:|null|about:|data:|blob:)/i.test(origin) || origin === "") where = "file"
  else {
    try {
      host = new URL(origin).hostname
    } catch {
      where = "file"
    }
  }

  if (!(where === "mirror" && host && isOwnHost(host))) {
    await recordAiHit({
      kind: "copy_opened",
      severity: "high",
      target: where,
      path: path || null,
      method: request.method,
      headers: request.headers,
      ref,
      userId: null,
      signals: where === "mirror" && /^[a-z0-9.-]{1,100}$/i.test(host) ? [`host:${host.toLowerCase()}`] : null,
      dedupe: true,
    })
  }
  return new Response(request.method === "GET" ? EMPTY_GIF : null, {
    status: request.method === "GET" ? 200 : 204,
    headers: { "Content-Type": "image/gif", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
  })
}

export const GET = handle
export const POST = handle
