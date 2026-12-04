"use client"

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react"
import Link from "next/link"
import useSWR from "swr"
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Eye,
  Footprints,
  Gamepad2,
  Globe2,
  Link2,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  UserPlus,
  Users,
  Zap,
} from "lucide-react"
import { Area, Bar, CartesianGrid, ComposedChart, Line, LineChart, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { adminGetTraffic } from "@/app/admin/actions"
import { describeEvent } from "@/components/analytics/format"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import type { TrafficSnapshot } from "@/lib/traffic"

const RANGES = [
  { days: 1, label: "Σήμερα" },
  { days: 7, label: "7 ημέρες" },
  { days: 30, label: "30 ημέρες" },
  { days: 90, label: "90 ημέρες" },
] as const

// Scoped palette for this tab only: the rest of the admin stays brass.
const PALETTE = {
  "--tr-gold": "#F7B538",
  "--tr-coral": "#FF6B5B",
  "--tr-teal": "#2DD4BF",
  "--tr-sky": "#5AA9FF",
} as CSSProperties

const PAGE_NAMES: Record<string, string> = {
  "/": "Αρχική",
  "/gta-giveaway": "GTA VI giveaway",
  "/carnival-intro": "GTA VI giveaway (παλιό link)",
  "/themissingcrown": "Το χαμένο στέμμα",
  "/themissingcrown/team": "Στέμμα · ομάδα",
  "/hunts": "Όλα τα κυνήγια",
  "/profile": "Προφίλ",
  "/sign-in": "Σύνδεση",
  "/sign-up": "Εγγραφή",
  "/login": "Σύνδεση",
  "/pythea": "Πυθέας (αρχείο)",
  "/standings": "Κατάταξη",
  "/admin": "Admin",
}

const DEVICE_NAMES: Record<string, string> = { mobile: "Κινητό", desktop: "Υπολογιστής", tablet: "Tablet", unknown: "Άγνωστο" }
const DEVICE_COLORS = ["var(--tr-teal)", "var(--tr-gold)", "var(--tr-coral)", "var(--tr-sky)"]
const WEEKDAYS = ["Δευ", "Τρι", "Τετ", "Πεμ", "Παρ", "Σαβ", "Κυρ"]

const nf = new Intl.NumberFormat("el-GR")
const fmt = (v: number) => nf.format(v)
const dayLabel = (key: string) =>
  key.includes("T")
    ? `${key.slice(11, 13)}:00`
    : new Date(`${key}T12:00:00`).toLocaleDateString("el-GR", { weekday: "short", day: "numeric", month: "short" })

function fmtDuration(ms: number) {
  if (!ms) return "—"
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}″`
  return `${Math.floor(s / 60)}′ ${String(s % 60).padStart(2, "0")}″`
}

function ago(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 60) return `πριν ${s}″`
  const m = Math.floor(s / 60)
  if (m < 60) return `πριν ${m}′`
  const h = Math.floor(m / 60)
  if (h < 24) return `πριν ${h} ώρ.`
  return `πριν ${Math.floor(h / 24)} ημ.`
}

const pageName = (path: string) => PAGE_NAMES[path] ?? path

const chartConfig: ChartConfig = {
  visitors: { label: "Επισκέπτες", color: "var(--tr-teal)" },
  pageViews: { label: "Προβολές", color: "var(--tr-gold)" },
  signups: { label: "Εγγραφές", color: "var(--tr-coral)" },
}

/** The «Επισκεψιμότητα» admin tab: one vivid, readable picture of the whole site's traffic. */
export function AdminTrafficPanel() {
  const [days, setDays] = useState(7)
  const [now, setNow] = useState(() => Date.now())
  const { data, isValidating, mutate } = useSWR(["admin-traffic", days], () => adminGetTraffic(days), {
    refreshInterval: 60_000,
    keepPreviousData: true,
    revalidateOnFocus: true,
  })

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 10_000)
    return () => clearInterval(t)
  }, [])

  function pickRange(d: number) {
    setDays(d)
    track(EV.adminTraffic, { action: "range", days: d })
  }

  return (
    <div style={PALETTE} className="flex flex-col gap-5">
      <Header
        data={data}
        days={days}
        now={now}
        loading={isValidating}
        onRange={pickRange}
        onRefresh={() => {
          track(EV.adminTraffic, { action: "refresh", days })
          mutate()
        }}
      />
      {!data ? <Skeleton /> : <Body data={data} now={now} />}
    </div>
  )
}

/* ── Header: live pulse + range ─────────────────────────────────────────── */

function Header({
  data,
  days,
  now,
  loading,
  onRange,
  onRefresh,
}: {
  data: TrafficSnapshot | undefined
  days: number
  now: number
  loading: boolean
  onRange: (d: number) => void
  onRefresh: () => void
}) {
  const live = data?.live
  return (
    <section className="relative overflow-hidden rounded-md border border-[var(--tr-teal)]/30 bg-card p-5 md:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--tr-teal),var(--tr-gold),var(--tr-coral))]"
      />
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <div className="relative flex size-16 shrink-0 items-center justify-center rounded-full bg-[var(--tr-teal)]/15">
            <span className="absolute inset-0 animate-ping rounded-full bg-[var(--tr-teal)]/20" aria-hidden="true" />
            <span className="relative font-serif text-2xl font-black tabular-nums text-[var(--tr-teal)]">
              {live ? fmt(live.now) : "·"}
            </span>
          </div>
          <div>
            <p className="flex items-center gap-2 font-sans text-[11px] font-bold uppercase tracking-chip text-[var(--tr-teal)]">
              <span className="size-2 rounded-full bg-[var(--tr-teal)]" aria-hidden="true" />
              Ζωντανά τώρα
            </p>
            <p className="mt-0.5 font-serif text-xl font-black text-foreground md:text-2xl">
              {live ? `${live.now === 1 ? "1 άτομο" : `${fmt(live.now)} άτομα`} στο site` : "Φορτώνει…"}
            </p>
            <p className="mt-0.5 font-sans text-xs text-muted-foreground">
              Τελευταία {live?.windowMin ?? 5} λεπτά
              {live && live.anonViews > 0 ? ` · +${fmt(live.anonViews)} προβολές χωρίς cookies` : ""}
            </p>
            {live && live.pages.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {live.pages.map((p) => (
                  <span
                    key={p.label}
                    className="rounded-full bg-[var(--tr-teal)]/10 px-2.5 py-1 font-sans text-[11px] font-semibold text-foreground"
                  >
                    {pageName(p.label)} <span className="text-[var(--tr-teal)]">{p.count}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-start gap-2 lg:items-end">
          <div className="inline-flex rounded-full border border-border bg-background p-1" role="group" aria-label="Περίοδος">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => onRange(r.days)}
                aria-pressed={days === r.days}
                className={`rounded-full px-3.5 py-1.5 font-sans text-xs font-bold transition-colors ${
                  days === r.days
                    ? "bg-[var(--tr-gold)] text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <RefreshCw className={`size-3 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span suppressHydrationWarning>{data ? `Ενημερώθηκε ${ago(new Date(data.takenAt).toISOString(), now)} · αυτόματα κάθε λεπτό` : "Φόρτωση…"}</span>
          </button>
        </div>
      </div>
    </section>
  )
}

