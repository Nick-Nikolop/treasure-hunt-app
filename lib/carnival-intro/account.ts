import "server-only"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { pool } from "@/lib/db"
import { verifySolution, type KeyVerdict } from "./key"
import { KEY_LIMIT, KEY_WINDOW_MS, NOTES_LIMIT, PENALTY_KEY_LIMIT, type KeyQuota } from "./limits"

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
  // Per-account GTA admin state: the brute-force penalty («active» = 3 checks per Athens day), the notice
  // funnel (shown / video / ack) and an admin check reset (attempts before «quotaResetAt» stop counting).
  `CREATE TABLE IF NOT EXISTS "gta_penalty" (
    "userId" text PRIMARY KEY,
    "active" boolean NOT NULL DEFAULT false,
    "source" text,
    "category" text,
    "count" integer NOT NULL DEFAULT 0,
    "penalizedAt" timestamptz,
    "penalizedBy" text,
    "noticeAt" timestamptz,
    "seenAt" timestamptz,
    "updatedAt" timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE "gta_penalty" ADD COLUMN IF NOT EXISTS "shownAt" timestamptz`,
  `ALTER TABLE "gta_penalty" ADD COLUMN IF NOT EXISTS "videoStartAt" timestamptz`,
  `ALTER TABLE "gta_penalty" ADD COLUMN IF NOT EXISTS "videoEndAt" timestamptz`,
  `ALTER TABLE "gta_penalty" ADD COLUMN IF NOT EXISTS "liftedAt" timestamptz`,
  `ALTER TABLE "gta_penalty" ADD COLUMN IF NOT EXISTS "quotaResetAt" timestamptz`,
  `ALTER TABLE "gta_penalty" ADD COLUMN IF NOT EXISTS "quotaResetBy" text`,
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

const ATHENS_PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Athens",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
})

/** Start of the Athens calendar day that contains `at` (handles summer/winter time). */
function athensWall(at: number) {
  const p = Object.fromEntries(ATHENS_PARTS.formatToParts(new Date(at)).map((x) => [x.type, x.value]))
  const offset = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(at / 1000) * 1000
  return { midnight: Date.UTC(+p.year, +p.month - 1, +p.day), offset }
}

export function athensDayStart(at: number): number {
  const { midnight, offset } = athensWall(at)
  // On clock-change days the offset at midnight differs from the offset now.
  return midnight - athensWall(midnight - offset).offset
}

const nextAthensDay = (at: number) => athensDayStart(athensDayStart(at) + 36 * 60 * 60 * 1000)

type QuotaState = { active: boolean; resetAt: number | null }

/** Pure: attempts (ms, ascending, last day) + penalty state → what the player has left. */
export function computeQuota(attempts: number[], state: QuotaState, now = Date.now()): KeyQuota {
  const counted = state.resetAt === null ? attempts : attempts.filter((t) => t > state.resetAt!)
  if (state.active) {
    const dayStart = athensDayStart(now)
    const used = counted.filter((t) => t >= dayStart).length
    return {
      remaining: Math.max(0, PENALTY_KEY_LIMIT - used),
      nextAt: used ? new Date(nextAthensDay(now)).toISOString() : null,
      limit: PENALTY_KEY_LIMIT,
      daily: true,
    }
  }
  // Fixed window from the first check: first at 13:35 → all checks come back together at 14:35.
  let start: number | null = null
  let used = 0
  for (const t of counted) {
    if (start === null || t >= start + KEY_WINDOW_MS) {
      start = t
      used = 1
    } else {
      used += 1
    }
  }
  if (start === null || now >= start + KEY_WINDOW_MS) return { remaining: KEY_LIMIT, nextAt: null, limit: KEY_LIMIT }
  return { remaining: Math.max(0, KEY_LIMIT - used), nextAt: new Date(start + KEY_WINDOW_MS).toISOString(), limit: KEY_LIMIT }
}

