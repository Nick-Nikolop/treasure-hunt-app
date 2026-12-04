import "server-only"
import { sql, type SQL } from "drizzle-orm"
import { db } from "@/lib/db"
import { EV } from "@/lib/analytics-events"
import { ensureAnalyticsStorage } from "@/lib/analytics-storage"
import { ACTOR, LOCAL, athensMidnight, periodKeys, referrerBucket, type Count } from "@/lib/traffic"

// Per-page report for the «Επισκεψιμότητα» tab: every page with views, people, time,
// entries/exits/bounce, scroll and clicks, plus a full detail view for one page.
// Same tables and rules as lib/traffic.ts (admins dropped at ingestion, Kalamata days).

export const PAGE_DEVICES = ["all", "mobile", "desktop", "tablet"] as const
export type PageDevice = (typeof PAGE_DEVICES)[number]

export type PageRow = {
  path: string
  views: number
  prevViews: number
  visitors: number
  /** Views without cookie consent (counted, but no person or visit attached). */
  anonViews: number
  sessions: number
  medianMs: number
  /** Visits that started on this page / ended on it / saw only this page. */
  entries: number
  exits: number
  bounces: number
  /** People who scrolled at least half / to the end. */
  scroll50: number
  scroll100: number
  clicks: number
  errors: number
  mobile: number
  desktop: number
  tablet: number
  lastAt: string | null
}

export type PagesReport = {
  days: number
  device: PageDevice
  takenAt: number
  rows: PageRow[]
}

export type PageDetail = {
  path: string
  days: number
  device: PageDevice
  daily: { date: string; views: number; visitors: number }[]
  hours: number[]
  devices: Count[]
  browsers: Count[]
  sources: Count[]
  before: Count[]
  after: Count[]
  scroll: { depth: number; people: number }[]
  timeBuckets: Count[]
  clicks: Count[]
  errors: Count[]
}

type Row = Record<string, unknown>
const n = (v: unknown) => Number(v ?? 0) || 0
const rows = async (q: SQL) => (await db.execute(q)).rows as Row[]
const ts = (d: Date) => sql`${d.toISOString()}::timestamp`

/** Readable page key: no query, no trailing slash, tokens/codes folded into one page. */
const PAGE = sql.raw(
  `coalesce(nullif(rtrim(regexp_replace(regexp_replace(regexp_replace(split_part(split_part(coalesce(path, ''), '?', 1), '#', 1), '^/(hint|ping|q)/[^/]+', '/\\1/:token'), '/join/[^/]+', '/join/:code'), '^/analytics/people/[^/]+', '/analytics/people/:key'), '/'), ''), CASE WHEN path IS NULL THEN '(άγνωστο)' ELSE '/' END)`,
)
const DEPTH = sql.raw(`CASE WHEN props->>'depth' ~ '^[0-9]+$' THEN (props->>'depth')::int ELSE 0 END`)

function deviceFilter(device: PageDevice) {
  return device === "all" ? sql`` : sql` AND device = ${device}`
}

