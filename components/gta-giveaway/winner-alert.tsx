"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Trophy, X } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import useSWR from "swr"
import { getGtaWinnerAlert } from "@/app/admin/gta-actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { useSession } from "@/lib/auth-client"
import { WINNER_SEEN_STORAGE } from "@/lib/gta-giveaway/config"

/** Superadmins only: polls for the first solver. Everyone else never calls the server. */
export function useGtaWinner() {
  const { data: session } = useSession()
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === "superadmin"
  const { data } = useSWR(isAdmin ? "gta-winner" : null, () => getGtaWinnerAlert(), {
    refreshInterval: 60_000,
    revalidateOnFocus: true,
  })
  return { isAdmin, winner: data?.winner ?? null }
}

/** A banner every admin sees once, wherever they are on the site, the moment someone wins. */
export function GtaWinnerAlert() {
  const { winner } = useGtaWinner()
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!winner) return
    try {
      if (window.localStorage.getItem(WINNER_SEEN_STORAGE) === winner.userId) return
    } catch {
      // Storage blocked: show it anyway.
    }
    setShow(true)
    track(EV.adminGta, { action: "winner_alert" })
  }, [winner])

  const dismiss = () => {
    setShow(false)
    try {
      if (winner) window.localStorage.setItem(WINNER_SEEN_STORAGE, winner.userId)
    } catch {
      // ignore
    }
  }

  return (
    <AnimatePresence>
      {show && winner && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-x-3 top-3 z-[90] mx-auto flex max-w-xl items-start gap-3 rounded-md border-2 border-emerald-400 bg-[#062114] p-4 font-sans text-[#e9fff2] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.8)]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-[#062114]">
            <Trophy className="size-5" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300">GTA VI giveaway · μόνο για admins</p>
            <p className="text-base font-bold leading-snug">Έχουμε νικητή: {winner.name}</p>
            <p className="text-sm text-[#e9fff2]/75">
              {winner.email} · {new Date(winner.solvedAt).toLocaleString("el-GR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </p>
            <Link
              href="/admin?tab=gta"
              onClick={() => {
                track(EV.adminGta, { action: "winner_open" })
                dismiss()
              }}
              className="mt-1 self-start rounded-full bg-emerald-400 px-4 py-1.5 text-sm font-bold text-[#062114] hover:brightness-110"
            >
              Άνοιξε την καρτέλα GTA VI
            </Link>
          </div>
          <button type="button" onClick={dismiss} aria-label="Κλείσιμο" className="rounded-full p-1 text-[#e9fff2]/70 hover:text-[#e9fff2]">
            <X className="size-4" aria-hidden="true" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
