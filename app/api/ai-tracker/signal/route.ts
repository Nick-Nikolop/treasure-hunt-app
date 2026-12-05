import { PROBE_SIGNALS } from "@/lib/ai-tracker/agents"
import { recordAiHit } from "@/lib/ai-tracker/store"

export const dynamic = "force-dynamic"

/** The page's own check found a remote-controlled or headless browser. Only whitelisted signal names are kept. */
export async function POST(request: Request) {
  let body: { signals?: unknown; path?: unknown } = {}
  try {
    body = await request.json()
  } catch {
    return new Response(null, { status: 204 })
  }
  const allowed = new Set<string>(PROBE_SIGNALS)
  const signals = Array.isArray(body.signals) ? body.signals.filter((s): s is string => typeof s === "string" && allowed.has(s)) : []
  if (!signals.length) return new Response(null, { status: 204 })

  const strong = signals.some((s) => s !== "no_languages" && s !== "zero_size_window")
  await recordAiHit({
    kind: "probe",
    severity: strong ? "watch" : "info",
    target: signals[0],
    path: typeof body.path === "string" ? body.path.split("?")[0] : null,
    method: "POST",
    headers: request.headers,
    signals,
    dedupe: true,
  })
  return new Response(null, { status: 204 })
}
