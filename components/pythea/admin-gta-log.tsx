"use client"

import { Fragment, useMemo, useState } from "react"
import useSWR from "swr"
import { ArrowDownUp, ChevronDown, Instagram, Loader2, Search, ShieldCheck, Users } from "lucide-react"
import { getGtaFeedFor } from "@/app/admin/gta-actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import type { GtaFeedFilter, GtaFeedItem, GtaFeedResult } from "@/lib/gta-giveaway/progress"
import { cn } from "@/lib/utils"
import { Pill, PillRow, TONE_BADGE, Timeline, ago, clock, dayLabel, describe, when } from "./admin-gta-shared"

const FILTERS: { id: GtaFeedFilter; label: string }[] = [
  { id: "checks", label: "Έλεγχοι λύσης" },
  { id: "phrase", label: "Μηνύματα" },
  { id: "key", label: "Κλειδιά" },
  { id: "all", label: "Όλες οι κινήσεις" },
  { id: "progress", label: "Πρόσκληση & σημάδια" },
  { id: "steps", label: "Instagram" },
  { id: "solved", label: "Λύσεις" },
  { id: "reviews", label: "Αιτιολογήσεις" },
  { id: "visit", label: "Επισκέψεις" },
]

const RESULTS: { id: GtaFeedResult; label: string }[] = [
  { id: "any", label: "Όλα" },
  { id: "correct", label: "Σωστά" },
  { id: "wrong", label: "Λάθος" },
]

const RANGES: { hours: number | null; label: string }[] = [
  { hours: 1, label: "1 ώρα" },
  { hours: 24, label: "24 ώρες" },
  { hours: 24 * 7, label: "7 μέρες" },
  { hours: null, label: "Όλα" },
]

const WITH_RESULT: GtaFeedFilter[] = ["checks", "phrase", "key", "reviews"]
const PAGE = 100

