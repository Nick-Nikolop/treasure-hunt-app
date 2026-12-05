"use client"

import useSWR from "swr"
import { Check, Eye, Flame, Instagram, KeyRound, Loader2, MessageSquareText, RotateCcw, ScrollText, Trophy, X as XIcon } from "lucide-react"
import { getGtaTimelineFor } from "@/app/admin/gta-actions"
import { INK_TOTAL } from "@/lib/carnival-intro/poster"
import type { GtaTimelineItem } from "@/lib/gta-giveaway/progress"
import { cn } from "@/lib/utils"

/** Exact time to the second: the winner is decided by it. */
export function when(iso: string | null | undefined): string {
  if (!iso) return "—"
  return new Date(iso).toLocaleString("el-GR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
}

export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("el-GR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
}

export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "—"
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000)
  if (s < 60) return "μόλις τώρα"
  const m = Math.floor(s / 60)
  if (m < 60) return m === 1 ? "πριν από 1 λεπτό" : `πριν από ${m} λεπτά`
  const h = Math.floor(m / 60)
  if (h < 24) return h === 1 ? "πριν από 1 ώρα" : `πριν από ${h} ώρες`
  const d = Math.floor(h / 24)
  return d === 1 ? "πριν από 1 μέρα" : `πριν από ${d} μέρες`
}

/** «Σήμερα», «Χθες» or the date, for day headers in the log. */
export function dayLabel(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(Date.now() - 86400_000)
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  if (same(d, today)) return "Σήμερα"
  if (same(d, yesterday)) return "Χθες"
  return d.toLocaleDateString("el-GR", { weekday: "long", day: "numeric", month: "long" })
}

export const RESULT_LABEL: Record<string, string> = {
  correct: "σωστό",
  close: "σωστά γράμματα, λάθος σειρά",
  wrong: "λάθος",
  locked: "χωρίς κλειδί",
}

export type Tone = "muted" | "plain" | "good" | "bad" | "warn"

export const TONE_BADGE: Record<Tone, string> = {
  muted: "bg-muted text-muted-foreground",
  plain: "bg-muted text-foreground",
  good: "bg-emerald-400/20 text-emerald-300",
  bad: "bg-destructive/15 text-destructive",
  warn: "bg-brass/20 text-brass",
}

export function Code({ children }: { children: React.ReactNode }) {
  return <code className="break-all rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">{children}</code>
}

export function ResultTag({ result }: { result?: string }) {
  if (!result) return null
  const ok = result === "correct"
  return (
    <span className={cn("rounded-sm px-1.5 py-0.5 font-sans text-[11px] font-bold", ok ? "bg-emerald-400/20 text-emerald-300" : "bg-destructive/15 text-destructive")}>
      {RESULT_LABEL[result] ?? result}
    </span>
  )
}

