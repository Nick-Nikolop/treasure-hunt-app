import "server-only"
import { pool } from "@/lib/db"

// Production has its own database, so the crown team tables are created here, idempotently, on first use.
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS crown_team (
    "id" text PRIMARY KEY,
    "name" text NOT NULL,
    "ownerId" text NOT NULL,
    "inviteCode" text NOT NULL UNIQUE,
    "createdAt" timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS crown_team_member (
    "id" text PRIMARY KEY,
    "teamId" text NOT NULL,
    "userId" text NOT NULL UNIQUE,
    "role" text NOT NULL DEFAULT 'member',
    "joinedAt" timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS "crown_team_member_teamId_idx" ON crown_team_member USING btree ("teamId")`,
]

let ensured: Promise<void> | null = null

export function ensureCrownTeamStorage(): Promise<void> {
  if (!ensured) {
    ensured = (async () => {
      for (const statement of STATEMENTS) await pool.query(statement)
    })().catch((err) => {
      console.error("[crown-team] storage setup failed:", (err as Error)?.message)
      ensured = null
      throw err
    })
  }
  return ensured
}
