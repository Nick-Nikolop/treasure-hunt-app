"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import {
  Anchor,
  Compass,
  Crown,
  Hourglass,
  Lock,
  LogOut,
  Pencil,
  Plus,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react"
import { useI18n } from "@/components/pythea/language-provider"
import { InviteDialog } from "@/components/pythea/invite-dialog"
import { ConfirmDialog } from "@/components/pythea/confirm-dialog"
import { RenameDialog } from "@/components/pythea/rename-dialog"
import { useCrewApi } from "@/components/pythea/crew-api"
import type { Crew } from "@/lib/teams"
import { TEAM_CREATION_OPEN } from "@/lib/registration"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"

type Props = {
  crew: Crew | null
  maxSize: number
  /**
   * True from phase 3 on: the hunt is live and rosters are frozen, so every
   * set-up control (create, join, invite, leave, remove) is hidden. Resolved on
   * the server, and re-checked there on every mutation.
   */
  rostersLocked: boolean
}

function displayName(m: Crew["members"][number]) {
  const full = [m.firstName, m.lastName].filter(Boolean).join(" ").trim()
  return full || m.name || "—"
}

export function TeamsView({ crew, maxSize, rostersLocked }: Props) {
  return (
    <main className="relative mx-auto w-full max-w-3xl flex-1 px-5 pb-24 pt-10 md:px-8 md:pt-16">
      {crew ? (
        <CrewPanel
          crew={crew}
          maxSize={maxSize}
          displayName={displayName}
          rostersLocked={rostersLocked}
        />
      ) : rostersLocked ? (
        <LockedEmptyPanel />
      ) : (
        <EmptyPanel />
      )}
    </main>
  )
}

/* ── No crew, and too late to get one ──────────────────────────────────── */

/**
 * Shown to a solo explorer who arrives after rosters froze. The create and join
 * forms are gone entirely rather than disabled: there is no action left to take
 * here, so offering greyed-out inputs would just invite pointless attempts.
 */
function LockedEmptyPanel() {
  const { t } = useI18n()
  const { homePath } = useCrewApi()
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="mt-10"
    >
      <span className="inline-flex items-center gap-2 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-gold)]">
        <Lock className="size-3.5" />
        {t.teams.lockedBadge}
      </span>
      <h1 className="mt-4 text-balance font-serif text-4xl font-black leading-tight text-[var(--l6-cream)] md:text-5xl">
        {t.teams.lockedTitle}
      </h1>
      <p className="mt-4 max-w-lg text-pretty font-sans text-base leading-relaxed text-[var(--l6-cream)]/60">
        {t.teams.lockedEmptyBody}
      </p>
      <Link
        href={homePath}
        className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-[var(--l6-gold)] px-6 py-3 font-sans text-sm font-bold tracking-[0.18em] text-[var(--l6-night)] transition-transform hover:-translate-y-0.5"
      >
        <Compass className="size-4" />
        {t.nav.journal}
      </Link>
    </motion.div>
  )
}

/* ── No crew yet: create or join ───────────────────────────────────────── */

