"use client"

import { AnimatePresence, motion } from "framer-motion"
import { CheckCircle2, ChevronDown, Hourglass, Instagram, Loader2, PenLine, Send, XCircle } from "lucide-react"
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react"
import { ackMyGtaReview, sendGtaExplanation } from "@/app/gta-giveaway/actions"
import { useMyGtaReview } from "@/components/gta-giveaway/review-notice"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { EXPLANATION_MAX, EXPLANATION_MIN } from "@/lib/gta-giveaway/config"
import type { GtaReview } from "@/lib/gta-giveaway/progress"
import { cn } from "@/lib/utils"
import { EASE } from "./palette"
import { formatSolvedAt } from "./phrase-reveal"

export type ExplanationPreview = "form" | "pending" | "approved" | "rejected-reason" | "rejected-none"

const SAMPLE_TEXT =
  "Άνοιξα την πρόσκληση και πέρασα το φανάρι πάνω της μέχρι να φανούν όλα τα σημάδια. Από αυτά έβγαλα το πρώτο κλειδί και μετά αποκρυπτογράφησα το μήνυμα γράμμα γράμμα."

function previewReview(kind: ExplanationPreview): GtaReview | null {
  if (kind === "form") return null
  const now = new Date().toISOString()
  const base = { explanation: SAMPLE_TEXT, submittedAt: now, seen: true }
  if (kind === "pending") return { ...base, status: "pending", reason: null, reviewedAt: null }
  if (kind === "approved") return { ...base, status: "approved", reason: "Πολύ καθαρή εξήγηση. Θα σου στείλουμε μήνυμα στο Instagram.", reviewedAt: now }
  if (kind === "rejected-reason")
    return { ...base, status: "rejected", reason: "Δεν εξηγείς πώς βρήκες το πρώτο κλειδί. Γράψε μας και αυτό το κομμάτι.", reviewedAt: now }
  return { ...base, status: "rejected", reason: null, reviewedAt: null }
}

function Shell({ children, tone = "gold" }: { children: React.ReactNode; tone?: "gold" | "muted" }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.45, ease: EASE }}
      className={cn(
        "flex w-full flex-col gap-4 border bg-[var(--ci-night)]/70 p-5 text-left sm:p-6",
        tone === "gold" ? "border-[var(--ci-gold)]/45" : "border-[var(--ci-cream)]/20",
      )}
    >
      {children}
    </motion.div>
  )
}

function Badge({ icon, label, filled = false }: { icon: React.ReactNode; label: string; filled?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 self-start rounded-full px-3 py-1 font-sans text-[11px] font-bold uppercase tracking-[0.24em]",
        filled ? "bg-[var(--ci-gold)] text-[var(--ci-night)]" : "border border-[var(--ci-gold)]/45 text-[var(--ci-gold)]",
      )}
    >
      {icon}
      {label}
    </span>
  )
}

function TeamNote({ reason }: { reason: string }) {
  return (
    <figure className="flex flex-col gap-1.5 border-l-2 border-[var(--ci-gold)]/60 bg-[var(--ci-ash)] px-4 py-3">
      <figcaption className="font-sans text-[11px] font-bold uppercase tracking-[0.24em] text-[var(--ci-gold)]">Σημείωμα της ομάδας</figcaption>
      <blockquote className="whitespace-pre-wrap text-pretty font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/90">{reason}</blockquote>
    </figure>
  )
}

