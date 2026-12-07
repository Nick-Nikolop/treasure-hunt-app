"use client"

import { Check, Gavel, KeyRound, Loader2, RotateCcw, X } from "lucide-react"
import { useState } from "react"
import { adminSetPenalty } from "@/app/admin/ai-tracker-actions"
import { adminResetGtaQuota } from "@/app/admin/gta-actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import type { PenaltyRow } from "@/lib/carnival-intro/account"
import type { KeyQuota } from "@/lib/carnival-intro/limits"
import type { GtaPlayerRow } from "@/lib/gta-giveaway/progress"
import { cn } from "@/lib/utils"
import { when } from "./admin-gta-shared"

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("el-GR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Athens" })

/** «2/4 · πίσω 14:35» — what the player has right now. */
export function quotaText(q: KeyQuota | undefined): string {
  if (!q) return "—"
  const limit = q.limit ?? 4
  const left = `${q.remaining}/${limit}${q.daily ? " σήμερα" : ""}`
  if (!q.nextAt) return `${left} · γεμάτο`
  return `${left} · πίσω ${q.daily ? "τα μεσάνυχτα" : clock(q.nextAt)}`
}

/** Compact chips for the collapsed player row. */
export function QuotaChips({ quota, penalty }: { quota?: KeyQuota; penalty?: PenaltyRow }) {
  return (
    <>
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5",
          quota && quota.remaining === 0 ? "bg-destructive/15 text-destructive" : "bg-muted text-foreground/80",
        )}
      >
        <KeyRound className="size-3" aria-hidden="true" />
        {quotaText(quota)}
      </span>
      {penalty?.active && <span className="rounded-sm bg-destructive px-1.5 py-0.5 font-bold text-background">ΠΟΙΝΗ 3/μέρα</span>}
    </>
  )
}

function Step({ label, at, after }: { label: string; at: string | null; after: string | null }) {
  const done = !!at && (!after || at >= after)
  return (
    <li className="flex items-center gap-2">
      <span
        className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", done ? "bg-emerald-400/20 text-emerald-300" : "bg-muted text-muted-foreground")}
        aria-hidden="true"
      >
        {done ? <Check className="size-3" /> : <X className="size-3" />}
      </span>
      <span className="text-foreground">{label}</span>
      <span className="ml-auto tabular-nums text-muted-foreground">{done ? when(at) : "όχι ακόμα"}</span>
    </li>
  )
}

const SOURCE: Record<string, string> = { auto: "αυτόματα (κλειδί από brute force)", admin: "από admin" }

/** Expanded player: checks left, reset, penalty and how far they got with the notice. */
export function QuotaPanel({
  player,
  quota,
  penalty,
  onChange,
}: {
  player: GtaPlayerRow
  quota?: KeyQuota
  penalty?: PenaltyRow
  onChange: () => void
}) {
  const [busy, setBusy] = useState<"reset" | "penalty" | null>(null)
  const active = !!penalty?.active

  const reset = async () => {
    if (!window.confirm(`Επαναφορά ελέγχων για ${player.name}; Θα έχει ξανά όλους τους ελέγχους αμέσως (το ιστορικό μένει).`)) return
    setBusy("reset")
    const ok = await adminResetGtaQuota(player.userId).catch(() => false)
    track(EV.adminGta, { action: "quota_reset", ok, penalized: active })
    setBusy(null)
    onChange()
  }

  const togglePenalty = async () => {
    const ok = window.confirm(
      active
        ? `Άρση ποινής για ${player.name}; Επιστρέφει αμέσως στους 4 ελέγχους την ώρα.`
        : `Τιμωρία για ${player.name}; Από αυτή τη στιγμή έχει 3 ελέγχους τη μέρα (ισχύει αμέσως, χωρίς να χρειαστεί να δει το pop-up) και θα δει το pop-up με το βίντεο.`,
    )
    if (!ok) return
    setBusy("penalty")
    await adminSetPenalty(player.userId, !active).catch(() => null)
    track(EV.adminGta, { action: active ? "unpenalize" : "penalize" })
    setBusy(null)
    onChange()
  }

  const button =
    "inline-flex min-h-10 items-center gap-1.5 rounded-sm border px-3 font-sans text-xs font-bold transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"

  return (
    <div className="flex flex-col gap-3 border-b border-border py-3 font-sans text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-bold tracking-[0.16em] text-muted-foreground">ΕΛΕΓΧΟΙ</p>
          <p className="text-sm text-foreground">
            <strong className="tabular-nums">{quota ? `${quota.remaining} από ${quota.limit ?? 4}` : "—"}</strong>{" "}
            {quota?.daily ? "για σήμερα (ποινή)" : "αυτή την ώρα"}
          </p>
          <p className="text-muted-foreground">
            {!quota?.nextAt
              ? "Όλοι διαθέσιμοι."
              : quota.daily
                ? `Επαναφορά τα μεσάνυχτα (${when(quota.nextAt)}).`
                : `Επαναφορά στις ${clock(quota.nextAt)}.`}
            {penalty?.quotaResetAt && ` Τελευταία επαναφορά από admin: ${when(penalty.quotaResetAt)}.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={reset} disabled={!!busy} data-track="admin-gta-quota-reset" className={cn(button, "border-border text-foreground hover:border-brass hover:text-brass")}>
            {busy === "reset" ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <RotateCcw className="size-3.5" aria-hidden="true" />}
            Επαναφορά ελέγχων
          </button>
          <button
            type="button"
            onClick={togglePenalty}
            disabled={!!busy}
            data-track="admin-gta-penalty"
            className={cn(
              button,
              active ? "border-destructive bg-destructive/15 text-destructive hover:bg-destructive/25" : "border-border text-muted-foreground hover:border-destructive hover:text-destructive",
            )}
          >
            {busy === "penalty" ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Gavel className="size-3.5" aria-hidden="true" />}
            {active ? "Άρση ποινής" : "Τιμωρία (3/μέρα)"}
          </button>
        </div>
      </div>

      {penalty?.noticeAt && (
        <div className="flex flex-col gap-2 rounded-sm border border-border bg-card/40 p-3">
          <p className="font-bold tracking-[0.16em] text-muted-foreground">
            {active ? "ΠΟΙΝΗ ΕΝΕΡΓΗ" : penalty.liftedAt ? "ΠΟΙΝΗ ΑΡΘΗΚΕ" : "ΕΙΔΟΠΟΙΗΣΗ BRUTE FORCE"}
          </p>
          <p className="leading-relaxed text-muted-foreground">
            {penalty.penalizedAt && <>Από {when(penalty.penalizedAt)}, {SOURCE[penalty.source ?? ""] ?? penalty.source}. </>}
            {penalty.liftedAt && !active && <>Άρση {when(penalty.liftedAt)}. </>}
            Ειδοποιήσεις: {penalty.count}.
          </p>
          <ul className="flex flex-col gap-1.5" aria-label="Πόσο προχώρησε με το pop-up">
            <Step label="Του βγήκε η ειδοποίηση" at={penalty.noticeAt} after={null} />
            <Step label="Είδε το pop-up" at={penalty.shownAt} after={penalty.noticeAt} />
            <Step label="Ξεκίνησε το βίντεο" at={penalty.videoStartAt} after={penalty.noticeAt} />
            <Step label="Είδε το βίντεο ως το τέλος" at={penalty.videoEndAt} after={penalty.noticeAt} />
            <Step label="Πάτησε «Oops, ΟΚ καταλαβαίνω.»" at={penalty.ackAt} after={penalty.noticeAt} />
          </ul>
        </div>
      )}
    </div>
  )
}
