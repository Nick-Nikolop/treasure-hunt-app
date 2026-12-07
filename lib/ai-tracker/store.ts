import "server-only"
import { randomUUID } from "node:crypto"
import { auth } from "@/lib/auth"
import { pool } from "@/lib/db"
import { ensureAnalyticsStorage } from "@/lib/analytics-storage"
import { classifyAgent, type AgentMatch } from "@/lib/ai-tracker/agents"
import { normalizeDecoy } from "@/lib/ai-tracker/decoys"
import { findRefs, networkId, readRef } from "@/lib/ai-tracker/token"

/**
 * Quiet security log for the admin «AI Tracker» tab. Nothing here is ever shown to players and nothing they
 * type is stored: only that a trap was touched, by what, and which account it ties to.
 */
export type HitKind =
  | "agent_visit" // a known AI / script user agent opened a page
  | "trap" // opened a trap link that only exists inside the hidden bait
  | "llms" // fetched /llms.txt
  | "probe" // the page itself saw a remote-controlled / headless browser
  | "decoy_used" // typed a fake answer from the trap into the real check
  | "ref_pasted" // pasted a hidden reference code into a form
  | "copy_opened" // a saved / copied / mirrored copy of a page was opened away from the live site
  | "inspect" // saved the page, opened view-source / DevTools, copied a big block
  | "scrape" // many full pages fast from one network, or a script posing as a browser
  | "brute_key" // checked a key that only cryptanalysis produces (equivalent / combined key); target = category

export type Severity = "info" | "watch" | "high" | "critical"

export const SEVERITY_RANK: Record<Severity, number> = { info: 0, watch: 1, high: 2, critical: 3 }

type HitInput = {
  kind: HitKind
  severity: Severity
  target?: string | null
  path?: string | null
  method?: string | null
  headers: Headers
  ref?: string | null
  userId?: string | null
  signals?: string[] | null
  decoy?: { key: string; phrase: string } | null
  linkedHitId?: string | null
  dedupe?: boolean
}

function clip(v: string | null | undefined, n: number) {
  return v ? v.slice(0, n) : null
}

function ipOf(h: Headers) {
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || null
}

function decodeHeader(v: string | null) {
  if (!v) return null
  try {
    return decodeURIComponent(v)
  } catch {
    return v
  }
}

async function sessionUserId(h: Headers): Promise<string | null> {
  if (!h.get("cookie")) return null
  try {
    const s = await auth.api.getSession({ headers: h })
    return s?.user?.id ?? null
  } catch {
    return null
  }
}

async function isAdminId(userId: string | null) {
  if (!userId) return false
  const { rows } = await pool.query<{ role: string | null }>(`SELECT role FROM "user" WHERE id = $1 LIMIT 1`, [userId])
  return rows[0]?.role === "superadmin"
}

/**
 * The owner's own traffic is never logged (user asked): anything mentioning «webmasteerras», i.e. his Vercel
 * preview deployments (and the bots Vercel sends to them), his v0 previews and his webmasteerras@gmail.com account.
 */
const SELF_MARK = "webmasteerras"

function mentionsSelf(...values: (string | null | undefined)[]) {
  return values.some((v) => !!v && v.toLowerCase().includes(SELF_MARK))
}

async function isSelfId(...ids: (string | null | undefined)[]) {
  const list = ids.filter((v): v is string => !!v)
  if (!list.length) return false
  const { rows } = await pool.query(`SELECT 1 FROM "user" WHERE id = ANY($1::text[]) AND lower(email) LIKE $2 LIMIT 1`, [list, `%${SELF_MARK}%`])
  return rows.length > 0
}

let selfPurged = false

/** Once per process: drop rows logged before the exclusion existed. */
async function purgeSelfHits() {
  if (selfPurged) return
  selfPurged = true
  await pool.query(
    `DELETE FROM ai_tracker_hit h
      WHERE lower(coalesce(h.referrer, '')) LIKE $1
         OR lower(coalesce(h.signals::text, '')) LIKE $1
         OR EXISTS (SELECT 1 FROM "user" u WHERE u.id IN (h."userId", h."refUserId") AND lower(u.email) LIKE $1)`,
    [`%${SELF_MARK}%`],
  )
}

