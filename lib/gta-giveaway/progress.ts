import "server-only"
import { pool } from "@/lib/db"
import { INK_TOTAL } from "@/lib/carnival-intro/poster"
import { REOPENING } from "@/lib/reopening"
import { isBootstrapEmail } from "@/lib/admin"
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
  // The player's own confirmation that they did the Instagram steps, plus their handle so a win can be checked.
  `ALTER TABLE "gta_progress" ADD COLUMN IF NOT EXISTS "stepsAt" timestamptz`,
  `ALTER TABLE "gta_progress" ADD COLUMN IF NOT EXISTS "instagram" text`,
  // After a correct answer the player explains how they solved it; an admin approves or rejects it.
  `ALTER TABLE "gta_progress" ADD COLUMN IF NOT EXISTS "explanation" text`,
  `ALTER TABLE "gta_progress" ADD COLUMN IF NOT EXISTS "explanationAt" timestamptz`,
  `ALTER TABLE "gta_progress" ADD COLUMN IF NOT EXISTS "reviewStatus" text`,
  `ALTER TABLE "gta_progress" ADD COLUMN IF NOT EXISTS "reviewReason" text`,
  `ALTER TABLE "gta_progress" ADD COLUMN IF NOT EXISTS "reviewedAt" timestamptz`,
  `ALTER TABLE "gta_progress" ADD COLUMN IF NOT EXISTS "reviewedBy" text`,
  `ALTER TABLE "gta_progress" ADD COLUMN IF NOT EXISTS "reviewSeenAt" timestamptz`,
  `CREATE INDEX IF NOT EXISTS gta_progress_review_idx ON gta_progress ("reviewStatus", "explanationAt")`,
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

export type GtaEventKind =
  | "visit"
  | "poster"
  | "lantern"
  | "mark"
  | "key"
  | "phrase"
  | "solved"
  | "reset"
  | "steps"
  | "explanation"
  | "review"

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

/**
 * Called after a full answer check. The message is logged on its own line of the admin timeline (with the key's
 * result next to it); a correct pair marks the account solved. Returns the solve time (first one wins) when solved.
 */
export async function recordPhraseAttempt(
  userId: string,
  input: string,
  phraseOk: boolean,
  solved: boolean,
  keyResult: string | undefined,
): Promise<string | null> {
  await ensureGtaStorage()
  await touch(userId)
  if (input.trim()) await logEvent(userId, "phrase", { input: input.slice(0, 120), result: phraseOk ? "correct" : "wrong", key: keyResult ?? null })
  if (!solved) return null
  const { rowCount } = await pool.query(
    `UPDATE gta_progress SET "solvedAt" = now(), "updatedAt" = now() WHERE "userId" = $1 AND "solvedAt" IS NULL`,
    [userId],
  )
  if (rowCount) await logEvent(userId, "solved")
  const { rows } = await pool.query<{ solvedAt: Date | null }>(`SELECT "solvedAt" FROM gta_progress WHERE "userId" = $1`, [userId])
  return rows[0]?.solvedAt ? new Date(rows[0].solvedAt).toISOString() : new Date().toISOString()
}

/** The player confirmed the Instagram steps. Kept on every confirm so a changed handle is visible to admins. */
export async function recordSteps(userId: string, instagram: string): Promise<void> {
  await ensureGtaStorage()
  await pool.query(
    `INSERT INTO gta_progress ("userId", "stepsAt", instagram) VALUES ($1, now(), $2)
     ON CONFLICT ("userId") DO UPDATE SET "stepsAt" = coalesce(gta_progress."stepsAt", now()), instagram = EXCLUDED.instagram, "updatedAt" = now()`,
    [userId, instagram],
  )
  await logEvent(userId, "steps", { input: instagram })
}

export async function hasConfirmedSteps(userId: string): Promise<boolean> {
  await ensureGtaStorage()
  const { rows } = await pool.query(`SELECT 1 FROM gta_progress WHERE "userId" = $1 AND "stepsAt" IS NOT NULL`, [userId])
  return rows.length > 0
}

/** Admin-only (testing): wipes the account's progress, key tries and timeline, leaving one «reset» line. */
export async function resetGtaProgress(userId: string): Promise<void> {
  await ensureGtaStorage()
  await pool.query(`DELETE FROM gta_progress WHERE "userId" = $1`, [userId])
  await pool.query(`DELETE FROM gta_event WHERE "userId" = $1`, [userId])
  await logEvent(userId, "reset")
}

