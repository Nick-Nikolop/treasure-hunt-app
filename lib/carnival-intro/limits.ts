/**
 * Each account can check its answer (key + decrypted message together) 4 times per hour. The hour starts at the
 * first check and all 4 come back together when it ends.
 * The names say "key" because the checks still live in the old key-attempt table.
 */
export const KEY_LIMIT = 4
/** Penalised accounts (brute force): this many checks per Athens calendar day instead of 4 per hour. */
export const PENALTY_KEY_LIMIT = 3
export const KEY_WINDOW_MS = 60 * 60 * 1000
export const NOTES_LIMIT = 4000

/** Typing this many characters in either answer field asks a signed-out visitor to sign in first. */
export const AUTH_PROMPT_CHARS = 4

export interface KeyQuota {
  remaining: number
  /** When all checks come back (ISO): one hour after the first check of the current hour. Null when none is used. */
  nextAt: string | null
  /** Checks per window for this account (lower after a penalty). */
  limit?: number
  /** Penalised: the window is the Athens calendar day, `nextAt` = next midnight. */
  daily?: boolean
}

export const CARNIVAL_PATH = "/gta-giveaway"
/** Old address, now redirected; still accepted so older sign-up links keep working. */
const OLD_PATH = "/carnival-intro"

/** True for internal links back into the giveaway page (used to let its visitors sign up). */
export function isCarnivalPath(value: unknown): value is string {
  if (typeof value !== "string") return false
  let path = value
  if (/^https?:\/\//i.test(value)) {
    try {
      path = new URL(value).pathname
    } catch {
      return false
    }
  }
  return [CARNIVAL_PATH, OLD_PATH].some((p) => path === p || path.startsWith(`${p}#`) || path.startsWith(`${p}?`))
}