/* ── Body ───────────────────────────────────────────────────────────────── */

function Body({ data, now }: { data: TrafficSnapshot; now: number }) {
  const { kpi, daily } = data
  const pagesPerSession = kpi.sessions > 0 ? (kpi.pageViews - kpi.anonViews) / kpi.sessions : 0
  const rangeText = data.days === 1 ? "χθες" : `τις ${data.days} ημέρες πριν`

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          color="var(--tr-gold)"
          icon={Eye}
          label="Προβολές σελίδων"
          value={kpi.pageViews}
          prev={kpi.prevPageViews}
          spark={daily.map((d) => d.pageViews)}
          vsText={rangeText}
        />
        <Kpi
          color="var(--tr-teal)"
          icon={Users}
          label="Επισκέπτες"
          value={kpi.visitors}
          prev={kpi.prevVisitors}
          spark={daily.map((d) => d.visitors)}
          vsText={rangeText}
        />
        <Kpi
          color="var(--tr-sky)"
          icon={Footprints}
          label="Επισκέψεις"
          value={kpi.sessions}
          prev={kpi.prevSessions}
          spark={daily.map((d) => d.visitors)}
          vsText={rangeText}
        />
        <Kpi
          color="var(--tr-coral)"
          icon={UserPlus}
          label="Νέες εγγραφές"
          value={kpi.signups}
          prev={kpi.prevSignups}
          spark={daily.map((d) => d.signups)}
          vsText={rangeText}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Pill icon={Clock} color="var(--tr-teal)" label="Χρόνος ανά σελίδα" value={fmtDuration(kpi.medianTimeMs)} />
        <Pill icon={Footprints} color="var(--tr-gold)" label="Σελίδες ανά επίσκεψη" value={pagesPerSession ? pagesPerSession.toFixed(1).replace(".", ",") : "—"} />
        <Pill icon={Eye} color="var(--tr-sky)" label="Προβολές χωρίς cookies" value={fmt(kpi.anonViews)} />
        <Pill
          icon={Users}
          color="var(--tr-coral)"
          label="Νέοι / επιστρέφουν"
          value={`${fmt(data.visitorsMix.fresh)} / ${fmt(data.visitorsMix.returning)}`}
        />
      </div>

      <Panel title={data.days === 1 ? "Η κίνηση σήμερα, ανά ώρα" : "Η κίνηση ανά ημέρα"} hint="Κίτρινες στήλες: προβολές (αριστερός άξονας) · πράσινη γραμμή: επισκέπτες (δεξιός) · κόκκινες κουκκίδες: εγγραφές">
        {daily.every((d) => d.pageViews === 0 && d.visitors === 0) ? (
          <Empty>Καμία κίνηση σε αυτή την περίοδο.</Empty>
        ) : (
          <ChartContainer config={chartConfig} className="h-[280px] w-full">
            <ComposedChart data={daily} margin={{ left: 0, right: 8, top: 10 }}>
              <defs>
                <linearGradient id="trVisitors" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--tr-teal)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--tr-teal)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeOpacity={0.12} />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={20}
                tickFormatter={dayLabel}
                className="font-sans text-[10px]"
              />
              <YAxis yAxisId="v" tickLine={false} axisLine={false} width={32} className="font-sans text-[10px]" />
              <YAxis yAxisId="p" orientation="right" tickLine={false} axisLine={false} width={28} allowDecimals={false} className="font-sans text-[10px]" />
              <YAxis yAxisId="s" hide orientation="right" />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => dayLabel(String(v))} />} />
              <Bar yAxisId="v" dataKey="pageViews" fill="var(--tr-gold)" fillOpacity={0.85} radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Area yAxisId="p" dataKey="visitors" type="monotone" stroke="var(--tr-teal)" strokeWidth={2.5} fill="url(#trVisitors)" />
              <Line yAxisId="s" dataKey="signups" type="monotone" stroke="transparent" dot={{ r: 4, fill: "var(--tr-coral)", strokeWidth: 0 }} activeDot={{ r: 6 }} />
            </ComposedChart>
          </ChartContainer>
        )}
      </Panel>

      <div className="grid gap-5 lg:grid-cols-5">
        <Panel title="Πότε μπαίνει ο κόσμος" hint="Προβολές ανά ημέρα και ώρα (ώρα Ελλάδας)" className="lg:col-span-3">
          <Heatmap heat={data.heat} />
        </Panel>
        <Panel title="Από τι συσκευή" className="lg:col-span-2">
          <Devices items={data.devices} />
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Οι πιο δημοφιλείς σελίδες" hint="Προβολές · άτομα">
          {data.pages.length === 0 ? (
            <Empty>Καμία προβολή ακόμα.</Empty>
          ) : (
            <Bars
              color="var(--tr-gold)"
              items={data.pages.map((p) => ({
                label: pageName(p.path),
                sub: p.path !== pageName(p.path) ? p.path : undefined,
                count: p.views,
                extra: `${fmt(p.visitors)} άτ.`,
              }))}
            />
          )}
        </Panel>
        <Panel title="Από πού ήρθαν" hint="Επισκέψεις ανά πηγή (όσοι δέχτηκαν cookies)">
          {data.referrers.length === 0 ? (
            <Empty>Δεν υπάρχουν ακόμα πηγές.</Empty>
          ) : (
            <Bars color="var(--tr-teal)" items={data.referrers.map((r) => ({ label: r.label, count: r.count }))} icon={Globe2} />
          )}
          {data.links.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <p className="mb-3 flex items-center gap-1.5 font-sans text-[11px] font-bold uppercase tracking-chip text-muted-foreground">
                <Link2 className="size-3.5 text-[var(--tr-sky)]" aria-hidden="true" />
                Τα δικά σας links (?s=)
              </p>
              <Bars color="var(--tr-sky)" items={data.links.map((l) => ({ label: l.label, count: l.count }))} compact />
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Panel
          title="GTA VI giveaway · πορεία"
          hint={`${fmt(data.gtaExtra.views)} προβολές σελίδας · ${fmt(data.gtaExtra.checks)} έλεγχοι λύσης`}
          icon={Gamepad2}
          className="lg:col-span-3"
        >
          <Funnel steps={data.gta} />
        </Panel>
        <Panel title="Τι γίνεται αυτή τη στιγμή" icon={Zap} className="lg:col-span-2">
          <Feed items={data.recent} now={now} />
        </Panel>
      </div>

      <footer className="flex flex-col gap-3 rounded-md border border-border bg-card/40 p-4 md:flex-row md:items-center md:justify-between">
        <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
          Οι admins δεν μετράνε ποτέ. Επισκέπτες και επισκέψεις = όσοι δέχτηκαν τα cookies (ή είναι συνδεδεμένοι). Όσοι δεν τα
          δέχτηκαν μετράνε μόνο ως ανώνυμες προβολές σελίδων. Οι ημέρες και οι ώρες είναι σε ώρα Ελλάδας.
        </p>
        <div className="flex flex-wrap gap-2">
          <FooterLink href="/analytics">Πηγές αναλυτικά</FooterLink>
          <FooterLink href="/analytics/people">Άνθρωποι & διαδρομές</FooterLink>
        </div>
      </footer>
    </>
  )
}

