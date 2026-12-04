import "server-only"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { EV } from "@/lib/analytics-events"
import { ensureAnalyticsStorage } from "@/lib/analytics-storage"
import { NAME_HIDDEN_AT } from "@/lib/next-hunt"

// How many people may already have seen the next hunt's name, from the tracked history before it was
// hidden (NAME_HIDDEN_AT), plus who still tries to reach it afterwards. Admins are dropped at ingestion.
// "People" = signed-in accounts or consented devices; visits without cookie consent carry no id, so
// they can only be counted as page views (shown separately, as an estimate).

export type ExposureRow = {
  id: "crown_page" | "hub_card" | "gta_solvers" | "any_page"
  people: number
  accounts: number
  /** Page views without consent (no id). */
  anonViews: number
}

export type ExposureReport = {
  publicSince: string
  hiddenAt: string
  /** Distinct people in crown_page ∪ hub_card ∪ gta_solvers: the ones who certainly had the name in front of them. */
  surePeople: number
  sureAnonViews: number
  rows: ExposureRow[]
  /** Signed-in accounts that opened the hunt page itself, most views first. */
  accounts: { name: string; email: string; views: number; lastAt: string }[]
  after: { people: number; anonViews: number; viaOldLink: number; instagram: number }
}

/** First public deploy of the hub card and the hunt page (commit a1a68f8). Earlier "/" views were the old site. */
const NAME_PUBLIC_SINCE = "2026-11-07T19:00:00Z"

type Row = Record<string, unknown>
const n = (v: unknown) => Number(v ?? 0) || 0
const rows = async (q: ReturnType<typeof sql>) => (await db.execute(q)).rows as Row[]

/** Path without query/hash. */
const PATH = sql.raw(`split_part(split_part(coalesce(e.path, ''), '?', 1), '#', 1)`)
const CROWN_PAGE = sql.raw(`(split_part(split_part(coalesce(e.path, ''), '?', 1), '#', 1) ~ '^/(themissingcrown|carnival|karnavali)(/|$)')`)

