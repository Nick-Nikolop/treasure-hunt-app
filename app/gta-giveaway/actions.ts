"use server"

import { getAdminUser } from "@/lib/admin"
import { attemptKey, clearKeyAttempts, currentUserId, getKeyQuota, saveNotes, type KeyAttempt } from "@/lib/carnival-intro/account"
import { verifyPhrase, type PhraseVerdict } from "@/lib/carnival-intro/key"
import { NOTES_LIMIT } from "@/lib/carnival-intro/limits"
import {
  getGtaPopupState,
  recordFirst,
  recordKeyResult,
  recordMark,
  recordPhraseAttempt,
  resetGtaProgress,
  snoozeGtaPopup,
  type GtaPopupState,
} from "@/lib/gta-giveaway/progress"
import { isHeldByMaintenance } from "@/lib/site-maintenance"

// A short pause keeps scripted guessing slow without bothering a person.
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

export type KeyCheckResult = KeyAttempt | { verdict: "auth" }

export async function checkCarnivalKey(input: unknown): Promise<KeyCheckResult> {
  const userId = await currentUserId()
  if (!userId) return { verdict: "auth" }
  if (await isHeldByMaintenance()) return { verdict: "unset", quota: await getKeyQuota(userId) }
  if (typeof input !== "string" || !input.trim() || input.length > 64) {
    return { verdict: "wrong", quota: await getKeyQuota(userId) }
  }
  const result = await attemptKey(userId, input)
  await recordKeyResult(userId, result.verdict, input).catch((err) => console.error("[gta] key record failed:", (err as Error)?.message))
  return result
}

export async function checkCarnivalPhrase(key: unknown, phrase: unknown): Promise<{ verdict: PhraseVerdict | "auth"; phrase?: string }> {
  const userId = await currentUserId()
  if (!userId) return { verdict: "auth" }
  if (await isHeldByMaintenance()) return { verdict: "unset" }
  if (typeof key !== "string" || key.length > 64) return { verdict: "locked" }
  if (typeof phrase !== "string" || !phrase.trim() || phrase.length > 120) return { verdict: "wrong" }
  await pause(600)
  const result = verifyPhrase(key, phrase)
  if (result.verdict !== "unset") {
    await recordPhraseAttempt(userId, phrase, result.verdict).catch((err) =>
      console.error("[gta] phrase record failed:", (err as Error)?.message),
    )
  }
  return result
}

/** «Ξεκίνα από την αρχή» exists only for superadmins (testing): clears their key cooldown and giveaway progress. */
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