function EmptyPanel() {
  const { t, locale } = useI18n()
  const { actions, hunt } = useCrewApi()
  const [name, setName] = useState("")
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function errText(key: string) {
    const e = t.teams.errors as Record<string, string>
    return e[key] ?? t.teams.errors.generic
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await actions.createCrew(name)
      if (!res.ok) setError(errText(res.error))
      else track(EV.teamCreate, { hunt }, { category: "team" })
      // On success the action revalidates /teams and the server re-renders.
    })
  }

  function handleJoin(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await actions.joinCrewByCode(code)
      if (!res.ok) setError(errText(res.error))
      else track(EV.teamJoin, { hunt }, { category: "team" })
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="mt-10"
    >
      <span className="inline-flex items-center gap-2 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-gold)]">
        <Anchor className="size-3.5" />
        {t.teams.emptyBadge}
      </span>
      <h1 className="mt-4 text-balance font-serif text-4xl font-black leading-tight text-[var(--l6-cream)] md:text-5xl">
        {t.teams.emptyTitle}
      </h1>
      <p className="mt-4 max-w-lg text-pretty font-sans text-base leading-relaxed text-[var(--l6-cream)]/60">
        {t.teams.emptySubtitle}
      </p>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 font-sans text-sm font-semibold text-red-400"
        >
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_auto_1fr] md:items-start">
        {/* Create */}
        {!TEAM_CREATION_OPEN ? (
          <div className="flex flex-col gap-4 rounded-2xl border border-dashed border-[var(--l6-gold)]/45 bg-[var(--l6-ash)] p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl font-extrabold text-[var(--l6-cream)]">
              <Plus className="size-4 text-[var(--l6-gold)]" />
              {t.teams.createTitle}
            </h2>
            <p className="text-pretty font-sans text-sm leading-relaxed text-[var(--l6-cream)]/65">
              {t.teams.errors.coming_soon}
            </p>
            <p className="inline-flex items-center justify-center gap-2 rounded-full border border-dashed border-[var(--l6-gold)]/45 px-6 py-3 font-sans text-sm font-bold uppercase tracking-[0.18em] text-[var(--l6-gold)]">
              <Hourglass className="size-4" aria-hidden="true" />
              {locale === "en" ? "Coming soon" : "Έρχεται σύντομα"}
            </p>
          </div>
        ) : (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-[var(--l6-cream)]/12 bg-[var(--l6-ash)] p-6"
        >
          <h2 className="flex items-center gap-2 font-serif text-xl font-extrabold text-[var(--l6-cream)]">
            <Plus className="size-4 text-[var(--l6-gold)]" />
            {t.teams.createTitle}
          </h2>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.teams.createPlaceholder}
            maxLength={40}
            className="mt-4 w-full rounded-xl border border-[var(--l6-cream)]/12 bg-[var(--l6-night)] px-4 py-3 font-serif text-[var(--l6-cream)] outline-none transition-colors placeholder:text-[var(--l6-cream)]/35 focus:border-[var(--l6-gold)]"
          />
          <button
            type="submit"
            disabled={pending || name.trim().length < 2}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--l6-gold)] px-6 py-3 font-sans text-sm font-bold tracking-[0.18em] text-[var(--l6-night)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserPlus className="size-4" />
            {t.teams.createCta}
          </button>
        </form>
        )}

        {/* Divider */}
        <div className="flex items-center justify-center md:h-full md:flex-col">
          <span className="hidden h-full w-px bg-[var(--l6-cream)]/12 md:block" aria-hidden />
          <span className="px-3 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-cream)]/60">
            {t.teams.orDivider}
          </span>
          <span className="hidden h-full w-px bg-[var(--l6-cream)]/12 md:block" aria-hidden />
        </div>

        {/* Join */}
        <form
          onSubmit={handleJoin}
          className="rounded-2xl border border-[var(--l6-cream)]/12 bg-[var(--l6-ash)] p-6"
        >
          <h2 className="flex items-center gap-2 font-serif text-xl font-extrabold text-[var(--l6-cream)]">
            <Users className="size-4 text-[var(--l6-gold)]" />
            {t.teams.joinTitle}
          </h2>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={t.teams.joinPlaceholder}
            className="mt-4 w-full rounded-xl border border-[var(--l6-cream)]/12 bg-[var(--l6-night)] px-4 py-3 font-mono uppercase tracking-widest text-[var(--l6-cream)] outline-none transition-colors placeholder:font-sans placeholder:tracking-normal placeholder:text-[var(--l6-cream)]/35 focus:border-[var(--l6-gold)]"
          />
          <button
            type="submit"
            disabled={pending || code.trim().length === 0}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--l6-cream)]/12 px-6 py-3 font-sans text-sm font-bold tracking-[0.18em] text-[var(--l6-cream)] transition-colors hover:border-[var(--l6-gold)] hover:text-[var(--l6-gold)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t.teams.joinCta}
          </button>
        </form>
      </div>
    </motion.div>
  )
}

/* ── Existing crew: roster + controls ──────────────────────────────────── */

