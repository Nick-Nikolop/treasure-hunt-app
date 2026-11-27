"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTransition, useState } from "react"
import { motion } from "framer-motion"
import { Anchor, ArrowLeft, Lock, Users } from "lucide-react"
import { useI18n } from "@/components/pythea/language-provider"
import { useCrewApi } from "@/components/pythea/crew-api"

/**
 * Confirm-and-join card shown to a signed-in visitor who opened an invite
 * link. Handles the invalid/full/frozen states and the "already in another
 * team" case, otherwise lets them join with one tap.
 */
export function JoinView({
  code,
  crewName,
  isFull,
  alreadyInOtherCrew,
  rostersLocked,
}: {
  code: string
  crewName: string | null
  isFull: boolean
  alreadyInOtherCrew: boolean
  /** True from phase 3 on: the hunt is live, so this link can't be redeemed. */
  rostersLocked: boolean
}) {
  const { t } = useI18n()
  const router = useRouter()
  const { actions, teamPath } = useCrewApi()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const invalid = crewName === null

  function handleJoin() {
    setError(null)
    startTransition(async () => {
      const res = await actions.joinCrewByCode(code)
      if (res.ok) {
        router.push(teamPath)
        router.refresh()
      } else {
        const errors = t.teams.errors as Record<string, string>
        setError(errors[res.error] ?? t.teams.errors.generic)
      }
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="w-full max-w-md rounded-2xl border border-[var(--l6-cream)]/12 bg-[var(--l6-ash)] p-8 text-center backdrop-blur-sm md:p-10"
    >
      <span className="inline-flex items-center justify-center gap-2 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-gold)]">
        <Anchor className="size-3.5" />
        {t.teams.joinPageTitle}
      </span>

      {invalid ? (
        <>
          <h1 className="mt-5 text-balance font-serif text-3xl font-black text-[var(--l6-cream)]">
            {t.teams.joinPageInvalid}
          </h1>
          <BackHome label={t.teams.joinPageBack} />
        </>
      ) : (
        <>
          <span className="mx-auto mt-6 flex size-14 items-center justify-center rounded-full border border-[var(--l6-gold)]/50 text-[var(--l6-gold)]">
            <Users className="size-6" />
          </span>
          <h1 className="mt-5 text-balance font-serif text-3xl font-black leading-tight text-[var(--l6-cream)]">
            {crewName}
          </h1>
          <p className="mt-3 text-pretty font-sans leading-relaxed text-[var(--l6-cream)]/60">
            {t.teams.joinPageSubtitle(crewName ?? "")}
          </p>

          {error && (
            <p role="alert" className="mt-5 font-sans text-sm font-semibold text-red-400">
              {error}
            </p>
          )}

          {/* Frozen first: it outranks "full" and "already in another team",
              since none of those can be resolved once rosters are sealed. */}
          {rostersLocked ? (
            <p className="mt-6 flex items-start gap-2 rounded-xl border border-[var(--l6-cream)]/12 bg-[var(--l6-night)]/50 px-4 py-3 text-left font-sans text-sm font-bold leading-relaxed tracking-[0.18em] text-[var(--l6-cream)]/60">
              <Lock className="mt-px size-4 shrink-0 text-[var(--l6-gold)]" aria-hidden />
              {t.teams.errors.rosters_locked}
            </p>
          ) : isFull ? (
            <p className="mt-6 rounded-xl border border-[var(--l6-cream)]/12 bg-[var(--l6-night)]/50 px-4 py-3 font-sans text-sm font-bold tracking-[0.18em] text-[var(--l6-cream)]/60">
              {t.teams.joinPageFull}
            </p>
          ) : alreadyInOtherCrew ? (
            <div className="mt-6">
              <p className="rounded-xl border border-[var(--l6-cream)]/12 bg-[var(--l6-night)]/50 px-4 py-3 font-sans text-sm font-semibold text-[var(--l6-cream)]/60">
                {t.teams.errors.already_in_team}
              </p>
              <Link
                href={teamPath}
                className="mt-4 inline-flex items-center justify-center rounded-full border border-[var(--l6-cream)]/12 px-6 py-3 font-sans text-sm font-bold tracking-[0.18em] text-[var(--l6-cream)] transition-colors hover:border-[var(--l6-gold)] hover:text-[var(--l6-gold)]"
              >
                {t.teams.goToCrew}
              </Link>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleJoin}
              disabled={pending}
              className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--l6-gold)] px-6 py-3.5 font-sans text-sm font-bold tracking-[0.18em] text-[var(--l6-night)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Users className="size-4" />
              {t.teams.joinPageConfirm}
            </button>
          )}

          <BackHome label={t.teams.joinPageBack} />
        </>
      )}
    </motion.div>
  )
}

function BackHome({ label }: { label: string }) {
  return (
    <Link
      href="/"
      className="mt-6 inline-flex items-center justify-center gap-2 font-sans text-[11px] font-bold tracking-[0.18em] text-[var(--l6-cream)]/60 transition-colors hover:text-[var(--l6-cream)]"
    >
      <ArrowLeft className="size-3.5" />
      {label}
    </Link>
  )
}
