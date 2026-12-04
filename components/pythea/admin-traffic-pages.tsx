"use client"

import { useMemo, useState, type CSSProperties, type ReactNode } from "react"
import useSWR from "swr"
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  Info,
  Search,
  X,
} from "lucide-react"
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { adminGetTrafficPage, adminGetTrafficPages } from "@/app/admin/actions"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import type { PageDetail, PageRow, PagesReport } from "@/lib/traffic-pages"
import {
  DEVICE_NAMES,
  PAGE_GROUPS,
  groupLabel,
  isOpenablePath,
  pageGroup,
  pageName,
  type PageGroup,
} from "@/lib/traffic-names"

// The sheet is portaled to <body>, outside the tab's palette wrapper, so it carries its own copy.
const PALETTE = {
  "--tr-gold": "#F7B538",
  "--tr-coral": "#FF6B5B",
  "--tr-teal": "#2DD4BF",
  "--tr-sky": "#5AA9FF",
} as CSSProperties

const DEVICES = ["all", "mobile", "desktop", "tablet"] as const
const PAGE_SIZE = 25

const nf = new Intl.NumberFormat("el-GR")
const fmt = (v: number) => nf.format(v)
const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`)
const ratio = (a: number, b: number) => (b > 0 ? Math.min(1, a / b) : null)
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

function fmtDuration(ms: number) {
  if (!ms) return "—"
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}″`
  return `${Math.floor(s / 60)}′ ${String(s % 60).padStart(2, "0")}″`
}

function periodText(days: number) {
  return days === 1 ? "σήμερα" : `τις τελευταίες ${days} ημέρες`
}

const dayLabel = (key: string) =>
  key.includes("T")
    ? `${key.slice(11, 13)}:00`
    : new Date(`${key}T12:00:00`).toLocaleDateString("el-GR", { weekday: "short", day: "numeric", month: "short" })

/* ── Derived numbers + plain-language flags ─────────────────────────────── */

type Derived = PageRow & {
  name: string
  group: PageGroup
  bounceRate: number | null
  exitRate: number | null
  scrollRate: number | null
  mobileShare: number | null
  trend: number | null
  flags: Flag[]
}

type Flag = { label: string; tone: "bad" | "good" | "warn" | "quiet"; why: string }

function derive(r: PageRow): Derived {
  const consentedViews = r.views - r.anonViews
  const d = {
    ...r,
    name: pageName(r.path),
    group: pageGroup(r.path),
    bounceRate: ratio(r.bounces, r.entries),
    exitRate: ratio(r.exits, consentedViews),
    scrollRate: ratio(r.scroll50, r.visitors),
    mobileShare: ratio(r.mobile, r.views),
    trend: r.prevViews > 0 ? (r.views - r.prevViews) / r.prevViews : null,
    flags: [] as Flag[],
  }
  const f = d.flags
  if (r.errors > 0) f.push({ label: `${fmt(r.errors)} σφάλματα`, tone: "bad", why: "Η σελίδα έβγαλε σφάλμα σε κάποιους επισκέπτες." })
  if (r.views === 0) f.push({ label: "Χωρίς κίνηση τώρα", tone: "quiet", why: "Είχε προβολές την προηγούμενη περίοδο, τώρα καμία." })
  else if (r.prevViews === 0) f.push({ label: "Νέα κίνηση", tone: "good", why: "Καμία προβολή την προηγούμενη περίοδο." })
  else if (d.trend !== null && r.prevViews >= 5 && d.trend <= -0.5) f.push({ label: "Πέφτει", tone: "bad", why: "Μισές ή λιγότερες προβολές από την προηγούμενη περίοδο." })
  else if (d.trend !== null && r.prevViews >= 5 && d.trend >= 0.5) f.push({ label: "Ανεβαίνει", tone: "good", why: "Τουλάχιστον 50% περισσότερες προβολές από πριν." })
  if (d.bounceRate !== null && r.entries >= 5 && d.bounceRate >= 0.7)
    f.push({ label: "Φεύγουν αμέσως", tone: "bad", why: "Από όσους μπήκαν στο site από εδώ, οι 7 στους 10 δεν είδαν άλλη σελίδα." })
  if (d.scrollRate !== null && r.visitors >= 5 && d.scrollRate < 0.3)
    f.push({ label: "Δεν κατεβαίνουν", tone: "warn", why: "Λιγότεροι από 3 στους 10 έφτασαν στη μέση της σελίδας." })
  if (r.medianMs >= 60_000) f.push({ label: "Μένουν πολύ", tone: "good", why: "Οι μισοί έμειναν πάνω από ένα λεπτό." })
  return d
}

const needsAttention = (d: Derived) => d.flags.some((f) => f.tone === "bad" || f.tone === "warn")

/* ── Columns ────────────────────────────────────────────────────────────── */

type SortKey =
  | "name"
  | "views"
  | "trend"
  | "visitors"
  | "sessions"
  | "medianMs"
  | "entries"
  | "bounceRate"
  | "exitRate"
  | "scrollRate"
  | "clicks"
  | "mobileShare"

