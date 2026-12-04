import "server-only"
import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { EV } from "@/lib/analytics-events"
import { ensureAnalyticsStorage } from "@/lib/analytics-storage"
import { ONLINE_WINDOW_MIN } from "@/lib/analytics"

// Site traffic overview for the admin «Επισκεψιμότητα» tab. Everything is read from the
// same tables the tracker writes (analytics_event, visitor, visitor_touch, source_hit),
// admins are already dropped at ingestion, and days/hours are bucketed in Kalamata time.

export const TZ = "Europe/Athens"
/** Event time as Kalamata wall clock ("createdAt" is stored as UTC without a zone). */
export const LOCAL = sql.raw(`(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE '${TZ}')`)
/** One person: the account when signed in, otherwise the consented device. */
export const ACTOR = sql.raw(`coalesce("userId", "anonId")`)

export type Count = { label: string; count: number }

export type TrafficSnapshot = {
  days: number
  takenAt: number
  live: { now: number; anonViews: number; windowMin: number; pages: Count[] }
  kpi: {
    pageViews: number
    prevPageViews: number
    visitors: number
    prevVisitors: number
    sessions: number
    prevSessions: number
    signups: number
    prevSignups: number
    /** Page views without consent (no device id), part of pageViews. */
    anonViews: number
    medianTimeMs: number
  }
  /** Days (YYYY-MM-DD), or hours (YYYY-MM-DDTHH) when days = 1. */
  daily: { date: string; pageViews: number; visitors: number; signups: number }[]
  /** [weekday Mon=0..Sun=6][hour 0..23] page views. */
  heat: number[][]
  pages: { path: string; views: number; visitors: number }[]
  links: Count[]
  referrers: Count[]
  devices: Count[]
  visitorsMix: { fresh: number; returning: number }
  gta: Count[]
  gtaExtra: { views: number; checks: number }
  recent: {
    id: string
    name: string
    path: string | null
    device: string | null
    signedIn: boolean
    durationMs: number | null
    props: Record<string, unknown> | null
    createdAt: string
  }[]
}

type Row = Record<string, unknown>
const n = (v: unknown) => Number(v ?? 0) || 0
const rows = async (q: ReturnType<typeof sql>) => (await db.execute(q)).rows as Row[]
const ts = (d: Date) => sql`${d.toISOString()}::timestamp`

/** Readable bucket for where a session came from (referrer host + UTM + ?s= link). */
export function referrerBucket(host: string | null, utm: string | null, campaign: string | null): string {
  const h = (host ?? "").toLowerCase()
  const u = (utm ?? "").toLowerCase()
  const has = (s: string) => h.includes(s) || u.includes(s)
  if (has("instagram") || u === "ig") return "Instagram"
  if (has("facebook") || has("fb.") || u === "fb" || has("messenger")) return "Facebook"
  if (has("tiktok")) return "TikTok"
  if (has("google")) return "Google"
  if (has("bing") || has("duckduckgo") || has("yahoo")) return "Άλλες μηχανές αναζήτησης"
  if (has("whatsapp") || has("viber") || has("t.me") || has("telegram")) return "Μηνύματα (Viber, WhatsApp…)"
  if (has("youtube")) return "YouTube"
  if (has("linkedin")) return "LinkedIn"
  if (campaign) return "Δικό σας link (?s=)"
  if (!h || h === "direct") return "Απευθείας / χωρίς πηγή"
  return h.replace(/^www\./, "")
}

const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" })

/** UTC instant of Kalamata midnight `back` days before today. */
export function athensMidnight(now: number, back: number): Date {
  const [y, m, d] = dayKey.format(new Date(now)).split("-").map(Number)
  const guess = Date.UTC(y, m - 1, d - back)
  const wall = new Date(new Date(guess).toLocaleString("en-US", { timeZone: TZ })).getTime()
  const utcWall = new Date(new Date(guess).toLocaleString("en-US", { timeZone: "UTC" })).getTime()
  return new Date(guess - (wall - utcWall))
}

/** Chart buckets for a period: hours of today when days = 1, otherwise calendar days. */
export function periodKeys(days: number, now: number): string[] {
  const keys: string[] = []
  if (days === 1) {
    const today = dayKey.format(new Date(now))
    const hourNow = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(new Date(now)))
    for (let h = 0; h <= hourNow; h++) keys.push(`${today}T${String(h).padStart(2, "0")}`)
  } else {
    for (let i = days - 1; i >= 0; i--) keys.push(dayKey.format(new Date(athensMidnight(now, i).getTime() + 12 * 3_600_000)))
  }
  return keys
}

/**
 * `days` = calendar days in Kalamata time, today included (1 = today since midnight).
 * The comparison window is the same number of days right before it.
 */
