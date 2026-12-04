"use client"

import { motion, useReducedMotion } from "framer-motion"
import { ArrowRight, Crown, Hourglass, KeyRound, Users } from "lucide-react"
import Link from "next/link"
import { EASE } from "@/components/landing6/data"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { CROWN_TEAM_PATH } from "@/lib/crown-team"
import { TEAM_CREATION_OPEN } from "@/lib/registration"
import { cn } from "@/lib/utils"
import { Initials, ProfileCard } from "./profile-card"
import type { ProfileCrew } from "./profile-view"

const PRIMARY =
  "group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--l6-gold)] px-6 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--l6-night)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-cream)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--l6-ash)]"

const Arrow = () => <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />

export function HuntCard({ crew, maxCrew, index }: { crew: ProfileCrew | null; maxCrew: number; index: number }) {
  const reduce = useReducedMotion()
  const onLink = () => track(EV.profileLink, { target: "team" })

  if (!crew) {
    return (
      <ProfileCard id="profile-team" icon={Users} eyebrow="Το επόμενο κυνήγι" title="Η ομάδα σου" index={index}>
        {TEAM_CREATION_OPEN ? (
          <>
            <p className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--l6-cream)]/75">
              Δεν ανήκεις ακόμα σε ομάδα. Φτιάξε μία και στείλε τον κωδικό πρόσκλησης στην παρέα σου, ή μπες σε μια ομάδα που ήδη υπάρχει.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href={CROWN_TEAM_PATH} onClick={onLink} data-track="profile-create-team" className={PRIMARY}>
                Φτιάξε ομάδα
                <Arrow />
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--l6-cream)]/75">
              Δεν ανήκεις ακόμα σε ομάδα. Η δημιουργία ομάδων ανοίγει σύντομα, μαζί με τα εισιτήρια.
            </p>
            <p className="inline-flex items-center gap-2 self-start rounded-full border border-dashed border-[var(--l6-gold)]/45 px-5 py-2.5 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--l6-gold)]">
              <Hourglass className="size-4" aria-hidden="true" />
              Έρχεται σύντομα
            </p>
          </>
        )}
      </ProfileCard>
    )
  }

  const fill = Math.min(1, crew.members.length / maxCrew)
  return (
    <ProfileCard id="profile-team" icon={Users} eyebrow="Το επόμενο κυνήγι" title="Η ομάδα σου" index={index}>
      <div className="flex flex-col gap-2">
        <p className="break-words font-serif text-3xl font-black leading-tight text-[var(--l6-gold)] sm:text-4xl">{crew.name}</p>
        <p className="font-sans text-sm text-[var(--l6-cream)]/65">{crew.isOwner ? "Ρόλος: αρχηγός ομάδας" : "Ρόλος: μέλος ομάδας"}</p>
      </div>

      <ul className="flex flex-col gap-2">
        {crew.members.map((m, i) => (
          <motion.li
            key={`${m.name}-${i}`}
            initial={{ opacity: 0, x: reduce ? 0 : -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: reduce ? 0 : 0.7 + i * 0.07, ease: EASE }}
            className={cn(
              "flex items-center gap-3 rounded-xl border px-3 py-2.5",
              m.isYou ? "border-[var(--l6-gold)]/45 bg-[var(--l6-gold)]/[0.07]" : "border-[var(--l6-cream)]/10",
            )}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[var(--l6-gold)]/50 bg-[var(--l6-night)]">
              <Initials name={m.name} className="font-serif text-sm font-black text-[var(--l6-gold)]" />
            </span>
            <span className="min-w-0 flex-1 truncate font-sans text-[15px] font-semibold text-[var(--l6-cream)]">
              {m.name}
              {m.isYou && <span className="font-normal text-[var(--l6-cream)]/55"> (εσύ)</span>}
            </span>
            {m.isOwner && (
              <span className="inline-flex shrink-0 items-center gap-1 font-sans text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--l6-gold)]">
                <Crown className="size-3.5" aria-hidden="true" />
                Αρχηγός
              </span>
            )}
          </motion.li>
        ))}
      </ul>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--l6-cream)]/60">
          <span>Μέλη</span>
          <span className="text-[var(--l6-cream)]">
            {crew.members.length} / {maxCrew}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Μέλη ομάδας"
          aria-valuemin={0}
          aria-valuemax={maxCrew}
          aria-valuenow={crew.members.length}
          className="h-2 overflow-hidden rounded-full bg-[var(--l6-night)]"
        >
          <motion.div
            className="h-full origin-left rounded-full bg-[var(--l6-gold)]"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: fill }}
            transition={{ duration: reduce ? 0.2 : 1.2, delay: reduce ? 0 : 0.9, ease: EASE }}
          />
        </div>
      </div>

      <Link href={CROWN_TEAM_PATH} onClick={onLink} data-track="profile-manage-team" className={cn(PRIMARY, "self-start")}>
        Διαχείριση ομάδας
        <Arrow />
      </Link>
    </ProfileCard>
  )
}

/** The carnival sample is a taste of the hunt, not its prologue, and it stays closed for now. */
export function SampleCard({ index }: { index: number }) {
  return (
    <ProfileCard id="profile-sample" icon={KeyRound} eyebrow="Σύντομα" title="Μια γεύση από όσα έρχονται" index={index}>
      <p className="text-pretty font-sans text-[15px] leading-relaxed text-[var(--l6-cream)]/75">
        Ετοιμάζουμε ένα μικρό δείγμα του κυνηγιού: μια πρόσκληση, ένα κρυπτογραφημένο μήνυμα κι ένα κλειδί που θα πρέπει να βρεις μόνος σου. Δεν είναι ο
        πρόλογος, είναι μια πρώτη ματιά στον τρόπο που παίζεται το The Hunt.
      </p>
      <p className="inline-flex items-center gap-2 self-start rounded-full border border-dashed border-[var(--l6-gold)]/45 px-5 py-2.5 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[var(--l6-gold)]">
        <Hourglass className="size-4" aria-hidden="true" />
        Έρχεται σύντομα
      </p>
    </ProfileCard>
  )
}
