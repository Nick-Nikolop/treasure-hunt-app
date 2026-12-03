import "server-only"
import { pool } from "@/lib/db"
import { INK_TOTAL } from "@/lib/carnival-intro/poster"
import { REOPENING } from "@/lib/reopening"
import { POPUP_SNOOZE_MS } from "./config"

/**
 * Per-account giveaway progress. This is game data (part of the service, needed to pick the winner),
 * not analytics: it lives in its own tables and only admins read it.
 * Created at runtime so production (its own database) gets the tables on first use.
 */
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "gta_progress" (
    "userId" text PRIMARY KEY,
    "firstSeenAt" timestamptz NOT NULL DEFAULT now(),
    "lastSeenAt" timestamptz NOT NULL DEFAULT now(),
    "posterAt" timestamptz,
    "lanternAt" timestamptz,
    "marks" integer[] NOT NULL DEFAULT '{}',
    "allMarksAt" timestamptz,
    "keyAt" timestamptz,
    "keyValue" text,
    "solvedAt" timestamptz,
    "popupHiddenUntil" timestamptz,
    "updatedAt" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS "gta_event" (
    "id" bigserial PRIMARY KEY,
    "userId" text NOT NULL,
    "kind" text NOT NULL,
    "detail" jsonb,
    "createdAt" timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS gta_event_user_idx ON gta_event ("userId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS gta_progress_solved_idx ON gta_progress ("solvedAt")`,
  // Key attempts already live with the key cooldown; the typed text is kept for the admin timeline.
  `CREATE TABLE IF NOT EXISTS "carnival_key_attempt" (
    "id" bigserial PRIMARY KEY,
    "userId" text NOT NULL,
    "result" text NOT NULL,
    "createdAt" timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE "carnival_key_attempt" ADD COLUMN IF NOT EXISTS "input" text`,
]

let ready: Promise<void> | null = null
export function ensureGtaStorage() {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await pool.query(sql)
  })().catch((err) => {
    ready = null
    throw err
  })
  return ready
}

export type GtaEventKind = "visit" | "poster" | "lantern" | "mark" | "key" | "phrase" | "solved" | "reset"

async function logEvent(userId: string, kind: GtaEventKind, detail: Record<string, unknown> | null = null) {
  await pool.query(`INSERT INTO gta_event ("userId", kind, detail) VALUES ($1, $2, $3)`, [userId, kind, detail])
}

async function touch(userId: string) {
  await pool.query(
    `INSERT INTO gta_progress ("userId") VALUES ($1)
     ON CONFLICT ("userId") DO UPDATE SET "lastSeenAt" = now()`,
    [userId],
  )
}

/** A page visit. Logged at most once every 30 minutes so a refresh loop doesn't flood the timeline. */
export async function recordVisit(userId: string): Promise<void> {
  await ensureGtaStorage()
  await touch(userId)
  const { rows } = await pool.query(
    `SELECT 1 FROM gta_event WHERE "userId" = $1 AND kind = 'visit' AND "createdAt" > now() - interval '30 minutes' LIMIT 1`,
    [userId],
  )
  if (!rows.length) await logEvent(userId, "visit")
}

/** Opening the invitation or lighting the lantern: only the first time is logged. */
export async function recordFirst(userId: string, step: "poster" | "lantern"): Promise<void> {
  await ensureGtaStorage()
  await touch(userId)
  const column = step === "poster" ? `"posterAt"` : `"lanternAt"`
  const { rowCount } = await pool.query(
    `UPDATE gta_progress SET ${column} = now(), "updatedAt" = now() WHERE "userId" = $1 AND ${column} IS NULL`,
    [userId],
  )
  if (rowCount) await logEvent(userId, step)
}

export async function recordMark(userId: string, mark: number): Promise<void> {
  if (!Number.isInteger(mark) || mark < 0 || mark >= INK_TOTAL) return
  await ensureGtaStorage()
  await touch(userId)
  const { rows } = await pool.query<{ count: number }>(
    `UPDATE gta_progress
     SET marks = array_append(marks, $2::int), "updatedAt" = now()
     WHERE "userId" = $1 AND NOT ($2::int = ANY(marks))
     RETURNING cardinality(marks) AS count`,
    [userId, mark],
  )
  if (!rows.length) return
  await logEvent(userId, "mark", { mark, count: rows[0].count, total: INK_TOTAL })
  if (rows[0].count >= INK_TOTAL) {
    await pool.query(`UPDATE gta_progress SET "allMarksAt" = coalesce("allMarksAt", now()) WHERE "userId" = $1`, [userId])
  }
}

