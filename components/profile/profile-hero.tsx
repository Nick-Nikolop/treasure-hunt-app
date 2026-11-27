"use client"

import { motion, useReducedMotion } from "framer-motion"
import { BadgeCheck, CalendarDays, Crown, MailWarning, ShieldCheck } from "lucide-react"
import { EASE } from "@/components/landing6/data"
import type { PrologueStatus } from "@/lib/carnival-intro/account"
import { Initials } from "./profile-card"
import type { ProfileCrew, ProfileUser } from "./profile-view"

const SEAL_TEXT = "THE HUNT · ΦΑΚΕΛΟΣ ΕΞΕΡΕΥΝΗΤΗ · THE HUNT · ΦΑΚΕΛΟΣ ΕΞΕΡΕΥΝΗΤΗ · "

function memberSince(iso: string) {
  return new Intl.DateTimeFormat("el-GR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso))
}

/** The wax-seal medallion: the player's initials inside an engraved ring that turns slowly. */
function Seal({ name }: { name: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={{ opacity: 0, scale: reduce ? 1 : 0.6, rotate: reduce ? 0 : -25 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ duration: reduce ? 0.2 : 1.1, ease: EASE }}
      className="relative grid size-40 shrink-0 place-items-center sm:size-48"
    >
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 200 200"
        className="absolute inset-0 size-full text-[var(--l6-gold)]"
        animate={reduce ? undefined : { rotate: 360 }}
        transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
      >
        <defs>
          <path id="seal-ring" d="M100,100 m-82,0 a82,82 0 1,1 164,0 a82,82 0 1,1 -164,0" />
        </defs>
        <circle cx="100" cy="100" r="97" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1" />
        <circle cx="100" cy="100" r="68" fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="2 5" />
        <text fill="currentColor" fontSize="11.5" fontWeight="700" letterSpacing="3" className="font-sans">
          <textPath href="#seal-ring">{SEAL_TEXT}</textPath>
        </text>
      </motion.svg>
      <div className="relative grid size-[7.5rem] place-items-center rounded-full border-2 border-[var(--l6-gold)] bg-[radial-gradient(circle_at_35%_30%,#8a1a33,var(--l6-wine)_55%,#3a0914)] shadow-[inset_0_2px_10px_rgba(0,0,0,0.55),0_18px_50px_-14px_rgba(224,176,74,0.55)] sm:size-36">
        <span aria-hidden="true" className="absolute inset-2 rounded-full border border-[var(--l6-gold)]/40" />
        <Initials name={name} className="font-serif text-5xl font-black tracking-tight text-[var(--l6-gold)] sm:text-6xl" />
      </div>
    </motion.div>
  )
}

function Stat({ label, value, note, index }: { label: string; value: string; note?: string; index: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: reduce ? 0 : 0.35 + index * 0.08, ease: EASE }}
      className="flex min-w-0 flex-col items-center gap-1.5 px-2 py-5 text-center sm:px-4"
    >
      <dt className="font-sans text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--l6-cream)]/60 sm:text-[11px]">{label}</dt>
      <dd className="flex flex-col items-center gap-1">
        <span className="max-w-full truncate font-serif text-xl font-black leading-tight text-[var(--l6-cream)] sm:text-2xl">{value}</span>
        {note && <span className="font-serif text-sm font-semibold italic text-[var(--l6-gold)]">{note}</span>}
      </dd>
    </motion.div>
  )
}

export function ProfileHero({
  user,
  crew,
  prologue,
  huntCount,
}: {
  user: ProfileUser
  crew: ProfileCrew | null
  prologue: PrologueStatus
  huntCount: number
}) {
  const reduce = useReducedMotion()
  const displayName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.name || "Εξερευνητής"
  const prologueValue = prologue.found ? "Λύθηκε" : prologue.attempts ? "Σε εξέλιξη" : "Δεν ξεκίνησε"

  return (
    <section aria-labelledby="profile-name" className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 pb-10 pt-12 sm:px-8 sm:pt-16 lg:pb-14">
      <div className="flex flex-col items-center gap-8 text-center md:flex-row md:items-center md:gap-12 md:text-left">
        <Seal name={displayName} />
        <motion.div
          initial={{ opacity: 0, x: reduce ? 0 : 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.9, delay: reduce ? 0 : 0.15, ease: EASE }}
          className="flex min-w-0 flex-col items-center gap-4 md:items-start"
        >
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.34em] text-[var(--l6-gold)]">Το προφίλ σου</p>
          <h1 id="profile-name" className="text-balance break-words font-serif text-4xl font-black leading-[1.05] text-[var(--l6-cream)] sm:text-6xl">
            {displayName}
          </h1>
          <p className="flex flex-wrap items-center justify-center gap-2 font-sans text-[15px] text-[var(--l6-cream)]/75 md:justify-start">
            <span className="break-all">{user.email}</span>
            {user.emailVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--l6-gold)]/40 bg-[var(--l6-gold)]/10 px-2.5 py-0.5 text-xs font-bold text-[var(--l6-gold)]">
                <BadgeCheck className="size-3.5" aria-hidden="true" />
                Επιβεβαιωμένο
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#e0707f]/40 bg-[var(--l6-wine)]/35 px-2.5 py-0.5 text-xs font-bold text-[#f6c3c9]">
                <MailWarning className="size-3.5" aria-hidden="true" />
                Χωρίς επιβεβαίωση
              </span>
            )}
          </p>
          <ul className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
            <li className="inline-flex items-center gap-2 rounded-full border border-[var(--l6-cream)]/15 px-3.5 py-1.5 font-sans text-xs font-semibold text-[var(--l6-cream)]/75">
              <CalendarDays className="size-3.5 text-[var(--l6-gold)]" aria-hidden="true" />
              Μέλος από τις {memberSince(user.createdAt)}
            </li>
            {crew?.isOwner && (
              <li className="inline-flex items-center gap-2 rounded-full border border-[var(--l6-cream)]/15 px-3.5 py-1.5 font-sans text-xs font-semibold text-[var(--l6-cream)]/75">
                <Crown className="size-3.5 text-[var(--l6-gold)]" aria-hidden="true" />
                Αρχηγός ομάδας
              </li>
            )}
            {user.role === "superadmin" && (
              <li className="inline-flex items-center gap-2 rounded-full bg-[var(--l6-gold)] px-3.5 py-1.5 font-sans text-xs font-bold text-[var(--l6-night)]">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Διαχειριστής
              </li>
            )}
          </ul>
        </motion.div>
      </div>

      <dl className="grid grid-cols-3 divide-x divide-[var(--l6-gold)]/30 border-y border-[var(--l6-gold)]/30">
        <Stat index={0} label="Ομάδα" value={crew?.name ?? "Καμία ακόμα"} note={crew ? `${crew.members.length} άτομα` : undefined} />
        <Stat index={1} label="Πρόλογος" value={prologueValue} note={prologue.attempts ? `${prologue.attempts} κλειδιά` : undefined} />
        <Stat index={2} label="Κυνήγια" value={String(huntCount)} note={huntCount === 1 ? "συμμετοχή" : "συμμετοχές"} />
      </dl>
    </section>
  )
}