export async function getPagesReport(days: number, device: PageDevice): Promise<PagesReport> {
  await ensureAnalyticsStorage().catch(() => {})
  const now = Date.now()
  const since = athensMidnight(now, days - 1)
  const prevSince = athensMidnight(now, 2 * days - 1)
  const dev = deviceFilter(device)
  const pv = EV.pageView

  const [main, prev, time, flow, scroll, acts] = await Promise.all([
    rows(sql`
      SELECT ${PAGE} AS p, count(*)::int AS views, count(DISTINCT ${ACTOR})::int AS vis,
             count(*) FILTER (WHERE "anonId" IS NULL AND "userId" IS NULL)::int AS anon,
             count(DISTINCT "sessionId")::int AS ses,
             count(*) FILTER (WHERE device = 'mobile')::int AS mob,
             count(*) FILTER (WHERE device = 'desktop')::int AS desk,
             count(*) FILTER (WHERE device = 'tablet')::int AS tab,
             max("createdAt") AS last
      FROM analytics_event WHERE name = ${pv} AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1`),
    rows(sql`
      SELECT ${PAGE} AS p, count(*)::int AS views
      FROM analytics_event WHERE name = ${pv} AND "createdAt" >= ${ts(prevSince)} AND "createdAt" < ${ts(since)}${dev}
      GROUP BY 1`),
    rows(sql`
      SELECT ${PAGE} AS p, coalesce(percentile_cont(0.5) WITHIN GROUP (ORDER BY "durationMs"), 0)::int AS med
      FROM analytics_event
      WHERE name = ${EV.pageLeave} AND "durationMs" BETWEEN 1000 AND 3600000 AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1`),
    rows(sql`
      WITH v AS (
        SELECT ${PAGE} AS p,
               row_number() OVER (PARTITION BY "sessionId" ORDER BY "createdAt") AS rn,
               row_number() OVER (PARTITION BY "sessionId" ORDER BY "createdAt" DESC) AS rd,
               count(*) OVER (PARTITION BY "sessionId") AS cnt
        FROM analytics_event
        WHERE name = ${pv} AND "sessionId" IS NOT NULL AND "createdAt" >= ${ts(since)}${dev}
      )
      SELECT p, count(*) FILTER (WHERE rn = 1)::int AS entries, count(*) FILTER (WHERE rd = 1)::int AS exits,
             count(*) FILTER (WHERE rn = 1 AND cnt = 1)::int AS bounces
      FROM v GROUP BY 1`),
    rows(sql`
      SELECT ${PAGE} AS p, count(DISTINCT ${ACTOR}) FILTER (WHERE ${DEPTH} >= 50)::int AS s50,
             count(DISTINCT ${ACTOR}) FILTER (WHERE ${DEPTH} >= 100)::int AS s100
      FROM analytics_event WHERE name = ${EV.pageScroll} AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1`),
    rows(sql`
      SELECT ${PAGE} AS p, count(*) FILTER (WHERE name = ${EV.uiClick})::int AS clicks,
             count(*) FILTER (WHERE name = ${EV.appError})::int AS errors
      FROM analytics_event WHERE name IN (${EV.uiClick}, ${EV.appError}) AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1`),
  ])

  const by = (list: Row[]) => new Map(list.map((r) => [String(r.p), r]))
  const prevBy = by(prev)
  const timeBy = by(time)
  const flowBy = by(flow)
  const scrollBy = by(scroll)
  const actsBy = by(acts)

  const result: PageRow[] = main.map((r) => {
    const p = String(r.p)
    const f = flowBy.get(p)
    const s = scrollBy.get(p)
    const a = actsBy.get(p)
    return {
      path: p,
      views: n(r.views),
      prevViews: n(prevBy.get(p)?.views),
      visitors: n(r.vis),
      anonViews: n(r.anon),
      sessions: n(r.ses),
      medianMs: n(timeBy.get(p)?.med),
      entries: n(f?.entries),
      exits: n(f?.exits),
      bounces: n(f?.bounces),
      scroll50: n(s?.s50),
      scroll100: n(s?.s100),
      clicks: n(a?.clicks),
      errors: n(a?.errors),
      mobile: n(r.mob),
      desktop: n(r.desk),
      tablet: n(r.tab),
      lastAt: r.last ? new Date(String(r.last)).toISOString() : null,
    }
  })

  // Pages that only had traffic in the previous period still matter («έπεσαν στο μηδέν»).
  for (const [p, r] of prevBy) {
    if (result.some((x) => x.path === p)) continue
    result.push({
      path: p, views: 0, prevViews: n(r.views), visitors: 0, anonViews: 0, sessions: 0, medianMs: 0,
      entries: 0, exits: 0, bounces: 0, scroll50: 0, scroll100: 0, clicks: 0, errors: 0,
      mobile: 0, desktop: 0, tablet: 0, lastAt: null,
    })
  }

  result.sort((a, b) => b.views - a.views || b.prevViews - a.prevViews)
  return { days, device, takenAt: now, rows: result }
}

const TIME_BUCKETS = [
  { label: "Κάτω από 10″", max: 10_000 },
  { label: "10–30″", max: 30_000 },
  { label: "30″–1′", max: 60_000 },
  { label: "1–3′", max: 180_000 },
  { label: "3–10′", max: 600_000 },
  { label: "Πάνω από 10′", max: Infinity },
]

