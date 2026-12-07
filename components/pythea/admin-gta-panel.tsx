"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { Activity, ChevronDown, KeyRound, Eye, Hourglass, Instagram, Loader2, RotateCcw, Search, Trophy, Users } from "lucide-react"
import { adminResetGtaPlayer, getGtaAdminData, type GtaAdminData } from "@/app/admin/gta-actions"
import { ReviewChip, Submissions } from "./admin-gta-reviews"
import { ActivityLog } from "./admin-gta-log"
import { QuotaChips, QuotaPanel } from "./admin-gta-quota"
import { ChecksOverview } from "./admin-gta-checks"
import { Pill, PillRow, Timeline, ago, when } from "./admin-gta-shared"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { INK_TOTAL } from "@/lib/carnival-intro/poster"
import type { GtaPlayerRow } from "@/lib/gta-giveaway/progress"
import { cn } from "@/lib/utils"

function Card({ title, children, action, className }: { title: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-sm border border-border bg-card/40 p-4 md:p-5", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-sans text-xs font-bold tracking-chip text-muted-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function Big({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-sm border border-border p-3 md:p-4">
      <p className="font-sans text-[11px] font-bold tracking-chip text-muted-foreground">{label}</p>
      <p className="mt-1 font-serif text-2xl font-black tabular-nums text-foreground md:text-3xl">{value}</p>
      {hint && <p className="mt-0.5 font-sans text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

// ---------------------------------------------------------------- headline numbers

function Stat({
  label,
  value,
  hint,
  tone = "plain",
  onClick,
}: {
  label: string
  value: number | string
  hint?: string
  tone?: "plain" | "warn" | "good"
  onClick?: () => void
}) {
  const body = (
    <>
      <span className="font-sans text-[10px] font-bold tracking-chip text-muted-foreground md:text-[11px]">{label}</span>
      <span
        className={cn(
          "font-serif text-3xl font-black leading-none tabular-nums",
          tone === "warn" ? "text-brass" : tone === "good" ? "text-emerald-300" : "text-foreground",
        )}
      >
        {value}
      </span>
      {hint && <span className="font-sans text-[11px] leading-snug text-muted-foreground">{hint}</span>}
    </>
  )
  const cls = cn(
    "flex min-w-0 flex-col gap-1.5 rounded-sm border p-3 text-left md:p-4",
    tone === "warn" ? "border-brass/70 bg-brass/10" : tone === "good" ? "border-emerald-400/50 bg-emerald-400/5" : "border-border bg-card/40",
  )
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(cls, "transition hover:border-brass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass")}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  )
}

function Headline({ data, onOpen }: { data: GtaAdminData; onOpen: (tab: SubTab) => void }) {
  const pending = data.submissions.filter((s) => s.review.status === "pending").length
  const a = data.activity
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="ΠΑΙΚΤΕΣ" value={data.funnel.players} hint={`${data.funnel.steps} με βήματα Instagram`} onClick={() => onOpen("players")} />
        <Stat
          label="ΕΛΕΓΧΟΙ · 24 ΩΡΕΣ"
          value={a?.checks24h ?? "—"}
          hint={a ? `${a.checks1h} την τελευταία ώρα · ${a.checkers24h} ${a.checkers24h === 1 ? "παίκτης" : "παίκτες"}` : undefined}
          onClick={() => onOpen("log")}
        />
        <Stat
          label="ΕΛΥΣΑΝ"
          value={data.funnel.solved}
          hint={data.winner ? `Νικητής: ${data.winner.name}` : "Χωρίς νικητή ακόμα"}
          tone={data.winner ? "good" : "plain"}
          onClick={() => onOpen("overview")}
        />
        <Stat
          label="ΣΕ ΕΛΕΓΧΟ"
          value={pending}
          hint={pending ? "Αιτιολογήσεις περιμένουν απόφαση" : "Καμία αιτιολόγηση σε αναμονή"}
          tone={pending ? "warn" : "plain"}
          onClick={() => onOpen("reviews")}
        />
      </div>
      {a?.lastCheckAt && (
        <p className="flex items-center gap-2 font-sans text-xs text-muted-foreground">
          <Activity className="size-3.5 shrink-0 text-brass" aria-hidden="true" />
          <span className="min-w-0">
            Τελευταίος έλεγχος λύσης: <span className="font-bold text-foreground">{a.lastCheckBy}</span> · {ago(a.lastCheckAt)}
          </span>
        </p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- overview

function WinnerCard({ data }: { data: GtaAdminData }) {
  const { winner, solvers } = data
  if (!winner) {
    return (
      <Card title="ΝΙΚΗΤΗΣ">
        <p className="font-sans text-sm leading-relaxed text-muted-foreground">
          Δεν υπάρχει ακόμα νικητής. Νικητής είναι ο πρώτος (με τη σειρά που έλυσε τον γρίφο) που η αιτιολόγησή του εγκρίνεται. Κάθε νέα αιτιολόγηση στέλνει ειδοποίηση σε όλους τους admins.
        </p>
        {solvers.length > 0 && (
          <p className="mt-2 font-sans text-xs text-muted-foreground">
            {solvers.length} {solvers.length === 1 ? "λύση" : "λύσεις"} μέχρι τώρα (μαζί με δοκιμές από admins, που δεν μετράνε).
          </p>
        )}
      </Card>
    )
  }
  const others = solvers.filter((s) => s.userId !== winner.userId)
  return (
    <section className="rounded-sm border-2 border-emerald-400/60 bg-emerald-400/10 p-4 md:p-5">
      <div className="flex items-start gap-3 md:gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-background md:size-12">
          <Trophy className="size-5 md:size-6" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="font-sans text-[11px] font-bold tracking-chip text-emerald-300">ΕΧΟΥΜΕ ΝΙΚΗΤΗ · ΠΡΩΤΗ ΕΓΚΕΚΡΙΜΕΝΗ ΛΥΣΗ</p>
          <p className="break-words font-serif text-2xl font-black text-foreground">{winner.name}</p>
          <p className="break-all font-sans text-sm text-foreground/80">{winner.email}</p>
          <WinnerInstagram players={data.players} userId={winner.userId} />
          <p className="font-sans text-sm tabular-nums text-emerald-200">Έλυσε τον γρίφο στις {when(winner.solvedAt)}</p>
          <p className="mt-1 font-sans text-xs leading-relaxed text-muted-foreground">
            Έλεγξε με το χέρι ότι έχει κάνει και τα βήματα στο Instagram πριν τον ανακοινώσεις.
          </p>
        </div>
      </div>
      {others.length > 0 && (
        <div className="mt-4 border-t border-emerald-400/20 pt-3">
          <p className="mb-2 font-sans text-[11px] font-bold tracking-chip text-muted-foreground">ΕΠΟΜΕΝΟΙ (ΑΝ Ο ΝΙΚΗΤΗΣ ΔΕΝ ΠΕΡΑΣΕΙ ΤΟΝ ΕΛΕΓΧΟ)</p>
          <ol className="flex flex-col gap-2.5">
            {others.map((s, i) => (
              <li key={s.userId} className="flex items-start gap-3 font-sans text-sm">
                <span className="w-6 shrink-0 tabular-nums text-muted-foreground">{i + 2}.</span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-foreground">{s.name}</span>
                    <ReviewChip status={s.reviewStatus} />
                    {s.isAdmin && <span className="rounded-sm bg-muted px-1.5 text-[10px] font-bold text-muted-foreground">ADMIN · ΔΟΚΙΜΗ</span>}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{s.email}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{when(s.solvedAt)}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}

function WinnerInstagram({ players, userId }: { players: GtaPlayerRow[]; userId: string }) {
  const handle = players.find((p) => p.userId === userId)?.instagram
  if (!handle) return <p className="font-sans text-sm text-destructive">Δεν έδωσε username στο Instagram.</p>
  return (
    <a
      href={`https://www.instagram.com/${handle}/`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 self-start font-sans text-sm font-bold text-emerald-200 underline-offset-4 hover:underline"
    >
      <Instagram className="size-4" aria-hidden="true" />@{handle}
    </a>
  )
}

function Funnel({ data }: { data: GtaAdminData }) {
  const f = data.funnel
  const steps = [
    { label: "Μπήκαν στη σελίδα (με λογαριασμό)", value: f.players },
    { label: "Άνοιξαν την πρόσκληση", value: f.poster },
    { label: "Άναψαν το φανάρι", value: f.lantern },
    { label: "Βρήκαν τουλάχιστον 1 σημάδι", value: f.anyMark },
    { label: `Βρήκαν και τα ${INK_TOTAL} σημάδια`, value: f.allMarks },
    { label: "Επιβεβαίωσαν τα βήματα στο Instagram", value: f.steps },
    { label: "Έκαναν έλεγχο λύσης", value: f.triedKey },
    { label: "Έγραψαν σωστό κλειδί (δεν το ξέρουν)", value: f.key },
    { label: "Έγραψαν μήνυμα", value: f.triedPhrase },
    { label: "Έλυσαν τον γρίφο", value: f.solved },
    { label: "Έστειλαν αιτιολόγηση", value: f.explained },
    { label: "Εγκρίθηκαν", value: f.approved },
  ]
  const max = Math.max(1, f.players)
  return (
    <Card title="ΠΟΡΕΙΑ ΠΑΙΚΤΩΝ (ΧΩΡΙΣ ADMINS)">
      <ul className="flex flex-col gap-3">
        {steps.map((s) => {
          const pct = Math.round((s.value / max) * 100)
          return (
            <li key={s.label} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3 font-sans text-sm">
                <span className="min-w-0 text-foreground">{s.label}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-bold text-foreground">{s.value}</span>
                  <span className="ml-1.5 text-xs text-muted-foreground">{pct}%</span>
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-brass" style={{ width: `${pct}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function Anonymous({ data }: { data: GtaAdminData }) {
  const a = data.anonymous
  return (
    <Card title="ΧΩΡΙΣ ΛΟΓΑΡΙΑΣΜΟ (ΑΝΩΝΥΜΑ)">
      {!a ? (
        <p className="font-sans text-sm text-muted-foreground">Τα ανώνυμα στοιχεία δεν φόρτωσαν.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <Big label="ΠΡΟΒΟΛΕΣ" value={a.views} hint={`${a.unconsentedViews} χωρίς cookies`} />
            <Big label="ΣΥΣΚΕΥΕΣ" value={a.consentedDevices} hint="με cookies" />
          </div>
          <dl className="flex flex-col divide-y divide-border font-sans text-sm">
            {[
              ["Άνοιξαν την πρόσκληση", a.posterOpens],
              ["Άναψαν το φανάρι", a.lanternUses],
              ["Σημάδια που βρέθηκαν", a.marks],
              ["Ζητήθηκε σύνδεση για τη λύση", a.signInPrompts],
            ].map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="font-sans text-xs leading-relaxed text-muted-foreground">
            Μόνο μετρήσεις. Όσοι δεν δέχτηκαν cookies δεν αναγνωρίζονται, και λύση μπορεί να ελέγξει μόνο όποιος έχει λογαριασμό.
          </p>
        </div>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- players

type StageGroup = "all" | "solved" | "checking" | "steps" | "marks" | "visit"
type PlayerSort = "recent" | "tries" | "solve"

function stage(p: GtaPlayerRow): { label: string; tone: string; group: Exclude<StageGroup, "all"> } {
  if (p.reviewStatus === "approved") return { label: "Εγκρίθηκε", tone: "bg-emerald-400/25 text-emerald-200", group: "solved" }
  if (p.reviewStatus === "pending") return { label: "Αιτιολόγηση σε έλεγχο", tone: "bg-brass/20 text-brass", group: "solved" }
  if (p.reviewStatus === "rejected") return { label: "Απορρίφθηκε", tone: "bg-destructive/15 text-destructive", group: "solved" }
  if (p.solvedAt) return { label: "Έλυσε", tone: "bg-emerald-400/15 text-emerald-300", group: "solved" }
  if (p.keyAt) return { label: "Σωστό κλειδί", tone: "bg-brass/15 text-brass", group: "checking" }
  if (p.keyTries > 0) return { label: "Ελέγχει λύσεις", tone: "bg-brass/10 text-brass", group: "checking" }
  if (p.stepsAt) return { label: "Βήματα Instagram", tone: "bg-muted text-foreground", group: "steps" }
  if (p.marks > 0) return { label: `${p.marks}/${INK_TOTAL} σημάδια`, tone: "bg-muted text-foreground", group: "marks" }
  if (p.posterAt) return { label: "Άνοιξε την πρόσκληση", tone: "bg-muted text-muted-foreground", group: "marks" }
  return { label: "Μόνο επίσκεψη", tone: "bg-muted text-muted-foreground", group: "visit" }
}

const GROUPS: { id: StageGroup; label: string }[] = [
  { id: "all", label: "Όλοι" },
  { id: "solved", label: "Έλυσαν" },
  { id: "checking", label: "Ελέγχουν λύσεις" },
  { id: "steps", label: "Βήματα Instagram" },
  { id: "marks", label: "Ψάχνουν σημάδια" },
  { id: "visit", label: "Μόνο επίσκεψη" },
]

const SORTS: { id: PlayerSort; label: string }[] = [
  { id: "recent", label: "Πιο πρόσφατη κίνηση" },
  { id: "tries", label: "Περισσότεροι έλεγχοι" },
  { id: "solve", label: "Σειρά λύσης" },
]

const lastMove = (p: GtaPlayerRow) => p.lastSeenAt || p.firstSeenAt || ""

function Players({ data, onReset, onChange }: { data: GtaAdminData; onReset: (p: GtaPlayerRow) => void; onChange: () => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [group, setGroup] = useState<StageGroup>("all")
  const [sort, setSort] = useState<PlayerSort>("recent")
  const [admins, setAdmins] = useState(true)
  const [penalizedOnly, setPenalizedOnly] = useState(false)
  const penalties = data.penalties ?? {}
  const quotas = data.quotas ?? {}
  const penalizedCount = data.players.filter((p) => penalties[p.userId]?.active).length

  const counts = useMemo(() => {
    const c: Record<StageGroup, number> = { all: 0, solved: 0, checking: 0, steps: 0, marks: 0, visit: 0 }
    for (const p of data.players) {
      if (!admins && p.isAdmin) continue
      c.all++
      c[stage(p).group]++
    }
    return c
  }, [data.players, admins])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = data.players.filter(
      (p) =>
        (admins || !p.isAdmin) &&
        (!penalizedOnly || !!penalties[p.userId]?.active) &&
        (group === "all" || stage(p).group === group) &&
        (!q || [p.name, p.email, p.instagram ?? ""].some((v) => v.toLowerCase().includes(q))),
    )
    if (sort === "recent") return [...list].sort((a, b) => lastMove(b).localeCompare(lastMove(a)))
    if (sort === "tries") return [...list].sort((a, b) => b.keyTries + b.phraseTries - (a.keyTries + a.phraseTries))
    return list
  }, [data.players, query, group, sort, admins, penalizedOnly, penalties])

  return (
    <Card title={`ΠΑΙΚΤΕΣ ΜΕ ΛΟΓΑΡΙΑΣΜΟ (${data.players.length})`}>
      <div className="flex flex-col gap-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Όνομα, email ή Instagram"
            aria-label="Αναζήτηση παίκτη"
            data-no-track
            className="min-h-11 w-full rounded-sm border border-border bg-background pl-9 pr-3 font-sans text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-brass"
          />
        </div>
        <PillRow label="ΣΤΑΔΙΟ">
          {GROUPS.map((g) => (
            <Pill key={g.id} active={group === g.id} count={counts[g.id]} onClick={() => setGroup(g.id)}>
              {g.label}
            </Pill>
          ))}
        </PillRow>
        <PillRow label="ΤΑΞΙΝΟΜΗΣΗ">
          {SORTS.map((s) => (
            <Pill key={s.id} active={sort === s.id} onClick={() => setSort(s.id)}>
              {s.label}
            </Pill>
          ))}
          <Pill active={admins} onClick={() => setAdmins((v) => !v)}>
            Με admins
          </Pill>
          <Pill active={penalizedOnly} count={penalizedCount} onClick={() => setPenalizedOnly((v) => !v)}>
            Με ποινή
          </Pill>
        </PillRow>

        {!rows.length ? (
          <p className="py-4 text-center font-sans text-sm text-muted-foreground">Κανείς με αυτά τα φίλτρα.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border border-t border-border">
            {rows.map((p) => {
              const s = stage(p)
              const isOpen = open === p.userId
              const isWinner = data.winner?.userId === p.userId
              return (
                <li key={p.userId} className={cn(isWinner && "bg-emerald-400/5")}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(isOpen ? null : p.userId)
                      if (!isOpen) track(EV.adminGta, { action: "timeline" })
                    }}
                    aria-expanded={isOpen}
                    data-track="admin-gta-player"
                    className="flex w-full items-start gap-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-center gap-2 font-sans text-sm font-bold text-foreground">
                        {isWinner && <Trophy className="size-4 shrink-0 text-emerald-300" aria-label="Νικητής" />}
                        <span className="truncate">{p.name}</span>
                        {p.isAdmin && <span className="shrink-0 rounded-sm bg-muted px-1.5 text-[10px] text-muted-foreground">ADMIN</span>}
                      </span>
                      <span className="truncate font-sans text-xs text-muted-foreground">
                        {p.email}
                        {p.instagram && <> · @{p.instagram}</>}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 font-sans text-[11px] tabular-nums text-muted-foreground">
                        <span className={cn("rounded-sm px-1.5 py-0.5 font-bold", s.tone)}>{s.label}</span>
                        <span>
                          {p.keyTries} {p.keyTries === 1 ? "έλεγχος" : "έλεγχοι"}
                        </span>
                        <QuotaChips quota={quotas[p.userId]} penalty={penalties[p.userId]} />
                        {(p.solvedAt || lastMove(p)) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{p.solvedAt ? `Έλυσε ${when(p.solvedAt)}` : ago(lastMove(p))}</span>
                          </>
                        )}
                      </span>
                    </span>
                    <ChevronDown className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} aria-hidden="true" />
                  </button>
                  {isOpen && (
                    <div className="mb-3 rounded-sm border border-border bg-background/60 px-3">
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-border py-3 font-sans text-xs md:grid-cols-3">
                        {[
                          ["Πρώτη επίσκεψη", when(p.firstSeenAt || null)],
                          ["Τελευταία κίνηση", when(lastMove(p) || null)],
                          ["Όλα τα σημάδια", when(p.allMarksAt)],
                          ["Βήματα Instagram", when(p.stepsAt)],
                          ["Σωστό κλειδί", when(p.keyAt)],
                          ["Έλυσε", when(p.solvedAt)],
                        ].map(([label, value]) => (
                          <div key={label} className="flex min-w-0 flex-col">
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd className="tabular-nums text-foreground">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <QuotaPanel player={p} quota={quotas[p.userId]} penalty={penalties[p.userId]} onChange={onChange} />
                      <Timeline userId={p.userId} />
                      <div className="flex justify-end border-t border-border py-2">
                        <button
                          type="button"
                          onClick={() => onReset(p)}
                          className="inline-flex min-h-10 items-center gap-1.5 font-sans text-xs font-bold text-destructive hover:underline"
                        >
                          <RotateCcw className="size-3.5" aria-hidden="true" /> Μηδενισμός προόδου
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------- tab

type SubTab = "overview" | "log" | "checks" | "players" | "reviews"

export function AdminGtaPanel() {
  const { data, isLoading, mutate } = useSWR("gta-admin", () => getGtaAdminData(), { refreshInterval: 20_000 })
  const [picked, setPicked] = useState<SubTab | null>(null)

  const onReset = async (p: GtaPlayerRow) => {
    if (!window.confirm(`Μηδενισμός της προόδου του ${p.name}; Σβήνονται τα κλειδιά, τα σημάδια και η λύση του.`)) return
    const ok = await adminResetGtaPlayer(p.userId)
    track(EV.adminGta, { action: "reset", ok })
    mutate()
  }

  if (isLoading && !data) {
    return (
      <p className="flex items-center gap-2 font-sans text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Φόρτωση...
      </p>
    )
  }
  if (!data) return <p className="font-sans text-sm text-destructive">Τα στοιχεία του giveaway δεν φόρτωσαν. Κάνε ανανέωση.</p>

  const pending = data.submissions.filter((s) => s.review.status === "pending").length
  const suspects = data.players.filter((p) => data.penalties?.[p.userId]?.suspectNew && !p.isAdmin).length
  const linked = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("gta") : null
  const tab: SubTab = picked ?? (linked === "checks" || suspects ? "checks" : pending ? "reviews" : "log")
  const open = (t: SubTab) => {
    setPicked(t)
    track(EV.adminGta, { action: `tab_${t}` })
  }
  const TABS: { id: SubTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "log", label: "Καταγραφή", icon: <Activity className="size-4" aria-hidden="true" /> },
    {
      id: "checks",
      label: "Έλεγχοι",
      icon: <KeyRound className="size-4" aria-hidden="true" />,
      badge: suspects || undefined,
    },
    { id: "players", label: "Παίκτες", icon: <Users className="size-4" aria-hidden="true" />, badge: data.players.length },
    { id: "reviews", label: "Αιτιολογήσεις", icon: <Hourglass className="size-4" aria-hidden="true" />, badge: pending || undefined },
    { id: "overview", label: "Σύνοψη", icon: <Trophy className="size-4" aria-hidden="true" /> },
  ]

  return (
    <div className="flex flex-col gap-4">
      <Headline data={data} onOpen={open} />

      <div role="tablist" aria-label="Ενότητες GTA VI" className="grid grid-cols-5 gap-1 rounded-sm border border-border bg-card/40 p-1">
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => open(t.id)}
              className={cn(
                "relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-sm px-1 font-sans text-[11px] font-bold transition md:flex-row md:gap-2 md:text-sm",
                active ? "bg-brass text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.icon}
              <span className="truncate">{t.label}</span>
              {t.badge !== undefined && (
                <span
                  className={cn(
                    "absolute right-1 top-1 rounded-full px-1.5 text-[10px] tabular-nums md:static",
                    t.id === "reviews" ? "bg-destructive text-background" : active ? "bg-background/20" : "bg-muted text-foreground",
                  )}
                >
                  {t.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {tab === "log" && <ActivityLog />}
      {tab === "checks" && <ChecksOverview data={data} onChange={() => mutate()} />}
      {tab === "players" && <Players data={data} onReset={onReset} onChange={() => mutate()} />}
      {tab === "reviews" && <Submissions data={data} onChange={() => mutate()} />}
      {tab === "overview" && (
        <div className="flex flex-col gap-4">
          <WinnerCard data={data} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Funnel data={data} />
            <Anonymous data={data} />
          </div>
          <a
            href="/gta-giveaway"
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-2 rounded-sm border border-border px-3 py-2 font-sans text-sm font-bold text-foreground transition hover:border-brass hover:text-brass md:self-start"
          >
            <Eye className="size-4 shrink-0" aria-hidden="true" />
            <span>Προεπισκόπηση popup και απαντήσεων (κουμπί «Admin» κάτω αριστερά στη σελίδα)</span>
          </a>
        </div>
      )}

      <p className="font-sans text-[11px] leading-relaxed text-muted-foreground">
        Ανανεώνεται κάθε 20 δευτερόλεπτα · τελευταία {when(data.takenAt)}. Από τις 4 Δεκεμβρίου κλειδί και μήνυμα ελέγχονται μαζί (4 έλεγχοι την ώρα, 3 τη μέρα για όσους έχουν ποινή).
      </p>
    </div>
  )
}
