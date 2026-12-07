"use server"

import { getAdminUser, isBootstrapEmail, requireAdmin } from "@/lib/admin"
import { logActivity } from "@/lib/activity"
import { getAiTrackerAlert, getAiTrackerSnapshot, type AiTrackerAlert, type AiTrackerSnapshot } from "@/lib/ai-tracker/store"
import { flagBruteForce, liftPenalty, listPenalties, type PenaltyRow } from "@/lib/carnival-intro/account"

/** Site-wide AI Tracker notification. Founder only: every other admin (and everyone else) gets null. */
export async function getAiTrackerFounderAlert(since: string | null): Promise<AiTrackerAlert | null> {
  const admin = await getAdminUser()
  if (!admin || !isBootstrapEmail(admin.email)) return null
  return getAiTrackerAlert(typeof since === "string" ? since.slice(0, 40) : null)
}

export type AiTrackerView = AiTrackerSnapshot & { penalties: Record<string, PenaltyRow> }

/** Admin «AI Tracker» tab. Admin hits are hidden unless asked for (useful to test the traps yourself). */
export async function adminGetAiTracker(days = 7, includeAdmins = false): Promise<AiTrackerView> {
  await requireAdmin()
  const snapshot = await getAiTrackerSnapshot(Math.min(Math.max(Math.round(days), 1), 365), !!includeAdmins)
  const penalties = await listPenalties(snapshot.accounts.map((a) => a.id)).catch(() => new Map<string, PenaltyRow>())
  return { ...snapshot, penalties: Object.fromEntries(penalties) }
}

/**
 * «Τιμωρία» on an account: 3 checks per Athens day from this moment and the brute-force notice on their next page.
 * «Άρση» gives the check back (the notice is not shown again).
 */
export async function adminSetPenalty(userId: unknown, on: unknown): Promise<{ ok: boolean }> {
  const admin = await requireAdmin()
  if (typeof userId !== "string" || !userId || userId.length > 80) return { ok: false }
  if (on) await flagBruteForce(userId, { penalize: true, category: "manual", by: admin.id })
  else await liftPenalty(userId)
  await logActivity({
    category: "admin",
    action: on ? "ai_tracker_penalize" : "ai_tracker_unpenalize",
    actorId: admin.id,
    actorName: admin.name ?? null,
    targetUserId: userId,
    summary: on ? "GTA giveaway: 3 checks per day (brute-force penalty)" : "GTA giveaway: penalty lifted, back to 4 checks per hour",
  }).catch(() => {})
  return { ok: true }
}
