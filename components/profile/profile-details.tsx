"use client"

import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, Check, Loader2, UserRoundPen } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition, type FormEvent } from "react"
import { updateProfile } from "@/app/profile/actions"
import { AuthAlert, authInput, authLabel, authPrimary } from "@/components/auth/auth-frame"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { BIRTH_YEAR_MIN, NAME_MAX, birthYearMax } from "@/lib/profile"
import { cn } from "@/lib/utils"
import { ProfileCard } from "./profile-card"
import { ProfileConfirm } from "./profile-confirm"
import type { ProfileUser } from "./profile-view"

export function DetailsCard({ user, index }: { user: ProfileUser; index: number }) {
  const router = useRouter()
  const [firstName, setFirstName] = useState(user.firstName)
  const [lastName, setLastName] = useState(user.lastName)
  const [year, setYear] = useState(user.yearOfBirth ? String(user.yearOfBirth) : "")
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()
  const [asking, setAsking] = useState(false)

  const dirty =
    firstName.trim() !== user.firstName || lastName.trim() !== user.lastName || year.trim() !== (user.yearOfBirth ? String(user.yearOfBirth) : "")

  const savedYear = user.yearOfBirth ? String(user.yearOfBirth) : ""
  const changes = [
    { label: "Όνομα", from: user.firstName, to: firstName.trim() },
    { label: "Επώνυμο", from: user.lastName, to: lastName.trim() },
    { label: "Έτος γέννησης", from: savedYear, to: year.trim() },
  ].filter((c) => c.from !== c.to)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(false)
    if (!firstName.trim() || !lastName.trim()) return setError("Συμπλήρωσε όνομα και επώνυμο.")
    setAsking(true)
  }

  function save() {
    startTransition(async () => {
      const res = await updateProfile({ firstName, lastName, yearOfBirth: year.trim() })
      setAsking(false)
      track(EV.profileUpdate, res.ok ? { ok: true } : { ok: false, reason: "invalid" })
      if (!res.ok) {
        setError(res.error)
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  const edit = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v)
    setSaved(false)
  }

  return (
    <ProfileCard id="profile-details" icon={UserRoundPen} eyebrow="Λογαριασμός" title="Τα στοιχεία σου" index={index}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className={authLabel}>Όνομα</span>
            <input
              value={firstName}
              onChange={(e) => edit(setFirstName)(e.target.value)}
              autoComplete="given-name"
              maxLength={NAME_MAX}
              required
              data-no-track
              className={authInput}
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className={authLabel}>Επώνυμο</span>
            <input
              value={lastName}
              onChange={(e) => edit(setLastName)(e.target.value)}
              autoComplete="family-name"
              maxLength={NAME_MAX}
              required
              data-no-track
              className={authInput}
            />
          </label>
        </div>
        <label className="flex flex-col gap-2">
          <span className={authLabel}>Έτος γέννησης</span>
          <input
            value={year}
            onChange={(e) => edit(setYear)(e.target.value.replace(/\D/g, "").slice(0, 4))}
            inputMode="numeric"
            autoComplete="bday-year"
            placeholder={String(birthYearMax() - 15)}
            min={BIRTH_YEAR_MIN}
            max={birthYearMax()}
            data-no-track
            className={authInput}
          />
        </label>
        <div className="flex flex-col gap-2">
          <span className={authLabel}>Email</span>
          <p className="flex h-12 items-center truncate rounded-xl border border-dashed border-[var(--l6-cream)]/15 px-4 font-sans text-base text-[var(--l6-cream)]/60">
            {user.email}
          </p>
          <p className="font-sans text-xs leading-relaxed text-[var(--l6-cream)]/50">Το email είναι το αναγνωριστικό του λογαριασμού σου και δεν αλλάζει από εδώ.</p>
        </div>

        {error && <AuthAlert>{error}</AuthAlert>}

        <button type="submit" disabled={pending || !dirty} className={cn(authPrimary, "mt-2")}>
          <AnimatePresence mode="wait" initial={false}>
            {pending ? (
              <motion.span key="pending" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Αποθήκευση
              </motion.span>
            ) : saved ? (
              <motion.span
                key="saved"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="inline-flex items-center gap-2"
              >
                <Check className="size-4" aria-hidden="true" />
                Αποθηκεύτηκε
              </motion.span>
            ) : (
              <motion.span key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                Αποθήκευση αλλαγών
              </motion.span>
            )}
          </AnimatePresence>
        </button>
        <p role="status" className="sr-only">
          {saved ? "Τα στοιχεία σου αποθηκεύτηκαν." : ""}
        </p>
      </form>

      <ProfileConfirm
        open={asking}
        kind="profile_save"
        icon={UserRoundPen}
        title="Αποθήκευση αλλαγών;"
        body={
          <div className="flex flex-col gap-4">
            <p>Θα αλλάξουν τα παρακάτω στοιχεία του λογαριασμού σου:</p>
            <ul className="flex flex-col divide-y divide-[var(--l6-cream)]/10 rounded-xl border border-[var(--l6-cream)]/10 bg-[var(--l6-night)]/60 text-left">
              {changes.map((c) => (
                <li key={c.label} className="flex flex-col gap-1 px-4 py-3">
                  <span className="font-sans text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--l6-gold)]">{c.label}</span>
                  <span className="flex flex-wrap items-center gap-2 break-all font-sans text-sm">
                    <span className="text-[var(--l6-cream)]/50 line-through">{c.from || "Κενό"}</span>
                    <ArrowRight className="size-3.5 shrink-0 text-[var(--l6-gold)]" aria-label="γίνεται" />
                    <span className="font-semibold text-[var(--l6-cream)]">{c.to || "Κενό"}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        }
        confirmLabel="Ναι, αποθήκευσε"
        pending={pending}
        onConfirm={save}
        onCancel={() => setAsking(false)}
      />
    </ProfileCard>
  )
}
