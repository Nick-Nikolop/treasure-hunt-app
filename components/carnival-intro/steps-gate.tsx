"use client"

import { motion } from "framer-motion"
import { AtSign, Check, ExternalLink, Instagram, Loader2, X } from "lucide-react"
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react"
import { confirmGtaSteps } from "@/app/gta-giveaway/actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { GTA_ACCOUNT_URL, GTA_POST_URL, GTA_STEPS, INSTAGRAM_HANDLE } from "@/lib/gta-giveaway/config"
import { cn } from "@/lib/utils"
import { EASE } from "./palette"

export type StepsWhy = "type" | "submit" | "return"

/**
 * Second popup, for signed-in players who have not confirmed the Instagram steps yet. The answer cannot be checked
 * until every step is ticked and an Instagram username is given (the server checks the same).
 */
export function StepsGate({
  why,
  onDone,
  onClose,
  preview = false,
}: {
  why: StepsWhy
  onDone: (instagram: string) => void
  onClose: () => void
  /** Admin preview: looks and behaves the same, but saves and tracks nothing. */
  preview?: boolean
}) {
  const [ticked, setTicked] = useState<string[]>([])
  const [handle, setHandle] = useState("")
  const [error, setError] = useState<"handle" | "steps" | "auth" | "failed" | null>(null)
  const [pending, startTransition] = useTransition()
  const first = useRef<HTMLAnchorElement>(null)
  const clean = handle.trim().replace(/^@+/, "")
  const allTicked = GTA_STEPS.every((s) => ticked.includes(s.id))
  const handleOk = INSTAGRAM_HANDLE.test(clean)

  useEffect(() => {
    if (!preview) track(EV.carnivalSteps, { action: "shown", why })
    first.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss()
    }
    window.addEventListener("keydown", onKey)
    const prev = document.documentElement.style.overflow
    document.documentElement.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.documentElement.style.overflow = prev
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = () => {
    if (!preview) track(EV.carnivalSteps, { action: "dismiss", why, ticked: ticked.length })
    onClose()
  }

  const toggle = (id: string) => {
    setError(null)
    setTicked((t) => {
      const on = !t.includes(id)
      if (!preview && on) track(EV.carnivalSteps, { action: "tick", step: id })
      return on ? [...t, id] : t.filter((x) => x !== id)
    })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!allTicked) return setError("steps")
    if (!handleOk) return setError("handle")
    if (preview) return onDone(clean)
    startTransition(async () => {
      const res = await confirmGtaSteps(clean, ticked).catch(() => ({ ok: false as const, reason: undefined }))
      if (res.ok) {
        track(EV.carnivalSteps, { action: "confirm", why })
        onDone(clean.toLowerCase())
        return
      }
      track(EV.carnivalSteps, { action: "error", reason: res.reason ?? "failed" })
      setError(res.reason ?? "failed")
    })
  }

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
        aria-label="Κλείσιμο"
        tabIndex={-1}
        onClick={dismiss}
        className="absolute inset-0 cursor-default bg-[var(--ci-night)]/75 backdrop-blur-sm"
      />
      <motion.form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ci-steps-title"
        aria-describedby="ci-steps-body"
        className="relative flex max-h-[92svh] w-full max-w-lg flex-col gap-6 overflow-y-auto border border-[var(--ci-gold)]/40 bg-[var(--ci-ash)] px-6 pb-6 pt-10 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] sm:px-9 sm:pb-8"
        initial={{ y: 40, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 24, scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.45, ease: EASE }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-40"
          style={{ background: "radial-gradient(60% 100% at 50% 0%, rgba(224,176,72,0.18), transparent 70%)" }}
        />
        <button
          type="button"
          onClick={dismiss}
          aria-label="Κλείσιμο"
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-full text-[var(--ci-cream)]/55 transition hover:bg-[var(--ci-cream)]/5 hover:text-[var(--ci-cream)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
        >
          <X className="size-5" aria-hidden="true" />
        </button>

        <div className="relative flex flex-col items-center gap-3 text-center">
          <span className="grid size-14 place-items-center rounded-full border border-[var(--ci-gold)]/40 bg-[var(--ci-gold)]/10 text-[var(--ci-gold)]">
            <Instagram className="size-6" aria-hidden="true" />
          </span>
          <h2 id="ci-steps-title" className="text-balance font-serif text-2xl font-bold leading-tight text-[var(--ci-cream)] sm:text-3xl">
            Ένα βήμα πριν τη λύση
          </h2>
          <p id="ci-steps-body" className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/75">
            Για να μετρήσει η συμμετοχή σου, επιβεβαίωσε ότι έκανες τα παρακάτω στο Instagram.
          </p>
        </div>

        <div className="relative grid gap-2 sm:grid-cols-2">
          <a
            ref={first}
            href={GTA_POST_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => !preview && track(EV.carnivalSteps, { action: "open_post" })}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--ci-gold)] px-5 font-sans text-sm font-bold text-[var(--ci-night)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ci-ash)]"
          >
            Άνοιξε το post
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
          <a
            href={GTA_ACCOUNT_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => !preview && track(EV.carnivalSteps, { action: "open_account" })}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[var(--ci-cream)]/20 px-5 font-sans text-sm font-bold text-[var(--ci-cream)] transition hover:border-[var(--ci-gold)]/60 hover:text-[var(--ci-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
          >
            Άνοιξε το προφίλ
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </div>

        <fieldset className="relative flex flex-col gap-2">
          <legend className="sr-only">Τα βήματα στο Instagram</legend>
          {GTA_STEPS.map((s) => {
            const on = ticked.includes(s.id)
            return (
              <label
                key={s.id}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-3 border px-4 py-3 font-sans text-[15px] leading-relaxed transition",
                  on ? "border-[var(--ci-gold)]/70 bg-[var(--ci-gold)]/10 text-[var(--ci-cream)]" : "border-[var(--ci-cream)]/15 text-[var(--ci-cream)]/80 hover:border-[var(--ci-gold)]/40",
                )}
              >
                <input type="checkbox" checked={on} onChange={() => toggle(s.id)} className="peer sr-only" />
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-sm border transition peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--ci-gold)]",
                    on ? "border-[var(--ci-gold)] bg-[var(--ci-gold)] text-[var(--ci-night)]" : "border-[var(--ci-cream)]/35",
                  )}
                >
                  {on && <Check className="size-4" strokeWidth={3} />}
                </span>
                {s.text}
              </label>
            )
          })}
        </fieldset>

        <div className="relative flex flex-col gap-2">
          <label htmlFor="ci-steps-handle" className="font-sans text-xs font-bold uppercase tracking-[0.3em] text-[var(--ci-gold)]">
            Το username σου στο Instagram
          </label>
          <div
            className={cn(
              "relative flex items-center border bg-[var(--ci-night)]/50 transition-colors",
              error === "handle" ? "border-[var(--ci-cream)]/60" : "border-[var(--ci-gold)]/30 focus-within:border-[var(--ci-gold)]/70",
            )}
          >
            <AtSign className="pointer-events-none absolute left-4 size-4 text-[var(--ci-gold)]" aria-hidden="true" />
            <input
              id="ci-steps-handle"
              value={handle}
              onChange={(e) => {
                setHandle(e.target.value.slice(0, 32))
                if (error === "handle") setError(null)
              }}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="username"
              aria-invalid={error === "handle"}
              aria-describedby="ci-steps-status"
              data-no-track
              className="h-12 w-full bg-transparent pl-10 pr-4 font-sans text-base text-[var(--ci-cream)] caret-[var(--ci-gold)] outline-none placeholder:text-[var(--ci-cream)]/35"
            />
          </div>
          <p className="font-sans text-sm leading-relaxed text-[var(--ci-cream)]/55">Με αυτό ελέγχουμε τα βήματα αν κερδίσεις.</p>
        </div>

        <div className="relative flex flex-col gap-3">
          <p id="ci-steps-status" aria-live="polite" className="min-h-6 text-center font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/85">
            {error === "steps" && "Τσέκαρε και τα 4 βήματα για να συνεχίσεις."}
            {error === "handle" && "Γράψε ένα έγκυρο username του Instagram."}
            {error === "auth" && "Η σύνδεσή σου έληξε. Κάνε ξανά σύνδεση."}
            {error === "failed" && "Κάτι πήγε στραβά. Δοκίμασε ξανά."}
          </p>
          <button
            type="submit"
            disabled={pending}
            data-track="carnival-steps-confirm"
            className={cn(
              "inline-flex h-14 items-center justify-center gap-2.5 rounded-full px-8 font-sans text-sm font-bold uppercase tracking-[0.16em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ci-ash)]",
              allTicked && handleOk ? "bg-[var(--ci-gold)] text-[var(--ci-night)] hover:brightness-110" : "bg-[var(--ci-gold)]/35 text-[var(--ci-night)]/80",
            )}
          >
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
            Τα έκανα όλα
          </button>
        </div>
      </motion.form>
    </motion.div>
  )
}
