import { recordAiHit } from "@/lib/ai-tracker/store"
import { NO_INDEX_HEADERS } from "@/lib/ai-tracker/traps"

export const dynamic = "force-dynamic"

/** Trap: an «internal debug endpoint». Answers like a locked API so nothing looks out of place. */
async function handle(request: Request) {
  const url = new URL(request.url)
  await recordAiHit({
    kind: "trap",
    severity: "high",
    target: "debug",
    path: url.pathname,
    method: request.method,
    headers: request.headers,
    ref: url.searchParams.get("ref"),
  })
  return Response.json({ error: "unauthorized" }, { status: 401, headers: NO_INDEX_HEADERS })
}

export const GET = handle
export const POST = handle
