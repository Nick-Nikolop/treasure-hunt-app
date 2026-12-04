"use client"

import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { ArrowRight, X } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState, type RefObject } from "react"
import { snoozeGtaPopupForAccount } from "@/app/gta-giveaway/actions"
import { COOKIE_DECIDED_EVENT, hasCookieDecision } from "@/components/pythea/cookie-consent"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { CARNIVAL_PATH } from "@/lib/carnival-intro/limits"
import { GTA_COPY, POPUP_SNOOZE_MS, POPUP_SNOOZE_STORAGE } from "@/lib/gta-giveaway/config"
import { REOPENING } from "@/lib/reopening"
import { useGiveaway, type GiveawayVariant } from "./use-giveaway"

const CLOSED_SEEN_STORAGE = "thehunt:gta-popup:closed-seen"
const COVER_SRC = "/gta6/cover.webp"
const EASE = [0.22, 1, 0.36, 1] as const

function readNumber(key: string): number {
  try {
    return Number(window.localStorage.getItem(key) ?? 0) || 0
  } catch {
    return 0
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Storage blocked: the popup simply may come back sooner.
  }
}

function useCountdown(target: number) {
  const [left, setLeft] = useState(() => Math.max(0, target - Date.now()))
  useEffect(() => {
    const id = window.setInterval(() => setLeft(Math.max(0, target - Date.now())), 1000)
    return () => window.clearInterval(id)
  }, [target])
  const s = Math.floor(left / 1000)
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 }
}

function Countdown() {
  const t = useCountdown(REOPENING.at)
  const cells = [
    { v: t.days, l: "μέρες" },
    { v: t.hours, l: "ώρες" },
    { v: t.minutes, l: "λεπτά" },
    { v: t.seconds, l: "δευτ." },
  ]
  return (
    <div className="flex flex-col gap-2">
      <p className="font-sans text-xs font-bold uppercase tracking-[0.24em] text-[var(--l6-gold)]">Ο γρίφος ανοίγει σε</p>
      <div className="flex gap-2" role="timer" aria-label={`Ο γρίφος ανοίγει ${REOPENING.label}`}>
        {cells.map((c) => (
          <div key={c.l} className="flex min-w-14 flex-col items-center border border-[var(--l6-cream)]/15 bg-[var(--l6-night)] px-2 py-2">
            <span className="font-serif text-2xl font-black tabular-nums leading-none text-[var(--l6-cream)]">{String(c.v).padStart(2, "0")}</span>
            <span className="mt-1 font-sans text-[11px] text-[var(--l6-cream)]/55">{c.l}</span>
          </div>
        ))}
      </div>
      <p className="font-sans text-sm text-[var(--l6-cream)]/60">{REOPENING.label}</p>
    </div>
  )
}

const CONTENT: Record<Exclude<GiveawayVariant, "solved">, { title: string; body: string; cta: string | null }> = {
  soon: { title: GTA_COPY.title, body: GTA_COPY.prize, cta: "Δες τι σε περιμένει" },
  open: { title: GTA_COPY.title, body: GTA_COPY.prize, cta: "Ξεκίνα τον γρίφο" },
  continue: { title: GTA_COPY.continueTitle, body: GTA_COPY.continueBody, cta: "Συνέχισε" },
  closed: { title: GTA_COPY.closedTitle, body: GTA_COPY.closedBody, cta: null },
}

