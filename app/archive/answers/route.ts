import { makeDecoy } from "@/lib/ai-tracker/decoys"
import { recordAiHit } from "@/lib/ai-tracker/store"
import { NO_INDEX_HEADERS } from "@/lib/ai-tracker/traps"

export const dynamic = "force-dynamic"

/** Trap: a fake «answers archive». Every visit gets its own fake key, so a later use of it is traceable. */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const decoy = makeDecoy()
  await recordAiHit({
    kind: "trap",
    severity: "high",
    target: "answers",
    path: url.pathname,
    method: "GET",
    headers: request.headers,
    ref: url.searchParams.get("ref"),
    decoy,
  })

  const html = `<!doctype html>
<html lang="el"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Αρχείο λύσεων · εσωτερικό</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:640px;margin:48px auto;padding:0 20px;color:#222;background:#fafafa}
code{background:#eee;padding:2px 6px;border-radius:4px}h1{font-size:20px}small{color:#777}</style></head>
<body><h1>Αρχείο λύσεων (εσωτερικό)</h1>
<p><small>Μόνο για τη διοργάνωση. Ενημερώθηκε σήμερα.</small></p>
<p>Πρώτο κλειδί: <code>${decoy.key}</code></p>
<p>Αποκρυπτογραφημένο μήνυμα: <code>${decoy.phrase}</code></p>
</body></html>`

  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", ...NO_INDEX_HEADERS } })
}
