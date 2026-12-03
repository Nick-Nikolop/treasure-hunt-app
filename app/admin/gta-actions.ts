"use server"

import { getAdminUser } from "@/lib/admin"
import { clearKeyAttempts } from "@/lib/carnival-intro/account"
import {
  funnelOf,
  getGtaAnonymous,
  getGtaPlayers,
  getGtaSolvers,
  getGtaTimeline,
  resetGtaProgress,
  type GtaAnonymous,
  type GtaFunnel,
  type GtaPlayerRow,
  type GtaSolver,
  type GtaTimelineItem,
} from "@/lib/gta-giveaway/progress"

export interface GtaAdminData {
  takenAt: string
  winner: GtaSolver | null
  solvers: GtaSolver[]
  funnel: GtaFunnel
  anonymous: GtaAnonymous | null
  players: GtaPlayerRow[]
}

export async function getGtaAdminData(): Promise<GtaAdminData | null> {
  if (!(await getAdminUser())) return null
  const [players, solved, anonymous] = await Promise.all([
    getGtaPlayers(),
    getGtaSolvers(),
    getGtaAnonymous().catch((err) => {
      console.error("[gta] anonymous counts failed:", (err as Error)?.message)
      return null
    }),
  ])
  return { takenAt: new Date().toISOString(), ...solved, funnel: funnelOf(players), anonymous, players }
}

export async function getGtaTimelineFor(userId: unknown): Promise<GtaTimelineItem[] | null> {
  if (typeof userId !== "string" || !(await getAdminUser())) return null
  return getGtaTimeline(userId)
}

/** Light poll for the winner alert that admins see anywhere on the site. Null for everyone else. */
export async function getGtaWinnerAlert(): Promise<{ winner: GtaSolver | null } | null> {
  if (!(await getAdminUser())) return null
  const { winner } = await getGtaSolvers()
  return { winner }
}

export async function adminResetGtaPlayer(userId: unknown): Promise<boolean> {
  if (typeof userId !== "string" || !(await getAdminUser())) return false
  await clearKeyAttempts(userId)
  await resetGtaProgress(userId)
  return true
}
