"use client"

import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "framer-motion"
import { CircleHelp, Hourglass, KeyRound, Loader2, ScrollText, Send } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState, useTransition, type FormEvent, type KeyboardEvent } from "react"
import { checkGtaSolution } from "@/app/gta-giveaway/actions"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { mutate as globalMutate } from "swr"
import { CHECK_NOTICE_KEY } from "@/components/gta-giveaway/check-notice"
import { AUTH_PROMPT_CHARS, KEY_LIMIT, type KeyQuota } from "@/lib/carnival-intro/limits"
import { cn } from "@/lib/utils"
import { buzz } from "./haptics"

const DEFAULT_LIMIT = KEY_LIMIT

export type SolveNotice = "wrong" | "unset" | "cooldown" | null

function countdown(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${String(sec).padStart(2, "0")}`
}

function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString("el-GR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Athens" })
}

const fieldClass =
  "h-14 w-full bg-transparent pl-12 pr-4 font-serif text-xl uppercase tracking-[0.14em] text-[var(--ci-cream)] caret-[var(--ci-gold)] outline-none placeholder:font-sans placeholder:text-base placeholder:normal-case placeholder:tracking-normal placeholder:text-[var(--ci-cream)]/35 disabled:cursor-not-allowed sm:text-2xl"

/**
 * The one answer form: the key and the decrypted message are checked together, and the player only ever learns
 * «right» or «something is wrong». Each check uses one of the hourly tries.
 */
export function SolveCheck({
  keyValue,
  phraseValue,
  onEditKey,
  onPhraseChange,
  onNotice,
  attempts,
  onAttempt,
  quota: initialQuota,
  stepsConfirmed,
  onNeedAuth,
  onNeedSteps,
  onSolved,
  forcedNotice = null,
}: {
  /** The key lives in its own field above the scroll; the form only shows it and checks it. */
  keyValue: string
  phraseValue: string
  onEditKey: () => void
  onPhraseChange: (v: string) => void
  /** Lets the separate key field show the same «wrong» state. */
  onNotice?: (notice: SolveNotice) => void
  attempts: number
  onAttempt: (n: number) => void
  /** null = signed out. */
  quota: KeyQuota | null
  stepsConfirmed: boolean
  onNeedAuth: (why: "type" | "submit") => void
  onNeedSteps: (why: "type" | "submit") => void
  onSolved: (result: { phrase: string; solvedAt: string }) => void
  /** Admin preview of a message. */
  forcedNotice?: SolveNotice
}) {
  const reduce = useReducedMotion()
  const router = useRouter()
  const [notice, setNotice] = useState<SolveNotice>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [quota, setQuota] = useState(initialQuota)
  const [now, setNow] = useState(() => Date.now())
  const [pending, startTransition] = useTransition()
  const shake = useAnimationControls()
  const signedIn = quota !== null
  const lockedOut = signedIn && quota.remaining === 0
  const waitMs = quota?.nextAt ? new Date(quota.nextAt).getTime() - now : 0
  const shown = forcedNotice ?? notice
  const empty = !keyValue.trim() && !phraseValue.trim()

  useEffect(() => setQuota(initialQuota), [initialQuota])

  useEffect(() => onNotice?.(notice), [notice]) // eslint-disable-line react-hooks/exhaustive-deps

  // A change to the key up the page clears an old «wrong» message.
  useEffect(() => setNotice(null), [keyValue])

  useEffect(() => {
    if (!lockedOut) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [lockedOut])

  // When the oldest check turns an hour old, ask the server for the fresh allowance.
  const due = lockedOut && !!quota?.nextAt && waitMs <= -1000
  useEffect(() => {
    if (due) router.refresh()
  }, [due, router])

  const onType = (value: string, set: (v: string) => void) => {
    set(value)
    if (notice) setNotice(null)
    if (value.trim().length >= AUTH_PROMPT_CHARS) {
      if (!signedIn) onNeedAuth("type")
      else if (!stepsConfirmed) onNeedSteps("type")
    }
  }

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (empty || pending) return
    if (!signedIn) return onNeedAuth("submit")
    if (!stepsConfirmed) return onNeedSteps("submit")
    if (lockedOut) return
    const keyFilled = !!keyValue.trim()
    const phraseFilled = !!phraseValue.trim()
    startTransition(async () => {
      const res = await checkGtaSolution(keyValue, phraseValue)
      if (res.verdict === "auth") {
        setQuota(null)
        onNeedAuth("submit")
        return
      }
      if (res.verdict === "steps") {
        onNeedSteps("submit")
        return
      }
      setQuota(res.quota)
      setNow(Date.now())
      if (res.verdict === "cooldown" || res.verdict === "unset") {
        track(EV.carnivalSolveCheck, { result: res.verdict, attempt: attempts, keyFilled, phraseFilled })
        setNotice(res.verdict)
        return
      }
      const attempt = attempts + 1
      onAttempt(attempt)
      track(EV.carnivalSolveCheck, { result: res.verdict, attempt, remaining: res.quota.remaining, keyFilled, phraseFilled })
      if (res.verdict === "correct") {
        buzz("success")
        ;(document.activeElement as HTMLElement | null)?.blur()
        setNotice(null)
        onSolved({ phrase: res.phrase, solvedAt: res.solvedAt })
        return
      }
      setNotice("wrong")
      globalMutate(CHECK_NOTICE_KEY)
      buzz("wrong")
      if (!reduce) shake.start({ x: [0, -12, 10, -7, 4, 0], transition: { duration: 0.45 } })
    })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault()
  }

  const boxClass = cn(
    "relative flex items-center border bg-[var(--ci-ash)] transition-colors",
    shown === "wrong" ? "border-[var(--ci-cream)]/60" : "border-[var(--ci-gold)]/30 focus-within:border-[var(--ci-gold)]/70",
  )

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-5">
      <motion.div animate={shake} className="flex flex-col gap-3 text-left">
        <div className="flex items-center justify-between gap-3 border border-dashed border-[var(--ci-gold)]/30 px-4 py-3">
          <span className="flex min-w-0 items-center gap-3">
            <KeyRound className="size-4 shrink-0 text-[var(--ci-gold)]" aria-hidden="true" />
            {keyValue.trim() ? (
              <span className="min-w-0 truncate font-sans text-sm text-[var(--ci-cream)]/70">
                Το πρώτο κλειδί σου:{" "}
                <strong className="font-serif text-base font-bold uppercase tracking-[0.14em] text-[var(--ci-cream)]">{keyValue.trim()}</strong>
              </span>
            ) : (
              <span className="font-sans text-sm text-[var(--ci-cream)]/60">Δεν έχεις γράψει ακόμα το πρώτο κλειδί.</span>
            )}
          </span>
          <button
            type="button"
            onClick={onEditKey}
            data-track="carnival-edit-key"
            className="shrink-0 font-sans text-sm font-bold text-[var(--ci-gold)] underline decoration-[var(--ci-gold)]/40 underline-offset-4 transition hover:decoration-[var(--ci-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]"
          >
            {keyValue.trim() ? "Άλλαξέ το" : "Γράψε το"}
          </button>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <label htmlFor="ci-phrase" className="font-sans text-xs font-bold uppercase tracking-[0.2em] text-[var(--ci-gold)] sm:tracking-[0.3em]">
            Γράψε το αποκρυπτογραφημένο κείμενο
          </label>
          <button
            type="button"
            onClick={() => {
              const next = !helpOpen
              setHelpOpen(next)
              track(EV.carnivalPhraseHelp, { open: next })
            }}
            aria-expanded={helpOpen}
            aria-controls="ci-phrase-help"
            aria-label="Τι γράφω εδώ;"
            data-no-track
            className={cn(
              "inline-flex size-7 shrink-0 items-center justify-center rounded-full border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-gold)]",
              helpOpen
                ? "border-[var(--ci-gold)] bg-[var(--ci-gold)] text-[var(--ci-night)]"
                : "border-[var(--ci-gold)]/40 text-[var(--ci-gold)] hover:border-[var(--ci-gold)]",
            )}
          >
            <CircleHelp className="size-4" aria-hidden="true" />
          </button>
        </div>
        <AnimatePresence initial={false}>
          {helpOpen && (
            <motion.div
              id="ci-phrase-help"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex flex-col gap-2 border border-[var(--ci-gold)]/30 bg-[var(--ci-ash)] px-4 py-3 font-sans text-[15px] leading-relaxed text-[var(--ci-cream)]/85">
                <p className="text-pretty">
                  Τα γράμματα του μηνύματος πιο πάνω είναι <strong className="font-bold text-[var(--ci-cream)]">κρυπτογραφημένα</strong>.
                  Εδώ γράφεις τι λένε στην πραγματικότητα: την κανονική φράση, σε απλά ελληνικά, όπως θα τη διάβαζε ο καθένας.
                </p>
                <p className="text-pretty text-[var(--ci-cream)]/65">
                  Όχι τα κρυπτογραφημένα γράμματα όπως τα βλέπεις, αλλά την αποκρυπτογραφημένη μορφή τους.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className={boxClass}>
          <ScrollText className="pointer-events-none absolute left-4 size-5 text-[var(--ci-gold)]" aria-hidden="true" />
          <input
            id="ci-phrase"
            value={phraseValue}
            onChange={(e) => onType(e.target.value.slice(0, 160), onPhraseChange)}
            onKeyDown={onKeyDown}
            maxLength={160}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="go"
            disabled={lockedOut}
            placeholder="Η φράση σε κανονικά ελληνικά"
            aria-invalid={shown === "wrong"}
            aria-describedby="ci-solve-status"
            data-no-track
            className={fieldClass}
          />
        </div>
      </motion.div>

      <button
        type="submit"
        disabled={empty || pending || lockedOut}
        data-track="carnival-solve-check"
        className="inline-flex h-14 items-center justify-center gap-2.5 self-center rounded-full bg-[var(--ci-gold)] px-9 font-sans text-sm font-bold uppercase tracking-[0.16em] text-[var(--ci-night)] tabular-nums shadow-[0_20px_50px_-15px_rgba(224,176,74,0.6)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ci-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ci-night)]"
      >
        {lockedOut ? (
          <>
            <Hourglass className="size-4" aria-hidden="true" />
            <span className="sr-only">Επόμενος έλεγχος σε </span>
            {countdown(waitMs)}
          </>
        ) : (
          <>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
            Έλεγξε τη λύση
          </>
        )}
      </button>

      <div id="ci-solve-status" aria-live="polite" className="min-h-6 text-center font-sans text-[15px] leading-relaxed">
        <AnimatePresence mode="wait">
          {shown === "wrong" && (
            <motion.p key="wrong" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-pretty text-[var(--ci-cream)]/85">
              Κάτι δεν ταιριάζει. Ή το κλειδί ή το μήνυμα δεν είναι σωστό.
            </motion.p>
          )}
          {shown === "unset" && (
            <motion.p key="unset" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-[var(--ci-cream)]/65">
              Ο έλεγχος δεν είναι διαθέσιμος ακόμα. Δοκίμασε λίγο αργότερα.
            </motion.p>
          )}
          {shown === "cooldown" && (
            <motion.p key="cooldown" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-[var(--ci-cream)]/75">
              {quota?.daily ? (
                <>Έκανες και τους {quota.limit} ελέγχους της σημερινής μέρας. Επιστρέφουν τα μεσάνυχτα.</>
              ) : (
                <>
                  Έκανες και τους {quota?.limit ?? KEY_LIMIT} ελέγχους αυτής της ώρας.
                  {quota?.nextAt ? ` Επιστρέφουν όλοι στις ${clockTime(quota.nextAt)}.` : " Περίμενε λίγο και δοκίμασε ξανά."}
                </>
              )}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {signedIn && <QuotaMeter quota={quota} lockedOut={lockedOut} />}
    </form>
  )
}

/** The key on its own, above the scroll. It is only checked together with the message at the end of the page. */
export function KeyField({
  value,
  onChange,
  wrong,
  solved,
}: {
  value: string
  onChange: (v: string) => void
  wrong: boolean
  solved: boolean
}) {
  return (
    <div className="flex w-full flex-col gap-3 text-left">
      <label htmlFor="ci-key" className="font-sans text-xs font-bold uppercase tracking-[0.3em] text-[var(--ci-gold)]">
        Το πρώτο κλειδί
      </label>
      <div
        className={cn(
          "relative flex items-center border bg-[var(--ci-ash)] transition-colors",
          wrong ? "border-[var(--ci-cream)]/60" : "border-[var(--ci-gold)]/30 focus-within:border-[var(--ci-gold)]/70",
        )}
      >
        <KeyRound className="pointer-events-none absolute left-4 size-5 text-[var(--ci-gold)]" aria-hidden="true" />
        <input
          id="ci-key"
          value={value}
          onChange={(e) => onChange(e.target.value.slice(0, 64))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !(e.nativeEvent.isComposing || e.keyCode === 229)) e.currentTarget.blur()
          }}
          maxLength={64}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="done"
          disabled={solved}
          placeholder="Γράψε το πρώτο κλειδί"
          aria-invalid={wrong}
          aria-describedby="ci-key-hint"
          data-no-track
          className={fieldClass}
        />
      </div>
      <p id="ci-key-hint" className="text-pretty font-sans text-sm leading-relaxed text-[var(--ci-cream)]/55">
        {solved ? "Το πρώτο κλειδί ήταν σωστό." : "Μένει εδώ. Θα το ελέγξεις μαζί με το μήνυμα, στο τέλος της σελίδας."}
      </p>
    </div>
  )
}

function QuotaMeter({ quota, lockedOut }: { quota: KeyQuota; lockedOut: boolean }) {
  const KEY_LIMIT = quota.limit ?? DEFAULT_LIMIT
  return (
    <div className="flex flex-col items-center gap-2.5" aria-live="polite">
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {Array.from({ length: KEY_LIMIT }, (_, i) => (
          <KeyRound key={i} className={cn("size-4 transition-colors", i < quota.remaining ? "text-[var(--ci-gold)]" : "text-[var(--ci-cream)]/20")} />
        ))}
      </div>
      <p className="text-pretty font-sans text-sm leading-relaxed text-[var(--ci-cream)]/60">
        {quota.daily ? (
          lockedOut ? (
            <>Έκανες και τους {KEY_LIMIT} ελέγχους της σημερινής μέρας. Επιστρέφουν τα μεσάνυχτα.</>
          ) : (
            <>
              Σου μένουν <strong className="font-bold text-[var(--ci-cream)]">{quota.remaining}</strong> από {KEY_LIMIT} ελέγχους για σήμερα. Τα
              μεσάνυχτα επιστρέφουν και οι {KEY_LIMIT}.
            </>
          )
        ) : lockedOut ? (
          <>
            Έκανες και τους {KEY_LIMIT} ελέγχους.
            {quota.nextAt && (
              <>
                {" "}
                Επιστρέφουν και οι {KEY_LIMIT} στις <strong className="font-bold text-[var(--ci-gold)]">{clockTime(quota.nextAt)}</strong>.
              </>
            )}
          </>
        ) : quota.nextAt ? (
          <>
            Σου μένουν <strong className="font-bold text-[var(--ci-cream)]">{quota.remaining}</strong> από {KEY_LIMIT} ελέγχους. Στις{" "}
            <strong className="font-bold text-[var(--ci-gold)]">{clockTime(quota.nextAt)}</strong> επιστρέφουν και οι {KEY_LIMIT}.
          </>
        ) : (
          <>
            Έχεις <strong className="font-bold text-[var(--ci-cream)]">{KEY_LIMIT}</strong> ελέγχους. Η ώρα ξεκινά με τον πρώτο.
          </>
        )}
      </p>
    </div>
  )
}
