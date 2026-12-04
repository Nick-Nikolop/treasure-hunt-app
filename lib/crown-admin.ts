import "server-only"

import { pool } from "@/lib/db"
import { ensureAnalyticsStorage } from "@/lib/analytics-storage"
import { ensureCrownTeamStorage } from "@/lib/crown-team-storage"

/** Every page that belongs to «Το χαμένο στέμμα», including the carnival prologue. */
const CROWN_PATH_SQL = `(e.path like '/themissingcrown%' or e.path like '/next-hunt%' or e.path like '/carnival%' or e.path like '/karnavali%')`
const NOT_ADMIN_SQL = `(e."userId" is null or e."userId" not in (select id from "user" where role = 'superadmin'))`
const WHO_SQL = `coalesce('u_' || e."userId", 'a_' || e."anonId")`

export type CrownCount = { label: string; count: number }

export type CrownPerson = {
  key: string
  name: string | null
  email: string | null
  lastSeen: string
  events: number
  source: string
}

export type CrownTeamAdmin = {
  id: string
  name: string
  createdAt: string
  members: { userId: string; name: string; email: string; isOwner: boolean }[]
}

export type CrownAdminData = {
  visitors: { all: number; week: number; today: number }
  pageViews: number
  accounts: { total: number; week: number }
  teams: { count: number; people: number }
  funnel: CrownCount[]
  paths: CrownCount[]
  ctas: CrownCount[]
  sources: CrownCount[]
  pages: CrownCount[]
  people: CrownPerson[]
  crews: CrownTeamAdmin[]
}

async function rows<T>(text: string): Promise<T[]> {
  return (await pool.query(text)).rows as T[]
}

