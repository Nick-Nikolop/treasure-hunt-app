"use server"

import { getAdminUser } from "@/lib/admin"
import { logActivity } from "@/lib/activity"
import { backfillSuspectKeys, clearKeyAttempts, getCheckUse, getSuspectSummary, markSuspectSeen, getKeyQuotas, listPenalties, resetKeyQuota, type CheckUse, type PenaltyRow, type SuspectSummary } from "@/lib/carnival-intro/account"
import type { KeyQuota } from "@/lib/carnival-intro/limits"
import { detectBruteKey } from "@/lib/gta-giveaway/brute"
import { REVIEW_REASON_MAX } from "@/lib/gta-giveaway/config"
import {
  funnelOf,
  getGtaActivity,
  getGtaAnonymous,
  getGtaFeed,
  getGtaPendingSummary,
  getGtaPlayers,
  getGtaSolvers,
  getGtaSubmissions,
  getGtaTimeline,
  resetGtaProgress,
  reviewGtaExplanation,
  type GtaActivity,
  type GtaAnonymous,
  type GtaFeedFilter,
  type GtaFeedItem,
  type GtaFeedQuery,
  type GtaFeedResult,
  type GtaFunnel,
  type GtaPlayerRow,
  type GtaSolver,
  type GtaSubmission,
  type GtaTimelineItem,
} from "@/lib/gta-giveaway/progress"

export interface GtaAdminData {
  takenAt: string
  winner: GtaSolver | null
  solvers: GtaSolver[]
  funnel: GtaFunnel
  anonymous: GtaAnonymous | null
  players: GtaPlayerRow[]
  submissions: GtaSubmission[]
  activity: GtaActivity | null
  /** Checks left right now per account (penalised = per Athens day). */
  quotas: Record<string, KeyQuota>
  /** Penalty + notice funnel per account (only accounts that ever had one / a reset). */
  penalties: Record<string, PenaltyRow>
  /** Checks made per account: last hour, today (Athens), ever, last one. */
  checkUse: Record<string, CheckUse>
}

const suspectCategory = (key: string) => {
  const hit = detectBruteKey(key, false)
  return hit && hit.level !== "low" ? hit.category : null
}

export async function getGtaAdminData(): Promise<GtaAdminData | null> {
  if (!(await getAdminUser())) return null
  await backfillSuspectKeys(suspectCategory)
  const [players, solved, anonymous, submissions, activity] = await Promise.all([
    getGtaPlayers(),
    getGtaSolvers(),
    getGtaAnonymous().catch((err) => {
      console.error("[gta] anonymous counts failed:", (err as Error)?.message)
      return null
    }),
    getGtaSubmissions(),
    getGtaActivity().catch((err) => {
      console.error("[gta] activity counts failed:", (err as Error)?.message)
      return null
    }),
  ])
  const ids = players.map((p) => p.userId)
  const [quotas, penalties, checkUse] = await Promise.all([
    getKeyQuotas(ids).catch(() => new Map<string, KeyQuota>()),
    listPenalties(ids).catch(() => new Map<string, PenaltyRow>()),
    getCheckUse().catch(() => ({}) as Record<string, CheckUse>),
  ])
  return {
    takenAt: new Date().toISOString(),
    ...solved,
    funnel: funnelOf(players),
    anonymous,
    players,
    submissions,
    activity,
    quotas: Object.fromEntries(quotas),
    penalties: Object.fromEntries(penalties),
    checkUse,
  }
}

const FEED_FILTERS: GtaFeedFilter[] = ["all", "checks", "phrase", "key", "progress", "steps", "solved", "reviews", "visit"]
const FEED_RESULTS: GtaFeedResult[] = ["any", "correct", "wrong"]

export async function getGtaFeedFor(query: unknown): Promise<GtaFeedItem[] | null> {
  if (!(await getAdminUser())) return null
  const q = (query ?? {}) as Partial<GtaFeedQuery>
  const hours = typeof q.sinceHours === "number" && q.sinceHours > 0 ? Math.min(q.sinceHours, 24 * 60) : null
  return getGtaFeed({
    filter: FEED_FILTERS.includes(q.filter as GtaFeedFilter) ? (q.filter as GtaFeedFilter) : "all",
    result: FEED_RESULTS.includes(q.result as GtaFeedResult) ? (q.result as GtaFeedResult) : "any",
    sinceHours: hours,
    admins: q.admins === true,
    limit: typeof q.limit === "number" ? q.limit : 100,
  })
}

export async function getGtaTimelineFor(userId: unknown): Promise<GtaTimelineItem[] | null> {
  if (typeof userId !== "string" || !(await getAdminUser())) return null
  return getGtaTimeline(userId)
}

export interface GtaAdminAlert {
  winner: GtaSolver | null
  pending: number
  latest: { userId: string; name: string; submittedAt: string } | null
  /** Players who typed a key only cryptanalysis produces, not yet marked «Το είδα». */
  suspects: SuspectSummary
}

/** Light poll for the alert admins see anywhere on the site (new explanations to review). Null for everyone else. */
export async function getGtaAdminAlert(): Promise<GtaAdminAlert | null> {
  if (!(await getAdminUser())) return null
  await backfillSuspectKeys(suspectCategory)
  const [{ winner }, summary, suspects] = await Promise.all([
    getGtaSolvers(),
    getGtaPendingSummary(),
    getSuspectSummary().catch((): SuspectSummary => ({ count: 0, latest: null })),
  ])
  return { winner, pending: summary.count, latest: summary.latest, suspects }
}

/** «Το είδα» on a suspect key alert. Does not penalise. */
export async function adminMarkSuspectSeen(userId: unknown): Promise<boolean> {
  const admin = await getAdminUser()
  if (!admin || typeof userId !== "string" || !userId || userId.length > 80) return false
  await markSuspectSeen(userId)
  return true
}

/** Approve or reject a player's explanation, with an optional note the player sees. */
export async function adminReviewGta(userId: unknown, decision: unknown, reason: unknown): Promise<boolean> {
  const admin = await getAdminUser()
  if (!admin || typeof userId !== "string") return false
  if (decision !== "approved" && decision !== "rejected") return false
  const note = typeof reason === "string" ? reason.trim().slice(0, REVIEW_REASON_MAX) : ""
  return reviewGtaExplanation(userId, decision, note || null, admin.id)
}

/** «Επαναφορά ελέγχων»: all checks back now (penalised or not). Attempts stay in the history. */
export async function adminResetGtaQuota(userId: unknown): Promise<boolean> {
  const admin = await getAdminUser()
  if (!admin || typeof userId !== "string" || !userId || userId.length > 80) return false
  await resetKeyQuota(userId, admin.id)
  await logActivity({
    category: "admin",
    action: "gta_quota_reset",
    actorId: admin.id,
    actorName: admin.name ?? null,
    targetUserId: userId,
    summary: "GTA giveaway: checks reset by an admin",
  }).catch(() => {})
  return true
}

export async function adminResetGtaPlayer(userId: unknown): Promise<boolean> {
  if (typeof userId !== "string" || !(await getAdminUser())) return false
  await clearKeyAttempts(userId)
  await resetGtaProgress(userId)
  return true
}
