"use client"

import { useState, useTransition, type FormEvent } from "react"
import { Eye, Link2, Loader2, Route, Settings, Shield } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { startViewAs } from "@/app/actions/view-as"
import { useSession } from "@/lib/auth-client"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import { PALETTE } from "./data"

const SHORTCUTS = [
  { href: "/admin", label: "Πίνακας ελέγχου", icon: Shield },
  { href: "/analytics", label: "Πηγές", icon: Link2 },
  { href: "/analytics/people", label: "Διαδρομές", icon: Route },
]

const ERRORS: Record<string, string> = {
  not_found: "Δεν υπάρχει λογαριασμός με αυτό το email.",
  already: "Βλέπεις ήδη ως κάποιον άλλον. Γύρνα πρώτα στον λογαριασμό σου.",
  self: "Αυτός είναι ο δικός σου λογαριασμός.",
  no_session: "Η σύνδεσή σου έληξε. Συνδέσου ξανά.",
  generic: "Δεν έγινε. Μόνο ο ιδρυτής έχει πρόσβαση σε αυτή τη ρύθμιση.",
}

/** Superadmin-only gear in the top bar. Every setting is re-checked on the server. */
export function AdminSettingsButton({ className }: { className: string }) {
  const { data: session } = useSession()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if ((session?.user as { role?: string } | undefined)?.role !== "superadmin") return null

  function onViewAs(e: FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      try {
        const res = await startViewAs(email)
        track(EV.adminViewAs, { action: "start", ok: res.ok })
        if (res.ok) window.location.assign("/")
        else setError(ERRORS[res.error] ?? ERRORS.generic)
      } catch {
        setError(ERRORS.generic)
      }
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) track(EV.adminSettings, { action: "open" })
      }}
    >
      <DialogTrigger asChild>
        <button type="button" aria-label="Ρυθμίσεις διαχειριστή" title="Ρυθμίσεις" className={className}>
          <Settings className="size-[18px]" aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent
        style={PALETTE}
        className="border-[var(--l6-gold)]/25 bg-[var(--l6-ash)] text-[var(--l6-cream)] sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl text-[var(--l6-cream)]">Ρυθμίσεις</DialogTitle>
          <DialogDescription className="font-sans text-sm text-[var(--l6-cream)]/60">
            Εργαλεία που βλέπεις μόνο εσύ.
          </DialogDescription>
        </DialogHeader>

        <nav aria-label="Συντομεύσεις διαχείρισης" className="grid grid-cols-3 gap-2">
          {SHORTCUTS.map((s) => (
            <a
              key={s.href}
              href={s.href}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-[var(--l6-cream)]/12 bg-[var(--l6-night)]/60 px-2 py-3 text-center font-sans text-xs font-semibold text-[var(--l6-cream)]/80 transition hover:border-[var(--l6-gold)]/60 hover:text-[var(--l6-cream)]"
            >
              <s.icon className="size-4 text-[var(--l6-gold)]" aria-hidden="true" />
              {s.label}
            </a>
          ))}
        </nav>

        <form onSubmit={onViewAs} className="flex flex-col gap-3 rounded-xl border border-[var(--l6-cream)]/12 bg-[var(--l6-night)]/60 p-4">
          <div className="flex items-center gap-2">
            <Eye className="size-4 text-[var(--l6-gold)]" aria-hidden="true" />
            <h3 className="font-sans text-xs font-bold tracking-[0.2em] text-[var(--l6-gold)]">ΠΡΟΒΟΛΗ ΩΣ ΧΡΗΣΤΗΣ</h3>
          </div>
          <p className="font-sans text-sm leading-relaxed text-[var(--l6-cream)]/65">
            Δες το site ακριβώς όπως το βλέπει ένας λογαριασμός. Ό,τι πατήσεις γίνεται πραγματικά για εκείνον, οπότε μόνο κοιτάς.
          </p>
          <label htmlFor="view-as-email" className="sr-only">
            Email χρήστη
          </label>
          <input
            id="view-as-email"
            type="email"
            required
            autoComplete="off"
            data-no-track
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@example.com"
            className="h-11 rounded-lg border border-[var(--l6-cream)]/15 bg-[var(--l6-night)] px-3 font-sans text-sm text-[var(--l6-cream)] placeholder:text-[var(--l6-cream)]/30 focus-visible:border-[var(--l6-gold)] focus-visible:outline-none"
          />
          {error && (
            <p role="alert" className="font-sans text-sm text-[#f0a29a]">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending || !email.trim()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--l6-gold)] px-5 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-night)] transition disabled:opacity-50"
          >
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            ΠΡΟΒΟΛΗ
          </button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
