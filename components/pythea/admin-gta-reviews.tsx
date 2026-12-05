"use client"

import { useState, useTransition } from "react"
import { Check, Clock, Hourglass, Instagram, Loader2, PenLine, ScrollText, X } from "lucide-react"
import { adminReviewGta, type GtaAdminData } from "@/app/admin/gta-actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { REVIEW_REASON_MAX } from "@/lib/gta-giveaway/config"
import type { GtaReviewStatus, GtaSubmission } from "@/lib/gta-giveaway/progress"
import { cn } from "@/lib/utils"

function when(iso: string | null): string {
  if (!iso) return "—"
  return new Date(iso).toLocaleString("el-GR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
}

export function ReviewChip({ status }: { status: GtaReviewStatus | null }) {
  if (!status) return <span className="rounded-sm bg-muted px-1.5 font-sans text-[10px] font-bold text-muted-foreground">ΧΩΡΙΣ ΑΙΤΙΟΛΟΓΗΣΗ</span>
  const map = {
    pending: { label: "ΣΕ ΕΛΕΓΧΟ", cls: "bg-brass/20 text-brass" },
    approved: { label: "ΕΓΚΡΙΘΗΚΕ", cls: "bg-emerald-400/20 text-emerald-300" },
    rejected: { label: "ΑΠΟΡΡΙΦΘΗΚΕ", cls: "bg-destructive/15 text-destructive" },
  } as const
  const m = map[status]
  return <span className={cn("rounded-sm px-1.5 font-sans text-[10px] font-bold", m.cls)}>{m.label}</span>
}

type Decision = "approved" | "rejected"

function Composer({ submission, decision, onCancel, onDone }: { submission: GtaSubmission; decision: Decision; onCancel: () => void; onDone: () => void }) {
  const [reason, setReason] = useState(decision === submission.review.status ? (submission.review.reason ?? "") : "")
  const [failed, setFailed] = useState(false)
  const [pending, startTransition] = useTransition()
  const approve = decision === "approved"

  const confirm = () => {
    setFailed(false)
    startTransition(async () => {
      const ok = await adminReviewGta(submission.userId, decision, reason)
      track(EV.adminGta, { action: decision, ok, withReason: !!reason.trim() })
      if (!ok) {
        setFailed(true)
        return
      }
      onDone()
    })
  }

  return (
    <div className={cn("flex flex-col gap-3 rounded-sm border p-3", approve ? "border-emerald-400/50 bg-emerald-400/5" : "border-destructive/50 bg-destructive/5")}>
      <label htmlFor={`gta-reason-${submission.userId}`} className="font-sans text-xs font-bold tracking-chip text-foreground">
        {approve ? "ΣΗΜΕΙΩΜΑ ΠΡΟΣ ΤΟΝ ΠΑΙΚΤΗ (ΠΡΟΑΙΡΕΤΙΚΟ)" : "ΑΙΤΙΟΛΟΓΗΣΗ ΑΠΟΡΡΙΨΗΣ (ΠΡΟΑΙΡΕΤΙΚΗ)"}
      </label>
      <textarea
        id={`gta-reason-${submission.userId}`}
        value={reason}
        onChange={(e) => setReason(e.target.value.slice(0, REVIEW_REASON_MAX))}
        rows={3}
        maxLength={REVIEW_REASON_MAX}
        placeholder={approve ? "π.χ. Πολύ καθαρή εξήγηση. Θα σου στείλουμε μήνυμα στο Instagram." : "π.χ. Δεν εξηγείς πώς βρήκες το πρώτο κλειδί."}
        data-no-track
        className="w-full resize-y rounded-sm border border-border bg-background px-3 py-2 font-sans text-sm leading-relaxed text-foreground outline-none focus:border-brass"
      />
      <p className="font-sans text-xs leading-relaxed text-muted-foreground">
        Ο παίκτης παίρνει ειδοποίηση {reason.trim() ? "με αυτό το κείμενο" : "χωρίς σχόλιο"}. {reason.length}/{REVIEW_REASON_MAX}
      </p>
      {failed && <p className="font-sans text-sm text-destructive">Η απόφαση δεν αποθηκεύτηκε. Δοκίμασε ξανά.</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 rounded-sm border border-border px-4 font-sans text-sm font-bold text-muted-foreground transition hover:text-foreground"
        >
          Ακύρωση
        </button>
        <button
          type="button"
          onClick={confirm}
          disabled={pending}
          data-track={approve ? "admin-gta-approve-confirm" : "admin-gta-reject-confirm"}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-4 font-sans text-sm font-bold transition disabled:opacity-50",
            approve ? "bg-emerald-400 text-background hover:brightness-110" : "bg-destructive text-background hover:brightness-110",
          )}
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : approve ? <Check className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
          {approve ? "Επιβεβαίωση αποδοχής" : "Επιβεβαίωση απόρριψης"}
        </button>
      </div>
    </div>
  )
}

