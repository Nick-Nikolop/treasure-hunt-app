import { isCarnivalPath } from "@/lib/carnival-intro/limits"

/**
 * Whether new accounts can still be created.
 *
 * The hunt has started, so registration is closed: anyone reaching /sign-up now
 * gets the "the hunt has begun" notice instead of the form, and the server hook
 * in `lib/auth.ts` rejects account creation outright. Flip this back to `true`
 * to reopen sign-ups; nothing else needs changing.
 *
 * Kept as a plain constant rather than a DB setting on purpose: this is a
 * one-way door for this run of the hunt, and a constant cannot be flipped by a
 * stray admin click or a bad row.
 */
export const REGISTRATION_OPEN = false

/** Where new players land while general registration is closed: The Missing Crown team page. */
export const SIGN_UP_ENTRY = "/themissingcrown/team"

/**
 * True for return paths that may still create an account while REGISTRATION_OPEN is false:
 * anything under /themissingcrown, plus the (currently closed) carnival sample.
 */
export function isSignUpEntry(value: unknown): value is string {
  if (typeof value !== "string") return false
  const raw: string = value
  const fromCarnival: boolean = isCarnivalPath(raw)
  if (fromCarnival) return true
  let path: string = raw
  if (/^https?:\/\//i.test(raw)) {
    try {
      path = new URL(raw).pathname
    } catch {
      return false
    }
  }
  return path === "/themissingcrown" || /^\/themissingcrown[/?#]/.test(path)
}
