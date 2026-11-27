import "server-only"

import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { and, eq, gt, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { session, user } from "@/lib/db/schema"
import { isBootstrapEmail } from "@/lib/admin"

/**
 * "View as": the founder borrows a real, short-lived session of another account so the site renders exactly
 * as that person sees it. The founder's own session token is parked in VIEW_AS_COOKIE (signed, httpOnly) and
 * put back by `endViewAs()`. Better Auth reads the session cookie as `<token>.<base64 HMAC-SHA256(secret, token)>`.
 */
export const VIEW_AS_COOKIE = "th_view_as"
const SESSION_COOKIES = ["__Secure-better-auth.session_token", "better-auth.session_token"] as const
const VIEW_AS_HOURS = 2

function secret(): string {
  const s = process.env.BETTER_AUTH_SECRET
  if (!s) throw new Error("BETTER_AUTH_SECRET missing")
  return s
}

function sign(token: string): string {
  return `${token}.${createHmac("sha256", secret()).update(token).digest("base64")}`
}

function unsign(value: string | undefined): string | null {
  if (!value) return null
  const decoded = value.includes("%") ? decodeURIComponent(value) : value
  const dot = decoded.lastIndexOf(".")
  if (dot <= 0) return null
  const token = decoded.slice(0, dot)
  const expected = Buffer.from(sign(token))
  const given = Buffer.from(decoded)
  return expected.length === given.length && timingSafeEqual(expected, given) ? token : null
}

const isDev = process.env.NODE_ENV === "development"

function cookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: (isDev ? "none" : "lax") as "none" | "lax",
    path: "/",
    expires,
  }
}

async function currentSessionCookie() {
  const store = await cookies()
  for (const name of SESSION_COOKIES) {
    const value = store.get(name)?.value
    if (value) return { store, name, token: unsign(value) }
  }
  return { store, name: SESSION_COOKIES[0] as string, token: null }
}

async function liveSession(token: string) {
  const rows = await db
    .select({ id: session.id, userId: session.userId, expiresAt: session.expiresAt, email: user.email, name: user.name, role: user.role })
    .from(session)
    .innerJoin(user, eq(user.id, session.userId))
    .where(and(eq(session.token, token), gt(session.expiresAt, new Date())))
    .limit(1)
  return rows[0] ?? null
}

export type ViewAsState = { email: string; name: string } | null

/** Who the founder is currently viewing as, or null. Only trusted when the parked token is still the founder's. */
export async function getViewAsState(): Promise<ViewAsState> {
  const store = await cookies()
  const parked = unsign(store.get(VIEW_AS_COOKIE)?.value)
  if (!parked) return null
  const founder = await liveSession(parked)
  if (!founder || founder.role !== "superadmin" || !isBootstrapEmail(founder.email)) return null
  const { token } = await currentSessionCookie()
  const viewed = token ? await liveSession(token) : null
  // Signing back in as yourself mid view-as leaves the parked cookie behind; that is not "viewing as" anyone.
  if (!viewed || viewed.userId === founder.userId) return null
  return { email: viewed.email, name: viewed.name }
}

export type ViewAsResult = { ok: true; name: string } | { ok: false; error: "not_found" | "already" | "self" | "no_session" }

/** Caller must already be verified as the founder. Swaps the session cookie to a fresh session of `email`. */
export async function beginViewAs(email: string, founderId: string): Promise<ViewAsResult> {
  const store = await cookies()
  if (store.get(VIEW_AS_COOKIE)?.value) {
    if (await getViewAsState()) return { ok: false, error: "already" }
    store.delete(VIEW_AS_COOKIE)
  }

  const { name, token } = await currentSessionCookie()
  if (!token) return { ok: false, error: "no_session" }

  const rows = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(sql`lower(${user.email}) = ${email.trim().toLowerCase()}`)
    .limit(1)
  const target = rows[0]
  if (!target) return { ok: false, error: "not_found" }
  if (target.id === founderId) return { ok: false, error: "self" }

  const viewToken = randomBytes(24).toString("base64url")
  const expires = new Date(Date.now() + VIEW_AS_HOURS * 3600_000)
  await db.insert(session).values({
    id: randomUUID(),
    token: viewToken,
    userId: target.id,
    expiresAt: expires,
    userAgent: "view-as (founder)",
  })

  store.set(VIEW_AS_COOKIE, sign(token), cookieOptions(expires))
  store.set(name, sign(viewToken), cookieOptions(expires))
  return { ok: true, name: target.name }
}

/** Puts the founder's own session back and deletes the borrowed one. Safe to call twice. */
export async function endViewAs(): Promise<{ ok: boolean }> {
  const store = await cookies()
  const parked = unsign(store.get(VIEW_AS_COOKIE)?.value)
  store.delete(VIEW_AS_COOKIE)
  if (!parked) return { ok: false }

  const founder = await liveSession(parked)
  const { name, token } = await currentSessionCookie()
  if (token && token !== parked) await db.delete(session).where(eq(session.token, token))
  if (!founder || founder.role !== "superadmin" || !isBootstrapEmail(founder.email)) {
    store.delete(name)
    return { ok: false }
  }
  store.set(name, sign(parked), cookieOptions(founder.expiresAt))
  return { ok: true }
}