type Column = { key: SortKey; label: string; short: string; help: string; render: (d: Derived) => ReactNode }

const COLUMNS: Column[] = [
  {
    key: "views",
    label: "Προβολές",
    short: "Προβολές",
    help: "Πόσες φορές άνοιξε η σελίδα (μαζί με όσους δεν δέχτηκαν cookies). Το βελάκι δείχνει τη διαφορά από την ίδια διάρκεια πριν.",
    render: (d) => (
      <span className="flex flex-col items-end">
        <span className="font-bold text-foreground">{fmt(d.views)}</span>
        <Trend d={d} />
      </span>
    ),
  },
  {
    key: "visitors",
    label: "Άτομα",
    short: "Άτομα",
    help: "Διαφορετικά άτομα που την είδαν: ο λογαριασμός όταν είναι συνδεδεμένοι, αλλιώς η συσκευή. Μόνο όσοι δέχτηκαν cookies.",
    render: (d) => fmt(d.visitors),
  },
  {
    key: "sessions",
    label: "Επισκέψεις",
    short: "Επισκέψεις",
    help: "Σε πόσες διαφορετικές επισκέψεις στο site εμφανίστηκε η σελίδα. Ένα άτομο μπορεί να κάνει πολλές επισκέψεις.",
    render: (d) => fmt(d.sessions),
  },
  {
    key: "medianMs",
    label: "Χρόνος",
    short: "Χρόνος",
    help: "Πόσο έμειναν στη σελίδα: οι μισοί έμειναν λιγότερο και οι μισοί περισσότερο από αυτό το νούμερο.",
    render: (d) => fmtDuration(d.medianMs),
  },
  {
    key: "entries",
    label: "Πρώτη σελίδα",
    short: "Ξεκίνησαν εδώ",
    help: "Πόσες επισκέψεις ξεκίνησαν από αυτή τη σελίδα, δηλαδή ήρθαν εδώ από link, Instagram, Google κ.λπ.",
    render: (d) => fmt(d.entries),
  },
  {
    key: "bounceRate",
    label: "Έφυγαν αμέσως",
    short: "Έφυγαν αμέσως",
    help: "Από τις επισκέψεις που ξεκίνησαν εδώ, το ποσοστό που δεν είδε καμία άλλη σελίδα (bounce). Χαμηλό = καλό.",
    render: (d) => <Rate value={d.bounceRate} badAbove={0.7} />,
  },
  {
    key: "exitRate",
    label: "Τελευταία σελίδα",
    short: "Τελευταία",
    help: "Για πόσες προβολές αυτή ήταν η τελευταία σελίδα πριν φύγουν από το site.",
    render: (d) => <Rate value={d.exitRate} badAbove={0.8} />,
  },
  {
    key: "scrollRate",
    label: "Έφτασαν στη μέση",
    short: "Ως τη μέση",
    help: "Ποσοστό των ατόμων που κατέβηκαν τουλάχιστον μέχρι τη μέση της σελίδας. Ψηλό = η σελίδα κρατάει το ενδιαφέρον.",
    render: (d) => <Rate value={d.scrollRate} goodAbove={0.5} />,
  },
  {
    key: "clicks",
    label: "Κλικ",
    short: "Κλικ",
    help: "Κλικ σε κουμπιά και links της σελίδας.",
    render: (d) => fmt(d.clicks),
  },
  {
    key: "mobileShare",
    label: "Από κινητό",
    short: "Κινητό",
    help: "Ποσοστό των προβολών που έγιναν από κινητό.",
    render: (d) => pct(d.mobileShare),
  },
]

/* ── Explorer ───────────────────────────────────────────────────────────── */