export async function getCrownAdminData(): Promise<CrownAdminData> {
  await Promise.all([ensureAnalyticsStorage().catch(() => {}), ensureCrownTeamStorage().catch(() => {})])

  const crownEvents = `from analytics_event e where ${CROWN_PATH_SQL} and ${NOT_ADMIN_SQL}`

  const [visitors, views, accounts, funnel, paths, ctas, sources, pages, people, teamRows] = await Promise.all([
    rows<{ all: number; week: number; today: number }>(`
      select count(distinct ${WHO_SQL})::int as all,
        count(distinct ${WHO_SQL}) filter (where e."createdAt" > now() - interval '7 days')::int as week,
        count(distinct ${WHO_SQL}) filter (where e."createdAt" > now() - interval '1 day')::int as today
      ${crownEvents} and e.name = 'page.view'`),
    rows<{ n: number }>(`select count(*)::int as n ${crownEvents} and e.name = 'page.view'`),
    rows<{ total: number; week: number }>(`
      select count(*)::int as total, count(*) filter (where "createdAt" > now() - interval '7 days')::int as week
      from "user" where role <> 'superadmin'`),
    rows<CrownCount>(`
      select label, count from (
        select 1 as o, 'Άνοιξαν τη σελίδα του κυνηγιού' as label, count(distinct ${WHO_SQL})::int as count ${crownEvents} and e.name = 'page.view'
        union all select 2, 'Διάλεξαν τρόπο συμμετοχής', count(distinct ${WHO_SQL})::int from analytics_event e where e.name = 'crown.path' and ${NOT_ADMIN_SQL}
        union all select 3, 'Άνοιξαν την πρόσκληση του προλόγου', count(distinct ${WHO_SQL})::int from analytics_event e where e.name = 'carnival.poster_open' and ${NOT_ADMIN_SQL}
        union all select 4, 'Δοκίμασαν κλειδί', count(distinct ${WHO_SQL})::int from analytics_event e where e.name = 'carnival.key_check' and ${NOT_ADMIN_SQL}
        union all select 5, 'Βρήκαν το κλειδί', count(distinct ${WHO_SQL})::int from analytics_event e where e.name = 'carnival.key_check' and e.props->>'result' = 'correct' and ${NOT_ADMIN_SQL}
        union all select 6, 'Έλυσαν τη φράση', count(distinct ${WHO_SQL})::int from analytics_event e where e.name = 'carnival.phrase_check' and e.props->>'result' = 'correct' and ${NOT_ADMIN_SQL}
        union all select 7, 'Μπήκαν σε ομάδα', count(*)::int from crown_team_member
      ) f order by o`),
    rows<CrownCount>(`
      select coalesce(e.props->>'path', '?') as label, count(*)::int as count
      from analytics_event e where e.name = 'crown.path' and ${NOT_ADMIN_SQL} group by 1 order by 2 desc`),
    rows<CrownCount>(`
      select coalesce(e.props->>'where', '?') as label, count(*)::int as count
      from analytics_event e where e.name = 'crown.cta' and ${NOT_ADMIN_SQL} group by 1 order by 2 desc limit 8`),
    rows<CrownCount>(`
      select coalesce(nullif(v."utmSource", ''), nullif(v.campaign, ''), nullif(v."firstReferrerHost", ''), 'direct') as label,
        count(distinct v."anonId")::int as count
      from visitor v where v."anonId" in (select e."anonId" ${crownEvents} and e.name = 'page.view' and e."anonId" is not null)
      group by 1 order by 2 desc limit 10`),
    rows<CrownCount>(`
      select regexp_replace(e.path, '\\?.*$', '') as label, count(*)::int as count
      ${crownEvents} and e.name = 'page.view' group by 1 order by 2 desc limit 8`),
    rows<{ key: string; name: string | null; email: string | null; last_seen: Date; events: number; source: string | null }>(`
      with p as (
        select ${WHO_SQL} as key, max(e."userId") as uid, max(e."anonId") as aid, max(e."createdAt") as last_seen, count(*)::int as events
        ${crownEvents} group by 1 order by 4 desc limit 40
      )
      select p.key, u.name, u.email, p.last_seen, p.events,
        (select coalesce(nullif(v."utmSource", ''), nullif(v.campaign, ''), nullif(v."firstReferrerHost", ''), 'direct')
         from visitor v where v."anonId" = p.aid or (p.uid is not null and v."userId" = p.uid) order by v."firstSeenAt" limit 1) as source
      from p left join "user" u on u.id = p.uid order by p.last_seen desc`),
    rows<{ id: string; name: string; created: Date; owner: string; uid: string | null; uname: string | null; email: string | null }>(`
      select t.id, t.name, t."createdAt" as created, t."ownerId" as owner, m."userId" as uid,
        coalesce(nullif(trim(concat_ws(' ', u."firstName", u."lastName")), ''), u.name) as uname, u.email
      from crown_team t
      left join crown_team_member m on m."teamId" = t.id
      left join "user" u on u.id = m."userId"
      order by t."createdAt" desc, m."joinedAt" asc`),
  ])

  const crewMap = new Map<string, CrownTeamAdmin>()
  for (const r of teamRows) {
    const crew = crewMap.get(r.id) ?? { id: r.id, name: r.name, createdAt: new Date(r.created).toISOString(), members: [] }
    if (r.uid) crew.members.push({ userId: r.uid, name: r.uname ?? "", email: r.email ?? "", isOwner: r.uid === r.owner })
    crewMap.set(r.id, crew)
  }
  const crews = [...crewMap.values()]

  return {
    visitors: visitors[0] ?? { all: 0, week: 0, today: 0 },
    pageViews: views[0]?.n ?? 0,
    accounts: accounts[0] ?? { total: 0, week: 0 },
    teams: { count: crews.length, people: crews.reduce((n, c) => n + c.members.length, 0) },
    funnel,
    paths,
    ctas,
    sources,
    pages,
    people: people.map((p) => ({
      key: p.key,
      name: p.name,
      email: p.email,
      lastSeen: new Date(p.last_seen).toISOString(),
      events: p.events,
      source: p.source ?? "direct",
    })),
    crews,
  }
}
