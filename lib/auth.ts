import { betterAuth } from "better-auth"
import { APIError } from "better-auth/api"
import { Pool } from "pg"
import { logActivity } from "@/lib/activity"
import { anonIdFromCookieHeader, linkVisitor } from "@/lib/journey"
import { REGISTRATION_OPEN } from "@/lib/registration"
import { isCarnivalPath } from "@/lib/carnival-intro/limits"

// Relay a transactional email to the Google Apps Script web app. The script
// routes by `type` ("registration" -> Registration Logs sheet, "password_reset"
// -> Password Change sheet), logs the row, and sends the email via MailApp.
// Failures are logged but never thrown, so they can't break auth flows.
// Hardcoded fallbacks (owner's request) so the v0 preview and any project missing
// the env vars can still send mail. Env vars win when set.
const APPS_SCRIPT_WEBHOOK_FALLBACK =
  "https://script.google.com/macros/s/AKfycbwGZ7mFwP4bvvqb7iK0Hu9Q5-SxSXLsdbnXZwZBfFLlfJKsXXzWp1iv-Jrd8pp9L7lH/exec"
const APPS_SCRIPT_SECRET_FALLBACK = "efgkjhweliu2#!@%fdafjuho31r"

async function sendWebhookEmail(type: "registration" | "password_reset", email: string, link: string) {
  const webhook = process.env.APPS_SCRIPT_WEBHOOK_URL || APPS_SCRIPT_WEBHOOK_FALLBACK
  const secret = process.env.APPS_SCRIPT_SECRET || APPS_SCRIPT_SECRET_FALLBACK
  if (!webhook || !secret) {
    console.log(`[v0] Skipping ${type} email: webhook env vars not set`)
    return
  }
  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, type, email, link }),
    })
    const text = await res.text()
    console.log(`[v0] ${type} webhook responded:`, res.status, text)
  } catch (err) {
    console.log(`[v0] ${type} webhook failed:`, (err as Error).message)
  }
}

// Resolve the base URL across production, Vercel previews, and the v0 preview iframe.
const baseURL =
  process.env.BETTER_AUTH_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.V0_RUNTIME_URL || "http://localhost:3000")

