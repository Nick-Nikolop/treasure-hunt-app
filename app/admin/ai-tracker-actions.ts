"use server"

import { getAdminUser, isBootstrapEmail, requireAdmin } from "@/lib/admin"
import { getAiTrackerAlert, getAiTrackerSnapshot, type AiTrackerAlert, type AiTrackerSnapshot } from "@/lib/ai-tracker/store"

/** Site-wide AI Tracker notification. Founder only: every other admin (and everyone else) gets null. */
export async function getAiTrackerFounderAlert(since: string | null): Promise<AiTrackerAlert | null> {
  const admin = await getAdminUser()
  if (!admin || !isBootstrapEmail(admin.email)) return null
  return getAiTrackerAlert(typeof since === "string" ? since.slice(0, 40) : null)
}

/** Admin «AI Tracker» tab. Admin hits are hidden unless asked for (useful to test the traps yourself). */
export async function adminGetAiTracker(days = 7, includeAdmins = false): Promise<AiTrackerSnapshot> {
  await requireAdmin()
  return getAiTrackerSnapshot(Math.min(Math.max(Math.round(days), 1), 365), !!includeAdmins)
}