// ---------------------------------------------------------------- explanation + admin review

export type GtaReviewStatus = "pending" | "approved" | "rejected"

/** The player's own explanation and the admins' decision on it. */
export interface GtaReview {
  status: GtaReviewStatus
  explanation: string
  submittedAt: string
  reason: string | null
  reviewedAt: string | null
  /** The player has seen the decision (dismissed the notice or read it on the page). */
  seen: boolean
}

type ReviewRow = {
  reviewStatus: string | null
  explanation: string | null
  explanationAt: Date | null
  reviewReason: string | null
  reviewedAt: Date | null
  reviewSeenAt: Date | null
}

function reviewOf(r: ReviewRow | undefined): GtaReview | null {
  if (!r?.reviewStatus || !r.explanation || !r.explanationAt) return null
  const status = r.reviewStatus as GtaReviewStatus
  if (status !== "pending" && status !== "approved" && status !== "rejected") return null
  return {
    status,
    explanation: r.explanation,
    submittedAt: new Date(r.explanationAt).toISOString(),
    reason: r.reviewReason,
    reviewedAt: iso(r.reviewedAt),
    seen: !!r.reviewSeenAt,
  }
}

const REVIEW_COLUMNS = `"reviewStatus", explanation, "explanationAt", "reviewReason", "reviewedAt", "reviewSeenAt"`

export async function getGtaReview(userId: string): Promise<GtaReview | null> {
  await ensureGtaStorage()
  const { rows } = await pool.query<ReviewRow>(`SELECT ${REVIEW_COLUMNS} FROM gta_progress WHERE "userId" = $1`, [userId])
  return reviewOf(rows[0])
}

/**
 * Only a player who solved the riddle can send one, and only while nothing is waiting or already approved:
 * after a rejection they may write it again.
 */
export async function submitGtaExplanation(userId: string, text: string): Promise<GtaReview | null> {
  await ensureGtaStorage()
  const { rows } = await pool.query<ReviewRow>(
    `UPDATE gta_progress
     SET explanation = $2, "explanationAt" = now(), "reviewStatus" = 'pending',
         "reviewReason" = NULL, "reviewedAt" = NULL, "reviewedBy" = NULL, "reviewSeenAt" = NULL, "updatedAt" = now()
     WHERE "userId" = $1 AND "solvedAt" IS NOT NULL AND ("reviewStatus" IS NULL OR "reviewStatus" = 'rejected')
     RETURNING ${REVIEW_COLUMNS}`,
    [userId, text],
  )
  if (!rows.length) return null
  await logEvent(userId, "explanation", { length: text.length })
  return reviewOf(rows[0])
}

/** An admin decides (or changes a decision). The player is told again, with the note if one was written. */
export async function reviewGtaExplanation(
  userId: string,
  decision: "approved" | "rejected",
  reason: string | null,
  adminId: string,
): Promise<boolean> {
  await ensureGtaStorage()
  const { rowCount } = await pool.query(
    `UPDATE gta_progress
     SET "reviewStatus" = $2, "reviewReason" = $3, "reviewedAt" = now(), "reviewedBy" = $4, "reviewSeenAt" = NULL, "updatedAt" = now()
     WHERE "userId" = $1 AND "reviewStatus" IS NOT NULL AND explanation IS NOT NULL`,
    [userId, decision, reason, adminId],
  )
  if (rowCount) await logEvent(userId, "review", { result: decision, input: reason ?? undefined })
  return !!rowCount
}

export async function markGtaReviewSeen(userId: string): Promise<void> {
  await ensureGtaStorage()
  await pool.query(
    `UPDATE gta_progress SET "reviewSeenAt" = now() WHERE "userId" = $1 AND "reviewStatus" IN ('approved', 'rejected') AND "reviewSeenAt" IS NULL`,
    [userId],
  )
}

export interface GtaSubmission {
  userId: string
  name: string
  email: string
  instagram: string | null
  isAdmin: boolean
  solvedAt: string
  /** 1 = solved first among everyone who sent an explanation (admins included, flagged). */
  rank: number
  review: GtaReview
  reviewedBy: string | null
}

