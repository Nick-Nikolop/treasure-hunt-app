"use client"

import { motion } from "framer-motion"
import { ArrowRight, Crown, X } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef } from "react"
import { CROWN, HERO_IMAGE, PRIZE, PRIZE_NOTE } from "@/components/crown/content"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { EASE } from "./palette"

/** Remembers that the popup was shown, so it opens once per browser (the card under the reveal stays). */
export const CROWN_POPUP_STORAGE = "thehunt:gta:crown-popup:v1"

export type CrownPopupTrigger = "solve" | "return"

export function crownPopupSeen(): boolean {
  try {
    return !!window.localStorage.getItem(CROWN_POPUP_STORAGE)
  } catch {
    return true
  }
}

function markSeen() {
  try {
    window.localStorage.setItem(CROWN_POPUP_STORAGE, String(Date.now()))
  } catch {}
}

/** After the riddle is solved: invites the player to the next hunt, «Το χαμένο στέμμα». */
export function CrownPopup({ trigger, onClose, preview = false }: { trigger: CrownPopupTrigger; onClose: () => void; preview?: boolean }) {
  const primary = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    if (!preview) {
      markSeen()
      track(EV.carnivalCrownPopup, { action: "shown", trigger })
    }
    primary.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss("close")
    }
    window.addEventListener("keydown", onKey)
    const prev = document.documentElement.style.overflow
    document.documentElement.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.documentElement.style.overflow = prev
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = (action: "close" | "later") => {
    if (!preview) track(EV.carnivalCrownPopup, { action, trigger })
    onClose()
  }

  return (
    <motion.div
      className="fixed inset-0 z-[90] flex items-end justify-center p-3 sm:items-center sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <button
        type="button"
        aria-label="Κλείσιμο"
        tabIndex={-1}
        onClick={() => dismiss("close")}
        className="absolute inset-0 cursor-default bg-[var(--ci-night)]/80 backdrop-blur-sm"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ci-crown-title"
        aria-describedby="ci-crown-body"
        className="relative flex max-h-[92svh] w-full max-w-md flex-col overflow-y-auto border border-[var(--ci-gold)]/40 bg-[var(--ci-ash)] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)]"
        initial={{ y: 48, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 24, scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden">
          <Image src={HERO_IMAGE.src} alt={HERO_IMAGE.alt} fill sizes="(min-width: 640px) 448px, 100vw" className="object-cover" priority />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[var(--ci-ash)] via-[var(--ci-ash)]/10 to-transparent" />
          <button
            type="button"
            onClick={() => dismiss("close")}
            aria-label="Κλείσιμο"
            className="absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-[var(--ci-night)]/60 text-[var(--ci-cream)]/80 backdrop-blur-sm transition hover:text-[var(--ci-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="relative -mt-10 flex flex-col items-center gap-5 px-6 pb-6 text-center sm:px-9 sm:pb-8">
          <span className="grid size-14 place-items-center rounded-full border border-[var(--ci-gold)]/50 bg-[var(--ci-night)] text-[var(--ci-gold)]">
            <Crown className="size-6" aria-hidden="true" />
          </span>

          <div className="flex flex-col gap-3">
            <p className="font-sans text-xs font-bold uppercase tracking-[0.34em] text-[var(--ci-gold)]">Το επόμενο κυνήγι</p>
            <h2 id="ci-crown-title" className="text-balance font-serif text-3xl font-black leading-tight text-[var(--ci-cream)]">
              Το χαμένο στέμμα
            </h2>
            <p id="ci-crown-body" className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/75">
              Έλυσες τον γρίφο. Αυτό ήταν μόνο η αρχή: το στέμμα της Ιζαμπώ χάθηκε και τα ίχνη του είναι κρυμμένα σε όλη την
              Καλαμάτα. Φτιάξε την ομάδα σου και ψάξ&apos; το μαζί μας, με συνολικό έπαθλο{" "}
              <strong className="font-bold text-[var(--ci-gold)]">{PRIZE}*</strong>.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3">
            <Link
              ref={primary}
              href={CROWN}
              onClick={(e) => {
                if (preview) return e.preventDefault()
                track(EV.carnivalCrownPopup, { action: "open", trigger })
              }}
              className="inline-flex h-14 items-center justify-center gap-2.5 rounded-full bg-[var(--ci-gold)] px-8 font-sans text-sm font-bold uppercase tracking-[0.16em] text-[var(--ci-night)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ci-night)]"
            >
              Ανακάλυψε το κυνήγι
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => dismiss("later")}
              className="inline-flex h-12 items-center justify-center rounded-full px-8 font-sans text-sm font-bold text-[var(--ci-cream)]/60 transition hover:text-[var(--ci-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
            >
              Αργότερα
            </button>
          </div>

          <p className="text-pretty font-sans text-xs leading-relaxed text-[var(--ci-cream)]/45">{PRIZE_NOTE}</p>
        </div>
      </motion.div>
    </motion.div>
  )
}

/** Stays under the solved message, so the next hunt is one tap away after the popup is closed. */
export function CrownCard() {
  return (
    <Link
      href={CROWN}
      onClick={() => track(EV.carnivalCrownPopup, { action: "open", trigger: "card" })}
      className="group flex w-full max-w-2xl items-center gap-4 border border-[var(--ci-gold)]/35 bg-[var(--ci-ash)] p-3 pr-5 text-left transition hover:border-[var(--ci-gold)]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
    >
      <span className="relative size-16 shrink-0 overflow-hidden sm:size-20">
        <Image src={HERO_IMAGE.src} alt="" fill sizes="80px" className="object-cover" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-sans text-[11px] font-bold uppercase tracking-[0.3em] text-[var(--ci-gold)]">Το επόμενο κυνήγι</span>
        <span className="font-serif text-xl font-bold leading-tight text-[var(--ci-cream)]">Το χαμένο στέμμα</span>
      </span>
      <ArrowRight className="size-5 shrink-0 text-[var(--ci-gold)] transition group-hover:translate-x-1" aria-hidden="true" />
    </Link>
  )
}