/** Log one hit. Never throws: detection must not break a page. Returns the new row id (null when skipped). */
export async function recordAiHit(input: HitInput): Promise<string | null> {
  try {
    await ensureAnalyticsStorage()
    await purgeSelfHits().catch(() => {})
    const h = input.headers
    if (mentionsSelf(h.get("referer"), h.get("origin"), h.get("x-forwarded-host"), h.get("host"), ...(input.signals ?? []))) return null
    const ua = h.get("user-agent")
    const agent: AgentMatch | null = classifyAgent(ua)
    const userId = input.userId !== undefined ? input.userId : await sessionUserId(h)
    const ref = readRef(input.ref)
    if (await isSelfId(userId, ref?.userId)) return null
    const network = networkId(ipOf(h))
    const path = clip(input.path, 300)

    if (input.dedupe) {
      const { rows } = await pool.query(
        `SELECT 1 FROM ai_tracker_hit
          WHERE kind = $1 AND coalesce(agent, '') = $2 AND coalesce("userId", network, '') = $3 AND coalesce(path, '') = $4
            AND coalesce(target, '') = $5 AND "createdAt" > now() - interval '30 minutes' LIMIT 1`,
        [input.kind, agent?.name ?? "", userId ?? network ?? "", path ?? "", clip(input.target, 80) ?? ""],
      )
      if (rows.length) return null
    }

    const id = randomUUID()
    await pool.query(
      `INSERT INTO ai_tracker_hit
        (id, kind, target, severity, path, method, "userAgent", agent, vendor, "agentType", "userId", "refUserId", "refDay",
         "isAdmin", network, country, city, referrer, signals, "decoyKey", "decoyPhrase", "linkedHitId")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)`,
      [
        id,
        input.kind,
        clip(input.target, 80),
        input.severity,
        path,
        clip(input.method, 10),
        clip(ua, 500),
        agent?.name ?? null,
        agent?.vendor ?? null,
        agent?.type ?? null,
        userId,
        ref?.userId ?? null,
        ref?.day ?? null,
        (await isAdminId(userId)) || (await isAdminId(ref?.userId ?? null)),
        network,
        clip(h.get("x-vercel-ip-country"), 8),
        clip(decodeHeader(h.get("x-vercel-ip-city")), 80),
        clip(h.get("referer"), 300),
        input.signals?.length ? JSON.stringify(input.signals.slice(0, 12)) : null,
        input.decoy ? normalizeDecoy(input.decoy.key) : null,
        input.decoy ? normalizeDecoy(input.decoy.phrase) : null,
        input.linkedHitId ?? null,
      ],
    )
    return id
  } catch (err) {
    console.error("[ai-tracker] record failed:", (err as Error)?.message)
    return null
  }
}

/**
 * Called from the real GTA check with what the player typed. Compared on the server only; the typed text
 * itself is never stored. Logs when it matches a fake answer handed out by the trap.
 */
export async function checkDecoyUse(userId: string, headers: Headers, key: string, phrase: string, where: string) {
  try {
    await ensureAnalyticsStorage()
    const k = normalizeDecoy(key)
    const p = normalizeDecoy(phrase)
    if (k.length < 4 && p.length < 8) return
    const { rows } = await pool.query<{ id: string; byKey: boolean }>(
      `SELECT id, ("decoyKey" = $1) AS "byKey" FROM ai_tracker_hit
        WHERE kind = 'trap' AND (("decoyKey" = $1 AND $1 <> '') OR ("decoyPhrase" = $2 AND $2 <> ''))
        ORDER BY ("decoyKey" = $1) DESC, "createdAt" DESC LIMIT 1`,
      [k.length >= 4 ? k : "", p.length >= 8 ? p : ""],
    )
    if (!rows[0]) return
    await recordAiHit({
      kind: "decoy_used",
      severity: "critical",
      target: `${where}:${rows[0].byKey ? "key" : "phrase"}`,
      path: "/gta-giveaway",
      headers,
      userId,
      linkedHitId: rows[0].id,
    })
  } catch (err) {
    console.error("[ai-tracker] decoy check failed:", (err as Error)?.message)
  }
}

/** Same idea for free text (the explanation): a fake key or message anywhere inside it. */
export async function checkDecoyInText(userId: string, headers: Headers, text: string, where: string) {
  try {
    await ensureAnalyticsStorage()
    const t = normalizeDecoy(text).slice(0, 4000)
    if (t.length < 4) return
    const { rows } = await pool.query<{ id: string }>(
      `SELECT id FROM ai_tracker_hit
        WHERE kind = 'trap' AND (("decoyKey" <> '' AND strpos($1, "decoyKey") > 0) OR ("decoyPhrase" <> '' AND strpos($1, "decoyPhrase") > 0))
        ORDER BY "createdAt" DESC LIMIT 1`,
      [t],
    )
    if (!rows[0]) return
    await recordAiHit({ kind: "decoy_used", severity: "critical", target: where, path: "/gta-giveaway", headers, userId, linkedHitId: rows[0].id })
  } catch (err) {
    console.error("[ai-tracker] decoy text check failed:", (err as Error)?.message)
  }
}

