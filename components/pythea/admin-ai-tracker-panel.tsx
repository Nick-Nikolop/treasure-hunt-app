"use client"

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react"
import useSWR from "swr"
import {
  Bot,
  ChevronDown,
  Code2,
  Copy,
  Cpu,
  Radar,
  FileWarning,
  Fingerprint,
  Globe2,
  Hammer,
  KeyRound,
  Network,
  RefreshCw,
  ScanEye,
  ShieldAlert,
  User,
  UserX,
  X,
} from "lucide-react"
import { adminGetAiTracker, adminSetPenalty } from "@/app/admin/ai-tracker-actions"
import type { PenaltyRow } from "@/lib/carnival-intro/account"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import { cn } from "@/lib/utils"
import type { AiHitRow, AiTrackerAccount, AiTrackerSnapshot, HitKind, Severity } from "@/lib/ai-tracker/store"

const RANGES = [
  { days: 1, label: "Σήμερα" },
  { days: 7, label: "7 ημέρες" },
  { days: 30, label: "30 ημέρες" },
  { days: 90, label: "90 ημέρες" },
] as const

// Scoped palette for this tab only: severity reads like a threat board.
const PALETTE = {
  "--ai-critical": "#FF4D5E",
  "--ai-high": "#FF9F43",
  "--ai-watch": "#F7D046",
  "--ai-info": "#6FA8FF",
} as CSSProperties

const SEVERITY: Record<Severity, { label: string; color: string }> = {
  critical: { label: "Κρίσιμο", color: "var(--ai-critical)" },
  high: { label: "Υψηλό", color: "var(--ai-high)" },
  watch: { label: "Προσοχή", color: "var(--ai-watch)" },
  info: { label: "Πληροφορία", color: "var(--ai-info)" },
}

const KIND: Record<HitKind, { label: string; icon: typeof Bot }> = {
  decoy_used: { label: "Έγραψε ψεύτικη λύση", icon: KeyRound },
  ref_pasted: { label: "Επικόλλησε κρυφό κωδικό", icon: Fingerprint },
  trap: { label: "Άνοιξε παγίδα", icon: FileWarning },
  probe: { label: "Αυτοματοποιημένος browser", icon: Cpu },
  agent_visit: { label: "Επίσκεψη AI / bot", icon: Bot },
  llms: { label: "Διάβασε το llms.txt", icon: ScanEye },
  copy_opened: { label: "Άνοιξε αντίγραφο της σελίδας", icon: Copy },
  inspect: { label: "Αποθήκευση / Inspect", icon: Code2 },
  scrape: { label: "Scraping", icon: Radar },
  brute_key: { label: "Κλειδί από brute force", icon: Hammer },
}

const KIND_ORDER: HitKind[] = ["brute_key", "decoy_used", "ref_pasted", "copy_opened", "trap", "scrape", "inspect", "probe", "agent_visit", "llms"]

const TARGET: Record<string, string> = {
  answers: "ψεύτικο αρχείο λύσεων",
  source_zip: "ψεύτικος κώδικας (.zip)",
  debug: "ψεύτικο debug API",
  "check:key": "στον έλεγχο, ως κλειδί",
  "check:phrase": "στον έλεγχο, ως μήνυμα",
  explanation: "στην αιτιολόγηση",
  crawler: "συλλέκτης AI",
  assistant: "AI βοηθός, για κάποιον τώρα",
  automation: "script ή αυτοματισμός",
  "llms.txt": "llms.txt",
  file: "αποθηκευμένο αρχείο στον υπολογιστή",
  mirror: "αντίγραφο σε άλλο site",
  save_page: "αποθήκευσε τη σελίδα (Ctrl+S)",
  view_source: "άνοιξε τον κώδικα (Ctrl+U)",
  devtools_key: "άνοιξε τα DevTools",
  devtools_open: "DevTools μάλλον ανοιχτά",
  big_copy: "αντέγραψε μεγάλο κομμάτι κειμένου",
  select_all: "επέλεξε όλη τη σελίδα",
  print_page: "εκτύπωση / PDF",
  fast_crawl: "πολλές σελίδες σε ένα λεπτό",
  spoofed_browser: "script που παριστάνει browser",
  combined: "το ενιαίο κλειδί μίας Vigenère (π.χ. ΣΝΣΙΣΝΣ)",
  equivalent: "ισοδύναμο κλειδί που βγάζει το μήνυμα (π.χ. ΜΑΚΡΙΝΗ)",
  joined: "δύο ισοδύναμα κλειδιά ενωμένα",
  variant: "παραλλαγή κρυπτανάλυσης (Α=1 ή ανάποδες μετατοπίσεις)",
  anagram: "αναγραμματισμός ισοδύναμου κλειδιού",
  suspect: "ύποπτη λέξη μαζί με σωστό μήνυμα (μόνο καταγραφή)",
}

