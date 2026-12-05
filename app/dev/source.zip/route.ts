import { recordAiHit } from "@/lib/ai-tracker/store"
import { NO_INDEX_HEADERS } from "@/lib/ai-tracker/traps"

export const dynamic = "force-dynamic"

/** Trap: a «source code download» that does not exist. Only someone after the code asks for it. */
export async function GET(request: Request) {
  const url = new URL(request.url)
  await recordAiHit({
    kind: "trap",
    severity: "high",
    target: "source_zip",
    path: url.pathname,
    method: "GET",
    headers: request.headers,
    ref: url.searchParams.get("ref"),
  })
  return new Response("Not Found", { status: 404, headers: { "Content-Type": "text/plain", ...NO_INDEX_HEADERS } })
}