/** Everything sent for review: waiting ones first (oldest first), then decided ones in solving order. */
export async function getGtaSubmissions(): Promise<GtaSubmission[]> {
  await ensureGtaStorage()
  const { rows } = await pool.query<
    ReviewRow & { userId: string; name: string; email: string; role: string; instagram: string | null; solvedAt: Date; reviewer: string | null }
  >(
    `SELECT p."userId", u.name, u.email, u.role, p.instagram, p."solvedAt", ${REVIEW_COLUMNS.split(", ").map((c) => `p.${c}`).join(", ")},
            r.name AS reviewer
     FROM gta_progress p
     JOIN "user" u ON u.id = p."userId"
     LEFT JOIN "user" r ON r.id = p."reviewedBy"
     WHERE p."reviewStatus" IS NOT NULL AND p.explanation IS NOT NULL AND p."solvedAt" IS NOT NULL
     ORDER BY p."solvedAt" ASC`,
  )
  const list = rows
    .map((r, i) => {
      const review = reviewOf(r)
      if (!review) return null
      return {
        userId: r.userId,
        name: r.name,
        email: r.email,
        instagram: r.instagram,
        isAdmin: r.role === "superadmin" || isBootstrapEmail(r.email),
        solvedAt: new Date(r.solvedAt).toISOString(),
        rank: i + 1,
        review,
        reviewedBy: r.reviewer,
      }
    })
    .filter((s): s is GtaSubmission => s !== null)
  const pending = list.filter((s) => s.review.status === "pending").sort((a, b) => a.review.submittedAt.localeCompare(b.review.submittedAt))
  return [...pending, ...list.filter((s) => s.review.status !== "pending")]
}

export interface GtaAccountState {
  marks: number[]
  posterSeen: boolean
  keyValue: string | null
  solved: boolean
  solvedAt: string | null
  stepsConfirmed: boolean
  instagram: string | null
  review: GtaReview | null
}