/** Icon, tone and sentence for one history line. Shared by the per-player timeline and the global log. */
export function describe(item: GtaTimelineItem & { keyInput?: string }): { icon: React.ReactNode; tone: Tone; title: string; body?: React.ReactNode } {
  const i = "size-4"
  switch (item.kind) {
    case "visit":
      return { icon: <Eye className={i} aria-hidden="true" />, tone: "muted", title: "Μπήκε στη σελίδα" }
    case "poster":
      return { icon: <ScrollText className={i} aria-hidden="true" />, tone: "plain", title: "Άνοιξε την πρόσκληση για πρώτη φορά" }
    case "lantern":
      return { icon: <Flame className={i} aria-hidden="true" />, tone: "plain", title: "Άναψε το φανάρι για πρώτη φορά" }
    case "mark":
      return {
        icon: <Flame className={i} aria-hidden="true" />,
        tone: (item.count ?? 0) >= INK_TOTAL ? "warn" : "plain",
        title: `Βρήκε το σημάδι #${(item.mark ?? 0) + 1} · ${item.count ?? "?"}/${INK_TOTAL}`,
      }
    case "steps":
      return {
        icon: <Instagram className={i} aria-hidden="true" />,
        tone: "plain",
        title: "Επιβεβαίωσε τα βήματα στο Instagram",
        body: <Code>@{item.input ?? "?"}</Code>,
      }
    case "key":
      return {
        icon: <KeyRound className={i} aria-hidden="true" />,
        tone: item.result === "correct" ? "good" : "bad",
        title: "Έλεγχος κλειδιού",
        body: (
          <span className="flex flex-wrap items-center gap-1.5">
            <Code>{item.input ?? "(δεν κρατήθηκε)"}</Code>
            <ResultTag result={item.result} />
          </span>
        ),
      }
    case "phrase":
      return {
        icon: <MessageSquareText className={i} aria-hidden="true" />,
        tone: item.result === "correct" && item.keyResult === "correct" ? "good" : item.result === "correct" ? "warn" : "bad",
        title: "Έλεγχος λύσης",
        body: (
          <span className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-2 rounded-sm border border-border bg-background/40 p-2.5">
            <span className="font-sans text-[10px] font-bold tracking-chip text-muted-foreground">ΜΗΝΥΜΑ</span>
            <span className="flex min-w-0 flex-wrap items-center gap-1.5">
              <Code>{item.input ?? "(δεν κρατήθηκε)"}</Code>
              <ResultTag result={item.result} />
            </span>
            {(item.keyInput || item.keyResult) && (
              <>
                <span className="font-sans text-[10px] font-bold tracking-chip text-muted-foreground">ΚΛΕΙΔΙ</span>
                <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {item.keyInput ? <Code>{item.keyInput}</Code> : <span className="font-sans text-xs text-muted-foreground">(δεν κρατήθηκε)</span>}
                  <ResultTag result={item.keyResult} />
                </span>
              </>
            )}
          </span>
        ),
      }
    case "solved":
      return { icon: <Trophy className={i} aria-hidden="true" />, tone: "good", title: "ΕΛΥΣΕ ΤΟΝ ΓΡΙΦΟ" }
    case "explanation":
      return { icon: <ScrollText className={i} aria-hidden="true" />, tone: "warn", title: "Έστειλε αιτιολόγηση για έλεγχο" }
    case "review":
      return {
        icon: item.result === "approved" ? <Check className={i} aria-hidden="true" /> : <XIcon className={i} aria-hidden="true" />,
        tone: item.result === "approved" ? "good" : "bad",
        title: item.result === "approved" ? "Η αιτιολόγηση εγκρίθηκε" : "Η αιτιολόγηση απορρίφθηκε",
        body: <span className="font-sans text-xs text-muted-foreground">{item.input ? `«${item.input}»` : "Χωρίς σημείωμα"}</span>,
      }
    case "reset":
      return { icon: <RotateCcw className={i} aria-hidden="true" />, tone: "muted", title: "Μηδενισμός από admin" }
  }
}

function TimelineRow({ item }: { item: GtaTimelineItem }) {
  const d = describe(item)
  return (
    <li className="flex items-start gap-3">
      <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full", TONE_BADGE[d.tone])}>{d.icon}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className={cn("font-sans text-sm leading-5", d.tone === "muted" ? "text-muted-foreground" : "text-foreground", d.tone === "good" && "font-bold text-emerald-300")}>
            {d.title}
          </span>
          <span className="font-sans text-[11px] tabular-nums text-muted-foreground">{when(item.at)}</span>
        </div>
        {d.body}
      </div>
    </li>
  )
}

/** One account's whole history, newest first. */
export function Timeline({ userId }: { userId: string }) {
  const { data, isLoading } = useSWR(["gta-timeline", userId], () => getGtaTimelineFor(userId), { refreshInterval: 20_000 })
  if (isLoading) {
    return (
      <p className="flex items-center gap-2 py-3 font-sans text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Φόρτωση...
      </p>
    )
  }
  if (!data?.length) return <p className="py-3 font-sans text-sm text-muted-foreground">Δεν υπάρχει ιστορικό.</p>
  const items = [...data].reverse()
  return (
    <ol className="flex flex-col gap-3 py-3">
      {items.map((item, i) => (
        <TimelineRow key={`${item.at}-${i}`} item={item} />
      ))}
    </ol>
  )
}

/** Pill used for every filter in the tab. */
export function Pill({
  active,
  onClick,
  children,
  count,
  track: trackId,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
  count?: number
  track?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-track={trackId}
      className={cn(
        "inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 font-sans text-xs font-bold transition",
        active ? "border-brass bg-brass text-background" : "border-border text-muted-foreground hover:border-brass/60 hover:text-foreground",
      )}
    >
      {children}
      {count !== undefined && (
        <span className={cn("rounded-full px-1.5 tabular-nums", active ? "bg-background/20" : "bg-muted text-foreground")}>{count}</span>
      )}
    </button>
  )
}

/** Horizontally scrolling row of pills that bleeds to the screen edge on phones. */
export function PillRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-sans text-[11px] font-bold tracking-chip text-muted-foreground">{label}</span>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
        {children}
      </div>
    </div>
  )
}