function SubmissionCard({ s, isWinner, onChange }: { s: GtaSubmission; isWinner: boolean; onChange: () => void }) {
  const [decision, setDecision] = useState<Decision | null>(null)
  const [changing, setChanging] = useState(false)
  const r = s.review
  const waiting = r.status === "pending"
  const showActions = waiting || changing

  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-sm border p-4",
        waiting ? "border-brass/60 bg-brass/5" : isWinner ? "border-emerald-400/60 bg-emerald-400/5" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="flex flex-wrap items-center gap-2 font-sans text-sm font-bold text-foreground">
            <span className="rounded-sm bg-muted px-1.5 font-sans text-[11px] tabular-nums text-muted-foreground">#{s.rank}</span>
            <span className="truncate">{s.name}</span>
            <ReviewChip status={r.status} />
            {isWinner && <span className="rounded-sm bg-emerald-400 px-1.5 font-sans text-[10px] font-black text-background">ΝΙΚΗΤΗΣ</span>}
            {s.isAdmin && <span className="rounded-sm bg-muted px-1.5 text-[10px] text-muted-foreground">ADMIN · ΔΟΚΙΜΗ</span>}
          </p>
          <p className="truncate font-sans text-xs text-muted-foreground">{s.email}</p>
          {s.instagram ? (
            <a
              href={`https://www.instagram.com/${s.instagram}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 self-start font-sans text-xs font-bold text-brass underline-offset-4 hover:underline"
            >
              <Instagram className="size-3.5" aria-hidden="true" />@{s.instagram}
            </a>
          ) : (
            <p className="font-sans text-xs text-destructive">Χωρίς Instagram</p>
          )}
        </div>
        <dl className="grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 font-sans text-xs tabular-nums">
          <dt className="flex items-center gap-1 text-muted-foreground"><Clock className="size-3" aria-hidden="true" /> Έλυσε</dt>
          <dd className="text-foreground">{when(s.solvedAt)}</dd>
          <dt className="flex items-center gap-1 text-muted-foreground"><ScrollText className="size-3" aria-hidden="true" /> Έστειλε</dt>
          <dd className="text-foreground">{when(r.submittedAt)}</dd>
          {r.reviewedAt && (
            <>
              <dt className="text-muted-foreground">Απόφαση</dt>
              <dd className="text-foreground">
                {when(r.reviewedAt)}
                {s.reviewedBy ? ` · ${s.reviewedBy}` : ""}
              </dd>
            </>
          )}
        </dl>
      </div>

      <blockquote className="whitespace-pre-wrap break-words rounded-sm border border-border bg-background/60 px-3 py-2.5 font-sans text-sm leading-relaxed text-foreground">
        {r.explanation}
      </blockquote>

      {!waiting && (
        <p className="font-sans text-sm text-muted-foreground">
          {r.reason ? (
            <>
              Σημείωμα προς τον παίκτη: <span className="text-foreground">«{r.reason}»</span>
            </>
          ) : (
            "Χωρίς σημείωμα προς τον παίκτη."
          )}{" "}
          {r.seen ? "Το είδε." : "Δεν το έχει δει ακόμα."}
        </p>
      )}

      {decision ? (
        <Composer
          submission={s}
          decision={decision}
          onCancel={() => setDecision(null)}
          onDone={() => {
            setDecision(null)
            setChanging(false)
            onChange()
          }}
        />
      ) : showActions ? (
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          {changing && (
            <button
              type="button"
              onClick={() => setChanging(false)}
              className="col-span-2 min-h-11 rounded-sm px-4 font-sans text-sm font-bold text-muted-foreground hover:text-foreground sm:col-span-1"
            >
              Ακύρωση
            </button>
          )}
          <button
            type="button"
            onClick={() => setDecision("rejected")}
            data-track="admin-gta-reject"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-destructive/60 px-4 font-sans text-sm font-bold text-destructive transition hover:bg-destructive/10"
          >
            <X className="size-4" aria-hidden="true" /> Απόρριψη
          </button>
          <button
            type="button"
            onClick={() => setDecision("approved")}
            data-track="admin-gta-approve"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-emerald-400 px-4 font-sans text-sm font-bold text-background transition hover:brightness-110"
          >
            <Check className="size-4" aria-hidden="true" /> Αποδοχή
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setChanging(true)}
          className="inline-flex min-h-10 items-center gap-1.5 self-end font-sans text-xs font-bold text-muted-foreground hover:text-foreground"
        >
          <PenLine className="size-3.5" aria-hidden="true" /> Αλλαγή απόφασης
        </button>
      )}
    </li>
  )
}

/** Explanations sent after a correct answer: waiting ones first, each approved or rejected with an optional note. */
export function Submissions({ data, onChange }: { data: GtaAdminData; onChange: () => void }) {
  const list = data.submissions
  const waiting = list.filter((s) => s.review.status === "pending").length
  return (
    <section className={cn("rounded-sm border p-4 md:p-5", waiting ? "border-2 border-brass/70 bg-brass/5" : "border-border bg-card/40")}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-sans text-xs font-bold tracking-chip text-foreground">
          <Hourglass className={cn("size-4", waiting ? "text-brass" : "text-muted-foreground")} aria-hidden="true" />
          ΑΙΤΙΟΛΟΓΗΣΕΙΣ ({list.length})
        </h3>
        {waiting > 0 && (
          <span className="rounded-sm bg-brass px-2 py-1 font-sans text-xs font-black text-background">{waiting} ΠΕΡΙΜΕΝΟΥΝ ΑΠΟΦΑΣΗ</span>
        )}
      </div>
      {!list.length ? (
        <p className="font-sans text-sm text-muted-foreground">
          Κανείς δεν έχει στείλει ακόμα αιτιολόγηση. Όποιος λύσει τον γρίφο γράφει πώς τον έλυσε, και εδώ την εγκρίνεις ή την απορρίπτεις.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((s) => (
            <SubmissionCard key={s.userId} s={s} isWinner={data.winner?.userId === s.userId} onChange={onChange} />
          ))}
        </ul>
      )}
      <p className="mt-3 font-sans text-[11px] leading-relaxed text-muted-foreground">
        Ο αριθμός δίπλα στο όνομα είναι η σειρά λύσης. Νικητής είναι ο πρώτος σε σειρά λύσης που εγκρίνεται (όχι admin). Μετά από απόρριψη ο παίκτης μπορεί να γράψει ξανά.
      </p>
    </section>
  )
}