/** Called after a key attempt was stored. A correct key unlocks the decryption step for this account. */
export async function recordKeyResult(userId: string, verdict: string, input: string): Promise<void> {
  await ensureGtaStorage()
  await touch(userId)
  if (verdict !== "correct") return
  const { rowCount } = await pool.query(
    `UPDATE gta_progress SET "keyAt" = coalesce("keyAt", now()), "keyValue" = $2, "updatedAt" = now() WHERE "userId" = $1`,
    [userId, input.slice(0, 64)],
  )
  if (rowCount) await logEvent(userId, "key", { result: "correct" })
}

export async function recordPhraseAttempt(userId: string, input: string, verdict: string): Promise<void> {
  await ensureGtaStorage()
  await touch(userId)
  await logEvent(userId, "phrase", { input: input.slice(0, 120), result: verdict })
  if (verdict !== "correct") return
  const { rowCount } = await pool.query(
    `UPDATE gta_progress SET "solvedAt" = now(), "updatedAt" = now() WHERE "userId" = $1 AND "solvedAt" IS NULL`,
    [userId],
  )
  if (rowCount) await logEvent(userId, "solved")
}

/** Admin-only (testing): wipes the account's progress, key tries and timeline, leaving one «reset» line. */
export async function resetGtaProgress(userId: string): Promise<void> {
  await ensureGtaStorage()
  await pool.query(`DELETE FROM gta_progress WHERE "userId" = $1`, [userId])
  await pool.query(`DELETE FROM gta_event WHERE "userId" = $1`, [userId])
  await logEvent(userId, "reset")
}

export interface GtaAccountState {
  marks: number[]
  posterSeen: boolean
  keyValue: string | null
  solved: boolean
}

export async function getGtaAccountState(userId: string): Promise<GtaAccountState> {
  await ensureGtaStorage()
  const { rows } = await pool.query<{ marks: number[]; posterAt: Date | null; keyValue: string | null; solvedAt: Date | null }>(
    `SELECT marks, "posterAt", "keyValue", "solvedAt" FROM gta_progress WHERE "userId" = $1`,
    [userId],
  )
  const r = rows[0]
  return {
    marks: (r?.marks ?? []).filter((n) => n >= 0 && n < INK_TOTAL),
    posterSeen: !!r?.posterAt,
    keyValue: r?.keyValue ?? null,
    solved: !!r?.solvedAt,
  }
}

/** What the landing popup and top-bar chip need for a signed-in account. */
export interface GtaPopupState {
  started: boolean
  solved: boolean
  hiddenUntil: number | null
}

export async function getGtaPopupState(userId: string): Promise<GtaPopupState> {
  await ensureGtaStorage()
  const { rows } = await pool.query<{ started: boolean; solvedAt: Date | null; popupHiddenUntil: Date | null }>(
    `SELECT ("posterAt" IS NOT NULL OR cardinality(marks) > 0 OR "keyAt" IS NOT NULL
             OR EXISTS (SELECT 1 FROM carnival_key_attempt k WHERE k."userId" = $1)) AS started,
            "solvedAt", "popupHiddenUntil"
     FROM gta_progress WHERE "userId" = $1`,
    [userId],
  )
  const r = rows[0]
  return {
    started: !!r?.started,
    solved: !!r?.solvedAt,
    hiddenUntil: r?.popupHiddenUntil ? new Date(r.popupHiddenUntil).getTime() : null,
  }
}

export async function snoozeGtaPopup(userId: string): Promise<number> {
  await ensureGtaStorage()
  const until = new Date(Date.now() + POPUP_SNOOZE_MS)
  await pool.query(
    `INSERT INTO gta_progress ("userId", "popupHiddenUntil") VALUES ($1, $2)
     ON CONFLICT ("userId") DO UPDATE SET "popupHiddenUntil" = EXCLUDED."popupHiddenUntil"`,
    [userId, until],
  )
  return until.getTime()
}