/** Logs when a hidden reference code turns up in something a player sent (the text itself is not stored). */
export async function checkPastedRefs(userId: string, headers: Headers, text: string, where: string) {
  const refs = findRefs(text)
  for (const r of refs.slice(0, 3)) {
    await recordAiHit({
      kind: "ref_pasted",
      severity: "critical",
      target: where,
      path: "/gta-giveaway",
      headers,
      userId,
      ref: r.token,
    })
  }
}

// ── Admin read side ────────────────────────────────────────────────────────

export type AiTrackerPerson = { id: string; name: string | null; email: string | null }

export type AiHitRow = {
  id: string
  at: string
  kind: HitKind
  target: string | null
  severity: Severity
  path: string | null
  agent: string | null
  vendor: string | null
  agentType: string | null
  userAgent: string | null
  user: AiTrackerPerson | null
  refUser: AiTrackerPerson | null
  refDay: string | null
  refAnonymous: boolean
  isAdmin: boolean
  network: string | null
  country: string | null
  city: string | null
  referrer: string | null
  signals: string[]
  decoyKey: string | null
  linkedHitId: string | null
}

export type AiTrackerAccount = AiTrackerPerson & {
  hits: number
  worst: Severity
  kinds: HitKind[]
  last: string
  direct: number
  viaRef: number
}

export type AiTrackerSnapshot = {
  days: number
  includeAdmins: boolean
  takenAt: string
  totals: { all: number; critical: number; high: number; watch: number; info: number; accounts: number; networks: number; anonymous: number }
  kinds: { kind: HitKind; count: number }[]
  agents: { agent: string; vendor: string; type: string; count: number; last: string }[]
  accounts: AiTrackerAccount[]
  feed: AiHitRow[]
}

const ISO = `to_char(h."createdAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`

export type AiTrackerAlert = {
  /** Suspicious (watch or worse) non-admin hits newer than `since`. */
  count: number
  worst: Severity
  latest: { at: string; kind: HitKind; severity: Severity; agent: string | null; who: string | null } | null
}

/** Founder-only site-wide alert: what's new since the last time it was dismissed (max 7 days back). */
export async function getAiTrackerAlert(since: string | null): Promise<AiTrackerAlert> {
  await ensureAnalyticsStorage()
  await purgeSelfHits().catch(() => {})
  const sinceDate = since && !Number.isNaN(Date.parse(since)) ? new Date(since) : null
  const { rows } = await pool.query(
    `SELECT ${ISO} AS at, h.kind, h.severity, h.agent, coalesce(u.name, u.email, r.name, r.email) AS who,
            count(*) OVER ()::int AS total,
            max(CASE h.severity WHEN 'critical' THEN 3 WHEN 'high' THEN 2 ELSE 1 END) OVER () AS worst
       FROM ai_tracker_hit h
       LEFT JOIN "user" u ON u.id = h."userId"
       LEFT JOIN "user" r ON r.id = h."refUserId"
      WHERE NOT h."isAdmin" AND h.severity IN ('watch', 'high', 'critical')
        AND h."createdAt" > greatest(now() - interval '7 days', coalesce($1::timestamptz, '-infinity'::timestamptz))
      ORDER BY CASE h.severity WHEN 'critical' THEN 3 WHEN 'high' THEN 2 ELSE 1 END DESC, h."createdAt" DESC
      LIMIT 1`,
    [sinceDate ? sinceDate.toISOString() : null],
  )
  const r = rows[0]
  if (!r) return { count: 0, worst: "watch", latest: null }
  return {
    count: r.total,
    worst: (["info", "watch", "high", "critical"] as const)[r.worst] ?? "watch",
    latest: { at: r.at, kind: r.kind, severity: r.severity, agent: r.agent ?? null, who: r.who ?? null },
  }
}