/* ── Building blocks ────────────────────────────────────────────────────── */

type IconType = React.ComponentType<{ className?: string; style?: CSSProperties }>

function Kpi({
  color,
  icon: Icon,
  label,
  value,
  prev,
  spark,
  vsText,
}: {
  color: string
  icon: IconType
  label: string
  value: number
  prev: number
  spark: number[]
  vsText: string
}) {
  const delta = prev > 0 ? Math.round(((value - prev) / prev) * 100) : value > 0 ? null : 0
  const up = delta === null || delta > 0
  const series = spark.map((v, i) => ({ i, v }))
  return (
    <div className="relative overflow-hidden rounded-md border border-border bg-card p-4" style={{ borderTopColor: color, borderTopWidth: 3 }}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-sans text-[11px] font-bold uppercase tracking-chip text-muted-foreground">
          <Icon className="size-3.5" style={{ color }} />
          {label}
        </span>
      </div>
      <p className="mt-2 font-serif text-3xl font-black tabular-nums text-foreground md:text-4xl">{fmt(value)}</p>
      <p
        className="mt-1 flex items-center gap-1 font-sans text-[11px] font-semibold"
        style={{ color: delta === 0 ? "var(--muted-foreground)" : up ? "var(--tr-teal)" : "var(--tr-coral)" }}
        title={`Σε σχέση με ${vsText} (${fmt(prev)})`}
      >
        {delta !== 0 && (up ? <ArrowUpRight className="size-3.5" aria-hidden="true" /> : <ArrowDownRight className="size-3.5" aria-hidden="true" />)}
        {delta === null ? "νέο" : delta === 0 ? "χωρίς αλλαγή" : `${delta > 0 ? "+" : ""}${delta}%`}
        <span className="font-normal text-muted-foreground">από πριν</span>
      </p>
      {series.length > 1 && (
        <div className="mt-2 h-10 w-full" aria-hidden="true">
          <ChartContainer config={{ v: { label, color } }} className="h-10 w-full aspect-auto">
            <LineChart data={series} margin={{ top: 4, bottom: 4, left: 0, right: 0 }}>
              <Line dataKey="v" type="monotone" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ChartContainer>
        </div>
      )}
    </div>
  )
}