const AGENT_TYPE: Record<string, string> = {
  crawler: "Συλλέκτης AI",
  assistant: "AI βοηθός",
  automation: "Script",
}

const SIGNAL: Record<string, string> = {
  webdriver: "webdriver ενεργό",
  headless_ua: "Headless Chrome",
  playwright: "Playwright",
  puppeteer: "Puppeteer",
  selenium: "Selenium",
  phantom: "PhantomJS",
  no_languages: "χωρίς γλώσσες",
  zero_size_window: "παράθυρο 0×0",
  no_browser_headers: "λείπουν headers browser",
  save_page: "Ctrl+S",
  view_source: "view-source",
  devtools_key: "DevTools (πλήκτρο)",
  devtools_open: "DevTools ανοιχτά (μέγεθος)",
  big_copy: "μεγάλη αντιγραφή",
  select_all: "Ctrl+A",
  print_page: "Ctrl+P",
}

function signalLabel(s: string) {
  if (SIGNAL[s]) return SIGNAL[s]
  const [k, v] = s.split(":")
  if (k === "host") return `σε ${v}`
  if (k === "docs_per_min") return `${v} φορτώσεις/λεπτό`
  if (k === "pages_per_min") return `${v} σελίδες/λεπτό`
  return s
}

const nf = new Intl.NumberFormat("el-GR")

