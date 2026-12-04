"use server"

import { getAdminUser } from "@/lib/admin"
import { attemptSolve, clearKeyAttempts, currentUserId, getKeyQuota, saveNotes } from "@/lib/carnival-intro/account"
import { solvedPhrase } from "@/lib/carnival-intro/key"
import { type KeyQuota, NOTES_LIMIT } from "@/lib/carnival-intro/limits"
import { GTA_STEPS, INSTAGRAM_HANDLE } from "@/lib/gta-giveaway/config"
import {
  getGtaPopupState,
  hasConfirmedSteps,
  recordFirst,
  recordKeyResult,
  recordMark,
  recordPhraseAttempt,
  recordSteps,
  resetGtaProgress,
  snoozeGtaPopup,
  type GtaPopupState,
} from "@/lib/gta-giveaway/progress"
import { isHeldByMaintenance } from "@/lib/site-maintenance"

/**
 * What the player learns from a check. Never which half was wrong: «wrong» covers a wrong key, a wrong message,
 * or one of them left empty. «steps» = the Instagram steps were not confirmed yet (no try is used).
 */
export type SolveResult =
  | { verdict: "auth" }
  | { verdict: "steps" }
  | { verdict: "unset" | "cooldown" | "wrong"; quota: KeyQuota }
  | { verdict: "correct"; quota: KeyQuota; phrase: string; solvedAt: string }

export async function checkGtaSolution(key: unknown, phrase: unknown): Promise<SolveResult> {
  const userId = await currentUserId()
  if (!userId) return { verdict: "auth" }
  if (await isHeldByMaintenance()) return { verdict: "unset", quota: await getKeyQuota(userId) }
  if (!(await hasConfirmedSteps(userId))) return { verdict: "steps" }
  const k = typeof key === "string" ? key.slice(0, 64) : ""
  const p = typeof phrase === "string" ? phrase.slice(0, 160) : ""
  if (!k.trim() && !p.trim()) return { verdict: "wrong", quota: await getKeyQuota(userId) }

  const result = await attemptSolve(userId, k, p)
  if (result.verdict === "cooldown" || result.verdict === "unset") return { verdict: result.verdict, quota: result.quota }

  const solved = result.verdict === "correct"
  let solvedAt: string | null = null
  try {
    if (k.trim()) await recordKeyResult(userId, result.key ?? "wrong", k)
    solvedAt = await recordPhraseAttempt(userId, p, !!result.phraseOk, solved, result.key)
  } catch (err) {
    console.error("[gta] solve record failed:", (err as Error)?.message)
  }
  if (!solved) return { verdict: "wrong", quota: result.quota }
  return { verdict: "correct", quota: result.quota, phrase: solvedPhrase(), solvedAt: solvedAt ?? new Date().toISOString() }
}

/** The player confirms the Instagram steps and leaves their handle. All boxes must be ticked. */
export async function confirmGtaSteps(instagram: unknown, ticked: unknown): Promise<{ ok: boolean; reason?: "auth" | "handle" | "steps" }> {
  const userId = await currentUserId()
  if (!userId) return { ok: false, reason: "auth" }
  const handle = typeof instagram === "string" ? instagram.trim().replace(/^@+/, "") : ""
  if (!INSTAGRAM_HANDLE.test(handle)) return { ok: false, reason: "handle" }
  const ids = Array.isArray(ticked) ? ticked : []
  if (!GTA_STEPS.every((s) => ids.includes(s.id))) return { ok: false, reason: "steps" }
  await recordSteps(userId, handle.toLowerCase())
  return { ok: true }
}

/** «Ξεκίνα από την αρχή» exists only for superadmins (testing): clears their tries and giveaway progress. */
export async function resetCarnivalCooldown(): Promise<boolean> {
  const admin = await getAdminUser()
  if (!admin) return false
  await clearKeyAttempts(admin.id)
  await resetGtaProgress(admin.id)
  return true
}

export async function saveCarnivalNotes(notes: unknown): Promise<{ ok: boolean }> {
  const userId = await currentUserId()
  if (!userId || typeof notes !== "string" || notes.length > NOTES_LIMIT) return { ok: false }
  await saveNotes(userId, notes)
  return { ok: true }
}

/** Saves a step of the signed-in player's progress. Signed-out visitors keep progress on their device only. */
export async function recordGtaStep(step: unknown, mark?: unknown): Promise<void> {
  const userId = await currentUserId()
  if (!userId) return
  try {
    if (step === "poster" || step === "lantern") await recordFirst(userId, step)
    else if (step === "mark" && typeof mark === "number") await recordMark(userId, mark)
  } catch (err) {
    console.error("[gta] step record failed:", (err as Error)?.message)
  }
}

export type GtaPopupInfo = (GtaPopupState & { signedIn: true }) | { signedIn: false }

export async function getGtaPopupInfo(): Promise<GtaPopupInfo> {
  const userId = await currentUserId()
  if (!userId) return { signedIn: false }
  try {
    return { signedIn: true, ...(await getGtaPopupState(userId)) }
  } catch {
    return { signedIn: true, started: false, solved: false, hiddenUntil: null }
  }
}

export async function snoozeGtaPopupForAccount(): Promise<void> {
  const userId = await currentUserId()
  if (!userId) return
  await snoozeGtaPopup(userId).catch(() => {})
}