export function TrafficPagesExplorer({ days, initial }: { days: number; initial?: PagesReport }) {
  const [device, setDevice] = useState<(typeof DEVICES)[number]>("all")
  const [query, setQuery] = useState("")
  const [group, setGroup] = useState<PageGroup | "all">("all")
  const [activeOnly, setActiveOnly] = useState(true)
  const [attentionOnly, setAttentionOnly] = useState(false)
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "views", dir: "desc" })
  const [showAll, setShowAll] = useState(false)
  const [open, setOpen] = useState<Derived | null>(null)

  const { data, isLoading } = useSWR(["admin-traffic-pages", days, device], () => adminGetTrafficPages(days, device), {
    refreshInterval: 60_000,
    keepPreviousData: true,
    fallbackData: initial && initial.days === days && initial.device === device ? initial : undefined,
  })

  const all = useMemo(() => (data?.rows ?? []).map(derive), [data])

  const groupCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const d of all) if (!activeOnly || d.views > 0) m.set(d.group, (m.get(d.group) ?? 0) + 1)
    return m
  }, [all, activeOnly])

  const filtered = useMemo(() => {
    const q = fold(query.trim())
    const list = all.filter(
      (d) =>
        (!activeOnly || d.views > 0) &&
        (group === "all" || d.group === group) &&
        (!attentionOnly || needsAttention(d)) &&
        (!q || fold(d.name).includes(q) || fold(d.path).includes(q)),
    )
    const dir = sort.dir === "asc" ? 1 : -1
    return list.sort((a, b) => {
      if (sort.key === "name") return dir * a.name.localeCompare(b.name, "el")
      const av = a[sort.key] ?? -Infinity
      const bv = b[sort.key] ?? -Infinity
      return dir * ((av as number) - (bv as number)) || b.views - a.views
    })
  }, [all, query, group, activeOnly, attentionOnly, sort])

  const totals = useMemo(
    () => ({
      views: filtered.reduce((s, d) => s + d.views, 0),
      attention: all.filter((d) => (!activeOnly || d.views > 0) && needsAttention(d)).length,
    }),
    [filtered, all, activeOnly],
  )
  const maxViews = Math.max(1, ...filtered.map((d) => d.views))
  const visible = showAll ? filtered : filtered.slice(0, PAGE_SIZE)
  const filtersOn = query || group !== "all" || attentionOnly || device !== "all" || !activeOnly

  function sortBy(key: SortKey) {
    const dir = sort.key === key && sort.dir === "desc" ? "asc" : "desc"
    setSort({ key, dir })
    track(EV.adminTraffic, { action: "pages_sort", by: key, dir })
  }

  function pickDevice(d: (typeof DEVICES)[number]) {
    setDevice(d)
    track(EV.adminTraffic, { action: "pages_device", device: d })
  }

  function pickGroup(g: PageGroup | "all") {
    setGroup(g)
    track(EV.adminTraffic, { action: "pages_group", group: g })
  }

  function resetFilters() {
    setQuery("")
    setGroup("all")
    setAttentionOnly(false)
    setActiveOnly(true)
    setDevice("all")
    track(EV.adminTraffic, { action: "pages_reset" })
  }

  function openPage(d: Derived) {
    setOpen(d)
    track(EV.adminTraffic, { action: "page_open", path: d.path, days, device })
  }

  function downloadCsv() {
    const head = [
      "Σελίδα", "Διαδρομή", "Ομάδα", "Προβολές", "Προβολές πριν", "Άτομα", "Επισκέψεις", "Προβολές χωρίς cookies",
      "Χρόνος (δευτ.)", "Πρώτη σελίδα", "Έφυγαν αμέσως %", "Τελευταία σελίδα %", "Έφτασαν στη μέση %", "Έφτασαν στο τέλος",
      "Κλικ", "Σφάλματα", "Κινητό", "Υπολογιστής", "Tablet", "Τελευταία προβολή",
    ]
    const p = (v: number | null) => (v === null ? "" : String(Math.round(v * 100)))
    const lines = filtered.map((d) =>
      [
        d.name, d.path, groupLabel(d.group), d.views, d.prevViews, d.visitors, d.sessions, d.anonViews,
        Math.round(d.medianMs / 1000), d.entries, p(d.bounceRate), p(d.exitRate), p(d.scrollRate), d.scroll100,
        d.clicks, d.errors, d.mobile, d.desktop, d.tablet, d.lastAt ?? "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(";"),
    )
    const blob = new Blob(["\uFEFF" + [head.join(";"), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `selides-${days}-imeres${device === "all" ? "" : `-${device}`}.csv`
    a.click()
    URL.revokeObjectURL(url)
    track(EV.adminTraffic, { action: "pages_csv", rows: filtered.length, days, device })
  }

  return (
    <section className="min-w-0 rounded-md border border-border bg-card" aria-labelledby="traffic-pages-title">
      <div className="flex flex-col gap-4 border-b border-border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 id="traffic-pages-title" className="flex items-center gap-2 font-serif text-lg font-black text-foreground">
              <FileText className="size-4 text-[var(--tr-gold)]" aria-hidden="true" />
              Όλες οι σελίδες
            </h3>
            <p className="mt-1 max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
              Κάθε σελίδα του site με όλα της τα νούμερα για {periodText(days)}. Πάτα μια στήλη για ταξινόμηση και μια σελίδα για
              να δεις από πού ήρθαν, πού πήγαν μετά, πόσο κατέβηκαν και πού έκαναν κλικ.
            </p>
          </div>
          <button
            type="button"
            onClick={downloadCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-2 font-sans text-xs font-bold text-foreground transition-colors hover:border-[var(--tr-gold)] disabled:opacity-50"
          >
            <Download className="size-3.5 text-[var(--tr-gold)]" aria-hidden="true" />
            Λήψη για Excel
          </button>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative flex min-w-0 flex-1 items-center">
            <span className="sr-only">Αναζήτηση σελίδας</span>
            <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setShowAll(false)
              }}
              onBlur={() => query.trim() && track(EV.adminTraffic, { action: "pages_search", results: filtered.length })}
              placeholder="Ψάξε σελίδα, π.χ. «στέμμα» ή /profile"
              data-no-track
              className="h-10 w-full rounded-full border border-border bg-background pl-9 pr-9 font-sans text-sm text-foreground placeholder:text-muted-foreground focus:border-[var(--tr-gold)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Καθαρισμός αναζήτησης"
                className="absolute right-2 rounded-full p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </label>

          <div className="inline-flex shrink-0 rounded-full border border-border bg-background p-1" role="group" aria-label="Συσκευή">
            {DEVICES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => pickDevice(d)}
                aria-pressed={device === d}
                className={`rounded-full px-3 py-1.5 font-sans text-xs font-bold transition-colors ${
                  device === d ? "bg-[var(--tr-teal)] text-background" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {DEVICE_NAMES[d]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Chip active={group === "all"} onClick={() => pickGroup("all")} count={[...groupCounts.values()].reduce((s, c) => s + c, 0)}>
            Όλες
          </Chip>
          {PAGE_GROUPS.filter((g) => groupCounts.get(g.id)).map((g) => (
            <Chip key={g.id} active={group === g.id} onClick={() => pickGroup(g.id)} count={groupCounts.get(g.id) ?? 0}>
              {g.label}
            </Chip>
          ))}
          <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
          <Chip
            active={attentionOnly}
            onClick={() => {
              setAttentionOnly(!attentionOnly)
              track(EV.adminTraffic, { action: "pages_attention", on: !attentionOnly })
            }}
            count={totals.attention}
            tone="coral"
          >
            <AlertTriangle className="size-3" aria-hidden="true" />
            Θέλουν προσοχή
          </Chip>
          <label className="ml-auto flex items-center gap-2 font-sans text-xs text-muted-foreground">
            <Switch
              checked={activeOnly}
              onCheckedChange={(v) => {
                setActiveOnly(v)
                track(EV.adminTraffic, { action: "pages_active_only", on: v })
              }}
            />
            Μόνο σελίδες με κίνηση
          </label>
        </div>

        <Legend />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
        <p className="font-sans text-xs text-muted-foreground" aria-live="polite">
          {isLoading && !data ? (
            "Φορτώνει τις σελίδες…"
          ) : (
            <>
              <span className="font-bold text-foreground">{fmt(filtered.length)}</span>{" "}
              {filtered.length === 1 ? "σελίδα" : "σελίδες"} · {fmt(totals.views)} προβολές
              {device !== "all" ? ` · μόνο ${DEVICE_NAMES[device].toLowerCase()}` : ""}
            </>
          )}
        </p>
        {filtersOn && (
          <button type="button" onClick={resetFilters} className="font-sans text-xs font-semibold text-[var(--tr-gold)] hover:underline">
            Καθαρισμός φίλτρων
          </button>
        )}
      </div>

      {filtered.length === 0 && data ? (
        <p className="px-5 pb-8 pt-4 text-center font-sans text-sm text-muted-foreground">
          Καμία σελίδα με αυτά τα φίλτρα.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse font-sans text-sm">
            <thead>
              <tr className="border-y border-border bg-background/40 text-left">
                <SortHeader col={{ key: "name", short: "Σελίδα", label: "Σελίδα", help: "Όνομα και διαδρομή της σελίδας.", render: () => null }} sort={sort} onSort={sortBy} first />
                {COLUMNS.map((c) => (
                  <SortHeader key={c.key} col={c} sort={sort} onSort={sortBy} />
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((d) => (
                <tr
                  key={d.path}
                  onClick={() => openPage(d)}
                  className="group cursor-pointer border-b border-border/60 transition-colors hover:bg-background/60"
                >
                  <td className="sticky left-0 z-10 min-w-[260px] max-w-[320px] bg-card px-4 py-3 transition-colors group-hover:bg-[color-mix(in_oklab,var(--card),var(--background)_60%)]">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        openPage(d)
                      }}
                      data-track="traffic-page-row"
                      className="flex w-full flex-col items-start gap-1 text-left focus:outline-none"
                    >
                      <span className="flex w-full items-baseline gap-2">
                        <span className="truncate font-semibold text-foreground group-hover:text-[var(--tr-gold)]">{d.name}</span>
                      </span>
                      <span className="flex w-full items-center gap-2">
                        <span className="truncate font-mono text-[10px] text-muted-foreground">{d.path}</span>
                        <span className="shrink-0 rounded-full bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                          {groupLabel(d.group)}
                        </span>
                      </span>
                      <span className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-background" aria-hidden="true">
                        <span className="block h-full rounded-full bg-[var(--tr-gold)]" style={{ width: `${(d.views / maxViews) * 100}%` }} />
                      </span>
                      {d.flags.length > 0 && (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {d.flags.map((f) => (
                            <FlagChip key={f.label} flag={f} />
                          ))}
                        </span>
                      )}
                    </button>
                  </td>
                  {COLUMNS.map((c) => (
                    <td key={c.key} className="px-3 py-3 text-right tabular-nums text-foreground/90">
                      {c.render(d)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > PAGE_SIZE && (
        <div className="flex justify-center border-t border-border p-3">
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-sans text-xs font-bold text-foreground hover:bg-background"
          >
            <ChevronDown className={`size-3.5 transition-transform ${showAll ? "rotate-180" : ""}`} aria-hidden="true" />
            {showAll ? "Λιγότερες" : `Δείξε όλες (${fmt(filtered.length)})`}
          </button>
        </div>
      )}

      <PageSheet row={open} days={days} device={device} onClose={() => setOpen(null)} />
    </section>
  )
}

/* ── Table pieces ───────────────────────────────────────────────────────── */

function SortHeader({
  col,
  sort,
  onSort,
  first = false,
}: {
  col: Column
  sort: { key: SortKey; dir: "asc" | "desc" }
  onSort: (k: SortKey) => void
  first?: boolean
}) {
  const active = sort.key === col.key
  const Icon = !active ? ArrowUpDown : sort.dir === "desc" ? ArrowDown : ArrowUp
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === "desc" ? "descending" : "ascending") : "none"}
      className={`px-3 py-2.5 ${first ? "sticky left-0 z-20 bg-card px-4" : "text-right"}`}
    >
      <button
        type="button"
        onClick={() => onSort(col.key)}
        title={col.help}
        className={`inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-bold transition-colors ${
          active ? "text-[var(--tr-gold)]" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        {col.short}
        <Icon className="size-3" aria-hidden="true" />
      </button>
    </th>
  )
}

function Trend({ d }: { d: Derived }) {
  if (d.views === 0 && d.prevViews > 0) return <span className="text-[10px] font-semibold text-[var(--tr-coral)]">από {fmt(d.prevViews)}</span>
  if (d.trend === null) return d.views > 0 ? <span className="text-[10px] font-semibold text-[var(--tr-teal)]">νέα</span> : null
  const v = Math.round(d.trend * 100)
  if (v === 0) return <span className="text-[10px] text-muted-foreground">ίδια</span>
  return (
    <span className={`text-[10px] font-semibold ${v > 0 ? "text-[var(--tr-teal)]" : "text-[var(--tr-coral)]"}`} title={`Πριν: ${fmt(d.prevViews)}`}>
      {v > 0 ? "+" : ""}
      {v}%
    </span>
  )
}

function Rate({ value, badAbove, goodAbove }: { value: number | null; badAbove?: number; goodAbove?: number }) {
  if (value === null) return <span className="text-muted-foreground">—</span>
  const bad = badAbove !== undefined && value >= badAbove
  const good = goodAbove !== undefined && value >= goodAbove
  const color = bad ? "var(--tr-coral)" : good ? "var(--tr-teal)" : "var(--tr-gold)"
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="hidden h-1.5 w-10 overflow-hidden rounded-full bg-background xl:block" aria-hidden="true">
        <span className="block h-full rounded-full" style={{ width: `${value * 100}%`, background: color }} />
      </span>
      <span style={{ color: bad || good ? color : undefined }}>{pct(value)}</span>
    </span>
  )
}

const FLAG_COLORS: Record<Flag["tone"], string> = {
  bad: "var(--tr-coral)",
  good: "var(--tr-teal)",
  warn: "var(--tr-gold)",
  quiet: "var(--muted-foreground)",
}

function FlagChip({ flag }: { flag: Flag }) {
  const color = FLAG_COLORS[flag.tone]
  return (
    <span
      title={flag.why}
      className="rounded-full border px-1.5 py-0.5 text-[10px] font-bold"
      style={{ color, borderColor: `color-mix(in oklab, ${color} 45%, transparent)` }}
    >
      {flag.label}
    </span>
  )
}

function Chip({
  active,
  onClick,
  count,
  tone = "gold",
  children,
}: {
  active: boolean
  onClick: () => void
  count: number
  tone?: "gold" | "coral"
  children: ReactNode
}) {
  const color = tone === "coral" ? "var(--tr-coral)" : "var(--tr-gold)"
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-sans text-xs font-semibold transition-colors"
      style={
        active
          ? { background: color, borderColor: color, color: "var(--background)" }
          : { borderColor: "var(--border)", color: "var(--foreground)" }
      }
    >
      {children}
      <span className="tabular-nums opacity-70">{fmt(count)}</span>
    </button>
  )
}

function Legend() {
  return (
    <details className="group rounded-md border border-border bg-background/40">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 font-sans text-xs font-bold text-foreground">
        <Info className="size-3.5 text-[var(--tr-sky)]" aria-hidden="true" />
        Τι σημαίνει κάθε στήλη;
        <ChevronDown className="ml-auto size-3.5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <dl className="grid gap-x-6 gap-y-3 border-t border-border px-4 py-4 md:grid-cols-2">
        {COLUMNS.map((c) => (
          <div key={c.key}>
            <dt className="font-sans text-xs font-bold text-foreground">{c.short}</dt>
            <dd className="mt-0.5 font-sans text-xs leading-relaxed text-muted-foreground">{c.help}</dd>
          </div>
        ))}
        <div className="md:col-span-2">
          <dt className="font-sans text-xs font-bold text-foreground">Σημάδια κάτω από το όνομα</dt>
          <dd className="mt-0.5 font-sans text-xs leading-relaxed text-muted-foreground">
            Μπαίνουν αυτόματα όταν κάτι ξεχωρίζει: «Φεύγουν αμέσως», «Δεν κατεβαίνουν», «Πέφτει», «Σφάλματα» (κόκκινα ή κίτρινα =
            θέλουν προσοχή) ή «Ανεβαίνει», «Μένουν πολύ», «Νέα κίνηση» (πράσινα). Πέρνα το ποντίκι από πάνω για την εξήγηση.
          </dd>
        </div>
      </dl>
    </details>
  )
}

/* ── Detail sheet ───────────────────────────────────────────────────────── */

const detailChart: ChartConfig = {
  views: { label: "Προβολές", color: "var(--tr-gold)" },
  visitors: { label: "Άτομα", color: "var(--tr-teal)" },
}

function PageSheet({ row, days, device, onClose }: { row: Derived | null; days: number; device: string; onClose: () => void }) {
  const { data, error } = useSWR(row ? ["admin-traffic-page", days, device, row.path] : null, () =>
    adminGetTrafficPage(days, device, row!.path),
  )
  const detail = data && row && data.path === row.path ? data : undefined

  return (
    <Sheet open={!!row} onOpenChange={(o) => !o && onClose()}>
      <SheetContent style={PALETTE} className="w-full gap-0 overflow-y-auto bg-card p-0 sm:max-w-2xl">
        {row && (
          <>
            <SheetHeader className="gap-2 border-b border-border p-5 pr-12">
              <p className="font-sans text-[10px] font-bold uppercase tracking-chip text-[var(--tr-gold)]">
                {groupLabel(row.group)} · {periodText(days)}
                {device !== "all" ? ` · ${DEVICE_NAMES[device]}` : ""}
              </p>
              <SheetTitle className="font-serif text-2xl font-black text-foreground">{row.name}</SheetTitle>
              <SheetDescription className="flex flex-wrap items-center gap-3 font-mono text-xs">
                {row.path}
                {isOpenablePath(row.path) && (
                  <a
                    href={row.path}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-sans font-semibold text-[var(--tr-sky)] hover:underline"
                  >
                    Άνοιγμα <ExternalLink className="size-3" aria-hidden="true" />
                  </a>
                )}
              </SheetDescription>
              {row.flags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {row.flags.map((f) => (
                    <FlagChip key={f.label} flag={f} />
                  ))}
                </div>
              )}
            </SheetHeader>

            <div className="flex flex-col gap-6 p-5">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Προβολές" value={fmt(row.views)} sub={row.prevViews ? `πριν ${fmt(row.prevViews)}` : "πριν 0"} />
                <Stat label="Άτομα" value={fmt(row.visitors)} sub={`${fmt(row.sessions)} επισκέψεις`} />
                <Stat label="Χρόνος" value={fmtDuration(row.medianMs)} sub="οι μισοί πάνω από αυτό" />
                <Stat label="Κλικ" value={fmt(row.clicks)} sub={row.errors ? `${fmt(row.errors)} σφάλματα` : "κανένα σφάλμα"} />
                <Stat label="Πρώτη σελίδα" value={fmt(row.entries)} sub="επισκέψεις ξεκίνησαν εδώ" />
                <Stat label="Έφυγαν αμέσως" value={pct(row.bounceRate)} sub="από όσους ξεκίνησαν εδώ" />
                <Stat label="Τελευταία σελίδα" value={pct(row.exitRate)} sub="των προβολών" />
                <Stat label="Έφτασαν στη μέση" value={pct(row.scrollRate)} sub={`${fmt(row.scroll100)} μέχρι το τέλος`} />
              </div>

              <Summary row={row} days={days} />

              {!detail ? (
                <p className="py-10 text-center font-sans text-sm text-muted-foreground">
                  {error ? "Δεν φόρτωσαν οι λεπτομέρειες. Κλείσε και άνοιξε ξανά τη σελίδα." : "Φορτώνει τις λεπτομέρειες…"}
                </p>
              ) : (
                <DetailBody detail={detail} row={row} />
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-md border border-border bg-background/40 p-3">
      <p className="font-sans text-[10px] font-bold uppercase tracking-chip text-muted-foreground">{label}</p>
      <p className="mt-1 font-serif text-xl font-black tabular-nums text-foreground">{value}</p>
      <p className="mt-0.5 font-sans text-[10px] leading-snug text-muted-foreground">{sub}</p>
    </div>
  )
}

function Summary({ row, days }: { row: Derived; days: number }) {
  const lines: string[] = []
  const when = days === 1 ? "Σήμερα" : `Τις τελευταίες ${days} ημέρες`
  if (row.views === 0) {
    lines.push(`${when} η σελίδα δεν είχε καμία προβολή (την προηγούμενη περίοδο είχε ${fmt(row.prevViews)}).`)
  } else {
    const who = row.visitors === 1 ? "1 άτομο" : `${fmt(row.visitors)} άτομα`
    lines.push(
      `${when} η σελίδα άνοιξε ${fmt(row.views)} φορές από ${who}${row.anonViews ? `, μαζί με ${fmt(row.anonViews)} προβολές από επισκέπτες χωρίς cookies` : ""}.`,
    )
    if (row.medianMs) lines.push(`Οι μισοί έμειναν πάνω από ${fmtDuration(row.medianMs)}.`)
    if (row.entries)
      lines.push(
        `${fmt(row.entries)} ${row.entries === 1 ? "επίσκεψη ξεκίνησε" : "επισκέψεις ξεκίνησαν"} από εδώ${
          row.bounceRate !== null ? ` και στο ${pct(row.bounceRate)} από αυτές δεν άνοιξαν καμία άλλη σελίδα` : ""
        }.`,
      )
    if (row.scrollRate !== null)
      lines.push(
        `Το ${pct(row.scrollRate)} κατέβηκε τουλάχιστον μέχρι τη μέση της σελίδας και ${
          row.scroll100 === 1 ? "1 άτομο έφτασε" : `${fmt(row.scroll100)} άτομα έφτασαν`
        } μέχρι το τέλος.`,
      )
    if (row.trend !== null) {
      const v = Math.round(row.trend * 100)
      lines.push(v === 0 ? "Οι προβολές είναι ίδιες με την προηγούμενη περίοδο." : `Οι προβολές είναι ${v > 0 ? "αυξημένες" : "μειωμένες"} κατά ${Math.abs(v)}% σε σχέση με την προηγούμενη περίοδο.`)
    }
  }
  return (
    <div className="rounded-md border border-[var(--tr-teal)]/30 bg-[var(--tr-teal)]/5 p-4">
      <p className="mb-1.5 font-sans text-[10px] font-bold uppercase tracking-chip text-[var(--tr-teal)]">Με απλά λόγια</p>
      <p className="font-sans text-sm leading-relaxed text-foreground">{lines.join(" ")}</p>
    </div>
  )
}

function flowLabel(label: string, path: string) {
  if (label === "__entry") return "Μπήκαν στο site από εδώ"
  if (label === "__exit") return "Έφυγαν από το site"
  if (label === path) return "Ξανά η ίδια (ανανέωση)"
  return pageName(label)
}

function DetailBody({ detail, row }: { detail: PageDetail; row: Derived }) {
  const hasDaily = detail.daily.some((d) => d.views > 0)
  const scrollBase = Math.max(row.visitors, ...detail.scroll.map((s) => s.people), 1)
  const maxHour = Math.max(1, ...detail.hours)
  const peakHour = detail.hours.indexOf(Math.max(...detail.hours))

  return (
    <>
      <Block title={detail.days === 1 ? "Ανά ώρα σήμερα" : "Ανά ημέρα"} hint="Κίτρινο: προβολές (αριστερά) · πράσινο: άτομα (δεξιά)">
        {!hasDaily ? (
          <Muted>Καμία προβολή σε αυτή την περίοδο.</Muted>
        ) : (
          <ChartContainer config={detailChart} className="h-[200px] w-full">
            <ComposedChart data={detail.daily} margin={{ left: 0, right: 4, top: 8 }}>
              <CartesianGrid vertical={false} strokeOpacity={0.12} />
              <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={18} tickFormatter={dayLabel} className="font-sans text-[10px]" />
              <YAxis yAxisId="v" tickLine={false} axisLine={false} width={28} allowDecimals={false} className="font-sans text-[10px]" />
              <YAxis yAxisId="p" orientation="right" tickLine={false} axisLine={false} width={24} allowDecimals={false} className="font-sans text-[10px]" />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => dayLabel(String(v))} />} />
              <Bar yAxisId="v" dataKey="views" fill="var(--tr-gold)" fillOpacity={0.85} radius={[3, 3, 0, 0]} maxBarSize={22} />
              <Line yAxisId="p" dataKey="visitors" type="monotone" stroke="var(--tr-teal)" strokeWidth={2.5} dot={false} />
            </ComposedChart>
          </ChartContainer>
        )}
      </Block>

      <Block title="Τι ώρα την ανοίγουν" hint={maxHour > 1 || detail.hours[peakHour] ? `Πιο πολύ γύρω στις ${String(peakHour).padStart(2, "0")}:00` : undefined}>
        <div className="flex h-20 items-end gap-0.5" role="img" aria-label={`Προβολές ανά ώρα, περισσότερες στις ${peakHour}:00`}>
          {detail.hours.map((c, h) => (
            <div key={h} className="flex flex-1 flex-col items-center gap-1" title={`${String(h).padStart(2, "0")}:00 · ${fmt(c)} προβολές`}>
              <div
                className="w-full rounded-sm"
                style={{
                  height: `${Math.max(4, (c / maxHour) * 64)}px`,
                  background: c ? "var(--tr-sky)" : "var(--border)",
                  opacity: c ? 0.35 + 0.65 * (c / maxHour) : 1,
                }}
              />
              {h % 6 === 0 && <span className="font-sans text-[9px] text-muted-foreground">{String(h).padStart(2, "0")}</span>}
            </div>
          ))}
        </div>
      </Block>

      <div className="grid gap-6 sm:grid-cols-2">
        <Block title="Από πού ήρθαν εδώ" hint="Η προηγούμενη σελίδα">
          <MiniBars color="var(--tr-teal)" items={detail.before.map((c) => ({ label: flowLabel(c.label, row.path), count: c.count }))} />
        </Block>
        <Block title="Πού πήγαν μετά" hint="Η επόμενη σελίδα">
          <MiniBars color="var(--tr-gold)" items={detail.after.map((c) => ({ label: flowLabel(c.label, row.path), count: c.count }))} />
        </Block>
      </div>

      <Block title="Πώς βρήκαν το site" hint="Μόνο για επισκέψεις που ξεκίνησαν σε αυτή τη σελίδα">
        <MiniBars color="var(--tr-sky)" items={detail.sources} empty="Καμία επίσκεψη δεν ξεκίνησε εδώ." />
      </Block>

      <div className="grid gap-6 sm:grid-cols-2">
        <Block title="Πόσο κατέβηκαν" hint="Ποσοστό των ατόμων">
          <ul className="flex flex-col gap-2.5">
            {detail.scroll.map((s) => {
              const share = s.people / scrollBase
              return (
                <li key={s.depth} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 font-sans text-xs text-muted-foreground">{s.depth === 100 ? "Μέχρι κάτω" : `Στο ${s.depth}%`}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-background">
                    <span className="block h-full rounded-full bg-[var(--tr-teal)]" style={{ width: `${share * 100}%` }} />
                  </span>
                  <span className="w-16 shrink-0 text-right font-sans text-xs font-bold tabular-nums text-foreground">
                    {pct(share)} <span className="font-normal text-muted-foreground">({fmt(s.people)})</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </Block>
        <Block title="Πόσο έμειναν" hint="Προβολές ανά διάρκεια">
          <MiniBars color="var(--tr-gold)" items={detail.timeBuckets} keepOrder empty="Δεν υπάρχουν ακόμα χρόνοι." />
        </Block>
      </div>

      <Block title="Πού έκαναν κλικ" hint="Κουμπιά και links της σελίδας">
        <MiniBars color="var(--tr-coral)" items={detail.clicks} empty="Κανένα κλικ σε αυτή την περίοδο." />
      </Block>

      <div className="grid gap-6 sm:grid-cols-2">
        <Block title="Συσκευές">
          <MiniBars color="var(--tr-teal)" items={detail.devices.map((d) => ({ label: DEVICE_NAMES[d.label] ?? d.label, count: d.count }))} />
        </Block>
        <Block title="Browsers">
          <MiniBars color="var(--tr-sky)" items={detail.browsers} />
        </Block>
      </div>

      {detail.errors.length > 0 && (
        <Block title="Σφάλματα" hint="Τα μηνύματα που είδε ο browser">
          <ul className="flex flex-col gap-2">
            {detail.errors.map((e) => (
              <li key={e.label} className="flex items-start justify-between gap-3 rounded-md border border-[var(--tr-coral)]/30 bg-[var(--tr-coral)]/5 p-2.5">
                <span className="break-all font-mono text-[11px] text-foreground">{e.label}</span>
                <span className="shrink-0 font-sans text-xs font-bold text-[var(--tr-coral)]">{fmt(e.count)}</span>
              </li>
            ))}
          </ul>
        </Block>
      )}
    </>
  )
}

function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h4 className="font-serif text-base font-black text-foreground">{title}</h4>
        {hint && <p className="font-sans text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="py-4 font-sans text-sm text-muted-foreground">{children}</p>
}

function MiniBars({
  items,
  color,
  empty = "Δεν υπάρχουν δεδομένα ακόμα.",
  keepOrder = false,
}: {
  items: { label: string; count: number }[]
  color: string
  empty?: string
  keepOrder?: boolean
}) {
  const list = keepOrder ? items : [...items].sort((a, b) => b.count - a.count)
  const total = list.reduce((s, i) => s + i.count, 0)
  if (total === 0) return <Muted>{empty}</Muted>
  const max = Math.max(1, ...list.map((i) => i.count))
  return (
    <ul className="flex flex-col gap-2">
      {list.map((i) => (
        <li key={i.label} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate font-sans text-xs font-semibold text-foreground" title={i.label}>
              {i.label}
            </span>
            <span className="shrink-0 font-sans text-xs tabular-nums text-muted-foreground">
              <span className="font-bold text-foreground">{fmt(i.count)}</span> · {Math.round((i.count / total) * 100)}%
            </span>
          </div>
          <span className="h-1.5 overflow-hidden rounded-full bg-background">
            <span className="block h-full rounded-full" style={{ width: `${(i.count / max) * 100}%`, background: color }} />
          </span>
        </li>
      ))}
    </ul>
  )
}