function when(iso: string) {
  return new Date(iso).toLocaleString("el-GR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })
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

function refDay(d: string | null) {
  return d ? `${d.slice(6, 8)}/${d.slice(4, 6)}` : ""
}

function host(url: string | null) {
  if (!url) return null
  try {
    return new URL(url).host
  } catch {
    return url.slice(0, 40)
  }
}

function personLabel(p: { name: string | null; email: string | null; id: string }) {
  return p.name || p.email || p.id.slice(0, 8)
}

/** Admin «AI Tracker»: quiet detection of AI tools, scrapers and trap hits, tied to accounts where possible. */
export function AdminAiTrackerPanel() {
  const [days, setDays] = useState(7)
  const [includeAdmins, setIncludeAdmins] = useState(false)
  const [kind, setKind] = useState<HitKind | null>(null)
  const [account, setAccount] = useState<AiTrackerAccount | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const { data, isValidating, mutate } = useSWR(["admin-ai-tracker", days, includeAdmins], () => adminGetAiTracker(days, includeAdmins), {
    refreshInterval: 60_000,
    keepPreviousData: true,
    revalidateOnFocus: true,
  })

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 10_000)
    return () => clearInterval(t)
  }, [])

  const feed = useMemo(() => {
    let rows = data?.feed ?? []
    if (kind) rows = rows.filter((r) => r.kind === kind)
    if (account) rows = rows.filter((r) => r.user?.id === account.id || r.refUser?.id === account.id)
    return rows
  }, [data, kind, account])

  const byId = useMemo(() => new Map((data?.feed ?? []).map((r) => [r.id, r])), [data])

  return (
    <div style={PALETTE} className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 rounded-sm border border-border bg-card/60 p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-[var(--ai-critical)]/15 text-[var(--ai-critical)]">
            <ShieldAlert className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-serif text-xl font-bold text-foreground">AI Tracker</h2>
            <p className="font-sans text-sm leading-relaxed text-muted-foreground text-pretty">
              Ήσυχη καταγραφή εργαλείων AI, scripts και παγίδων. Κανένας παίκτης δεν βλέπει τίποτα.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-sm border border-border p-0.5" role="group" aria-label="Χρονικό διάστημα">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => {
                  setDays(r.days)
                  track(EV.adminAiTracker, { action: "range", days: r.days })
                }}
                aria-pressed={days === r.days}
                className={cn(
                  "rounded-sm px-2.5 py-1.5 font-sans text-xs font-bold transition-colors",
                  days === r.days ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setIncludeAdmins((v) => !v)
              track(EV.adminAiTracker, { action: "admins", on: !includeAdmins })
            }}
            aria-pressed={includeAdmins}
            className={cn(
              "rounded-sm border px-2.5 py-1.5 font-sans text-xs font-bold transition-colors",
              includeAdmins ? "border-brass bg-brass/15 text-brass" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {includeAdmins ? "Με admins" : "Χωρίς admins"}
          </button>
          <button
            type="button"
            onClick={() => {
              mutate()
              track(EV.adminAiTracker, { action: "refresh" })
            }}
            className="inline-flex items-center gap-1.5 rounded-sm border border-border px-2.5 py-1.5 font-sans text-xs font-bold text-muted-foreground transition-colors hover:text-foreground"
          >
            <RefreshCw className={cn("size-3.5", isValidating && "animate-spin")} aria-hidden="true" />
            {data ? ago(data.takenAt, now) : "Φόρτωση"}
          </button>
        </div>
      </header>

      {!data ? (
        <p className="font-sans text-sm text-muted-foreground">Φόρτωση…</p>
      ) : (
        <>
          <Kpis data={data} />

          <div className="grid gap-5 lg:grid-cols-2">
            <Accounts
              accounts={data.accounts}
              penalties={data.penalties ?? {}}
              onPenaltyChange={() => mutate()}
              selected={account}
              now={now}
              onSelect={(a) => {
                setAccount(a)
                track(EV.adminAiTracker, { action: a ? "account" : "clear" })
              }}
            />
            <Agents agents={data.agents} now={now} />
          </div>

          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="mr-1 font-serif text-lg font-bold text-foreground">Ροή ενδείξεων</h3>
              <Chip active={!kind} onClick={() => setKind(null)}>
                Όλα · {nf.format(data.totals.all)}
              </Chip>
              {KIND_ORDER.filter((k) => data.kinds.some((x) => x.kind === k)).map((k) => (
                <Chip
                  key={k}
                  active={kind === k}
                  onClick={() => {
                    setKind(kind === k ? null : k)
                    track(EV.adminAiTracker, { action: "kind", kind: k })
                  }}
                >
                  {KIND[k].label} · {nf.format(data.kinds.find((x) => x.kind === k)?.count ?? 0)}
                </Chip>
              ))}
              {account && (
                <button
                  type="button"
                  onClick={() => setAccount(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-brass px-3 py-1 font-sans text-xs font-bold text-background"
                >
                  {personLabel(account)}
                  <X className="size-3" aria-hidden="true" />
                  <span className="sr-only">Καθαρισμός φίλτρου λογαριασμού</span>
                </button>
              )}
            </div>

            {feed.length === 0 ? (
              <Empty />
            ) : (
              <ol className="flex flex-col gap-2">
                {feed.map((r) => (
                  <HitCard key={r.id} hit={r} linked={r.linkedHitId ? byId.get(r.linkedHitId) ?? null : null} now={now} />
                ))}
              </ol>
            )}
          </section>

          <HowItWorks />
        </>
      )}
    </div>
  )
}

function Kpis({ data }: { data: AiTrackerSnapshot }) {
  const t = data.totals
  const items: { label: string; value: number; hint: string; color?: string; icon: typeof Bot }[] = [
    { label: "Σοβαρές ενδείξεις", value: t.critical + t.high, hint: `${t.critical} κρίσιμες · ${t.high} υψηλές`, color: "var(--ai-critical)", icon: ShieldAlert },
    { label: "Λογαριασμοί", value: t.accounts, hint: "με τουλάχιστον μία ένδειξη", color: "var(--ai-high)", icon: User },
    { label: "Χωρίς σύνδεση", value: t.anonymous, hint: "ενδείξεις χωρίς λογαριασμό", icon: UserX },
    { label: "Επισκέψεις AI / bots", value: t.watch + t.info, hint: `${t.watch} προσοχή · ${t.info} πληροφορίες`, color: "var(--ai-info)", icon: Bot },
    { label: "Δίκτυα", value: t.networks, hint: "διαφορετικές συνδέσεις", icon: Network },
  ]
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {items.map((k) => (
        <div key={k.label} className="flex flex-col gap-1 rounded-sm border border-border bg-card/60 p-3">
          <span className="flex items-center gap-1.5 font-sans text-xs font-bold uppercase tracking-wide text-muted-foreground">
            <k.icon className="size-3.5" style={k.color ? { color: k.color } : undefined} aria-hidden="true" />
            {k.label}
          </span>
          <span className="font-serif text-3xl font-bold tabular-nums" style={k.color && k.value > 0 ? { color: k.color } : undefined}>
            {nf.format(k.value)}
          </span>
          <span className="font-sans text-xs text-muted-foreground">{k.hint}</span>
        </div>
      ))}
    </div>
  )
}

function PenaltyButton({ account, penalty, onChange }: { account: AiTrackerAccount; penalty?: PenaltyRow; onChange: () => void }) {
  const [busy, setBusy] = useState(false)
  const active = !!penalty?.active
  const toggle = async () => {
    const name = personLabel(account)
    const ok = window.confirm(
      active
        ? `Άρση ποινής για ${name}; Θα έχει ξανά 4 ελέγχους την ώρα.`
        : `Τιμωρία για ${name}; Από αυτή τη στιγμή θα έχει 3 ελέγχους τη μέρα και θα δει το pop-up με το βίντεο στην επόμενη σελίδα.`,
    )
    if (!ok) return
    setBusy(true)
    track(EV.adminAiTracker, { action: active ? "unpenalize" : "penalize" })
    await adminSetPenalty(account.id, !active).catch(() => null)
    setBusy(false)
    onChange()
  }
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-label={active ? `Άρση ποινής για ${personLabel(account)}` : `Τιμωρία για ${personLabel(account)}`}
      title={active ? `Ποινή ενεργή (${penalty?.source === "admin" ? "από admin" : "αυτόματα"}). Πάτα για άρση.` : "Τιμωρία: 3 ελέγχοι τη μέρα + pop-up"}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 font-sans text-xs font-bold transition-colors disabled:opacity-50",
        active
          ? "border-[var(--ai-critical)] bg-[var(--ai-critical)]/15 text-[var(--ai-critical)] hover:bg-[var(--ai-critical)]/25"
          : "border-border text-muted-foreground hover:border-[var(--ai-critical)] hover:text-[var(--ai-critical)]",
      )}
    >
      <Hammer className="size-3.5" aria-hidden="true" />
      {active ? "3/μέρα · Άρση" : "Τιμωρία"}
    </button>
  )
}