async function quotaFor(db: Queryable, userId: string): Promise<KeyQuota> {
  const state = await db.query<{ active: boolean; quotaResetAt: Date | null }>(
    `SELECT active, "quotaResetAt" FROM gta_penalty WHERE "userId" = $1`,
    [userId],
  )
  // A day of history is plenty: the hourly window and the Athens calendar day both fit inside it.
  const { rows } = await db.query<{ createdAt: Date }>(
    `SELECT "createdAt" FROM carnival_key_attempt
     WHERE "userId" = $1 AND "createdAt" > now() - interval '26 hours'
     ORDER BY "createdAt" ASC`,
    [userId],
  )
  const s = state.rows[0]
  return computeQuota(
    rows.map((r) => new Date(r.createdAt).getTime()),
    { active: !!s?.active, resetAt: s?.quotaResetAt ? new Date(s.quotaResetAt).getTime() : null },
  )
}

/** Admin GTA tab: every account's checks left right now and when they come back. */
export async function getKeyQuotas(userIds: string[]): Promise<Map<string, KeyQuota>> {
  await ensureStorage()
  if (!userIds.length) return new Map()
  const [states, attempts] = await Promise.all([
    pool.query<{ userId: string; active: boolean; quotaResetAt: Date | null }>(
      `SELECT "userId", active, "quotaResetAt" FROM gta_penalty WHERE "userId" = ANY($1)`,
      [userIds],
    ),
    pool.query<{ userId: string; createdAt: Date }>(
      `SELECT "userId", "createdAt" FROM carnival_key_attempt
       WHERE "userId" = ANY($1) AND "createdAt" > now() - interval '26 hours'
       ORDER BY "createdAt" ASC`,
      [userIds],
    ),
  ])
  const byUser = new Map<string, number[]>()
  for (const r of attempts.rows) {
    const list = byUser.get(r.userId) ?? []
    list.push(new Date(r.createdAt).getTime())
    byUser.set(r.userId, list)
  }
  const stateOf = new Map(states.rows.map((r) => [r.userId, r]))
  const now = Date.now()
  return new Map(
    userIds.map((id) => {
      const s = stateOf.get(id)
      return [
        id,
        computeQuota(byUser.get(id) ?? [], { active: !!s?.active, resetAt: s?.quotaResetAt ? new Date(s.quotaResetAt).getTime() : null }, now),
      ]
    }),
  )
}

export type CheckUse = { lastHour: number; today: number; total: number; lastAt: string | null }

/** Admin «Έλεγχοι»: how many checks each account made (last hour, Athens day, ever) and when the last one was. */
export async function getCheckUse(): Promise<Record<string, CheckUse>> {
  await ensureStorage()
  const dayStart = new Date(athensDayStart(Date.now()))
  const { rows } = await pool.query<{ userId: string; lastHour: number; today: number; total: number; lastAt: Date }>(
    `SELECT "userId",
            count(*) FILTER (WHERE "createdAt" > now() - interval '1 hour')::int AS "lastHour",
            count(*) FILTER (WHERE "createdAt" >= $1)::int AS today,
            count(*)::int AS total,
            max("createdAt") AS "lastAt"
     FROM carnival_key_attempt GROUP BY "userId"`,
    [dayStart],
  )
  return Object.fromEntries(
    rows.map((r) => [r.userId, { lastHour: r.lastHour, today: r.today, total: r.total, lastAt: iso(r.lastAt) }]),
  )
}

/** Admin: give the account all its checks back now (history stays, older attempts just stop counting). */
export async function resetKeyQuota(userId: string, by: string) {
  await ensureStorage()
  await pool.query(
    `INSERT INTO gta_penalty ("userId", "quotaResetAt", "quotaResetBy", "updatedAt") VALUES ($1, now(), $2, now())
     ON CONFLICT ("userId") DO UPDATE SET "quotaResetAt" = now(), "quotaResetBy" = $2, "updatedAt" = now()`,
    [userId, by],
  )
}

export type NoticeStage = "shown" | "video_start" | "video_end" | "ack"

/** The player's own browser reports how far they got with the notice (latest time per stage). */
export async function recordNoticeStage(userId: string, stage: NoticeStage) {
  await ensureStorage()
  const column = { shown: "shownAt", video_start: "videoStartAt", video_end: "videoEndAt", ack: "seenAt" }[stage]
  await pool.query(`UPDATE gta_penalty SET "${column}" = now() WHERE "userId" = $1`, [userId])
}

export type PenaltyNotice = { show: boolean; penalized: boolean; limit: number }

/**
 * The brute-force notice. `penalize` = from this moment 3 checks per Athens calendar day (the popup is not needed
 * for it to apply; repeats only show the notice again). `by` = the admin who pressed «Τιμωρία», null when automatic.
 * Each new notice clears the previous shown / video / ack times, so the admin sees the latest one.
 */