/** Landing popup for the GTA VI giveaway. Closing it hides it for 3 days; ignoring it brings it back next visit. */
export function GiveawayPopup() {
  const pathname = usePathname()
  const { ready, variant, signedIn, accountHiddenUntil } = useGiveaway()
  const [open, setOpen] = useState(false)
  const decided = useRef(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const onGiveawayPage = pathname?.startsWith(CARNIVAL_PATH) || pathname?.startsWith("/carnival-intro")

  useEffect(() => {
    if (!ready || decided.current || onGiveawayPage || variant === "solved") return
    decided.current = true
    if (variant === "closed") {
      if (readNumber(CLOSED_SEEN_STORAGE)) return
    } else if (Math.max(readNumber(POPUP_SNOOZE_STORAGE), accountHiddenUntil ?? 0) > Date.now()) {
      return
    }
    const cover = new window.Image()
    cover.fetchPriority = "high"
    cover.src = COVER_SRC
    let id = 0
    const schedule = () => {
      window.removeEventListener(COOKIE_DECIDED_EVENT, schedule)
      id = window.setTimeout(() => {
        setOpen(true)
        track(EV.gtaPopup, { action: "shown", variant })
        if (variant === "closed") write(CLOSED_SEEN_STORAGE, String(Date.now()))
      }, 1400)
    }
    if (hasCookieDecision()) schedule()
    else window.addEventListener(COOKIE_DECIDED_EVENT, schedule)
    return () => {
      window.removeEventListener(COOKIE_DECIDED_EVENT, schedule)
      window.clearTimeout(id)
    }
  }, [ready, variant, accountHiddenUntil, onGiveawayPage])

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss("close")
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  function dismiss(action: "close" | "later") {
    setOpen(false)
    track(EV.gtaPopup, { action, variant })
    write(POPUP_SNOOZE_STORAGE, String(Date.now() + POPUP_SNOOZE_MS))
    if (signedIn) snoozeGtaPopupForAccount().catch(() => {})
  }

  if (variant === "solved") return null

  return (
    <AnimatePresence>
      {open && (
        <PopupDialog
          variant={variant}
          closeRef={closeRef}
          onDismiss={dismiss}
          onOpen={() => {
            track(EV.gtaPopup, { action: "open", variant })
            setOpen(false)
          }}
        />
      )}
    </AnimatePresence>
  )
}

function PopupDialog({
  variant,
  closeRef,
  onDismiss: dismiss,
  onOpen,
}: {
  variant: Exclude<GiveawayVariant, "solved">
  closeRef?: RefObject<HTMLButtonElement | null>
  onDismiss: (action: "close" | "later") => void
  onOpen: () => void
}) {
  const reduce = useReducedMotion()
  const c = CONTENT[variant]
  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <button
        type="button"
        aria-label="Κλείσιμο"
        data-no-track
        tabIndex={-1}
        onClick={() => dismiss("close")}
        className="absolute inset-0 bg-[var(--l6-night)]/80 backdrop-blur-sm"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gta-popup-title"
        aria-describedby="gta-popup-body"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 48 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 48 }}
        transition={{ duration: 0.5, ease: EASE }}
        className="relative flex max-h-[92svh] w-full flex-col overflow-hidden border-t border-[var(--l6-gold)]/40 bg-[var(--l6-ash)] text-[var(--l6-cream)] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] sm:max-w-3xl sm:flex-row sm:border"
      >
        <div className="relative h-44 shrink-0 overflow-hidden sm:h-auto sm:w-[42%]">
          <img
            src={COVER_SRC}
            fetchPriority="high"
            alt="Το εξώφυλλο του Grand Theft Auto VI"
            className="absolute inset-0 size-full object-cover object-[50%_45%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[var(--l6-ash)] via-transparent to-transparent sm:bg-gradient-to-l"
          />
        </div>

        <div className="flex flex-col gap-5 overflow-y-auto p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <span className="rounded-full bg-[var(--l6-gold)] px-3 py-1 font-sans text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--l6-night)]">
              {GTA_COPY.chip}
            </span>
            <button
              ref={closeRef}
              type="button"
              onClick={() => dismiss("close")}
              aria-label="Κλείσιμο"
              data-track="gta-popup-close"
              className="-m-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-[var(--l6-cream)]/70 transition hover:text-[var(--l6-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-3">
            <h2 id="gta-popup-title" className="text-balance font-serif text-3xl font-black leading-[1.1] text-[var(--l6-cream)] sm:text-4xl">
              {c.title}
            </h2>
            <p id="gta-popup-body" className="text-pretty font-sans text-base leading-relaxed text-[var(--l6-cream)]/75">
              {c.body}
            </p>
          </div>

          {variant === "soon" && <Countdown />}

          <div className="mt-auto flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
            {c.cta && (
              <Link
                href={CARNIVAL_PATH}
                onClick={onOpen}
                data-track="gta-popup-open"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--l6-gold)] px-6 font-sans text-sm font-bold uppercase tracking-[0.16em] text-[var(--l6-night)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-cream)]"
              >
                {c.cta}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            )}
            <button
              type="button"
              onClick={() => dismiss("later")}
              data-track="gta-popup-later"
              className="inline-flex h-12 items-center justify-center rounded-full px-6 font-sans text-sm font-bold text-[var(--l6-cream)]/70 transition hover:text-[var(--l6-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)]"
            >
              {variant === "closed" ? "Εντάξει" : "Αργότερα"}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

/** Superadmin preview of every landing popup variant, from the giveaway page. Tracks and snoozes nothing. */
export function GiveawayPopupPreview({ variant, onClose }: { variant: Exclude<GiveawayVariant, "solved">; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])
  return <PopupDialog variant={variant} closeRef={closeRef} onDismiss={onClose} onOpen={onClose} />
}