// ---------------------------------------------------------------- admin reads

export interface GtaSolver {
  userId: string
  name: string
  email: string
  solvedAt: string
  isAdmin: boolean
}

/** Everyone who solved it, in order. Admin test runs are listed but never count as the winner. */
export async function getGtaSolvers(): Promise<{ winner: GtaSolver | null; solvers: GtaSolver[] }> {
  await ensureGtaStorage()
  const { rows } = await pool.query<{ userId: string; name: string; email: string; solvedAt: Date; role: string }>(
    `SELECT p."userId", u.name, u.email, p."solvedAt", u.role
     FROM gta_progress p JOIN "user" u ON u.id = p."userId"
     WHERE p."solvedAt" IS NOT NULL
     ORDER BY p."solvedAt" ASC`,
  )
  const solvers = rows.map((r) => ({
    userId: r.userId,
    name: r.name,
    email: r.email,
    solvedAt: new Date(r.solvedAt).toISOString(),
    isAdmin: r.role === "superadmin",
  }))
  return { winner: solvers.find((s) => !s.isAdmin) ?? null, solvers }
}

export interface GtaPlayerRow {
  userId: string
  name: string
  email: string
  isAdmin: boolean
  firstSeenAt: string
  lastSeenAt: string
  posterAt: string | null
  lanternAt: string | null
  marks: number
  allMarksAt: string | null
  keyTries: number
  keyAt: string | null
  phraseTries: number
  solvedAt: string | null
}

export interface GtaFunnel {
  players: number
  poster: number
  lantern: number
  anyMark: number
  allMarks: number
  triedKey: number
  key: number
  triedPhrase: number
  solved: number
}

export interface GtaAnonymous {
  views: number
  consentedDevices: number
  unconsentedViews: number
  posterOpens: number
  lanternUses: number
  marks: number
  signInPrompts: number
}

const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null)

export async function getGtaPlayers(): Promise<GtaPlayerRow[]> {
  await ensureGtaStorage()
  const { rows } = await pool.query(
    `WITH ids AS (
       SELECT "userId" FROM gta_progress
       UNION SELECT DISTINCT "userId" FROM carnival_key_attempt
     ),
     keys AS (SELECT "userId", count(*)::int AS n FROM carnival_key_attempt GROUP BY "userId"),
     phrases AS (SELECT "userId", count(*)::int AS n FROM gta_event WHERE kind = 'phrase' GROUP BY "userId")
     SELECT ids."userId", u.name, u.email, u.role,
            p."firstSeenAt", p."lastSeenAt", p."posterAt", p."lanternAt", coalesce(cardinality(p.marks), 0) AS marks,
            p."allMarksAt", coalesce(keys.n, 0) AS "keyTries", p."keyAt", coalesce(phrases.n, 0) AS "phraseTries", p."solvedAt"
     FROM ids
     JOIN "user" u ON u.id = ids."userId"
     LEFT JOIN gta_progress p ON p."userId" = ids."userId"
     LEFT JOIN keys ON keys."userId" = ids."userId"
     LEFT JOIN phrases ON phrases."userId" = ids."userId"
     ORDER BY p."solvedAt" ASC NULLS LAST, coalesce(p."lastSeenAt", p."firstSeenAt") DESC NULLS LAST`,
  )
  return rows.map((r) => ({
    userId: r.userId,
    name: r.name,
    email: r.email,
    isAdmin: r.role === "superadmin",
    firstSeenAt: iso(r.firstSeenAt) ?? "",
    lastSeenAt: iso(r.lastSeenAt) ?? "",
    posterAt: iso(r.posterAt),
    lanternAt: iso(r.lanternAt),
    marks: Number(r.marks),
    allMarksAt: iso(r.allMarksAt),
    keyTries: Number(r.keyTries),
    keyAt: iso(r.keyAt),
    phraseTries: Number(r.phraseTries),
    solvedAt: iso(r.solvedAt),
  }))
}