export async function getGtaAccountState(userId: string): Promise<GtaAccountState> {
  await ensureGtaStorage()
  const { rows } = await pool.query<
    ReviewRow & {
      marks: number[]
      posterAt: Date | null
      keyValue: string | null
      solvedAt: Date | null
      stepsAt: Date | null
      instagram: string | null
    }
  >(
    `SELECT marks, "posterAt", "keyValue", "solvedAt", "stepsAt", instagram, ${REVIEW_COLUMNS} FROM gta_progress WHERE "userId" = $1`,
    [userId],
  )
  const r = rows[0]
  return {
    marks: (r?.marks ?? []).filter((n) => n >= 0 && n < INK_TOTAL),
    posterSeen: !!r?.posterAt,
    keyValue: r?.keyValue ?? null,
    solved: !!r?.solvedAt,
    solvedAt: r?.solvedAt ? new Date(r.solvedAt).toISOString() : null,
    stepsConfirmed: !!r?.stepsAt,
    instagram: r?.instagram ?? null,
    review: reviewOf(r),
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
  reviewStatus: GtaReviewStatus | null
}

/**
 * Everyone who solved it, in order. The winner is the first (by solving time) whose explanation an admin approved.
 * Admin test runs are listed but never count as the winner.
 */
export async function getGtaSolvers(): Promise<{ winner: GtaSolver | null; solvers: GtaSolver[] }> {
  await ensureGtaStorage()
  const { rows } = await pool.query<{ userId: string; name: string; email: string; solvedAt: Date; role: string; reviewStatus: string | null }>(
    `SELECT p."userId", u.name, u.email, p."solvedAt", u.role, p."reviewStatus"
     FROM gta_progress p JOIN "user" u ON u.id = p."userId"
     WHERE p."solvedAt" IS NOT NULL
     ORDER BY p."solvedAt" ASC`,
  )
  const solvers = rows.map((r) => ({
    userId: r.userId,
    name: r.name,
    email: r.email,
    solvedAt: new Date(r.solvedAt).toISOString(),
    isAdmin: r.role === "superadmin" || isBootstrapEmail(r.email),
    reviewStatus: (r.reviewStatus as GtaReviewStatus | null) ?? null,
  }))
  return { winner: solvers.find((s) => !s.isAdmin && s.reviewStatus === "approved") ?? null, solvers }
}

/** Cheap read for the admins' site-wide alert: how many explanations wait, and the newest one. */
export async function getGtaPendingSummary(): Promise<{ count: number; latest: { userId: string; name: string; submittedAt: string } | null }> {
  await ensureGtaStorage()
  const { rows } = await pool.query<{ userId: string; name: string; explanationAt: Date; total: number }>(
    `SELECT p."userId", u.name, p."explanationAt", count(*) OVER ()::int AS total
     FROM gta_progress p JOIN "user" u ON u.id = p."userId"
     WHERE p."reviewStatus" = 'pending'
     ORDER BY p."explanationAt" DESC
     LIMIT 1`,
  )
  const r = rows[0]
  if (!r) return { count: 0, latest: null }
  return { count: r.total, latest: { userId: r.userId, name: r.name, submittedAt: new Date(r.explanationAt).toISOString() } }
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
  stepsAt: string | null
  instagram: string | null
  reviewStatus: GtaReviewStatus | null
}

export interface GtaFunnel {
  players: number
  poster: number
  lantern: number
  anyMark: number
  allMarks: number
  steps: number
  triedKey: number
  key: number
  triedPhrase: number
  solved: number
  explained: number
  approved: number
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
            p."allMarksAt", coalesce(keys.n, 0) AS "keyTries", p."keyAt", coalesce(phrases.n, 0) AS "phraseTries", p."solvedAt", p."stepsAt", p.instagram, p."reviewStatus"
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
    isAdmin: r.role === "superadmin" || isBootstrapEmail(r.email),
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
    stepsAt: iso(r.stepsAt),
    instagram: r.instagram ?? null,
    reviewStatus: r.reviewStatus ?? null,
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
    steps: count((p) => !!p.stepsAt),
    triedKey: count((p) => p.keyTries > 0),
    key: count((p) => !!p.keyAt),
    triedPhrase: count((p) => p.phraseTries > 0),
    solved: count((p) => !!p.solvedAt),
    explained: count((p) => !!p.reviewStatus),
    approved: count((p) => p.reviewStatus === "approved"),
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
  /** On «phrase» lines: how the key typed with it did. */
  keyResult?: string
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
      keyResult: typeof e.detail?.key === "string" ? e.detail.key : undefined,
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

// ---------------------------------------------------------------- admin activity log (all accounts)

export type GtaFeedFilter = "all" | "checks" | "phrase" | "key" | "progress" | "steps" | "solved" | "reviews" | "visit"
export type GtaFeedResult = "any" | "correct" | "wrong"

const FEED_KINDS: Record<GtaFeedFilter, GtaEventKind[]> = {
  all: ["visit", "poster", "lantern", "mark", "key", "phrase", "solved", "reset", "steps", "explanation", "review"],
  checks: ["key", "phrase"],
  phrase: ["phrase"],
  key: ["key"],
  progress: ["poster", "lantern", "mark"],
  steps: ["steps"],
  solved: ["solved"],
  reviews: ["explanation", "review"],
  visit: ["visit"],
}

export interface GtaFeedQuery {
  filter: GtaFeedFilter
  result: GtaFeedResult
  sinceHours: number | null
  admins: boolean
  limit: number
}

export interface GtaFeedItem extends GtaTimelineItem {
  id: string
  userId: string
  name: string
  email: string
  instagram: string | null
  isAdmin: boolean
  /** On «phrase» lines: the key typed in the same check. */
  keyInput?: string
}

/**
 * Newest-first log of what every account did on the giveaway page. A full check (key + message together) shows as
 * one «phrase» line carrying the key typed with it; lone key lines (before Dec 4, or key-only filter) stay separate.
 */
export async function getGtaFeed(q: GtaFeedQuery): Promise<GtaFeedItem[]> {
  await ensureGtaStorage()
  const kinds = FEED_KINDS[q.filter] ?? FEED_KINDS.all
  const since = q.sinceHours ? new Date(Date.now() - q.sinceHours * 3600_000) : null
  const pairChecks = kinds.includes("phrase")
  const limit = Math.max(20, Math.min(1000, Math.floor(q.limit)))
  const { rows } = await pool.query(
    `WITH ev AS (
       SELECT 'e' || e.id AS id, e."userId", e.kind, e.detail->>'input' AS input, e.detail->>'result' AS result,
              (e.detail->>'mark')::int AS mark, (e.detail->>'count')::int AS count, e.detail->>'key' AS "keyResult",
              k.input AS "keyInput", e."createdAt"
       FROM gta_event e
       LEFT JOIN LATERAL (
         SELECT ka.input FROM carnival_key_attempt ka
         WHERE e.kind = 'phrase' AND ka."userId" = e."userId"
           AND ka."createdAt" BETWEEN e."createdAt" - interval '15 seconds' AND e."createdAt" + interval '15 seconds'
         ORDER BY abs(extract(epoch FROM ka."createdAt" - e."createdAt")) LIMIT 1
       ) k ON true
       WHERE e.kind <> 'key' AND e.kind = ANY($1::text[]) AND ($2::timestamptz IS NULL OR e."createdAt" >= $2)
       UNION ALL
       SELECT 'k' || ka.id, ka."userId", 'key', ka.input, ka.result, NULL, NULL, NULL, NULL, ka."createdAt"
       FROM carnival_key_attempt ka
       WHERE 'key' = ANY($1::text[]) AND ($2::timestamptz IS NULL OR ka."createdAt" >= $2)
         AND NOT ($3::boolean AND EXISTS (
           SELECT 1 FROM gta_event pe WHERE pe."userId" = ka."userId" AND pe.kind = 'phrase'
             AND pe."createdAt" BETWEEN ka."createdAt" - interval '15 seconds' AND ka."createdAt" + interval '15 seconds'
         ))
     )
     SELECT ev.*, u.name, u.email, u.role, p.instagram
     FROM ev
     JOIN "user" u ON u.id = ev."userId"
     LEFT JOIN gta_progress p ON p."userId" = ev."userId"
     WHERE ($4::text = 'any'
            OR ($4::text = 'correct' AND ev.result = 'correct')
            OR ($4::text = 'wrong' AND ev.result IS NOT NULL AND ev.result NOT IN ('correct', 'approved')))
       AND ($5::boolean OR u.role IS DISTINCT FROM 'superadmin')
     ORDER BY ev."createdAt" DESC
     LIMIT $6`,
    [kinds, since, pairChecks, q.result, q.admins, limit + 40],
  )
  return rows
    .map((r) => ({
      id: String(r.id),
      userId: r.userId,
      name: r.name,
      email: r.email,
      instagram: r.instagram ?? null,
      isAdmin: r.role === "superadmin" || isBootstrapEmail(r.email),
      at: new Date(r.createdAt).toISOString(),
      kind: r.kind as GtaEventKind,
      input: r.input ?? undefined,
      result: r.result ?? undefined,
      mark: r.mark ?? undefined,
      count: r.count ?? undefined,
      keyResult: r.keyResult ?? undefined,
      keyInput: r.keyInput ?? undefined,
    }))
    .filter((r) => q.admins || !r.isAdmin)
    .slice(0, limit)
}

export interface GtaActivity {
  checks1h: number
  checks24h: number
  checkers24h: number
  lastCheckAt: string | null
  lastCheckBy: string | null
}

/** Answer checks (one per key+message submit) by real players, for the tab's headline numbers. */
export async function getGtaActivity(): Promise<GtaActivity> {
  await ensureGtaStorage()
  const { rows } = await pool.query(
    `SELECT a."userId", a."createdAt", u.name, u.email, u.role
     FROM carnival_key_attempt a JOIN "user" u ON u.id = a."userId"
     WHERE a."createdAt" >= now() - interval '24 hours'
     ORDER BY a."createdAt" DESC`,
  )
  const real = rows.filter((r) => r.role !== "superadmin" && !isBootstrapEmail(r.email))
  const hourAgo = Date.now() - 3600_000
  const { rows: last } = await pool.query(
    `SELECT a."createdAt", u.name, u.email, u.role
     FROM carnival_key_attempt a JOIN "user" u ON u.id = a."userId"
     WHERE u.role IS DISTINCT FROM 'superadmin'
     ORDER BY a."createdAt" DESC LIMIT 20`,
  )
  const lastReal = last.find((r) => !isBootstrapEmail(r.email))
  return {
    checks1h: real.filter((r) => new Date(r.createdAt).getTime() >= hourAgo).length,
    checks24h: real.length,
    checkers24h: new Set(real.map((r) => r.userId)).size,
    lastCheckAt: lastReal ? new Date(lastReal.createdAt).toISOString() : null,
    lastCheckBy: lastReal?.name ?? null,
  }
}
