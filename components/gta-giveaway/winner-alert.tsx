"use client"

import { AnimatePresence, motion } from "framer-motion"
import { ScrollText, ShieldAlert, X } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import useSWR from "swr"
import { getGtaAdminAlert } from "@/app/admin/gta-actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { useSession } from "@/lib/auth-client"
import { REVIEW_ALERT_SEEN_STORAGE } from "@/lib/gta-giveaway/config"

/** Superadmins only: polls for explanations waiting for review (and the approved winner). Nobody else calls the server. */
export function useGtaWinner() {
  const { data: session } = useSession()
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === "superadmin"
  const { data } = useSWR(isAdmin ? "gta-admin-alert" : null, () => getGtaAdminAlert(), {
    refreshInterval: 30_000,
    revalidateOnFocus: true,
  })
  return {
    isAdmin,
    winner: data?.winner ?? null,
    pending: data?.pending ?? 0,
    latest: data?.latest ?? null,
    suspects: data?.suspects ?? { count: 0, latest: null },
  }
}

const SUSPECT_SEEN_STORAGE = "thehunt:gta:suspect-alert-seen:v1"

/** Admins anywhere on the site: a player typed a key that only cryptanalysis produces. Attention only, no penalty. */
export function GtaSuspectAlert() {
  const { suspects } = useGtaWinner()
  const pathname = usePathname() ?? ""
  const [show, setShow] = useState(false)
  const latest = suspects.latest

  useEffect(() => {
    if (!latest) {
      setShow(false)
      return
    }
    try {
      const seen = window.localStorage.getItem(SUSPECT_SEEN_STORAGE)
      if (seen && seen >= latest.at) return
    } catch {
      // Storage blocked: show it anyway.
    }
    setShow(true)
    track(EV.adminGta, { action: "suspect_alert", count: suspects.count })
  }, [latest?.at]) // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = () => {
    setShow(false)
    try {
      if (latest) window.localStorage.setItem(SUSPECT_SEEN_STORAGE, latest.at)
    } catch {
      // ignore
    }
  }

  const visible = show && !!latest && !pathname.startsWith("/admin")

  return (
    <AnimatePresence>
      {visible && latest && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-x-3 bottom-3 z-[90] mx-auto flex max-w-xl items-start gap-3 rounded-md border-2 border-[#d9534f] bg-[#17130f] p-4 font-sans text-[#f5ecdb] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.8)]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#d9534f] text-[#17130f]">
            <ShieldAlert className="size-5" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#d9534f]">GTA VI giveaway · μόνο για admins</p>
            <p className="text-pretty text-base font-bold leading-snug">Ύποπτο κλειδί από {latest.name}</p>
            <p className="text-sm text-[#f5ecdb]/75">
              Έγραψε κλειδί που βγαίνει μόνο με κρυπτανάλυση. Δεν μπήκε ποινή, αποφασίζεις εσύ.
              {suspects.count > 1 ? ` ${suspects.count} λογαριασμοί περιμένουν να τους δεις.` : ""}
            </p>
            <Link
              href="/admin?tab=gta&gta=checks"
              onClick={() => {
                track(EV.adminGta, { action: "suspect_open", count: suspects.count })
                dismiss()
              }}
              className="mt-1 inline-flex min-h-10 items-center self-start rounded-full bg-[#d9534f] px-4 text-sm font-bold text-[#17130f] hover:brightness-110"
            >
              Δες τους ελέγχους
            </Link>
          </div>
          <button type="button" onClick={dismiss} aria-label="Κλείσιμο" className="flex size-9 items-center justify-center rounded-full text-[#f5ecdb]/70 hover:text-[#f5ecdb]">
            <X className="size-4" aria-hidden="true" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/**
 * Every admin, anywhere on the site, is told when a player sends the explanation of a correct answer.
 * Shown once per new explanation (remembered by its send time); hidden on the admin GTA tab itself.
 */
export function GtaWinnerAlert() {
  const { latest, pending } = useGtaWinner()
  const pathname = usePathname() ?? ""
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!latest) {
      setShow(false)
      return
    }
    try {
      const seen = window.localStorage.getItem(REVIEW_ALERT_SEEN_STORAGE)
      if (seen && seen >= latest.submittedAt) return
    } catch {
      // Storage blocked: show it anyway.
    }
    setShow(true)
    track(EV.adminGta, { action: "review_alert", pending })
  }, [latest?.submittedAt]) // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = () => {
    setShow(false)
    try {
      if (latest) window.localStorage.setItem(REVIEW_ALERT_SEEN_STORAGE, latest.submittedAt)
    } catch {
      // ignore
    }
  }

  const visible = show && !!latest && !pathname.startsWith("/admin")

  return (
    <AnimatePresence>
      {visible && latest && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-x-3 top-3 z-[90] mx-auto flex max-w-xl items-start gap-3 rounded-md border-2 border-[#e0b04a] bg-[#17130f] p-4 font-sans text-[#f5ecdb] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.8)]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#e0b04a] text-[#17130f]">
            <ScrollText className="size-5" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#e0b04a]">GTA VI giveaway · μόνο για admins</p>
            <p className="text-pretty text-base font-bold leading-snug">Νέα αιτιολόγηση από {latest.name}</p>
            <p className="text-sm text-[#f5ecdb]/75">
              {pending === 1 ? "1 αιτιολόγηση περιμένει έλεγχο." : `${pending} αιτιολογήσεις περιμένουν έλεγχο.`}
            </p>
            <Link
              href="/admin?tab=gta"
              onClick={() => {
                track(EV.adminGta, { action: "review_open", pending })
                dismiss()
              }}
              className="mt-1 inline-flex min-h-10 items-center self-start rounded-full bg-[#e0b04a] px-4 text-sm font-bold text-[#17130f] hover:brightness-110"
            >
              Έλεγξέ την
            </Link>
          </div>
          <button type="button" onClick={dismiss} aria-label="Κλείσιμο" className="flex size-9 items-center justify-center rounded-full text-[#f5ecdb]/70 hover:text-[#f5ecdb]">
            <X className="size-4" aria-hidden="true" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