function Pill({ icon: Icon, color, label, value }: { icon: IconType; color: string; label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2">
      <Icon className="size-3.5" style={{ color }} />
      <span className="font-sans text-xs text-muted-foreground">{label}</span>
      <span className="font-sans text-sm font-black tabular-nums text-foreground">{value}</span>
    </span>
  )
}

function Panel({
  title,
  hint,
  icon: Icon,
  className = "",
  children,
}: {
  title: string
  hint?: string
  icon?: IconType
  className?: string
  children: ReactNode
}) {
  return (
    <section className={`min-w-0 rounded-md border border-border bg-card p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="flex items-center gap-2 font-serif text-lg font-black text-foreground">
          {Icon && <Icon className="size-4 text-[var(--tr-coral)]" />}
          {title}
        </h3>
        {hint && <p className="font-sans text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center font-sans text-sm text-muted-foreground">{children}</p>
}

function Bars({
  items,
  color,
  icon: Icon,
  compact = false,
}: {
  items: { label: string; sub?: string; count: number; extra?: string }[]
  color: string
  icon?: IconType
  compact?: boolean
}) {
  const max = Math.max(1, ...items.map((i) => i.count))
  const total = items.reduce((s, i) => s + i.count, 0)
  return (
    <ul className={`flex flex-col ${compact ? "gap-2" : "gap-3"}`}>
      {items.map((item) => (
        <li key={item.label + (item.sub ?? "")} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="flex min-w-0 items-baseline gap-2">
              {Icon && <Icon className="size-3 shrink-0 self-center text-muted-foreground" />}
              <span className={`truncate font-sans font-semibold text-foreground ${compact ? "text-xs" : "text-sm"}`} title={item.sub ?? item.label}>
                {item.label}
              </span>
              {item.sub && <span className="hidden truncate font-mono text-[10px] text-muted-foreground sm:inline">{item.sub}</span>}
            </span>
            <span className="shrink-0 font-sans text-xs tabular-nums text-muted-foreground">
              <span className="font-black text-foreground">{fmt(item.count)}</span>
              {item.extra ? ` · ${item.extra}` : ` · ${Math.round((item.count / Math.max(1, total)) * 100)}%`}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(item.count / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function Heatmap({ heat }: { heat: number[][] }) {
  const max = Math.max(1, ...heat.flat())
  const peak = useMemo(() => {
    let best = { d: 0, h: 0, v: 0 }
    heat.forEach((row, d) => row.forEach((v, h) => v > best.v && (best = { d, h, v })))
    return best
  }, [heat])
  if (peak.v === 0) return <Empty>Καμία προβολή ακόμα.</Empty>
  return (
    <div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[560px] grid-cols-[2.25rem_repeat(24,minmax(0,1fr))] gap-[3px]">
          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className="text-center font-sans text-[9px] text-muted-foreground">
              {h % 3 === 0 ? String(h).padStart(2, "0") : ""}
            </span>
          ))}
          {heat.map((row, d) => (
            <div key={d} className="contents">
              <span className="self-center font-sans text-[10px] font-semibold text-muted-foreground">{WEEKDAYS[d]}</span>
              {row.map((v, h) => (
                <span
                  key={h}
                  title={`${WEEKDAYS[d]} ${String(h).padStart(2, "0")}:00 · ${fmt(v)} προβολές`}
                  className="aspect-square rounded-[3px]"
                  style={{
                    background:
                      v === 0
                        ? "var(--muted)"
                        : `color-mix(in oklab, var(--tr-teal) ${Math.round(20 + (v / max) * 80)}%, var(--tr-gold) ${v === max ? 40 : 0}%)`,
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 font-sans text-xs text-muted-foreground">
        Πιο ζωηρή ώρα:{" "}
        <span className="font-bold text-foreground">
          {WEEKDAYS[peak.d]} {String(peak.h).padStart(2, "0")}:00–{String((peak.h + 1) % 24).padStart(2, "0")}:00
        </span>{" "}
        ({fmt(peak.v)} προβολές)
      </p>
    </div>
  )
}

function Devices({ items }: { items: { label: string; count: number }[] }) {
  const total = items.reduce((s, i) => s + i.count, 0)
  if (total === 0) return <Empty>Δεν υπάρχουν δεδομένα.</Empty>
  return (
    <div className="flex flex-col gap-4">
      <div className="flex h-4 w-full overflow-hidden rounded-full" role="img" aria-label="Κατανομή συσκευών">
        {items.map((d, i) => (
          <span key={d.label} style={{ width: `${(d.count / total) * 100}%`, background: DEVICE_COLORS[i % DEVICE_COLORS.length] }} />
        ))}
      </div>
      <ul className="flex flex-col gap-3">
        {items.map((d, i) => {
          const Icon = d.label === "mobile" ? Smartphone : d.label === "tablet" ? Tablet : Monitor
          const pct = Math.round((d.count / total) * 100)
          return (
            <li key={d.label} className="flex items-center gap-3">
              <span
                className="flex size-9 items-center justify-center rounded-full"
                style={{ background: `color-mix(in oklab, ${DEVICE_COLORS[i % DEVICE_COLORS.length]} 18%, transparent)` }}
              >
                <Icon className="size-4" style={{ color: DEVICE_COLORS[i % DEVICE_COLORS.length] }} />
              </span>
              <span className="flex-1 font-sans text-sm font-semibold text-foreground">{DEVICE_NAMES[d.label] ?? d.label}</span>
              <span className="font-serif text-xl font-black tabular-nums text-foreground">{pct}%</span>
              <span className="w-14 text-right font-sans text-xs tabular-nums text-muted-foreground">{fmt(d.count)}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Funnel({ steps }: { steps: { label: string; count: number }[] }) {
  const top = Math.max(1, steps[0]?.count ?? 0)
  if (steps.every((s) => s.count === 0)) return <Empty>Κανείς δεν έχει ανοίξει ακόμα τη σελίδα σε αυτή την περίοδο.</Empty>
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((s, i) => {
        const pct = Math.round((s.count / top) * 100)
        const prev = i > 0 ? steps[i - 1].count : 0
        const step = i > 0 && prev > 0 ? Math.round((s.count / prev) * 100) : null
        const mix = steps.length > 1 ? Math.round((i / (steps.length - 1)) * 100) : 0
        return (
          <li key={s.label} className="flex items-center gap-3">
            <div className="relative h-11 flex-1 overflow-hidden rounded-md bg-muted">
              <div
                className="absolute inset-y-0 left-0 rounded-md transition-[width] duration-700"
                style={{
                  width: `${Math.max(pct, s.count > 0 ? 3 : 0)}%`,
                  background: `color-mix(in oklab, var(--tr-coral) ${mix}%, var(--tr-gold))`,
                  opacity: 0.55,
                }}
              />
              <span className="relative flex h-full items-center px-3 font-sans text-sm font-bold text-foreground">
                {s.label}
              </span>
            </div>
            <span className="w-16 text-right font-serif text-xl font-black tabular-nums text-foreground">{fmt(s.count)}</span>
            <span className="hidden w-16 text-right font-sans text-[11px] text-muted-foreground sm:inline">
              {step === null ? (i === 0 ? "100%" : "—") : `${step}% συνέχ.`}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Feed({ items, now }: { items: TrafficSnapshot["recent"]; now: number }) {
  if (items.length === 0) return <Empty>Καμία κίνηση ακόμα.</Empty>
  return (
    <ul className="flex max-h-[340px] flex-col gap-2 overflow-y-auto pr-1">
      {items.map((e) => {
        const d = describeEvent(e)
        const dot =
          d.tone === "key" ? "var(--tr-coral)" : d.tone === "error" ? "var(--destructive)" : d.tone === "page" ? "var(--tr-gold)" : "var(--tr-teal)"
        return (
          <li key={e.id} className="flex items-start gap-2.5 rounded-sm bg-background/60 px-3 py-2">
            <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: dot }} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-sans text-xs font-semibold text-foreground" title={d.text}>
                {d.text}
              </p>
              <p className="truncate font-sans text-[11px] text-muted-foreground">
                {e.signedIn ? "Συνδεδεμένος" : "Επισκέπτης"}
                {e.device ? ` · ${DEVICE_NAMES[e.device] ?? e.device}` : ""}
                {e.path ? ` · ${pageName(e.path.split("?")[0])}` : ""}
              </p>
            </div>
            <span suppressHydrationWarning className="shrink-0 font-sans text-[10px] tabular-nums text-muted-foreground">{ago(e.createdAt, now)}</span>
          </li>
        )
      })}
    </ul>
  )
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      target="_blank"
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tr-teal)]/40 px-3 py-1.5 font-sans text-xs font-bold text-[var(--tr-teal)] transition-colors hover:bg-[var(--tr-teal)] hover:text-background"
    >
      {children}
    </Link>
  )
}

function Skeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Φόρτωση">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-md bg-card" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-md bg-card" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-md bg-card" />
        <div className="h-64 animate-pulse rounded-md bg-card" />
      </div>
    </div>
  )
}
