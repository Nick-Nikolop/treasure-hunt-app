"use server"

import { headers } from "next/headers"
import { after } from "next/server"
import { checkDecoyInText, checkDecoyUse, checkPastedRefs, recordAiHit } from "@/lib/ai-tracker/store"
import { getAdminUser } from "@/lib/admin"
import {
  attemptSolve,
  clearKeyAttempts,
  currentUserId,
  flagBruteForce,
  getKeyQuota,
  getPenaltyNotice,
  recordNoticeStage,
  saveNotes,
  type NoticeStage,
  type PenaltyNotice,
} from "@/lib/carnival-intro/account"
import { detectBruteKey } from "@/lib/gta-giveaway/brute"
import { solvedPhrase } from "@/lib/carnival-intro/key"
import { type KeyQuota, NOTES_LIMIT } from "@/lib/carnival-intro/limits"
import { EXPLANATION_MAX, EXPLANATION_MIN, GTA_STEPS, INSTAGRAM_HANDLE } from "@/lib/gta-giveaway/config"
import {
  getGtaPopupState,
  getGtaReview,
  hasConfirmedSteps,
  markGtaReviewSeen,
  submitGtaExplanation,
  type GtaReview,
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

  // AI Tracker: quietly notes when the typed answer is a fake one from the trap. Never changes the result.
  const reqHeaders = new Headers(await headers())
  after(() => checkDecoyUse(userId, reqHeaders, k, p, "check"))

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
  if (!solved) {
    // Keys that only cryptanalysis produces: the player gets the plain «wrong» here and the notice from its own call.
    const brute = k.trim() ? detectBruteKey(k, !!result.phraseOk) : null
    if (!brute) return { verdict: "wrong", quota: result.quota }
    const severity = brute.level === "high" ? "high" : brute.level === "medium" ? "watch" : "info"
    after(() => recordAiHit({ kind: "brute_key", severity, target: brute.category, path: "/gta-giveaway", headers: reqHeaders, userId }))
    if (brute.level === "low") return { verdict: "wrong", quota: result.quota }
    try {
      const admin = await getAdminUser()
      await flagBruteForce(userId, { penalize: !admin, category: brute.category })
      return { verdict: "wrong", quota: await getKeyQuota(userId) }
    } catch (err) {
      console.error("[gta] brute flag failed:", (err as Error)?.message)
      return { verdict: "wrong", quota: result.quota }
    }
  }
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

export type ExplanationResult = { ok: true; review: GtaReview } | { ok: false; reason: "auth" | "short" | "closed" }

/** After a correct answer: the player explains how they solved it. Admins are alerted and decide. */
export async function sendGtaExplanation(text: unknown): Promise<ExplanationResult> {
  const userId = await currentUserId()
  if (!userId) return { ok: false, reason: "auth" }
  const clean = typeof text === "string" ? text.replace(/\r\n/g, "\n").trim().slice(0, EXPLANATION_MAX) : ""
  if (clean.length < EXPLANATION_MIN) return { ok: false, reason: "short" }

  const reqHeaders = new Headers(await headers())
  after(async () => {
    await checkPastedRefs(userId, reqHeaders, clean, "explanation")
    await checkDecoyInText(userId, reqHeaders, clean, "explanation")
  })
  const review = await submitGtaExplanation(userId, clean)
  if (!review) return { ok: false, reason: "closed" }
  return { ok: true, review }
}

/** The signed-in player's review, for the page and the site-wide notice. Null when signed out or nothing sent. */
export async function getMyGtaReview(): Promise<GtaReview | null> {
  const userId = await currentUserId()
  if (!userId) return null
  return getGtaReview(userId).catch(() => null)
}

/** The player has read the decision: the notice stops appearing. */
export async function ackMyGtaReview(): Promise<void> {
  const userId = await currentUserId()
  if (!userId) return
  await markGtaReviewSeen(userId).catch(() => {})
}

/** Site-wide: should the signed-in player see the brute-force notice now. Says nothing about how it was decided. */
export async function getMyCheckNotice(): Promise<PenaltyNotice | null> {
  const userId = await currentUserId()
  if (!userId) return null
  return getPenaltyNotice(userId).catch(() => null)
}

const NOTICE_STAGES: NoticeStage[] = ["shown", "video_start", "video_end", "ack"]

/** How far the player got with the notice: popup shown, video started, video watched to the end, «OK» pressed. */
export async function trackMyCheckNotice(stage: unknown): Promise<void> {
  if (!NOTICE_STAGES.includes(stage as NoticeStage)) return
  const userId = await currentUserId()
  if (!userId) return
  await recordNoticeStage(userId, stage as NoticeStage).catch(() => {})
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