function SentText({ text, onOpen }: { text: string; onOpen?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o)
          if (!open) onOpen?.()
        }}
        aria-expanded={open}
        className="inline-flex min-h-10 items-center gap-2 self-start font-sans text-sm font-bold text-[var(--ci-gold)] underline decoration-[var(--ci-gold)]/40 underline-offset-4 transition hover:decoration-[var(--ci-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
      >
        {open ? "Κρύψε τι έγραψες" : "Δες τι έγραψες"}
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden whitespace-pre-wrap border border-[var(--ci-cream)]/10 bg-[var(--ci-ash)] px-4 py-3 font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/75"
          >
            {text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * After a correct answer the player writes how they solved it. Admins approve or reject it (with or without a note)
 * and the decision shows here and as a notice anywhere on the site.
 */
export function ExplanationBox({
  initial,
  instagram,
  preview,
}: {
  initial: GtaReview | null
  instagram?: string | null
  /** Admin preview: shows one state with sample data and never touches the server. */
  preview?: ExplanationPreview
}) {
  const live = useMyGtaReview(!preview, initial)
  const [previewState, setPreviewState] = useState<GtaReview | null>(() => (preview ? previewReview(preview) : null))
  useEffect(() => {
    if (preview) setPreviewState(previewReview(preview))
  }, [preview])
  const review = preview ? previewState : (live.data ?? null)

  const [rewriting, setRewriting] = useState(false)
  const [text, setText] = useState("")
  const [error, setError] = useState<"short" | "closed" | "auth" | "network" | null>(null)
  const [pending, startTransition] = useTransition()
  const handle = instagram?.replace(/^@+/, "").trim()

  // Reading the decision here counts as seeing it: the site-wide notice will not show it again.
  const acked = useRef<string | null>(null)
  useEffect(() => {
    if (preview || !review || review.status === "pending" || review.seen || acked.current === review.reviewedAt) return
    acked.current = review.reviewedAt
    ackMyGtaReview().catch(() => {})
    live.mutate({ ...review, seen: true }, { revalidate: false })
  }, [preview, review]) // eslint-disable-line react-hooks/exhaustive-deps

  const writing = !review || (review.status === "rejected" && rewriting)
  const length = text.trim().length

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (pending) return
    if (length < EXPLANATION_MIN) {
      setError("short")
      return
    }
    setError(null)
    if (preview) {
      track(EV.carnivalExplanation, { action: "submit", length, preview: true })
      setPreviewState({ status: "pending", explanation: text.trim(), submittedAt: new Date().toISOString(), reason: null, reviewedAt: null, seen: true })
      setRewriting(false)
      return
    }
    startTransition(async () => {
      try {
        const res = await sendGtaExplanation(text)
        if (!res.ok) {
          setError(res.reason)
          track(EV.carnivalExplanation, { action: "error", reason: res.reason })
          return
        }
        track(EV.carnivalExplanation, { action: "submit", length })
        setRewriting(false)
        live.mutate(res.review, { revalidate: false })
      } catch {
        setError("network")
        track(EV.carnivalExplanation, { action: "error", reason: "network" })
      }
    })
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <AnimatePresence mode="wait" initial={false}>
        {writing ? (
          <Shell key="form">
            {review?.status === "rejected" && (
              <div className="flex flex-col gap-3 border-b border-[var(--ci-cream)]/10 pb-4">
                <Badge icon={<XCircle className="size-3.5" aria-hidden="true" />} label="Απορρίφθηκε" />
                {review.reason ? <TeamNote reason={review.reason} /> : null}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <p className="font-sans text-xs font-bold uppercase tracking-[0.32em] text-[var(--ci-gold)]">Ένα τελευταίο βήμα</p>
              <h3 className="text-balance font-serif text-2xl font-bold leading-tight text-[var(--ci-cream)] sm:text-3xl">
                {review?.status === "rejected" ? "Γράψε ξανά πώς το έλυσες" : "Πες μας πώς το έλυσες"}
              </h3>
              <p className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/75">
                Με δικά σου λόγια: πού βρήκες το πρώτο κλειδί, τι σου έδειξαν τα σημάδια και πώς αποκρυπτογράφησες το μήνυμα. Η
                ομάδα μας θα διαβάσει την αιτιολόγησή σου και θα σου απαντήσει εδώ.
              </p>
              <p className="text-pretty font-sans text-sm leading-relaxed text-[var(--ci-cream)]/55">
                Η σειρά σου μετράει από τη στιγμή που έλυσες τον γρίφο, όχι από τη στιγμή που θα τη στείλεις.
              </p>
            </div>
            <form onSubmit={submit} className="flex flex-col gap-3">
              <label htmlFor="ci-explanation" className="sr-only">
                Η αιτιολόγησή σου
              </label>
              <textarea
                id="ci-explanation"
                value={text}
                onChange={(e) => {
                  setText(e.target.value.slice(0, EXPLANATION_MAX))
                  if (error) setError(null)
                }}
                rows={6}
                maxLength={EXPLANATION_MAX}
                placeholder="Πρώτα άνοιξα την πρόσκληση και..."
                aria-invalid={error === "short"}
                aria-describedby="ci-explanation-hint"
                data-no-track
                className="min-h-40 w-full resize-y border border-[var(--ci-gold)]/30 bg-[var(--ci-ash)] px-4 py-3 font-sans text-base leading-relaxed text-[var(--ci-cream)] caret-[var(--ci-gold)] outline-none transition-colors placeholder:text-[var(--ci-cream)]/35 focus:border-[var(--ci-gold)]/70"
              />
              <div id="ci-explanation-hint" aria-live="polite" className="flex flex-wrap items-center justify-between gap-2 font-sans text-sm">
                <span className={cn(error ? "text-[var(--ci-flame)]" : "text-[var(--ci-cream)]/55")}>
                  {error === "short"
                    ? `Γράψε λίγο περισσότερο: τουλάχιστον ${EXPLANATION_MIN} χαρακτήρες.`
                    : error === "closed"
                      ? "Η αιτιολόγηση έχει ήδη σταλεί. Κάνε ανανέωση της σελίδας."
                      : error === "auth"
                        ? "Συνδέσου ξανά για να τη στείλεις."
                        : error === "network"
                          ? "Δεν στάλθηκε. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά."
                          : `Τουλάχιστον ${EXPLANATION_MIN} χαρακτήρες.`}
                </span>
                <span className="tabular-nums text-[var(--ci-cream)]/45">
                  {text.length} / {EXPLANATION_MAX}
                </span>
              </div>
              <button
                type="submit"
                disabled={pending || length === 0}
                data-track="carnival-explanation-send"
                className="inline-flex h-14 items-center justify-center gap-2.5 self-stretch rounded-full bg-[var(--ci-gold)] px-8 font-sans text-sm font-bold uppercase tracking-[0.16em] text-[var(--ci-night)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ci-night)] sm:self-end"
              >
                {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
                Στείλε την αιτιολόγηση
              </button>
            </form>
          </Shell>
        ) : review.status === "pending" ? (
          <Shell key="pending">
            <Badge icon={<Hourglass className="size-3.5 animate-pulse" aria-hidden="true" />} label="Σε έλεγχο" />
            <div className="flex flex-col gap-2">
              <h3 className="text-balance font-serif text-2xl font-bold leading-tight text-[var(--ci-cream)] sm:text-3xl">
                Η αιτιολόγησή σου στάλθηκε
              </h3>
              <p className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/75">
                Τη διαβάζει η ομάδα μας. Μόλις πάρει απόφαση θα σου έρθει ειδοποίηση, όπου κι αν βρίσκεσαι στο site.
              </p>
              <p className="font-sans text-sm tabular-nums text-[var(--ci-cream)]/55">Στάλθηκε: {formatSolvedAt(review.submittedAt)}</p>
            </div>
            <SentText text={review.explanation} onOpen={() => track(EV.carnivalExplanation, { action: "show_text", status: "pending" })} />
          </Shell>
        ) : review.status === "approved" ? (
          <Shell key="approved">
            <Badge icon={<CheckCircle2 className="size-3.5" aria-hidden="true" />} label="Εγκρίθηκε" filled />
            <div className="flex flex-col gap-2">
              <h3 className="text-balance font-serif text-2xl font-bold leading-tight text-[var(--ci-cream)] sm:text-3xl">
                Η αιτιολόγησή σου εγκρίθηκε
              </h3>
              <p className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/75">
                Περίμενε να μάθεις αν ήσουν ο πρώτος. Η ομάδα μας θα επικοινωνήσει μαζί σου μέσω Instagram.
              </p>
            </div>
            {review.reason && <TeamNote reason={review.reason} />}
            <div className="flex items-center gap-4 border border-[var(--ci-gold)]/35 bg-[var(--ci-ash)] px-4 py-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--ci-gold)] text-[var(--ci-night)]">
                <Instagram className="size-5" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-sans text-[11px] font-bold uppercase tracking-[0.28em] text-[var(--ci-gold)]">Θα σου γράψουμε</span>
                <span className="truncate font-sans text-[15px] font-bold text-[var(--ci-cream)]">{handle ? `@${handle}` : "Στο Instagram σου"}</span>
              </span>
            </div>
            <SentText text={review.explanation} onOpen={() => track(EV.carnivalExplanation, { action: "show_text", status: "approved" })} />
          </Shell>
        ) : (
          <Shell key="rejected" tone="muted">
            <Badge icon={<XCircle className="size-3.5" aria-hidden="true" />} label="Απορρίφθηκε" />
            <div className="flex flex-col gap-2">
              <h3 className="text-balance font-serif text-2xl font-bold leading-tight text-[var(--ci-cream)] sm:text-3xl">
                Η αιτιολόγησή σου απορρίφθηκε
              </h3>
              {!review.reason && (
                <p className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/75">
                  Η ομάδα δεν άφησε σχόλιο. Μπορείς να τη γράψεις ξανά, πιο αναλυτικά.
                </p>
              )}
            </div>
            {review.reason && <TeamNote reason={review.reason} />}
            <SentText text={review.explanation} onOpen={() => track(EV.carnivalExplanation, { action: "show_text", status: "rejected" })} />
            <button
              type="button"
              onClick={() => {
                setText(review.explanation)
                setRewriting(true)
                track(EV.carnivalExplanation, { action: "rewrite" })
              }}
              data-track="carnival-explanation-rewrite"
              className="inline-flex h-12 items-center justify-center gap-2 self-stretch rounded-full border border-[var(--ci-gold)]/60 px-6 font-sans text-sm font-bold uppercase tracking-[0.14em] text-[var(--ci-gold)] transition hover:bg-[var(--ci-gold)] hover:text-[var(--ci-night)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)] sm:self-end"
            >
              <PenLine className="size-4" aria-hidden="true" />
              Γράψ&apos; την ξανά
            </button>
          </Shell>
        )}
      </AnimatePresence>
    </div>
  )
}
