import "server-only"

import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { team, teamMember, user } from "@/lib/db/schema"
import { getFinalStandings, type Stage } from "@/lib/standings"

export type PastCrew = {
  hunt: "pythea"
  name: string
  position: number | null
  teamCount: number
  progress: number
  total: number
  stage: Stage
  members: { name: string; isOwner: boolean; isMe: boolean }[]
}

function fullName(u: { firstName: string | null; lastName: string | null; name: string }): string {
  const parts = [u.firstName?.trim(), u.lastName?.trim()].filter(Boolean)
  return parts.length ? parts.join(" ") : u.name?.trim() || "Εξερευνητής"
}

/** Read-only record of the crews this user belonged to in finished hunts (today: «Το ταξίδι του Πυθέα»). */
export async function getMyPastCrews(userId: string): Promise<PastCrew[]> {
  const mine = await db.select({ teamId: teamMember.teamId }).from(teamMember).where(eq(teamMember.userId, userId)).limit(1)
  const teamId = mine[0]?.teamId
  if (!teamId) return []

  const [teamRows, memberRows, standings] = await Promise.all([
    db.select({ name: team.name, ownerId: team.ownerId }).from(team).where(eq(team.id, teamId)).limit(1),
    db
      .select({ userId: teamMember.userId, firstName: user.firstName, lastName: user.lastName, name: user.name, joinedAt: teamMember.joinedAt })
      .from(teamMember)
      .innerJoin(user, eq(user.id, teamMember.userId))
      .where(eq(teamMember.teamId, teamId)),
    getFinalStandings().catch(() => null),
  ])
  const t = teamRows[0]
  if (!t) return []

  const row = standings?.teams.find((r) => r.id === teamId)
  const members = memberRows
    .sort((a, b) => Number(b.userId === t.ownerId) - Number(a.userId === t.ownerId) || a.joinedAt.getTime() - b.joinedAt.getTime())
    .map((m) => ({ name: fullName(m), isOwner: m.userId === t.ownerId, isMe: m.userId === userId }))

  return [
    {
      hunt: "pythea",
      name: t.name,
      position: row?.position ?? null,
      teamCount: standings?.teams.length ?? 0,
      progress: row?.progress ?? 0,
      total: row?.total ?? standings?.total ?? 0,
      stage: row?.stage ?? "none",
      members,
    },
  ]
}