function CrewPanel({
  crew,
  maxSize,
  displayName,
  rostersLocked,
}: {
  crew: Crew
  maxSize: number
  displayName: (m: Crew["members"][number]) => string
  rostersLocked: boolean
}) {
  const { t } = useI18n()
  const { actions, hunt } = useCrewApi()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<Crew["members"][number] | null>(null)
  const [pending, startTransition] = useTransition()

  const isFull = crew.members.length >= maxSize

  function handleLeave() {
    startTransition(async () => {
      await actions.leaveCrew()
      track(EV.teamLeave, { hunt }, { category: "team" })
      setLeaveOpen(false)
    })
  }

  function handleRemove() {
    if (!removeTarget) return
    const target = removeTarget
    startTransition(async () => {
      await actions.removeMember(target.userId)
      setRemoveTarget(null)
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="mt-8"
    >
      {/* Crew header */}
      <div className="flex flex-col gap-5 border-b border-[var(--l6-cream)]/12 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-gold)]">
            <Compass className="size-3.5" />
            {t.teams.crewBadge}
          </span>
          <h1 className="mt-3 flex items-center gap-3 text-balance font-serif text-4xl font-black leading-tight text-[var(--l6-cream)] md:text-5xl">
            {crew.name}
            {crew.isOwner && (
              <button
                type="button"
                onClick={() => setRenameOpen(true)}
                aria-label={t.teams.renameCta}
                className="text-[var(--l6-cream)]/60 transition-colors hover:text-[var(--l6-gold)]"
              >
                <Pencil className="size-5" />
              </button>
            )}
          </h1>
          <p className="mt-2 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-cream)]/60">
            {t.teams.membersCount(crew.members.length, maxSize)}
          </p>
        </div>

        {crew.isOwner && !rostersLocked && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--l6-gold)] px-6 py-3 font-sans text-sm font-bold tracking-[0.18em] text-[var(--l6-night)] transition-transform hover:-translate-y-0.5"
          >
            <UserPlus className="size-4" />
            {t.teams.inviteCta}
          </button>
        )}
      </div>

      {/* Once frozen, the roster note replaces the "team is full" note: being
          full no longer matters when nobody can join regardless. */}
      {rostersLocked ? (
        <p className="mt-4 flex items-start gap-2 font-sans text-xs font-bold leading-relaxed tracking-[0.18em] text-[var(--l6-cream)]/60">
          <Lock className="mt-px size-3.5 shrink-0 text-[var(--l6-gold)]" aria-hidden />
          {t.teams.lockedCrewNote}
        </p>
      ) : (
        isFull && (
          <p className="mt-4 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-cream)]/60">
            {t.teams.fullNote}
          </p>
        )
      )}

      {/* Roster */}
      <ul className="mt-6 flex flex-col gap-3">
        {crew.members.map((m, i) => (
          <motion.li
            key={m.userId}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="flex items-center justify-between gap-4 rounded-xl border border-[var(--l6-cream)]/12 bg-[var(--l6-ash)] p-4"
          >
            <div className="flex items-center gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--l6-gold)]/50 font-serif text-lg font-black text-[var(--l6-gold)]">
                {displayName(m).charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="font-serif text-lg font-extrabold leading-snug text-[var(--l6-cream)]">
                  {displayName(m)}
                  {m.isYou && (
                    <span className="ml-2 align-middle font-sans text-[10px] font-bold tracking-[0.18em] text-[var(--l6-gold)]">
                      {t.teams.youTag}
                    </span>
                  )}
                </p>
                <span className="inline-flex items-center gap-1.5 font-sans text-[10px] font-bold tracking-[0.18em] text-[var(--l6-cream)]/60">
                  {m.role === "owner" ? (
                    <>
                      <Crown className="size-3 text-[var(--l6-gold)]" />
                      {t.teams.ownerTag}
                    </>
                  ) : (
                    t.teams.memberTag
                  )}
                </span>
              </div>
            </div>

            {/* Owner can remove other members, until rosters freeze */}
            {crew.isOwner && !m.isYou && !rostersLocked && (
              <button
                type="button"
                onClick={() => setRemoveTarget(m)}
                aria-label={t.teams.removeLabel(displayName(m))}
                className="inline-flex size-9 items-center justify-center rounded-xl border border-[var(--l6-cream)]/12 text-[var(--l6-cream)]/60 transition-colors hover:border-red-400/60 hover:text-red-400"
              >
                <UserMinus className="size-4" />
              </button>
            )}
          </motion.li>
        ))}
      </ul>

      {/* Leave — gone once frozen, since rejoining would be impossible */}
      {!rostersLocked && (
        <div className="mt-8 border-t border-[var(--l6-cream)]/12 pt-6">
          <button
            type="button"
            onClick={() => setLeaveOpen(true)}
            className="inline-flex items-center gap-2 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-cream)]/60 transition-colors hover:text-red-400"
          >
            <LogOut className="size-4" />
            {t.teams.leaveCta}
          </button>
        </div>
      )}

      {/* Dialogs */}
      <InviteDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        inviteCode={crew.inviteCode}
        canRegenerate={crew.isOwner}
      />
      <RenameDialog
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        currentName={crew.name}
      />
      <ConfirmDialog
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title={t.teams.leaveTitle}
        body={crew.isOwner ? t.teams.leaveBodyOwner : t.teams.leaveBodyMember}
        confirmLabel={t.teams.leaveConfirm}
        cancelLabel={t.teams.cancel}
        onConfirm={handleLeave}
        pending={pending}
      />
      <ConfirmDialog
        open={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title={removeTarget ? t.teams.removeTitle(displayName(removeTarget)) : ""}
        body={t.teams.removeBody}
        confirmLabel={t.teams.removeConfirm}
        cancelLabel={t.teams.cancel}
        onConfirm={handleRemove}
        pending={pending}
      />
    </motion.div>
  )
}
