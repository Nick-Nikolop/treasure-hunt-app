"use client"

import { motion, useReducedMotion } from "framer-motion"
import { Eye, EyeOff, Loader2, LogOut, MonitorSmartphone, ShieldCheck } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition, type FormEvent } from "react"
import { AuthAlert, authInput, authLabel, authPrimary, authSecondary } from "@/components/auth/auth-frame"
import { EASE } from "@/components/landing6/data"
import { EV } from "@/lib/analytics-events"
import { flush, track } from "@/lib/analytics-client"
import { authClient } from "@/lib/auth-client"
import { cn } from "@/lib/utils"
import { ProfileCard } from "./profile-card"

const MIN_LENGTH = 8

/** 0-4: length plus the kinds of characters used. Only guides the player; the server enforces the minimum. */
function strength(pw: string) {
  if (!pw) return 0
  let score = pw.length >= MIN_LENGTH ? 1 : 0
  if (pw.length >= 12) score++
  if (/[a-zα-ω]/.test(pw) && /[A-ZΑ-Ω]/.test(pw)) score++
  if (/\d/.test(pw) && /[^\p{L}\d]/u.test(pw)) score++
  return Math.min(4, score)
}
const STRENGTH_LABEL = ["", "Αδύναμος", "Μέτριος", "Καλός", "Πολύ δυνατός"]

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  autoComplete: "current-password" | "new-password"
}) {
  const [shown, setShown] = useState(false)
  return (
    <label className="flex flex-col gap-2">
      <span className={authLabel}>{label}</span>
      <span className="relative flex">
        <input
          type={shown ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          required
          data-no-track
          className={cn(authInput, "pr-12")}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? "Απόκρυψη κωδικού" : "Εμφάνιση κωδικού"}
          aria-pressed={shown}
          data-no-track
          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-[var(--l6-cream)]/55 transition-colors hover:text-[var(--l6-gold)] focus-visible:outline-none focus-visible:text-[var(--l6-gold)]"
        >
          {shown ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </span>
    </label>
  )
}

function StrengthMeter({ score }: { score: number }) {
  const reduce = useReducedMotion()
  return (
    <div className="flex items-center gap-3" aria-live="polite">
      <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className="h-1.5 overflow-hidden rounded-full bg-[var(--l6-night)]">
            <motion.span
              className={cn("block h-full origin-left rounded-full", score >= 3 ? "bg-[var(--l6-gold)]" : "bg-[#e0707f]")}
              initial={false}
              animate={{ scaleX: score >= step ? 1 : 0 }}
              transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
            />
          </span>
        ))}
      </div>
      <span className="w-24 text-right font-sans text-xs font-bold text-[var(--l6-cream)]/65">{STRENGTH_LABEL[score]}</span>
    </div>
  )
}

export function SecurityCard({ index }: { index: number }) {
  const router = useRouter()
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [pending, startTransition] = useTransition()
  const [devices, setDevices] = useState<"idle" | "busy" | "done" | "error">("idle")
  const [signingOut, setSigningOut] = useState(false)

  function onChangePassword(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setDone(false)
    if (next.length < MIN_LENGTH) return setError(`Ο νέος κωδικός χρειάζεται τουλάχιστον ${MIN_LENGTH} χαρακτήρες.`)
    if (next !== confirm) return setError("Οι δύο νέοι κωδικοί δεν ταιριάζουν.")
    if (next === current) return setError("Ο νέος κωδικός πρέπει να είναι διαφορετικός από τον τωρινό.")
    startTransition(async () => {
      const res = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true })
      if (res.error) {
        const wrong = res.error.status === 400
        track(EV.passwordChange, { ok: false, reason: wrong ? "wrong_current" : "error" })
        setError(wrong ? "Ο τωρινός κωδικός δεν είναι σωστός." : "Κάτι πήγε στραβά. Δοκίμασε ξανά.")
        return
      }
      track(EV.passwordChange, { ok: true })
      setDone(true)
      setCurrent("")
      setNext("")
      setConfirm("")
    })
  }

  async function onRevokeOthers() {
    setDevices("busy")
    const res = await authClient.revokeOtherSessions()
    const ok = !res.error
    track(EV.sessionsRevoke, { ok })
    setDevices(ok ? "done" : "error")
  }

  async function onSignOut() {
    setSigningOut(true)
    track(EV.logout, undefined, { category: "auth" })
    flush()
    await authClient.signOut()
    router.push("/")
    router.refresh()
  }

  return (
    <ProfileCard id="profile-security" icon={ShieldCheck} eyebrow="Ασφάλεια" title="Κωδικός και συσκευές" index={index}>
      <form onSubmit={onChangePassword} className="flex flex-col gap-4" noValidate>
        <PasswordField label="Τωρινός κωδικός" value={current} onChange={setCurrent} autoComplete="current-password" />
        <PasswordField label="Νέος κωδικός" value={next} onChange={setNext} autoComplete="new-password" />
        <StrengthMeter score={strength(next)} />
        <PasswordField label="Επανάληψη νέου κωδικού" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        {error && <AuthAlert>{error}</AuthAlert>}
        {done && <AuthAlert tone="ok">Ο κωδικός άλλαξε. Οι άλλες συσκευές αποσυνδέθηκαν για ασφάλεια.</AuthAlert>}
        <button type="submit" disabled={pending || !current || !next || !confirm} className={cn(authPrimary, "mt-1")}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Αλλαγή κωδικού
        </button>
      </form>

      <div aria-hidden="true" className="relative h-px bg-[var(--l6-cream)]/10">
        <span className="absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[var(--l6-gold)]" />
      </div>

      <div className="flex flex-col gap-3">
        <p className="flex items-start gap-3 font-sans text-sm leading-relaxed text-[var(--l6-cream)]/70">
          <MonitorSmartphone className="mt-0.5 size-4 shrink-0 text-[var(--l6-gold)]" aria-hidden="true" />
          Συνδέθηκες κάπου και δεν θυμάσαι πού; Αποσύνδεσε όλες τις άλλες συσκευές. Αυτή εδώ μένει συνδεδεμένη.
        </p>
        {devices === "done" && <AuthAlert tone="ok">Οι άλλες συσκευές αποσυνδέθηκαν.</AuthAlert>}
        {devices === "error" && <AuthAlert>Δεν έγινε η αποσύνδεση. Δοκίμασε ξανά.</AuthAlert>}
        <div className="grid gap-3 xl:grid-cols-[1.4fr_1fr]">
          <button type="button" onClick={onRevokeOthers} disabled={devices === "busy"} className={cn(authSecondary, "h-12 px-4 text-xs")}>
            {devices === "busy" && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            Αποσύνδεση άλλων συσκευών
          </button>
          <button
            type="button"
            onClick={onSignOut}
            disabled={signingOut}
            className={cn(authSecondary, "h-12 px-4 text-xs hover:border-[#e0707f]/60 hover:text-[#f6c3c9]")}
          >
            {signingOut ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <LogOut className="size-4" aria-hidden="true" />}
            Αποσύνδεση
          </button>
        </div>
      </div>
    </ProfileCard>
  )
}
