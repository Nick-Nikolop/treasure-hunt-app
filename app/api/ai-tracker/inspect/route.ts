import { recordAiHit, SEVERITY_RANK, type Severity } from "@/lib/ai-tracker/store"
import { INSPECT_SEVERITY, INSPECT_SIGNALS, type InspectSignal } from "@/lib/ai-tracker/watch"

export const dynamic = "force-dynamic"

/** Someone saved the page, opened view-source / DevTools or copied a large block. Whitelisted names only. */
export async function POST(request: Request) {
  let body: { signals?: unknown; path?: unknown } = {}
  try {
    body = JSON.parse(await request.text())
  } catch {
    return new Response(null, { status: 204 })
  }
  const allowed = new Set<string>(INSPECT_SIGNALS)
  const signals = Array.isArray(body.signals)
    ? [...new Set(body.signals.filter((s): s is InspectSignal => typeof s === "string" && allowed.has(s)))].slice(0, 8)
    : []
  if (!signals.length) return new Response(null, { status: 204 })

  let severity: Severity = "info"
  let main = signals[0]
  for (const s of signals) {
    if (SEVERITY_RANK[INSPECT_SEVERITY[s]] > SEVERITY_RANK[severity]) {
      severity = INSPECT_SEVERITY[s]
      main = s
    }
  }

  await recordAiHit({
    kind: "inspect",
    severity,
    target: main,
    path: typeof body.path === "string" ? body.path.split("?")[0] : null,
    method: "POST",
    headers: request.headers,
    signals,
    dedupe: true,
  })
  return new Response(null, { status: 204 })
}