export async function flagBruteForce(userId: string, opts: { penalize: boolean; category: string; by?: string | null }) {
  await ensureStorage()
  await pool.query(
    `INSERT INTO gta_penalty ("userId", active, source, category, count, "penalizedAt", "penalizedBy", "noticeAt", "updatedAt")
     VALUES ($1, $2, $3, $4, 1, CASE WHEN $2 THEN now() END, $5, now(), now())
     ON CONFLICT ("userId") DO UPDATE SET
       active = gta_penalty.active OR EXCLUDED.active,
       source = CASE WHEN EXCLUDED.active AND NOT gta_penalty.active THEN EXCLUDED.source ELSE gta_penalty.source END,
       category = EXCLUDED.category,
       count = gta_penalty.count + 1,
       "penalizedAt" = CASE WHEN EXCLUDED.active AND NOT gta_penalty.active THEN now() ELSE gta_penalty."penalizedAt" END,
       "penalizedBy" = CASE WHEN EXCLUDED.active AND NOT gta_penalty.active THEN EXCLUDED."penalizedBy" ELSE gta_penalty."penalizedBy" END,
       "noticeAt" = now(),
       "shownAt" = NULL,
       "videoStartAt" = NULL,
       "videoEndAt" = NULL,
       "seenAt" = NULL,
       "updatedAt" = now()`,
    [userId, opts.penalize, opts.by ? "admin" : "auto", opts.category.slice(0, 40), opts.by ?? null],
  )
}

export async function liftPenalty(userId: string) {
  await ensureStorage()
  await pool.query(`UPDATE gta_penalty SET active = false, "liftedAt" = now(), "updatedAt" = now() WHERE "userId" = $1 AND active`, [userId])
}

export async function getPenaltyNotice(userId: string): Promise<PenaltyNotice> {
  await ensureStorage()
  const { rows } = await pool.query<{ active: boolean; pending: boolean }>(
    `SELECT active, ("noticeAt" IS NOT NULL AND ("seenAt" IS NULL OR "seenAt" < "noticeAt")) AS pending
     FROM gta_penalty WHERE "userId" = $1`,
    [userId],
  )
  const r = rows[0]
  return { show: !!r?.pending, penalized: !!r?.active, limit: r?.active ? PENALTY_KEY_LIMIT : KEY_LIMIT }
}

export async function markPenaltyNoticeSeen(userId: string) {
  await ensureStorage()
  await pool.query(`UPDATE gta_penalty SET "seenAt" = now() WHERE "userId" = $1`, [userId])
}

export type PenaltyRow = {
  userId: string
  active: boolean
  source: string | null
  category: string | null
  count: number
  penalizedAt: string | null
  liftedAt: string | null
  noticeAt: string | null
  shownAt: string | null
  videoStartAt: string | null
  videoEndAt: string | null
  ackAt: string | null
  quotaResetAt: string | null
}

const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null)

/** For the admin tabs: penalty, notice funnel and last check reset per account. */
export async function listPenalties(userIds: string[] | "all"): Promise<Map<string, PenaltyRow>> {
  await ensureStorage()
  if (userIds !== "all" && !userIds.length) return new Map()
  const { rows } = await pool.query(
    `SELECT "userId", active, source, category, count, "penalizedAt", "liftedAt", "noticeAt", "shownAt",
            "videoStartAt", "videoEndAt", "seenAt", "quotaResetAt"
     FROM gta_penalty ${userIds === "all" ? "" : `WHERE "userId" = ANY($1)`}`,
    userIds === "all" ? [] : [userIds],
  )
  return new Map(
    rows.map((r) => [
      r.userId as string,
      {
        userId: r.userId,
        active: !!r.active,
        source: r.source ?? null,
        category: r.category ?? null,
        count: Number(r.count ?? 0),
        penalizedAt: iso(r.penalizedAt),
        liftedAt: iso(r.liftedAt),
        noticeAt: iso(r.noticeAt),
        shownAt: iso(r.shownAt),
        videoStartAt: iso(r.videoStartAt),
        videoEndAt: iso(r.videoEndAt),
        ackAt: iso(r.seenAt),
        quotaResetAt: iso(r.quotaResetAt),
      },
    ]),
  )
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