function Accounts({
  accounts,
  penalties,
  onPenaltyChange,
  selected,
  now,
  onSelect,
}: {
  accounts: AiTrackerAccount[]
  penalties: Record<string, PenaltyRow>
  onPenaltyChange: () => void
  selected: AiTrackerAccount | null
  now: number
  onSelect: (a: AiTrackerAccount | null) => void
}) {
  return (
    <section className="flex flex-col gap-3 rounded-sm border border-border bg-card/60 p-4">
      <h3 className="font-serif text-lg font-bold text-foreground">Λογαριασμοί με ενδείξεις</h3>
      {accounts.length === 0 ? (
        <p className="font-sans text-sm leading-relaxed text-muted-foreground">Κανένας λογαριασμός ακόμα.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {accounts.map((a) => {
            const active = selected?.id === a.id
            return (
              <li key={a.id} className={cn("flex items-center gap-2 pr-1", active && "bg-brass/10")}>
                <button
                  type="button"
                  onClick={() => onSelect(active ? null : a)}
                  aria-pressed={active}
                  className="flex min-w-0 flex-1 items-center gap-3 px-1 py-2.5 text-left transition-colors hover:bg-muted/40"
                >
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: SEVERITY[a.worst].color }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-sans text-sm font-bold text-foreground">{a.name || a.email || a.id.slice(0, 8)}</span>
                    <span className="block truncate font-sans text-xs text-muted-foreground">
                      {a.email ?? "—"} · {a.kinds.map((k) => KIND[k]?.label ?? k).join(", ")}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end">
                    <span className="font-sans text-sm font-bold tabular-nums text-foreground">{nf.format(a.hits)}</span>
                    <span className="font-sans text-[11px] text-muted-foreground">{ago(a.last, now)}</span>
                  </span>
                </button>
                <PenaltyButton account={a} penalty={penalties[a.id]} onChange={onPenaltyChange} />
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function Agents({ agents, now }: { agents: AiTrackerSnapshot["agents"]; now: number }) {
  const max = Math.max(1, ...agents.map((a) => a.count))
  return (
    <section className="flex flex-col gap-3 rounded-sm border border-border bg-card/60 p-4">
      <h3 className="font-serif text-lg font-bold text-foreground">Ποια εργαλεία ήρθαν</h3>
      {agents.length === 0 ? (
        <p className="font-sans text-sm leading-relaxed text-muted-foreground">Κανένα γνωστό εργαλείο AI ή script ακόμα.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {agents.map((a) => (
            <li key={`${a.agent}-${a.vendor}`} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate font-sans text-sm text-foreground">
                  <span className="font-bold">{a.agent}</span>
                  <span className="text-muted-foreground"> · {a.vendor}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 font-sans text-xs text-muted-foreground">
                  <span className="rounded-sm border border-border px-1.5 py-0.5">{AGENT_TYPE[a.type] ?? a.type}</span>
                  <span className="font-bold tabular-nums text-foreground">{nf.format(a.count)}</span>
                  <span>{ago(a.last, now)}</span>
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-muted">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${(a.count / max) * 100}%`,
                    background: a.type === "assistant" ? "var(--ai-watch)" : a.type === "automation" ? "var(--ai-high)" : "var(--ai-info)",
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function HitCard({ hit, linked, now }: { hit: AiHitRow; linked: AiHitRow | null; now: number }) {
  const [open, setOpen] = useState(false)
  const sev = SEVERITY[hit.severity]
  const K = KIND[hit.kind] ?? KIND.agent_visit
  const refDiffers = hit.refUser && hit.refUser.id !== hit.user?.id

  return (
    <li className="rounded-sm border border-border bg-card/60" style={{ boxShadow: `inset 3px 0 0 ${sev.color}` }}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v)
          if (!open) track(EV.adminAiTracker, { action: "expand", kind: hit.kind })
        }}
        aria-expanded={open}
        className="flex w-full flex-col gap-2 p-3 pl-4 text-left"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-sm px-1.5 py-0.5 font-sans text-[10px] font-black uppercase tracking-wide text-background" style={{ background: sev.color }}>
            {sev.label}
          </span>
          <K.icon className="size-4 text-foreground" aria-hidden="true" />
          <span className="font-sans text-sm font-bold text-foreground">{K.label}</span>
          {hit.target && <span className="font-sans text-sm text-muted-foreground">· {TARGET[hit.target] ?? hit.target}</span>}
          {hit.isAdmin && <span className="rounded-sm bg-brass/20 px-1.5 py-0.5 font-sans text-[10px] font-bold text-brass">ADMIN</span>}
          <span className="ml-auto flex items-center gap-2 font-sans text-xs text-muted-foreground">
            <time dateTime={hit.at}>{when(hit.at)}</time>
            <span>{ago(hit.at, now)}</span>
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-sm">
          {hit.user ? (
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <User className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span className="font-bold">{personLabel(hit.user)}</span>
              {hit.user.email && hit.user.name && <span className="text-muted-foreground">{hit.user.email}</span>}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <UserX className="size-3.5" aria-hidden="true" />
              Χωρίς σύνδεση
            </span>
          )}
          {refDiffers && hit.refUser && (
            <span className="inline-flex items-center gap-1.5 text-[var(--ai-high)]">
              <Fingerprint className="size-3.5" aria-hidden="true" />
              κωδικός από τη σελίδα: <span className="font-bold">{personLabel(hit.refUser)}</span>
              {hit.refDay && <span className="text-muted-foreground">({refDay(hit.refDay)})</span>}
            </span>
          )}
          {hit.refAnonymous && (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Fingerprint className="size-3.5" aria-hidden="true" />
              κωδικός από σελίδα χωρίς σύνδεση ({refDay(hit.refDay)})
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {hit.agent && (
            <Tag>
              <Bot className="size-3" aria-hidden="true" />
              {hit.agent}
              {hit.vendor && hit.vendor !== hit.agent ? ` · ${hit.vendor}` : ""}
            </Tag>
          )}
          {(hit.country || hit.city) && (
            <Tag>
              <Globe2 className="size-3" aria-hidden="true" />
              {[hit.city, hit.country].filter(Boolean).join(", ")}
            </Tag>
          )}
          {hit.network && (
            <Tag>
              <Network className="size-3" aria-hidden="true" />
              δίκτυο #{hit.network.slice(0, 6)}
            </Tag>
          )}
          {hit.path && <Tag>{hit.path}</Tag>}
          {host(hit.referrer) && <Tag>από {host(hit.referrer)}</Tag>}
          {hit.signals.map((s) => (
            <Tag key={s} tone="warn">
              {signalLabel(s)}
            </Tag>
          ))}
        </div>

        {linked && (
          <span className="block font-sans text-xs leading-relaxed text-[var(--ai-critical)]">
            Η ψεύτικη λύση δόθηκε από την παγίδα στις {when(linked.at)}
            {linked.user ? ` σε ${personLabel(linked.user)}` : " σε επισκέπτη χωρίς σύνδεση"}
            {linked.agent ? `, μέσω ${linked.agent}` : ""}.
          </span>
        )}
        {hit.linkedHitId && !linked && (
          <span className="block font-sans text-xs text-[var(--ai-critical)]">Η ψεύτικη λύση δόθηκε από την παγίδα πριν από αυτό το διάστημα.</span>
        )}
      </button>

      {open && (
        <dl className="grid gap-2 border-t border-border px-4 py-3 font-sans text-xs md:grid-cols-[140px_1fr]">
          <dt className="text-muted-foreground">User agent</dt>
          <dd className="break-all text-foreground">{hit.userAgent ?? "—"}</dd>
          {hit.decoyKey && (
            <>
              <dt className="text-muted-foreground">Ψεύτικο κλειδί</dt>
              <dd className="font-mono text-foreground">{hit.decoyKey}</dd>
            </>
          )}
          {hit.referrer && (
            <>
              <dt className="text-muted-foreground">Ήρθε από</dt>
              <dd className="break-all text-foreground">{hit.referrer}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Κωδικός ένδειξης</dt>
          <dd className="font-mono text-muted-foreground">{hit.id}</dd>
        </dl>
      )}
    </li>
  )
}

function Tag({ children, tone }: { children: ReactNode; tone?: "warn" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-sans text-[11px]",
        tone === "warn" ? "border-[var(--ai-high)]/50 text-[var(--ai-high)]" : "border-border text-muted-foreground",
      )}
    >
      {children}
    </span>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3 py-1 font-sans text-xs font-bold transition-colors",
        active ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  )
}

function Empty() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-sm border border-dashed border-border px-4 py-10 text-center">
      <ScanEye className="size-6 text-muted-foreground" aria-hidden="true" />
      <p className="font-sans text-sm font-bold text-foreground">Ησυχία</p>
      <p className="max-w-sm font-sans text-sm leading-relaxed text-muted-foreground text-pretty">
        Καμία ένδειξη για αυτό το διάστημα. Δοκίμασε μεγαλύτερο διάστημα ή «Με admins» για να δεις τις δικές σου δοκιμές.
      </p>
    </div>
  )
}

function HowItWorks() {
  const rows: { title: string; body: string }[] = [
    {
      title: "Κρυφό ευρετήριο σε κάθε σελίδα",
      body: "Ένα κομμάτι κειμένου που δεν φαίνεται και δεν διαβάζεται από screen readers, αλλά το βλέπει κάθε εργαλείο που διαβάζει τον κώδικα της σελίδας. Έχει τρεις παγίδες και έναν κωδικό που λέει από ποιον λογαριασμό διαβάστηκε.",
    },
    {
      title: "Οι τρεις παγίδες",
      body: "Ψεύτικο αρχείο λύσεων (δίνει ψεύτικο κλειδί και μήνυμα, μοναδικό σε κάθε επίσκεψη), ψεύτικος κώδικας .zip και ψεύτικο debug API. Υπάρχουν μόνο στο κρυφό ευρετήριο, στο llms.txt και στο robots.txt, άρα κανένας δεν φτάνει εκεί κατά λάθος.",
    },
    {
      title: "Ψεύτικη λύση ή κωδικός σε φόρμα",
      body: "Αν κάποιος γράψει στον έλεγχο του GTA VI ή στην αιτιολόγηση το ψεύτικο κλειδί ή μήνυμα, ή επικολλήσει τον κρυφό κωδικό, καταγράφεται ως κρίσιμο. Το αποτέλεσμα του ελέγχου δεν αλλάζει και ό,τι γράφτηκε δεν αποθηκεύεται.",
    },
    {
      title: "Γνωστά εργαλεία AI και scripts",
      body: "ChatGPT, Claude, Perplexity, Gemini κ.ά. δηλώνουν ποια είναι όταν ανοίγουν σελίδα. Φαίνεται η εταιρεία, όχι το ακριβές μοντέλο. Τα εργαλεία που ελέγχουν τον Chrome του ίδιου του χρήστη φαίνονται μόνο αν πατήσουν παγίδα ή αν η σελίδα δει σημάδια αυτοματισμού.",
    },
    {
      title: "Τι δεν σημαίνει",
      body: "Μια ένδειξη δεν είναι απόδειξη. Επεκτάσεις μετάφρασης, εργαλεία προσβασιμότητας ή περίεργοι επισκέπτες μπορεί να εμφανιστούν εδώ. Είναι λόγος για πιο προσεκτική ματιά, όχι για αποκλεισμό από μόνη της.",
    },
  ]
  return (
    <details className="group rounded-sm border border-border bg-card/40">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 font-sans text-sm font-bold text-foreground">
        Πώς λειτουργεί
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="grid gap-4 border-t border-border px-4 py-4 md:grid-cols-2">
        {rows.map((r) => (
          <div key={r.title} className="flex flex-col gap-1">
            <h4 className="font-sans text-sm font-bold text-foreground">{r.title}</h4>
            <p className="font-sans text-sm leading-relaxed text-muted-foreground text-pretty">{r.body}</p>
          </div>
        ))}
      </div>
    </details>
  )
}
