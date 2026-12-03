/** Each account can try 5 keys in any rolling 4-hour window. */
export const KEY_LIMIT = 5
export const KEY_WINDOW_MS = 4 * 60 * 60 * 1000
export const NOTES_LIMIT = 4000

export interface KeyQuota {
  remaining: number
  /** When the next try frees up (ISO), or null when nothing is used. */
  nextAt: string | null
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