export async function getNameExposure(): Promise<ExposureReport> {
  await ensureAnalyticsStorage().catch(() => {})
  const cut = sql`${NAME_HIDDEN_AT}::timestamptz AT TIME ZONE 'UTC'`
  const from = sql`${NAME_PUBLIC_SINCE}::timestamptz AT TIME ZONE 'UTC'`
  const pv = EV.pageView
  const actor = sql.raw(`coalesce(e."userId", e."anonId")`)

  // A page view held by the maintenance screen showed nothing of the site. Identified views are paired with
  // their maintenance.shown event (same session, a few seconds apart); anonymous ones are offset by the
  // anonymous maintenance.shown count.
  const notHeld = sql`NOT EXISTS (
    SELECT 1 FROM analytics_event m
    WHERE m.name = ${EV.maintenanceShown} AND e."sessionId" IS NOT NULL AND m."sessionId" = e."sessionId"
      AND m."createdAt" BETWEEN e."createdAt" - interval '15 seconds' AND e."createdAt" + interval '15 seconds'
  )`

  const [byGroup, anonHeld, sure, accountRows, afterRows] = await Promise.all([
    rows(sql`
      SELECT
        count(DISTINCT ${actor}) FILTER (WHERE e.name = ${pv} AND ${CROWN_PAGE})::int AS crown_p,
        count(DISTINCT e."userId") FILTER (WHERE e.name = ${pv} AND ${CROWN_PAGE})::int AS crown_a,
        count(*) FILTER (WHERE e.name = ${pv} AND ${CROWN_PAGE} AND ${actor} IS NULL)::int AS crown_anon,
        count(DISTINCT ${actor}) FILTER (WHERE e.name = ${pv} AND ${PATH} IN ('/', '/hunts') AND ${notHeld})::int AS hub_p,
        count(DISTINCT e."userId") FILTER (WHERE e.name = ${pv} AND ${PATH} IN ('/', '/hunts') AND ${notHeld})::int AS hub_a,
        count(*) FILTER (WHERE e.name = ${pv} AND ${PATH} IN ('/', '/hunts') AND ${actor} IS NULL)::int AS hub_anon,
        count(DISTINCT ${actor}) FILTER (WHERE (e.name = ${EV.carnivalCrownPopup} AND e.props->>'action' = 'shown')
          OR (e.name = ${EV.carnivalSolveCheck} AND e.props->>'result' = 'correct'))::int AS gta_p,
        count(DISTINCT e."userId") FILTER (WHERE (e.name = ${EV.carnivalCrownPopup} AND e.props->>'action' = 'shown')
          OR (e.name = ${EV.carnivalSolveCheck} AND e.props->>'result' = 'correct'))::int AS gta_a,
        count(DISTINCT ${actor}) FILTER (WHERE e.name = ${pv} AND ${notHeld})::int AS any_p,
        count(DISTINCT e."userId") FILTER (WHERE e.name = ${pv} AND ${notHeld})::int AS any_a,
        count(*) FILTER (WHERE e.name = ${pv} AND ${actor} IS NULL)::int AS any_anon
      FROM analytics_event e
      WHERE e."createdAt" >= ${from} AND e."createdAt" < ${cut}`),
    rows(sql`
      SELECT count(*)::int AS c FROM analytics_event e
      WHERE e.name = ${EV.maintenanceShown} AND ${actor} IS NULL AND e."createdAt" >= ${from} AND e."createdAt" < ${cut}`),
    rows(sql`
      SELECT count(DISTINCT ${actor})::int AS c FROM analytics_event e
      WHERE e."createdAt" >= ${from} AND e."createdAt" < ${cut} AND ${actor} IS NOT NULL AND (
        (e.name = ${pv} AND ${CROWN_PAGE})
        OR (e.name = ${pv} AND ${PATH} IN ('/', '/hunts') AND ${notHeld})
        OR (e.name = ${EV.carnivalCrownPopup} AND e.props->>'action' = 'shown')
        OR (e.name = ${EV.carnivalSolveCheck} AND e.props->>'result' = 'correct')
      )`),
    rows(sql`
      SELECT coalesce(u.name, '') AS name, coalesce(u.email, '') AS email, count(*)::int AS views,
             to_char(max(e."createdAt"), 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS last_at
      FROM analytics_event e JOIN "user" u ON u.id = e."userId"
      WHERE e.name = ${pv} AND ${CROWN_PAGE} AND e."createdAt" >= ${from} AND e."createdAt" < ${cut}
      GROUP BY 1, 2 ORDER BY 3 DESC, 4 DESC LIMIT 100`),
    rows(sql`
      SELECT
        count(DISTINCT ${actor}) FILTER (WHERE e.name = ${EV.nextHuntView} AND e.props->>'action' IS NULL)::int AS people,
        count(*) FILTER (WHERE e.name = ${EV.nextHuntView} AND e.props->>'action' IS NULL AND ${actor} IS NULL)::int AS anon,
        count(*) FILTER (WHERE e.name = ${EV.nextHuntView} AND e.props->>'via' = 'old-link')::int AS old_link,
        count(*) FILTER (WHERE e.name = ${EV.nextHuntView} AND e.props->>'action' = 'instagram')::int AS ig
      FROM analytics_event e
      WHERE e."createdAt" >= ${cut}`),
  ])

  const g = byGroup[0] ?? {}
  const held = n(anonHeld[0]?.c)
  const hubAnon = Math.max(0, n(g.hub_anon) - held)
  const crownAnon = n(g.crown_anon)
  const a = afterRows[0] ?? {}

  return {
    publicSince: NAME_PUBLIC_SINCE,
    hiddenAt: NAME_HIDDEN_AT,
    surePeople: n(sure[0]?.c),
    sureAnonViews: crownAnon + hubAnon,
    rows: [
      { id: "crown_page", people: n(g.crown_p), accounts: n(g.crown_a), anonViews: crownAnon },
      { id: "hub_card", people: n(g.hub_p), accounts: n(g.hub_a), anonViews: hubAnon },
      { id: "gta_solvers", people: n(g.gta_p), accounts: n(g.gta_a), anonViews: 0 },
      { id: "any_page", people: n(g.any_p), accounts: n(g.any_a), anonViews: Math.max(0, n(g.any_anon) - held) },
    ],
    accounts: accountRows.map((r) => ({
      name: String(r.name ?? ""),
      email: String(r.email ?? ""),
      views: n(r.views),
      lastAt: String(r.last_at ?? ""),
    })),
    after: { people: n(a.people), anonViews: n(a.anon), viaOldLink: n(a.old_link), instagram: n(a.ig) },
  }
}