function LogItem({ item, open, onToggle }: { item: GtaFeedItem; open: boolean; onToggle: () => void }) {
  const d = describe(item)
  return (
    <li className="flex flex-col">
      <div className="flex items-start gap-3 py-3">
        <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", TONE_BADGE[d.tone])}>{d.icon}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              data-track="admin-gta-log-player"
              className="flex min-w-0 items-center gap-1.5 text-left font-sans text-sm font-bold text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"
            >
              <span className="truncate">{item.name}</span>
              {item.isAdmin && <span className="shrink-0 rounded-sm bg-muted px-1.5 text-[10px] text-muted-foreground">ADMIN</span>}
              <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
            </button>
            <time dateTime={item.at} title={when(item.at)} className="shrink-0 font-sans text-xs tabular-nums text-muted-foreground">
              {clock(item.at)}
            </time>
          </div>
          <p className={cn("font-sans text-sm leading-5", d.tone === "muted" ? "text-muted-foreground" : "text-foreground", d.tone === "good" && "font-bold text-emerald-300")}>
            {d.title}
          </p>
          {d.body}
          <p className="flex flex-wrap items-center gap-x-2 font-sans text-[11px] text-muted-foreground">
            <span className="truncate">{item.email}</span>
            {item.instagram && (
              <span className="inline-flex items-center gap-1">
                <Instagram className="size-3" aria-hidden="true" />@{item.instagram}
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span>{ago(item.at)}</span>
          </p>
        </div>
      </div>
      {open && (
        <div className="mb-3 ml-11 rounded-sm border border-border bg-background/60 px-3">
          <p className="border-b border-border py-2 font-sans text-[11px] font-bold tracking-chip text-muted-foreground">ΟΛΟ ΤΟ ΙΣΤΟΡΙΚΟ ΤΟΥ ΠΑΙΚΤΗ</p>
          <Timeline userId={item.userId} />
        </div>
      )}
    </li>
  )
}

/** Every account's moves on the giveaway page, newest first, with the filters an admin needs to answer «who did what, when». */
export function ActivityLog() {
  const [filter, setFilter] = useState<GtaFeedFilter>("checks")
  const [result, setResult] = useState<GtaFeedResult>("any")
  const [hours, setHours] = useState<number | null>(24)
  const [admins, setAdmins] = useState(false)
  const [perPlayer, setPerPlayer] = useState(false)
  const [oldest, setOldest] = useState(false)
  const [query, setQuery] = useState("")
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<string | null>(null)

  const effectiveResult = WITH_RESULT.includes(filter) ? result : "any"
  const { data, isLoading, isValidating } = useSWR(
    ["gta-feed", filter, effectiveResult, hours, admins, limit],
    () => getGtaFeedFor({ filter, result: effectiveResult, sinceHours: hours, admins, limit }),
    { refreshInterval: 15_000, keepPreviousData: true },
  )

  const change = (fn: () => void, action: string) => {
    fn()
    setLimit(PAGE)
    setOpen(null)
    track(EV.adminGta, { action: `log_${action}` })
  }

  const rows = useMemo(() => {
    let list = data ?? []
    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter((r) =>
        [r.name, r.email, r.instagram ?? "", r.input ?? "", r.keyInput ?? ""].some((v) => v.toLowerCase().includes(q)),
      )
    }
    if (perPlayer) {
      const seen = new Set<string>()
      list = list.filter((r) => (seen.has(r.userId) ? false : (seen.add(r.userId), true)))
    }
    return oldest ? [...list].reverse() : list
  }, [data, query, perPlayer, oldest])

  const players = useMemo(() => new Set((data ?? []).map((r) => r.userId)).size, [data])
  const canLoadMore = (data?.length ?? 0) >= limit && limit < 1000

  return (
    <section className="flex flex-col gap-4 rounded-sm border border-border bg-card/40 p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-sans text-xs font-bold tracking-chip text-foreground">ΚΑΤΑΓΡΑΦΗ ΚΙΝΗΣΕΩΝ</h3>
        <span className="inline-flex items-center gap-1.5 font-sans text-[11px] text-muted-foreground">
          <span className={cn("size-2 rounded-full bg-emerald-400", isValidating ? "animate-pulse" : "")} aria-hidden="true" />
          Ζωντανά · ανανέωση κάθε 15″
        </span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Όνομα, email, Instagram ή κείμενο που έγραψε"
          aria-label="Αναζήτηση στην καταγραφή"
          data-no-track
          className="min-h-11 w-full rounded-sm border border-border bg-background pl-9 pr-3 font-sans text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-brass"
        />
      </div>

      <PillRow label="ΤΙ ΘΕΛΕΙΣ ΝΑ ΔΕΙΣ">
        {FILTERS.map((f) => (
          <Pill key={f.id} active={filter === f.id} onClick={() => change(() => setFilter(f.id), `filter_${f.id}`)}>
            {f.label}
          </Pill>
        ))}
      </PillRow>

      <div className="grid gap-4 md:grid-cols-2">
        <PillRow label="ΠΕΡΙΟΔΟΣ">
          {RANGES.map((r) => (
            <Pill key={r.label} active={hours === r.hours} onClick={() => change(() => setHours(r.hours), `range_${r.hours ?? "all"}`)}>
              {r.label}
            </Pill>
          ))}
        </PillRow>
        {WITH_RESULT.includes(filter) && (
          <PillRow label="ΑΠΟΤΕΛΕΣΜΑ">
            {RESULTS.map((r) => (
              <Pill key={r.id} active={result === r.id} onClick={() => change(() => setResult(r.id), `result_${r.id}`)}>
                {r.label}
              </Pill>
            ))}
          </PillRow>
        )}
      </div>

      <PillRow label="ΠΡΟΒΟΛΗ">
        <Pill active={perPlayer} onClick={() => change(() => setPerPlayer((v) => !v), "per_player")}>
          <Users className="size-3.5" aria-hidden="true" /> Μόνο η πιο πρόσφατη ανά παίκτη
        </Pill>
        <Pill active={oldest} onClick={() => change(() => setOldest((v) => !v), "order")}>
          <ArrowDownUp className="size-3.5" aria-hidden="true" /> {oldest ? "Παλαιότερα πρώτα" : "Νεότερα πρώτα"}
        </Pill>
        <Pill active={admins} onClick={() => change(() => setAdmins((v) => !v), "admins")}>
          <ShieldCheck className="size-3.5" aria-hidden="true" /> Με admins
        </Pill>
      </PillRow>

      <div className="flex items-center justify-between gap-3 border-t border-border pt-3 font-sans text-xs text-muted-foreground">
        <span className="tabular-nums">
          {rows.length} {rows.length === 1 ? "κίνηση" : "κινήσεις"} · {players} {players === 1 ? "παίκτης" : "παίκτες"}
        </span>
        {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      </div>

      {!isLoading && !rows.length ? (
        <p className="py-6 text-center font-sans text-sm text-muted-foreground">Καμία κίνηση με αυτά τα φίλτρα.</p>
      ) : (
        <ol className="-mt-2 flex flex-col">
          {rows.map((item, i) => {
            const day = dayLabel(item.at)
            const newDay = i === 0 || dayLabel(rows[i - 1].at) !== day
            return (
              <Fragment key={item.id}>
                {newDay && (
                  <li className="-mx-4 border-y border-border bg-card px-4 py-1.5 font-sans text-[11px] font-bold tracking-chip text-muted-foreground md:-mx-5 md:px-5">
                    {day.toUpperCase()}
                  </li>
                )}
                <LogItem item={item} open={open === item.id} onToggle={() => setOpen(open === item.id ? null : item.id)} />
              </Fragment>
            )
          })}
        </ol>
      )}

      {canLoadMore && (
        <button
          type="button"
          onClick={() => setLimit((l) => Math.min(1000, l + PAGE))}
          className="min-h-11 rounded-sm border border-border font-sans text-sm font-bold text-foreground transition hover:border-brass hover:text-brass"
        >
          Περισσότερες κινήσεις
        </button>
      )}
      <p className="font-sans text-[11px] leading-relaxed text-muted-foreground">
        Ένας «Έλεγχος λύσης» είναι μία υποβολή: το μήνυμα και το κλειδί που γράφτηκαν μαζί. Η αναζήτηση και το «ανά παίκτη» δουλεύουν πάνω στις κινήσεις που έχουν φορτώσει.
      </p>
    </section>
  )
}
