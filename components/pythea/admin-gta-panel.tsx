"use client"

import { useState } from "react"
import useSWR from "swr"
import { Check, ChevronDown, Eye, Flame, Instagram, KeyRound, Loader2, RotateCcw, ScrollText, Search, Trophy, UserRound, X as XIcon } from "lucide-react"
import { adminResetGtaPlayer, getGtaAdminData, getGtaTimelineFor, type GtaAdminData } from "@/app/admin/gta-actions"
import { ReviewChip, Submissions } from "./admin-gta-reviews"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { INK_TOTAL } from "@/lib/carnival-intro/poster"
import type { GtaPlayerRow, GtaTimelineItem } from "@/lib/gta-giveaway/progress"
import { cn } from "@/lib/utils"

/** Exact time to the second: the winner is decided by it. */
function when(iso: string | null): string {
  if (!iso) return "—"
  return new Date(iso).toLocaleString("el-GR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}

function Card({ title, children, action, className }: { title: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-sm border border-border bg-card/40 p-4 md:p-5", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-sans text-xs font-bold tracking-chip text-muted-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function Big({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-sm border border-border p-4">
      <p className="font-sans text-[11px] font-bold tracking-chip text-muted-foreground">{label}</p>
      <p className="mt-1 font-serif text-3xl font-black tabular-nums text-foreground">{value}</p>
      {hint && <p className="mt-0.5 font-sans text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function WinnerCard({ data }: { data: GtaAdminData }) {
  const { winner, solvers } = data
  if (!winner) {
    return (
      <Card title="ΝΙΚΗΤΗΣ">
        <p className="font-sans text-sm text-muted-foreground">
          Δεν υπάρχει ακόμα νικητής. Νικητής είναι ο πρώτος (με τη σειρά που έλυσε τον γρίφο) που η αιτιολόγησή του εγκρίνεται. Κάθε νέα αιτιολόγηση στέλνει ειδοποίηση σε όλους τους admins.
        </p>
        {solvers.length > 0 && (
          <p className="mt-2 font-sans text-xs text-muted-foreground">
            {solvers.length} λύσεις από admins (δοκιμές), δεν μετράνε.
          </p>
        )}
      </Card>
    )
  }
  const others = solvers.filter((s) => s.userId !== winner.userId)
  return (
    <section className="rounded-sm border-2 border-emerald-400/60 bg-emerald-400/10 p-4 md:p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-background">
          <Trophy className="size-6" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="font-sans text-[11px] font-bold tracking-chip text-emerald-300">ΕΧΟΥΜΕ ΝΙΚΗΤΗ · ΠΡΩΤΗ ΕΓΚΕΚΡΙΜΕΝΗ ΛΥΣΗ</p>
          <p className="font-serif text-2xl font-black text-foreground">{winner.name}</p>
          <p className="font-sans text-sm text-foreground/80">{winner.email}</p>
          <WinnerInstagram players={data.players} userId={winner.userId} />
          <p className="font-sans text-sm tabular-nums text-emerald-200">Έλυσε τον γρίφο στις {when(winner.solvedAt)}</p>
          <p className="mt-1 font-sans text-xs text-muted-foreground">
            Έλεγξε με το χέρι ότι έχει κάνει και τα βήματα στο Instagram πριν τον ανακοινώσεις.
          </p>
        </div>
      </div>
      {others.length > 0 && (
        <div className="mt-4 border-t border-emerald-400/20 pt-3">
          <p className="mb-2 font-sans text-[11px] font-bold tracking-chip text-muted-foreground">ΕΠΟΜΕΝΟΙ (ΑΝ Ο ΝΙΚΗΤΗΣ ΔΕΝ ΠΕΡΑΣΕΙ ΤΟΝ ΕΛΕΓΧΟ)</p>
          <ol className="flex flex-col gap-1.5">
            {others.map((s, i) => (
              <li key={s.userId} className="flex flex-wrap items-baseline gap-x-3 font-sans text-sm">
                <span className="w-6 tabular-nums text-muted-foreground">{i + 2}.</span>
                <span className="font-bold text-foreground">{s.name}</span>
                <span className="text-muted-foreground">{s.email}</span>
                <span className="tabular-nums text-muted-foreground">{when(s.solvedAt)}</span>
                <ReviewChip status={s.reviewStatus} />
                {s.isAdmin && <span className="rounded-sm bg-muted px-1.5 font-sans text-[10px] font-bold text-muted-foreground">ADMIN · ΔΟΚΙΜΗ</span>}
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
      className="inline-flex items-center gap-1.5 font-sans text-sm font-bold text-emerald-200 underline-offset-4 hover:underline"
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
      <ul className="flex flex-col gap-2">
        {steps.map((s) => (
          <li key={s.label} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 font-sans text-sm">
              <span className="truncate text-foreground">{s.label}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{s.value}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-brass" style={{ width: `${(s.value / max) * 100}%` }} />
            </div>
          </li>
        ))}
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
            <Big label="ΠΡΟΒΟΛΕΣ ΣΕΛΙΔΑΣ" value={a.views} hint={`${a.unconsentedViews} χωρίς cookies`} />
            <Big label="ΣΥΣΚΕΥΕΣ (ΜΕ COOKIES)" value={a.consentedDevices} />
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-sans text-sm">
            <dt className="text-muted-foreground">Άνοιξαν την πρόσκληση</dt>
            <dd className="text-right tabular-nums text-foreground">{a.posterOpens}</dd>
            <dt className="text-muted-foreground">Άναψαν το φανάρι</dt>
            <dd className="text-right tabular-nums text-foreground">{a.lanternUses}</dd>
            <dt className="text-muted-foreground">Σημάδια που βρέθηκαν</dt>
            <dd className="text-right tabular-nums text-foreground">{a.marks}</dd>
            <dt className="text-muted-foreground">Ζητήθηκε σύνδεση για τη λύση</dt>
            <dd className="text-right tabular-nums text-foreground">{a.signInPrompts}</dd>
          </dl>
          <p className="font-sans text-xs leading-relaxed text-muted-foreground">
            Μόνο μετρήσεις. Όσοι δεν δέχτηκαν cookies δεν αναγνωρίζονται, και λύση μπορεί να ελέγξει μόνο όποιος έχει λογαριασμό.
          </p>
        </div>
      )}
    </Card>
  )
}

const RESULT_LABEL: Record<string, string> = {
  correct: "σωστό",
  close: "σωστά γράμματα, λάθος σειρά",
  wrong: "λάθος",
  locked: "χωρίς κλειδί",
}

function TimelineRow({ item }: { item: GtaTimelineItem }) {
  let icon = <UserRound className="size-3.5" aria-hidden="true" />
  let text: React.ReactNode = ""
  let tone = "text-muted-foreground"
  switch (item.kind) {
    case "visit":
      text = "Μπήκε στη σελίδα"
      break
    case "poster":
      icon = <ScrollText className="size-3.5" aria-hidden="true" />
      text = "Άνοιξε την πρόσκληση για πρώτη φορά"
      tone = "text-foreground"
      break
    case "lantern":
      icon = <Flame className="size-3.5" aria-hidden="true" />
      text = "Άναψε το φανάρι για πρώτη φορά"
      tone = "text-foreground"
      break
    case "mark":
      icon = <Flame className="size-3.5" aria-hidden="true" />
      text = `Βρήκε το σημάδι #${(item.mark ?? 0) + 1} (${item.count ?? "?"}/${INK_TOTAL})`
      tone = "text-foreground"
      break
    case "steps":
      icon = <Instagram className="size-3.5" aria-hidden="true" />
      text = (
        <>
          Επιβεβαίωσε τα βήματα στο Instagram ·{" "}
          <code className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">@{item.input ?? "?"}</code>
        </>
      )
      tone = "text-foreground"
      break
    case "key":
    case "phrase":
      icon = <KeyRound className="size-3.5" aria-hidden="true" />
      text = (
        <>
          {item.kind === "key" ? "Κλειδί" : "Μήνυμα"}:{" "}
          <code className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">{item.input ?? "(δεν κρατήθηκε)"}</code>{" "}
          <span className={item.result === "correct" ? "font-bold text-emerald-300" : "text-muted-foreground"}>
            · {RESULT_LABEL[item.result ?? ""] ?? item.result}
          </span>
          {item.kind === "phrase" && item.keyResult && (
            <span className="text-muted-foreground"> · κλειδί μαζί: {RESULT_LABEL[item.keyResult] ?? item.keyResult}</span>
          )}
        </>
      )
      tone = "text-foreground"
      break
    case "solved":
      icon = <Trophy className="size-3.5" aria-hidden="true" />
      text = "ΕΛΥΣΕ ΤΟΝ ΓΡΙΦΟ"
      tone = "font-bold text-emerald-300"
      break
    case "explanation":
      icon = <ScrollText className="size-3.5" aria-hidden="true" />
      text = "Έστειλε αιτιολόγηση για έλεγχο"
      tone = "font-bold text-brass"
      break
    case "review":
      icon = item.result === "approved" ? <Check className="size-3.5" aria-hidden="true" /> : <XIcon className="size-3.5" aria-hidden="true" />
      text = (
        <>
          {item.result === "approved" ? "Η αιτιολόγηση εγκρίθηκε" : "Η αιτιολόγηση απορρίφθηκε"}
          {item.input ? <span className="text-muted-foreground"> · «{item.input}»</span> : <span className="text-muted-foreground"> · χωρίς σημείωμα</span>}
        </>
      )
      tone = item.result === "approved" ? "font-bold text-emerald-300" : "text-foreground"
      break
    case "reset":
      icon = <RotateCcw className="size-3.5" aria-hidden="true" />
      text = "Μηδενισμός από admin"
      break
  }
  return (
    <li className="flex items-start gap-3 font-sans text-sm">
      <span className="w-36 shrink-0 tabular-nums text-xs leading-5 text-muted-foreground">{when(item.at)}</span>
      <span className={cn("mt-0.5 shrink-0", tone)}>{icon}</span>
      <span className={cn("min-w-0 break-words leading-5", tone)}>{text}</span>
    </li>
  )
}

function Timeline({ userId }: { userId: string }) {
  const { data, isLoading } = useSWR(["gta-timeline", userId], () => getGtaTimelineFor(userId), { refreshInterval: 20_000 })
  if (isLoading) {
    return (
      <p className="flex items-center gap-2 py-2 font-sans text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Φόρτωση...
      </p>
    )
  }
  if (!data?.length) return <p className="py-2 font-sans text-sm text-muted-foreground">Δεν υπάρχει ιστορικό.</p>
  return <ol className="flex flex-col gap-2 py-2">{data.map((item, i) => <TimelineRow key={`${item.at}-${i}`} item={item} />)}</ol>
}

function stage(p: GtaPlayerRow): { label: string; tone: string } {
  if (p.reviewStatus === "approved") return { label: "Εγκρίθηκε", tone: "bg-emerald-400/25 text-emerald-200" }
  if (p.reviewStatus === "pending") return { label: "Αιτιολόγηση σε έλεγχο", tone: "bg-brass/20 text-brass" }
  if (p.reviewStatus === "rejected") return { label: "Απορρίφθηκε", tone: "bg-destructive/15 text-destructive" }
  if (p.solvedAt) return { label: "Έλυσε", tone: "bg-emerald-400/15 text-emerald-300" }
  if (p.keyAt) return { label: "Σωστό κλειδί", tone: "bg-brass/15 text-brass" }
  if (p.keyTries > 0) return { label: "Ελέγχει λύσεις", tone: "bg-brass/10 text-brass" }
  if (p.stepsAt) return { label: "Βήματα IG ✓", tone: "bg-muted text-foreground" }
  if (p.marks > 0) return { label: `${p.marks}/${INK_TOTAL} σημάδια`, tone: "bg-muted text-foreground" }
  if (p.posterAt) return { label: "Άνοιξε την πρόσκληση", tone: "bg-muted text-muted-foreground" }
  return { label: "Μόνο επίσκεψη", tone: "bg-muted text-muted-foreground" }
}

function Players({ data, onReset }: { data: GtaAdminData; onReset: (p: GtaPlayerRow) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const q = query.trim().toLowerCase()
  const rows = q ? data.players.filter((p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)) : data.players
  return (
    <Card
      title={`ΠΑΙΚΤΕΣ ΜΕ ΛΟΓΑΡΙΑΣΜΟ (${data.players.length})`}
      action={
        <div className="relative w-36 shrink-0 sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Αναζήτηση..."
            aria-label="Αναζήτηση παίκτη"
            data-no-track
            className="w-full rounded-sm border border-border bg-background py-1.5 pl-8 pr-2 font-sans text-sm text-foreground outline-none focus:border-brass"
          />
        </div>
      }
    >
      {!rows.length ? (
        <p className="font-sans text-sm text-muted-foreground">Κανείς ακόμα.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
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
                  className="flex w-full flex-wrap items-center gap-x-3 gap-y-2 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass sm:gap-x-4"
                >
                  <span className="flex min-w-0 flex-1 basis-0 flex-col">
                    <span className="flex items-center gap-2 font-sans text-sm font-bold text-foreground">
                      {isWinner && <Trophy className="size-4 text-emerald-300" aria-label="Νικητής" />}
                      <span className="truncate">{p.name}</span>
                      {p.isAdmin && <span className="rounded-sm bg-muted px-1.5 text-[10px] text-muted-foreground">ADMIN</span>}
                    </span>
                    <span className="truncate font-sans text-xs text-muted-foreground">
                      {p.email}
                      {p.instagram && <> · @{p.instagram}</>}
                    </span>
                  </span>
                  <span className="order-3 flex w-full items-center gap-3 sm:order-none sm:w-auto sm:gap-4">
                    <span className={cn("shrink-0 rounded-sm px-2 py-1 font-sans text-xs font-bold", s.tone)}>{s.label}</span>
                    <span className="font-sans text-xs tabular-nums text-muted-foreground sm:w-28">
                      {p.keyTries} έλεγχοι · {p.phraseTries} μηνύματα
                    </span>
                  </span>
                  <span className="hidden w-40 font-sans text-xs tabular-nums text-muted-foreground md:block">
                    {p.solvedAt ? `Έλυσε ${when(p.solvedAt)}` : `Τελ. ${when(p.lastSeenAt || p.firstSeenAt)}`}
                  </span>
                  <ChevronDown className={cn("order-2 size-4 shrink-0 text-muted-foreground transition-transform sm:order-none", isOpen && "rotate-180")} aria-hidden="true" />
                </button>
                {isOpen && (
                  <div className="mb-3 rounded-sm border border-border bg-background/60 px-3">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 border-b border-border py-2 font-sans text-xs md:grid-cols-4">
                      <div><dt className="text-muted-foreground">Πρώτη επίσκεψη</dt><dd className="tabular-nums text-foreground">{when(p.firstSeenAt || null)}</dd></div>
                      <div><dt className="text-muted-foreground">Όλα τα σημάδια</dt><dd className="tabular-nums text-foreground">{when(p.allMarksAt)}</dd></div>
                      <div><dt className="text-muted-foreground">Βήματα Instagram</dt><dd className="tabular-nums text-foreground">{when(p.stepsAt)}</dd></div>
                      <div><dt className="text-muted-foreground">Instagram</dt><dd className="text-foreground">{p.instagram ? `@${p.instagram}` : "—"}</dd></div>
                      <div><dt className="text-muted-foreground">Σωστό κλειδί</dt><dd className="tabular-nums text-foreground">{when(p.keyAt)}</dd></div>
                      <div><dt className="text-muted-foreground">Έλυσε</dt><dd className="tabular-nums text-foreground">{when(p.solvedAt)}</dd></div>
                    </dl>
                    <Timeline userId={p.userId} />
                    <div className="flex justify-end border-t border-border py-2">
                      <button
                        type="button"
                        onClick={() => onReset(p)}
                        className="inline-flex items-center gap-1.5 font-sans text-xs font-bold text-destructive hover:underline"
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
    </Card>
  )
}

export function AdminGtaPanel() {
  const { data, isLoading, mutate } = useSWR("gta-admin", () => getGtaAdminData(), { refreshInterval: 20_000 })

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

  return (
    <div className="flex flex-col gap-4">
      <a
        href="/gta-giveaway"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 self-start rounded-sm border border-border px-3 py-2 font-sans text-sm font-bold text-foreground transition hover:border-brass hover:text-brass"
      >
        <Eye className="size-4" aria-hidden="true" />
        Προεπισκόπηση όλων των popup και απαντήσεων (κουμπί «Admin» κάτω αριστερά στη σελίδα)
      </a>
      <Submissions data={data} onChange={() => mutate()} />
      <WinnerCard data={data} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Funnel data={data} />
        <Anonymous data={data} />
      </div>
      <Players data={data} onReset={onReset} />
      <p className="font-sans text-[11px] text-muted-foreground">
        Ανανεώνεται κάθε 20 δευτερόλεπτα · τελευταία {when(data.takenAt)}. Από τις 4 Δεκεμβρίου κλειδί και μήνυμα ελέγχονται μαζί (4 έλεγχοι την ώρα): κάθε έλεγχος γράφει μια γραμμή «Κλειδί» και μια «Μήνυμα».
      </p>
    </div>
  )
}