export async function getTrafficSnapshot(days = 7): Promise<TrafficSnapshot> {
  await ensureAnalyticsStorage().catch(() => {})
  const now = Date.now()
  const since = athensMidnight(now, days - 1)
  const prevSince = athensMidnight(now, 2 * days - 1)
  const hourly = days === 1
  const bucket = sql.raw(hourly ? "'hour'" : "'day'")
  const bucketFmt = sql.raw(hourly ? "'YYYY-MM-DD\"T\"HH24'" : "'YYYY-MM-DD'")
  const liveSince = new Date(now - ONLINE_WINDOW_MIN * 60_000)
  const pv = EV.pageView

  const [
    kpiRows,
    timeRows,
    liveRows,
    livePages,
    dailyRows,
    heatRows,
    pageRows,
    linkRows,
    touchRows,
    deviceRows,
    mixRows,
    gtaRows,
    recentRows,
  ] = await Promise.all([
    rows(sql`
      SELECT
        count(*) FILTER (WHERE name = ${pv} AND "createdAt" >= ${ts(since)})::int AS pv,
        count(*) FILTER (WHERE name = ${pv} AND "createdAt" < ${ts(since)})::int AS ppv,
        count(DISTINCT ${ACTOR}) FILTER (WHERE "createdAt" >= ${ts(since)})::int AS vis,
        count(DISTINCT ${ACTOR}) FILTER (WHERE "createdAt" < ${ts(since)})::int AS pvis,
        count(DISTINCT "sessionId") FILTER (WHERE "createdAt" >= ${ts(since)})::int AS ses,
        count(DISTINCT "sessionId") FILTER (WHERE "createdAt" < ${ts(since)})::int AS pses,
        count(*) FILTER (WHERE name = ${EV.registerSuccess} AND "createdAt" >= ${ts(since)})::int AS su,
        count(*) FILTER (WHERE name = ${EV.registerSuccess} AND "createdAt" < ${ts(since)})::int AS psu,
        count(*) FILTER (WHERE name = ${pv} AND "anonId" IS NULL AND "userId" IS NULL AND "createdAt" >= ${ts(since)})::int AS anon
      FROM analytics_event WHERE "createdAt" >= ${ts(prevSince)}`),
    rows(sql`
      SELECT coalesce(percentile_cont(0.5) WITHIN GROUP (ORDER BY "durationMs"), 0)::int AS med
      FROM analytics_event
      WHERE name = ${EV.pageLeave} AND "durationMs" BETWEEN 1000 AND 3600000 AND "createdAt" >= ${ts(since)}`),
    rows(sql`
      SELECT count(DISTINCT ${ACTOR})::int AS now,
             count(*) FILTER (WHERE name = ${pv} AND "anonId" IS NULL AND "userId" IS NULL)::int AS anon
      FROM analytics_event WHERE "createdAt" >= ${ts(liveSince)}`),
    rows(sql`
      SELECT split_part(path, '?', 1) AS label, count(*)::int AS count
      FROM analytics_event WHERE name = ${pv} AND "createdAt" >= ${ts(liveSince)}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 5`),
    rows(sql`
      SELECT to_char(date_trunc(${bucket}, ${LOCAL}), ${bucketFmt}) AS day,
             count(*) FILTER (WHERE name = ${pv})::int AS pv,
             count(DISTINCT ${ACTOR})::int AS vis,
             count(*) FILTER (WHERE name = ${EV.registerSuccess})::int AS su
      FROM analytics_event WHERE "createdAt" >= ${ts(since)}
      GROUP BY 1`),
    rows(sql`
      SELECT (extract(isodow FROM ${LOCAL})::int - 1) AS dow, extract(hour FROM ${LOCAL})::int AS hr, count(*)::int AS c
      FROM analytics_event WHERE name = ${pv} AND "createdAt" >= ${ts(since)}
      GROUP BY 1, 2`),
    rows(sql`
      SELECT split_part(coalesce(path, '(άγνωστο)'), '?', 1) AS path, count(*)::int AS views, count(DISTINCT ${ACTOR})::int AS vis
      FROM analytics_event WHERE name = ${pv} AND "createdAt" >= ${ts(since)}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 10`),
    rows(sql`
      SELECT coalesce(l.title, h.source) AS label, count(*)::int AS count
      FROM source_hit h LEFT JOIN source_label l ON l.source = h.source
      WHERE h."createdAt" >= ${ts(since)}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 8`),
    rows(sql`
      SELECT "referrerHost" AS host, "utmSource" AS utm, campaign, count(DISTINCT coalesce("sessionId", id))::int AS c
      FROM visitor_touch WHERE "createdAt" >= ${ts(since)}
      GROUP BY 1, 2, 3`),
    rows(sql`
      SELECT coalesce(device, 'unknown') AS label, count(*)::int AS count
      FROM analytics_event WHERE name = ${pv} AND "createdAt" >= ${ts(since)}
      GROUP BY 1 ORDER BY 2 DESC`),
    rows(sql`
      SELECT count(*) FILTER (WHERE v."firstSeenAt" >= ${ts(since)})::int AS fresh,
             count(*) FILTER (WHERE v."firstSeenAt" < ${ts(since)})::int AS returning
      FROM visitor v
      WHERE v."anonId" IN (SELECT DISTINCT "anonId" FROM analytics_event WHERE "createdAt" >= ${ts(since)} AND "anonId" IS NOT NULL)`),
    rows(sql`
      SELECT
        count(DISTINCT ${ACTOR}) FILTER (WHERE name = ${pv} AND split_part(path, '?', 1) IN ('/gta-giveaway', '/carnival-intro'))::int AS page,
        count(*) FILTER (WHERE name = ${pv} AND split_part(path, '?', 1) IN ('/gta-giveaway', '/carnival-intro'))::int AS views,
        count(DISTINCT ${ACTOR}) FILTER (WHERE name = ${EV.carnivalLantern})::int AS lantern,
        count(DISTINCT "userId") FILTER (WHERE name = ${EV.carnivalSteps} AND props->>'action' = 'confirm')::int AS steps,
        count(DISTINCT ${ACTOR}) FILTER (WHERE name = ${EV.carnivalSolveCheck})::int AS tried,
        count(*) FILTER (WHERE name = ${EV.carnivalSolveCheck})::int AS checks,
        count(DISTINCT ${ACTOR}) FILTER (WHERE name = ${EV.carnivalSolveCheck} AND props->>'result' = 'correct')::int AS solved
      FROM analytics_event WHERE "createdAt" >= ${ts(since)}`),
    rows(sql`
      SELECT id, name, path, device, "userId", "durationMs", props, "createdAt"
      FROM analytics_event
      WHERE name NOT IN (${EV.pageLeave}, 'page.scroll')
      ORDER BY "createdAt" DESC LIMIT 14`),
  ])

  const k = kpiRows[0] ?? {}

  const byDay = new Map(dailyRows.map((r) => [String(r.day), r]))
  const daily: TrafficSnapshot["daily"] = []
  for (const key of periodKeys(days, now)) {
    const r = byDay.get(key)
    daily.push({ date: key, pageViews: n(r?.pv), visitors: n(r?.vis), signups: n(r?.su) })
  }

  const heat = Array.from({ length: 7 }, () => Array<number>(24).fill(0))
  for (const r of heatRows) {
    const d = n(r.dow)
    const h = n(r.hr)
    if (d >= 0 && d < 7 && h >= 0 && h < 24) heat[d][h] = n(r.c)
  }

  const refMap = new Map<string, number>()
  for (const r of touchRows) {
    const label = referrerBucket(r.host as string | null, r.utm as string | null, r.campaign as string | null)
    refMap.set(label, (refMap.get(label) ?? 0) + n(r.c))
  }
  const referrers = [...refMap].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count).slice(0, 8)

  const g = gtaRows[0] ?? {}
  const mix = mixRows[0] ?? {}

  return {
    days,
    takenAt: now,
    live: {
      now: n(liveRows[0]?.now),
      anonViews: n(liveRows[0]?.anon),
      windowMin: ONLINE_WINDOW_MIN,
      pages: livePages.map((r) => ({ label: String(r.label || "/"), count: n(r.count) })),
    },
    kpi: {
      pageViews: n(k.pv),
      prevPageViews: n(k.ppv),
      visitors: n(k.vis),
      prevVisitors: n(k.pvis),
      sessions: n(k.ses),
      prevSessions: n(k.pses),
      signups: n(k.su),
      prevSignups: n(k.psu),
      anonViews: n(k.anon),
      medianTimeMs: n(timeRows[0]?.med),
    },
    daily,
    heat,
    pages: pageRows.map((r) => ({ path: String(r.path || "/"), views: n(r.views), visitors: n(r.vis) })),
    links: linkRows.map((r) => ({ label: String(r.label), count: n(r.count) })),
    referrers,
    devices: deviceRows.map((r) => ({ label: String(r.label), count: n(r.count) })),
    visitorsMix: { fresh: n(mix.fresh), returning: n(mix.returning) },
    gta: [
      { label: "Άνοιξαν τη σελίδα", count: n(g.page) },
      { label: "Άναψαν το φανάρι", count: n(g.lantern) },
      { label: "Ολοκλήρωσαν τα βήματα Instagram", count: n(g.steps) },
      { label: "Δοκίμασαν λύση", count: n(g.tried) },
      { label: "Το έλυσαν", count: n(g.solved) },
    ],
    gtaExtra: { views: n(g.views), checks: n(g.checks) },
    recent: recentRows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      path: (r.path as string | null) ?? null,
      device: (r.device as string | null) ?? null,
      signedIn: !!r.userId,
      durationMs: r.durationMs == null ? null : n(r.durationMs),
      props: (r.props as Record<string, unknown> | null) ?? null,
      createdAt: new Date(`${String(r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt).replace(" ", "T").replace(/Z?$/, "Z")}`).toISOString(),
    })),
  }
}