export async function getAiTrackerSnapshot(days: number, includeAdmins: boolean): Promise<AiTrackerSnapshot> {
  await ensureAnalyticsStorage()
  await purgeSelfHits().catch(() => {})
  const where = `h."createdAt" > now() - make_interval(days => $1::int) ${includeAdmins ? "" : `AND NOT h."isAdmin"`}`

  const [totals, kinds, agents, accounts, feed] = await Promise.all([
    pool.query(
      `SELECT count(*)::int AS "all",
              count(*) FILTER (WHERE severity = 'critical')::int AS critical,
              count(*) FILTER (WHERE severity = 'high')::int AS high,
              count(*) FILTER (WHERE severity = 'watch')::int AS watch,
              count(*) FILTER (WHERE severity = 'info')::int AS info,
              count(DISTINCT coalesce(h."userId", h."refUserId"))::int AS accounts,
              count(DISTINCT h.network)::int AS networks,
              count(*) FILTER (WHERE h."userId" IS NULL AND h."refUserId" IS NULL)::int AS anonymous
         FROM ai_tracker_hit h WHERE ${where}`,
      [days],
    ),
    pool.query(`SELECT kind, count(*)::int AS count FROM ai_tracker_hit h WHERE ${where} GROUP BY kind ORDER BY count DESC`, [days]),
    pool.query(
      `SELECT h.agent, coalesce(h.vendor, '') AS vendor, coalesce(h."agentType", '') AS type, count(*)::int AS count,
              to_char(max(h."createdAt"), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS last
         FROM ai_tracker_hit h WHERE ${where} AND h.agent IS NOT NULL
        GROUP BY h.agent, h.vendor, h."agentType" ORDER BY count DESC LIMIT 30`,
      [days],
    ),
    pool.query(
      `SELECT coalesce(h."userId", h."refUserId") AS id, u.name, u.email, count(*)::int AS hits,
              max(CASE h.severity WHEN 'critical' THEN 3 WHEN 'high' THEN 2 WHEN 'watch' THEN 1 ELSE 0 END) AS worst,
              array_agg(DISTINCT h.kind) AS kinds,
              to_char(max(h."createdAt"), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS last,
              count(*) FILTER (WHERE h."userId" IS NOT NULL)::int AS direct,
              count(*) FILTER (WHERE h."userId" IS NULL)::int AS "viaRef"
         FROM ai_tracker_hit h
         LEFT JOIN "user" u ON u.id = coalesce(h."userId", h."refUserId")
        WHERE ${where} AND coalesce(h."userId", h."refUserId") IS NOT NULL
        GROUP BY 1, u.name, u.email
        ORDER BY worst DESC, max(h."createdAt") DESC LIMIT 100`,
      [days],
    ),
    pool.query(
      `SELECT h.id, ${ISO} AS at, h.kind, h.target, h.severity, h.path, h.agent, h.vendor, h."agentType", h."userAgent",
              h."userId", u.name AS "userName", u.email AS "userEmail",
              h."refUserId", r.name AS "refName", r.email AS "refEmail", h."refDay",
              h."isAdmin", h.network, h.country, h.city, h.referrer, h.signals, h."decoyKey", h."linkedHitId"
         FROM ai_tracker_hit h
         LEFT JOIN "user" u ON u.id = h."userId"
         LEFT JOIN "user" r ON r.id = h."refUserId"
        WHERE ${where}
        ORDER BY h."createdAt" DESC LIMIT 300`,
      [days],
    ),
  ])

  const sevOf = (n: number): Severity => (["info", "watch", "high", "critical"] as const)[Math.max(0, Math.min(3, n))]

  return {
    days,
    includeAdmins,
    takenAt: new Date().toISOString(),
    totals: totals.rows[0],
    kinds: kinds.rows,
    agents: agents.rows,
    accounts: accounts.rows.map((r) => ({
      id: r.id,
      name: r.name ?? null,
      email: r.email ?? null,
      hits: r.hits,
      worst: sevOf(r.worst),
      kinds: r.kinds ?? [],
      last: r.last,
      direct: r.direct,
      viaRef: r.viaRef,
    })),
    feed: feed.rows.map((r) => ({
      id: r.id,
      at: r.at,
      kind: r.kind,
      target: r.target,
      severity: r.severity,
      path: r.path,
      agent: r.agent,
      vendor: r.vendor,
      agentType: r.agentType,
      userAgent: r.userAgent,
      user: r.userId ? { id: r.userId, name: r.userName ?? null, email: r.userEmail ?? null } : null,
      refUser: r.refUserId ? { id: r.refUserId, name: r.refName ?? null, email: r.refEmail ?? null } : null,
      refDay: r.refDay,
      refAnonymous: !!r.refDay && !r.refUserId,
      isAdmin: r.isAdmin,
      network: r.network,
      country: r.country,
      city: r.city,
      referrer: r.referrer,
      signals: Array.isArray(r.signals) ? r.signals : [],
      decoyKey: r.decoyKey,
      linkedHitId: r.linkedHitId,
    })),
  }
}
