"use client"

import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Loader2, X } from "lucide-react"
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { EASE } from "@/components/landing6/data"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { cn } from "@/lib/utils"

export type ConfirmKind = "profile_save" | "password_change" | "sessions_revoke" | "logout"

type Props = {
  open: boolean
  kind: ConfirmKind
  icon: ComponentType<{ className?: string }>
  title: string
  body: ReactNode
  confirmLabel: string
  tone?: "gold" | "danger"
  pending?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Asks before any account change on /profile is saved. Portaled to <body> because the profile
 * cards animate with transforms, which would trap a `fixed` overlay inside the card.
 */
export function ProfileConfirm(props: Props) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null
  return createPortal(<AnimatePresence>{props.open && <ConfirmPanel key={props.kind} {...props} />}</AnimatePresence>, document.body)
}

function ConfirmPanel({ kind, icon: Icon, title, body, confirmLabel, tone = "gold", pending = false, onConfirm, onCancel }: Props) {
  const reduce = useReducedMotion()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const pendingRef = useRef(pending)
  pendingRef.current = pending

  const cancel = () => {
    if (pendingRef.current) return
    track(EV.profileConfirm, { kind, action: "cancel" })
    onCancel()
  }
  const confirm = () => {
    track(EV.profileConfirm, { kind, action: "confirm" })
    onConfirm()
  }

  useEffect(() => {
    track(EV.profileConfirm, { kind, action: "shown" })
    cancelRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel()
    }
    window.addEventListener("keydown", onKey)
    const prev = document.documentElement.style.overflow
    document.documentElement.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.documentElement.style.overflow = prev
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const danger = tone === "danger"

  return (
    <motion.div
      className="fixed inset-0 z-[90] flex items-end justify-center p-4 sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <button
        type="button"
        aria-label="Άκυρο"
        tabIndex={-1}
        onClick={cancel}
        data-no-track
        className="absolute inset-0 cursor-default bg-[var(--l6-night)]/75 backdrop-blur-sm"
      />
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="profile-confirm-title"
        aria-describedby="profile-confirm-body"
        className="relative flex w-full max-w-md flex-col items-center gap-6 overflow-hidden rounded-[2rem] border border-[var(--l6-gold)]/30 bg-[var(--l6-ash)] px-6 pb-6 pt-10 text-center shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] sm:px-10 sm:pb-8"
        initial={{ y: reduce ? 0 : 40, scale: reduce ? 1 : 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: reduce ? 0 : 24, scale: reduce ? 1 : 0.98, opacity: 0 }}
        transition={{ duration: reduce ? 0.2 : 0.45, ease: EASE }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-40"
          style={{
            background: danger
              ? "radial-gradient(60% 100% at 50% 0%, rgba(224,112,127,0.18), transparent 70%)"
              : "radial-gradient(60% 100% at 50% 0%, rgba(224,176,74,0.18), transparent 70%)",
          }}
        />
        <button
          type="button"
          onClick={cancel}
          disabled={pending}
          aria-label="Κλείσιμο"
          data-no-track
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-full text-[var(--l6-cream)]/55 transition hover:bg-[var(--l6-cream)]/5 hover:text-[var(--l6-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)] disabled:opacity-40"
        >
          <X className="size-5" aria-hidden="true" />
        </button>

        <span
          className={cn(
            "relative grid size-16 place-items-center rounded-full border",
            danger ? "border-[#e0707f]/45 bg-[var(--l6-wine)]/35 text-[#f6c3c9]" : "border-[var(--l6-gold)]/40 bg-[var(--l6-gold)]/10 text-[var(--l6-gold)]",
          )}
        >
          <Icon className="size-7" />
        </span>

        <div className="relative flex w-full flex-col gap-3">
          <h2 id="profile-confirm-title" className="text-balance font-serif text-2xl font-bold leading-tight text-[var(--l6-cream)] sm:text-3xl">
            {title}
          </h2>
          <div id="profile-confirm-body" className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--l6-cream)]/75">
            {body}
          </div>
        </div>

        <div className="relative flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={confirm}
            disabled={pending}
            data-track={`profile-confirm-${kind}`}
            className={cn(
              "inline-flex h-14 items-center justify-center gap-2.5 rounded-full px-8 font-sans text-sm font-bold uppercase tracking-[0.16em] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--l6-ash)] disabled:cursor-not-allowed disabled:opacity-70",
              danger ? "bg-[#e0707f] text-[var(--l6-night)]" : "bg-[var(--l6-gold)] text-[var(--l6-night)]",
            )}
          >
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </button>
          <button
            ref={cancelRef}
            type="button"
            onClick={cancel}
            disabled={pending}
            data-track={`profile-cancel-${kind}`}
            className="inline-flex h-14 items-center justify-center rounded-full border border-[var(--l6-cream)]/20 px-8 font-sans text-sm font-bold uppercase tracking-[0.16em] text-[var(--l6-cream)] transition hover:border-[var(--l6-gold)]/60 hover:text-[var(--l6-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-gold)] disabled:opacity-40"
          >
            Άκυρο
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
