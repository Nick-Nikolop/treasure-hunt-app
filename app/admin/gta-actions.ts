"use server"

import { getAdminUser } from "@/lib/admin"
import { clearKeyAttempts } from "@/lib/carnival-intro/account"
import { REVIEW_REASON_MAX } from "@/lib/gta-giveaway/config"
import {
  funnelOf,
  getGtaAnonymous,
  getGtaPendingSummary,
  getGtaPlayers,
  getGtaSolvers,
  getGtaSubmissions,
  getGtaTimeline,
  resetGtaProgress,
  reviewGtaExplanation,
  type GtaAnonymous,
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
}

export async function getGtaAdminData(): Promise<GtaAdminData | null> {
  if (!(await getAdminUser())) return null
  const [players, solved, anonymous, submissions] = await Promise.all([
    getGtaPlayers(),
    getGtaSolvers(),
    getGtaAnonymous().catch((err) => {
      console.error("[gta] anonymous counts failed:", (err as Error)?.message)
      return null
    }),
    getGtaSubmissions(),
  ])
  return { takenAt: new Date().toISOString(), ...solved, funnel: funnelOf(players), anonymous, players, submissions }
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
