import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"

/**
 * The per-visitor reference code hidden in the bait. It says whose page it was copied from:
 * `<base64url userId>.<yyyymmdd>.<signature>` (empty user part = signed out). Signed so nobody can forge
 * a code that points at someone else.
 */
const SECRET = () => process.env.BETTER_AUTH_SECRET || "ai-tracker-dev-secret"

function sign(body: string) {
  return createHmac("sha256", SECRET()).update(`ai-ref:${body}`).digest("hex").slice(0, 10)
}

function today() {
  return new Date().toISOString().slice(0, 10).replace(/-/g, "")
}

export function issueRef(userId: string | null): string {
  const body = `${Buffer.from(userId ?? "").toString("base64url")}.${today()}`
  return `${body}.${sign(body)}`
}

export type RefInfo = { userId: string | null; day: string }

export function readRef(token: string | null | undefined): RefInfo | null {
  if (!token || token.length > 120) return null
  const parts = token.split(".")
  if (parts.length !== 3 || !/^\d{8}$/.test(parts[1])) return null
  const body = `${parts[0]}.${parts[1]}`
  const expected = Buffer.from(sign(body))
  const given = Buffer.from(parts[2])
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  const userId = parts[0] ? Buffer.from(parts[0], "base64url").toString("utf8") : null
  return { userId: userId || null, day: parts[1] }
}

/** Every reference code inside a piece of text (e.g. a pasted explanation), verified. */
export function findRefs(text: string): { token: string; info: RefInfo }[] {
  const out: { token: string; info: RefInfo }[] = []
  for (const m of text.matchAll(/[A-Za-z0-9_-]{0,64}\.\d{8}\.[a-f0-9]{10}/g)) {
    const info = readRef(m[0])
    if (info) out.push({ token: m[0], info })
  }
  return out
}

/** Same network, without keeping the IP: a short keyed hash. */
export function networkId(ip: string | null): string | null {
  if (!ip) return null
  return createHmac("sha256", SECRET()).update(`ai-net:${ip}`).digest("hex").slice(0, 12)
}
