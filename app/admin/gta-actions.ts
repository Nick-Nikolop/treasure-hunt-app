"use server"

import { getAdminUser } from "@/lib/admin"
import { clearKeyAttempts } from "@/lib/carnival-intro/account"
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
}

export async function getGtaAdminData(): Promise<GtaAdminData | null> {
  if (!(await getAdminUser())) return null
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
  return { takenAt: new Date().toISOString(), ...solved, funnel: funnelOf(players), anonymous, players, submissions, activity }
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
}

/** Light poll for the alert admins see anywhere on the site (new explanations to review). Null for everyone else. */
export async function getGtaAdminAlert(): Promise<GtaAdminAlert | null> {
  if (!(await getAdminUser())) return null
  const [{ winner }, summary] = await Promise.all([getGtaSolvers(), getGtaPendingSummary()])
  return { winner, pending: summary.count, latest: summary.latest }
}

/** Approve or reject a player's explanation, with an optional note the player sees. */
export async function adminReviewGta(userId: unknown, decision: unknown, reason: unknown): Promise<boolean> {
  const admin = await getAdminUser()
  if (!admin || typeof userId !== "string") return false
  if (decision !== "approved" && decision !== "rejected") return false
  const note = typeof reason === "string" ? reason.trim().slice(0, REVIEW_REASON_MAX) : ""
  return reviewGtaExplanation(userId, decision, note || null, admin.id)
}

export async function adminResetGtaPlayer(userId: unknown): Promise<boolean> {
  if (typeof userId !== "string" || !(await getAdminUser())) return false
  await clearKeyAttempts(userId)
  await resetGtaProgress(userId)
  return true
}
