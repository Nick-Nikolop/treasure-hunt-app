"use client"

import { AnimatePresence, motion } from "framer-motion"
import { CheckCircle2, X, XCircle } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"
import useSWR from "swr"
import { ackMyGtaReview, getMyGtaReview } from "@/app/gta-giveaway/actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { useSession } from "@/lib/auth-client"
import type { GtaReview } from "@/lib/gta-giveaway/progress"

/** Shared by this notice and the explanation box on /gta-giveaway, so a decision updates both at once. */
export const MY_REVIEW_KEY = "gta-my-review"

/** Polls only while a decision is still awaited; a decided (or missing) review is read again on focus. */
export function useMyGtaReview(enabled: boolean, fallback?: GtaReview | null) {
  return useSWR(enabled ? MY_REVIEW_KEY : null, () => getMyGtaReview(), {
    fallbackData: fallback ?? undefined,
    refreshInterval: (latest) => (latest?.status === "pending" ? 30_000 : 0),
    revalidateOnFocus: true,
  })
}

export function ReviewToast({
  status,
  reason,
  onOpen,
  onDismiss,
  href = "/gta-giveaway#ci-lock",
}: {
  status: "approved" | "rejected"
  reason: string | null
  onOpen: () => void
  onDismiss: () => void
  href?: string
}) {
  const approved = status === "approved"
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: 28, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 28, scale: 0.98 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-x-3 bottom-3 z-[95] mx-auto flex max-w-md flex-col gap-3 border bg-[#17130f] p-4 font-sans text-[#f5ecdb] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9)] sm:bottom-5"
      style={{ borderColor: approved ? "rgba(224,176,74,0.7)" : "rgba(245,236,219,0.25)" }}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-full"
          style={approved ? { background: "#e0b04a", color: "#0c0907" } : { border: "1px solid rgba(245,236,219,0.3)", color: "#f5ecdb" }}
        >
          {approved ? <CheckCircle2 className="size-5" aria-hidden="true" /> : <XCircle className="size-5" aria-hidden="true" />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#e0b04a]">GTA VI Giveaway</p>
          <p className="text-pretty font-serif text-lg font-bold leading-snug">
            {approved ? "Η αιτιολόγησή σου εγκρίθηκε" : "Η αιτιολόγησή σου απορρίφθηκε"}
          </p>
          {reason ? (
            <p className="text-pretty border-l-2 border-[#e0b04a]/50 pl-3 text-sm leading-relaxed text-[#f5ecdb]/80">{reason}</p>
          ) : (
            <p className="text-pretty text-sm leading-relaxed text-[#f5ecdb]/65">
              {approved ? "Η ομάδα μας θα επικοινωνήσει μαζί σου μέσω Instagram." : "Μπορείς να τη γράψεις ξανά στη σελίδα του γρίφου."}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Κλείσιμο"
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-[#f5ecdb]/60 transition hover:text-[#f5ecdb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e0b04a]"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <Link
        href={href}
        onClick={onOpen}
        className="inline-flex h-11 items-center justify-center self-stretch rounded-full bg-[#e0b04a] px-5 text-sm font-bold uppercase tracking-[0.14em] text-[#0c0907] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5ecdb] sm:self-end"
      >
        {approved ? "Δες τι σου γράψαμε" : "Γράψ' την ξανά"}
      </Link>
    </motion.div>
  )
}

/**
 * Site-wide: tells a signed-in player once that the admins decided on their explanation. On the giveaway page itself
 * the explanation box shows the decision instead, so the notice stays out of the way there.
 */
export function GtaReviewNotice() {
  const { data: session } = useSession()
  const pathname = usePathname() ?? ""
  const { data, mutate } = useMyGtaReview(!!session?.user)
  const decided = data && data.status !== "pending" && !data.seen ? data : null
  const show = !!decided && !pathname.startsWith("/gta-giveaway")
  const shownFor = useRef<string | null>(null)

  useEffect(() => {
    if (!show || !decided?.reviewedAt || shownFor.current === decided.reviewedAt) return
    shownFor.current = decided.reviewedAt
    track(EV.gtaReviewNotice, { action: "shown", status: decided.status })
  }, [show, decided])

  const ack = (action: "open" | "dismiss") => {
    if (!decided) return
    track(EV.gtaReviewNotice, { action, status: decided.status })
    mutate({ ...decided, seen: true }, { revalidate: false })
    ackMyGtaReview().catch(() => {})
  }

  return (
    <AnimatePresence>
      {show && decided && (
        <ReviewToast
          key={decided.reviewedAt ?? "notice"}
          status={decided.status as "approved" | "rejected"}
          reason={decided.reason}
          onOpen={() => ack("open")}
          onDismiss={() => ack("dismiss")}
        />
      )}
    </AnimatePresence>
  )
}