export async function getPageDetail(days: number, device: PageDevice, path: string): Promise<PageDetail> {
  await ensureAnalyticsStorage().catch(() => {})
  const now = Date.now()
  const since = athensMidnight(now, days - 1)
  const dev = deviceFilter(device)
  const pv = EV.pageView
  const hourly = days === 1
  const bucket = sql.raw(hourly ? "'hour'" : "'day'")
  const bucketFmt = sql.raw(hourly ? "'YYYY-MM-DD\"T\"HH24'" : "'YYYY-MM-DD'")
  const flowCte = sql`
    WITH v AS (
      SELECT ${PAGE} AS p, "sessionId" AS s,
             lag(${PAGE}) OVER w AS prev, lead(${PAGE}) OVER w AS next,
             row_number() OVER w AS rn
      FROM analytics_event
      WHERE name = ${pv} AND "sessionId" IS NOT NULL AND "createdAt" >= ${ts(since)}${dev}
      WINDOW w AS (PARTITION BY "sessionId" ORDER BY "createdAt")
    )`

  const [daily, hours, devices, browsers, flow, touches, scroll, times, clicks, errors] = await Promise.all([
    rows(sql`
      SELECT to_char(date_trunc(${bucket}, ${LOCAL}), ${bucketFmt}) AS day, count(*)::int AS views, count(DISTINCT ${ACTOR})::int AS vis
      FROM analytics_event WHERE name = ${pv} AND ${PAGE} = ${path} AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1`),
    rows(sql`
      SELECT extract(hour FROM ${LOCAL})::int AS hr, count(*)::int AS c
      FROM analytics_event WHERE name = ${pv} AND ${PAGE} = ${path} AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1`),
    rows(sql`
      SELECT coalesce(device, 'unknown') AS label, count(*)::int AS count
      FROM analytics_event WHERE name = ${pv} AND ${PAGE} = ${path} AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1 ORDER BY 2 DESC`),
    rows(sql`
      SELECT coalesce(browser, 'Άγνωστο') AS label, count(*)::int AS count
      FROM analytics_event WHERE name = ${pv} AND ${PAGE} = ${path} AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 6`),
    rows(sql`
      ${flowCte}
      SELECT 'before' AS kind, coalesce(prev, '__entry') AS label, count(*)::int AS count FROM v WHERE p = ${path} GROUP BY 2
      UNION ALL
      SELECT 'after' AS kind, coalesce(next, '__exit') AS label, count(*)::int AS count FROM v WHERE p = ${path} GROUP BY 2`),
    rows(sql`
      ${flowCte}
      SELECT t."referrerHost" AS host, t."utmSource" AS utm, t.campaign, count(DISTINCT v.s)::int AS c
      FROM v JOIN visitor_touch t ON t."sessionId" = v.s
      WHERE v.p = ${path} AND v.rn = 1
      GROUP BY 1, 2, 3`),
    rows(sql`
      SELECT ${DEPTH} AS depth, count(DISTINCT ${ACTOR})::int AS people
      FROM analytics_event WHERE name = ${EV.pageScroll} AND ${PAGE} = ${path} AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1`),
    rows(sql`
      SELECT "durationMs" AS d FROM analytics_event
      WHERE name = ${EV.pageLeave} AND ${PAGE} = ${path} AND "durationMs" BETWEEN 0 AND 3600000 AND "createdAt" >= ${ts(since)}${dev}
      LIMIT 20000`),
    rows(sql`
      SELECT coalesce(nullif(props->>'label', ''), props->>'href', 'Χωρίς όνομα') AS label, count(*)::int AS count
      FROM analytics_event WHERE name = ${EV.uiClick} AND ${PAGE} = ${path} AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 15`),
    rows(sql`
      SELECT left(coalesce(props->>'message', 'Άγνωστο σφάλμα'), 140) AS label, count(*)::int AS count
      FROM analytics_event WHERE name = ${EV.appError} AND ${PAGE} = ${path} AND "createdAt" >= ${ts(since)}${dev}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 6`),
  ])

  const dayBy = new Map(daily.map((r) => [String(r.day), r]))
  const hourArr = Array<number>(24).fill(0)
  for (const r of hours) if (n(r.hr) >= 0 && n(r.hr) < 24) hourArr[n(r.hr)] = n(r.c)

  const refMap = new Map<string, number>()
  for (const r of touches) {
    const label = referrerBucket(r.host as string | null, r.utm as string | null, r.campaign as string | null)
    refMap.set(label, (refMap.get(label) ?? 0) + n(r.c))
  }

  // Scroll events fire once per milestone, so "reached 50%" = anyone with depth >= 50.
  const depthPeople = new Map(scroll.map((r) => [n(r.depth), n(r.people)]))
  const scrollOut = [25, 50, 75, 100].map((depth) => ({
    depth,
    people: Math.max(0, ...[...depthPeople].filter(([d]) => d >= depth).map(([, p]) => p)),
  }))

  const timeCounts = TIME_BUCKETS.map((b) => ({ label: b.label, count: 0 }))
  for (const r of times) {
    const d = n(r.d)
    const i = TIME_BUCKETS.findIndex((b) => d < b.max)
    if (i >= 0) timeCounts[i].count++
  }

  const toCounts = (list: Row[]) => list.map((r) => ({ label: String(r.label), count: n(r.count) }))
  const flowOf = (kind: string) =>
    toCounts(flow.filter((r) => r.kind === kind)).sort((a, b) => b.count - a.count).slice(0, 8)

  return {
    path,
    days,
    device,
    daily: periodKeys(days, now).map((key) => ({ date: key, views: n(dayBy.get(key)?.views), visitors: n(dayBy.get(key)?.vis) })),
    hours: hourArr,
    devices: toCounts(devices),
    browsers: toCounts(browsers),
    sources: [...refMap].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count).slice(0, 8),
    before: flowOf("before"),
    after: flowOf("after"),
    scroll: scrollOut,
    timeBuckets: timeCounts,
    clicks: toCounts(clicks),
    errors: toCounts(errors),
  }
}