// Accumulate every origin Better Auth should trust. Dropping any of these
// breaks auth in that environment because the session cookie gets rejected.
const trustedOrigins = Array.from(
  new Set(
    [
      process.env.V0_RUNTIME_URL,
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
      process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : undefined,
      process.env.BETTER_AUTH_URL,
      "http://localhost:3000",
      // The v0 dev sandbox serves the app through a *.vercel.run proxy, so the
      // browser's Origin header never matches localhost. Dev-only, so this can
      // never widen the trusted set in preview or production.
      ...(process.env.NODE_ENV === "development" ? ["https://*.vercel.run"] : []),
    ].filter(Boolean) as string[],
  ),
)

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
  secret: process.env.BETTER_AUTH_SECRET,
  database: new Pool({ connectionString: process.env.DATABASE_URL }),
  emailAndPassword: {
    enabled: true,
    // Block sign-in until the account's email has been verified. Better Auth
    // automatically fires sendVerificationEmail on sign-up (and on a blocked
    // sign-in) so the user always has a fresh link to click.
    requireEmailVerification: true,
    // Forgot-password flow. Better Auth builds `url`, a one-time link that
    // validates the token then redirects to /reset-password?token=... We relay
    // it to the Apps Script webhook (Password Change sheet).
    sendResetPassword: async ({ user, url }) => {
      await sendWebhookEmail("password_reset", user.email, url)
    },
  },
  emailVerification: {
    // Clicking the link signs the user in and lands them home.
    autoSignInAfterVerification: true,
    sendOnSignUp: true,
    // Better Auth builds `url` (a one-time verify link). We relay it to the
    // Apps Script webhook, which logs to "Registration Logs" and emails it.
    sendVerificationEmail: async ({ user, url }) => {
      await sendWebhookEmail("registration", user.email, url)
    },
  },
  databaseHooks: {
    // Log every new account and every login. These run after the row is
    // written, so a failure here must never block auth: swallow errors.
    user: {
      create: {
        // Stamp the consent timestamp server-side. If the client sent a
        // termsVersion (it always does from our forms), record when we saw it
        // so the acceptance time can't be spoofed from the browser.
        before: async (newUser, ctx) => {
          // Registration is closed once the hunt starts. This is the REAL gate:
          // hiding the form only stops the honest path, while this rejects any
          // direct POST to the sign-up endpoint too. Throwing here aborts the
          // insert, so no half-created account is left behind.
          // The carnival puzzle still takes new players: sign-ups started from it
          // carry its page as the verification callback.
          const callbackURL = (ctx?.body as { callbackURL?: unknown } | undefined)?.callbackURL
          if (!REGISTRATION_OPEN && !isCarnivalPath(callbackURL)) {
            throw new APIError("FORBIDDEN", {
              code: "REGISTRATION_CLOSED",
              message: "Registration is closed: the hunt has already begun.",
            })
          }

          const u = newUser as { termsVersion?: string | null }
          if (u.termsVersion) {
            return { data: { ...newUser, acceptedTermsAt: new Date() } }
          }
          return { data: newUser }
        },
        after: async (createdUser, ctx) => {
          // Tie the signing-up device (and its whole pre-signup journey) to the account.
          await linkVisitor(anonIdFromCookieHeader(ctx?.headers?.get("cookie")), createdUser.id, "signup")
          try {
            const u = createdUser as {
              id: string
              name?: string | null
              email?: string | null
              firstName?: string | null
              lastName?: string | null
            }
            const name =
              [u.firstName, u.lastName].filter(Boolean).join(" ").trim() ||
              u.name ||
              u.email ||
              "Someone"
            await logActivity({
              category: "auth",
              action: "auth.signup",
              actorId: u.id,
              actorName: name,
              targetUserId: u.id,
              targetUserName: name,
              summary: `${name} created an account${u.email ? ` (${u.email})` : ""}`,
            })
          } catch {
            // Never let logging break sign-up.
          }
        },
      },
    },
    session: {
      create: {
        after: async (createdSession, ctx) => {
          await linkVisitor(anonIdFromCookieHeader(ctx?.headers?.get("cookie")), createdSession.userId, "login")
          try {
            const s = createdSession as { userId: string }
            // Resolve the user's display name lazily to avoid a stale snapshot.
            const { resolveUserSnapshot } = await import("@/lib/activity")
            const snap = await resolveUserSnapshot(s.userId)
            await logActivity({
              category: "auth",
              action: "auth.login",
              actorId: s.userId,
              actorName: snap.name,
              actorRole: snap.role,
              targetUserId: s.userId,
              targetUserName: snap.name,
              summary: `${snap.name} signed in`,
            })
          } catch {
            // Never let logging break sign-in.
          }
        },
      },
    },
  },
  user: {
    additionalFields: {
      firstName: {
        type: "string",
        required: false,
        input: true,
      },
      lastName: {
        type: "string",
        required: false,
        input: true,
      },
      yearOfBirth: {
        type: "number",
        required: false,
        input: true,
      },
      // The Terms/Privacy revision the user accepted at sign-up. Accepted from
      // the client; the matching `acceptedTermsAt` timestamp is stamped
      // server-side in the create.before hook so the client can't forge it.
      termsVersion: {
        type: "string",
        required: false,
        input: true,
      },
      acceptedTermsAt: {
        type: "date",
        required: false,
        input: false,
      },
      // Access level. Read-only from the client (input: false) so users can
      // never set their own role; only the admin actions / DB change it.
      role: {
        type: "string",
        required: false,
        input: false,
      },
    },
  },
  ...(process.env.NODE_ENV === "development"
    ? {
        advanced: {
          defaultCookieAttributes: {
            sameSite: "none" as const,
            secure: true,
          },
        },
      }
    : {}),
})