export function funnelOf(players: GtaPlayerRow[]): GtaFunnel {
  const real = players.filter((p) => !p.isAdmin)
  const count = (fn: (p: GtaPlayerRow) => boolean) => real.filter(fn).length
  return {
    players: real.length,
    poster: count((p) => !!p.posterAt),
    lantern: count((p) => !!p.lanternAt),
    anyMark: count((p) => p.marks > 0),
    allMarks: count((p) => p.marks >= INK_TOTAL),
    triedKey: count((p) => p.keyTries > 0),
    key: count((p) => !!p.keyAt),
    triedPhrase: count((p) => p.phraseTries > 0),
    solved: count((p) => !!p.solvedAt),
  }
}

/** Visitors without an account, from the analytics stream (unconsented visits are counted only, never identified). */
export async function getGtaAnonymous(): Promise<GtaAnonymous> {
  const { rows } = await pool.query(
    `SELECT
       count(*) FILTER (WHERE name = 'page.view') ::int AS views,
       count(DISTINCT "anonId") FILTER (WHERE name = 'page.view') ::int AS "consentedDevices",
       count(*) FILTER (WHERE name = 'page.view' AND "anonId" IS NULL) ::int AS "unconsentedViews",
       count(*) FILTER (WHERE name = 'carnival.poster_open') ::int AS "posterOpens",
       count(*) FILTER (WHERE name = 'carnival.lantern' AND (props->>'on')::boolean) ::int AS "lanternUses",
       count(*) FILTER (WHERE name = 'carnival.marks_found') ::int AS marks,
       count(*) FILTER (WHERE name = 'carnival.key_gate' AND props->>'action' = 'shown') ::int AS "signInPrompts"
     FROM analytics_event
     WHERE "userId" IS NULL
       AND (path LIKE '/gta-giveaway%' OR path LIKE '/carnival-intro%')
       AND "createdAt" >= $1`,
    [new Date(REOPENING.at - 7 * 24 * 3600 * 1000)],
  )
  const r = rows[0] ?? {}
  return {
    views: r.views ?? 0,
    consentedDevices: r.consentedDevices ?? 0,
    unconsentedViews: r.unconsentedViews ?? 0,
    posterOpens: r.posterOpens ?? 0,
    lanternUses: r.lanternUses ?? 0,
    marks: r.marks ?? 0,
    signInPrompts: r.signInPrompts ?? 0,
  }
}

export interface GtaTimelineItem {
  at: string
  kind: GtaEventKind
  input?: string
  result?: string
  mark?: number
  count?: number
}

/** One account's full giveaway history, oldest first: steps, every key and every phrase typed. */
export async function getGtaTimeline(userId: string): Promise<GtaTimelineItem[]> {
  await ensureGtaStorage()
  const [events, keys] = await Promise.all([
    pool.query<{ kind: GtaEventKind; detail: Record<string, unknown> | null; createdAt: Date }>(
      `SELECT kind, detail, "createdAt" FROM gta_event WHERE "userId" = $1 AND kind <> 'key' ORDER BY "createdAt" ASC LIMIT 2000`,
      [userId],
    ),
    pool
      .query<{ input: string | null; result: string; createdAt: Date }>(
        `SELECT input, result, "createdAt" FROM carnival_key_attempt WHERE "userId" = $1 ORDER BY "createdAt" ASC LIMIT 2000`,
        [userId],
      )
      .catch(() => ({ rows: [] as { input: string | null; result: string; createdAt: Date }[] })),
  ])
  const items: GtaTimelineItem[] = [
    ...events.rows.map((e) => ({
      at: new Date(e.createdAt).toISOString(),
      kind: e.kind,
      input: typeof e.detail?.input === "string" ? e.detail.input : undefined,
      result: typeof e.detail?.result === "string" ? e.detail.result : undefined,
      mark: typeof e.detail?.mark === "number" ? e.detail.mark : undefined,
      count: typeof e.detail?.count === "number" ? e.detail.count : undefined,
    })),
    ...keys.rows.map((k) => ({
      at: new Date(k.createdAt).toISOString(),
      kind: "key" as const,
      input: k.input ?? undefined,
      result: k.result,
    })),
  ]
  return items.sort((a, b) => a.at.localeCompare(b.at))
}
