import "server-only"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { pool } from "@/lib/db"
import { verifySolution, type KeyVerdict } from "./key"
import { KEY_LIMIT, KEY_WINDOW_MS, NOTES_LIMIT, type KeyQuota } from "./limits"

// Created at runtime so production (its own database) gets the tables on first use.
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "carnival_key_attempt" (
    "id" bigserial PRIMARY KEY,
    "userId" text NOT NULL,
    "result" text NOT NULL,
    "createdAt" timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE "carnival_key_attempt" ADD COLUMN IF NOT EXISTS "input" text`,
  `CREATE INDEX IF NOT EXISTS carnival_key_attempt_user_idx ON carnival_key_attempt ("userId", "createdAt")`,
  `CREATE TABLE IF NOT EXISTS "carnival_notes" (
    "userId" text PRIMARY KEY,
    "notes" text NOT NULL DEFAULT '',
    "updatedAt" timestamptz NOT NULL DEFAULT now()
  )`,
]

let ready: Promise<void> | null = null
function ensureStorage() {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await pool.query(sql)
  })().catch((err) => {
    ready = null
    throw err
  })
  return ready
}

export async function currentUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() })
  return session?.user?.id ?? null
}

type Queryable = Pick<typeof pool, "query">

async function quotaFor(db: Queryable, userId: string): Promise<KeyQuota> {
  // A day of history is plenty: any gap of an hour or more always starts a fresh window.
  const { rows } = await db.query<{ createdAt: Date }>(
    `SELECT "createdAt" FROM carnival_key_attempt
     WHERE "userId" = $1 AND "createdAt" > now() - interval '1 day'
     ORDER BY "createdAt" ASC`,
    [userId],
  )
  // Fixed window from the first check: first at 13:35 → all checks come back together at 14:35.
  let start: number | null = null
  let used = 0
  for (const r of rows) {
    const t = new Date(r.createdAt).getTime()
    if (start === null || t >= start + KEY_WINDOW_MS) {
      start = t
      used = 1
    } else {
      used += 1
    }
  }
  if (start === null || Date.now() >= start + KEY_WINDOW_MS) return { remaining: KEY_LIMIT, nextAt: null }
  return { remaining: Math.max(0, KEY_LIMIT - used), nextAt: new Date(start + KEY_WINDOW_MS).toISOString() }
}

export async function getKeyQuota(userId: string): Promise<KeyQuota> {
  await ensureStorage()
  return quotaFor(pool, userId)
}

export type SolveAttempt = {
  verdict: "correct" | "wrong" | "unset" | "cooldown"
  quota: KeyQuota
  /** Admin timeline only, never returned to the player. */
  key?: KeyVerdict
  phraseOk?: boolean
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * One check of the full answer (key + message) against the account's hourly allowance. Each check stores one row,
 * whatever was filled in. The per-user lock stops parallel requests from slipping past the limit.
 */
export async function attemptSolve(userId: string, key: string, phrase: string): Promise<SolveAttempt> {
  await ensureStorage()
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`carnival-key:${userId}`])
    const before = await quotaFor(client, userId)
    if (before.remaining === 0) {
      await client.query("ROLLBACK")
      return { verdict: "cooldown", quota: before }
    }
    await pause(450)
    const result = verifySolution(key, phrase)
    if (result.verdict !== "unset") {
      // The typed key is kept for the giveaway's admin timeline (admins only, never sent to analytics).
      await client.query(`INSERT INTO carnival_key_attempt ("userId", "result", "input") VALUES ($1, $2, $3)`, [
        userId,
        result.key,
        key.slice(0, 64),
      ])
    }
    const quota = await quotaFor(client, userId)
    await client.query("COMMIT")
    return { verdict: result.verdict, quota, key: result.key, phraseOk: result.phraseOk }
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

export type PrologueStatus = { found: boolean; attempts: number }

/** For the profile: has this account found the poster key, and how many keys has it tried. */
export async function getPrologueStatus(userId: string): Promise<PrologueStatus> {
  await ensureStorage()
  const { rows } = await pool.query<{ attempts: string; found: boolean }>(
    `SELECT count(*) AS attempts, coalesce(bool_or(result = 'correct'), false) AS found
     FROM carnival_key_attempt WHERE "userId" = $1`,
    [userId],
  )
  return { found: Boolean(rows[0]?.found), attempts: Number(rows[0]?.attempts ?? 0) }
}

export async function clearKeyAttempts(userId: string): Promise<void> {
  await ensureStorage()
  await pool.query(`DELETE FROM carnival_key_attempt WHERE "userId" = $1`, [userId])
}

export async function getNotes(userId: string): Promise<string> {
  await ensureStorage()
  const { rows } = await pool.query<{ notes: string }>(`SELECT notes FROM carnival_notes WHERE "userId" = $1`, [userId])
  return rows[0]?.notes ?? ""
}

export async function saveNotes(userId: string, notes: string): Promise<void> {
  await ensureStorage()
  await pool.query(
    `INSERT INTO carnival_notes ("userId", notes, "updatedAt") VALUES ($1, $2, now())
     ON CONFLICT ("userId") DO UPDATE SET notes = EXCLUDED.notes, "updatedAt" = now()`,
    [userId, notes.slice(0, NOTES_LIMIT)],
  )
}
