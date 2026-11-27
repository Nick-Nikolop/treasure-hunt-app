"use client"

import { useState, useTransition } from "react"
import { ModalShell } from "@/components/pythea/modal-shell"
import { useI18n } from "@/components/pythea/language-provider"
import { useCrewApi } from "@/components/pythea/crew-api"

/** Owner-only dialog for renaming the crew. */
export function RenameDialog({
  open,
  onClose,
  currentName,
}: {
  open: boolean
  onClose: () => void
  currentName: string
}) {
  const { t } = useI18n()
  const [name, setName] = useState(currentName)
  const { actions } = useCrewApi()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await actions.renameCrew(name)
      if (res.ok) {
        onClose()
      } else {
        const errors = t.teams.errors as Record<string, string>
        setError(errors[res.error] ?? t.teams.errors.generic)
      }
    })
  }

  return (
    <ModalShell open={open} onClose={onClose} labelledBy="rename-title">
      <h2 id="rename-title" className="font-serif text-2xl font-black text-[var(--l6-cream)]">
        {t.teams.renameTitle}
      </h2>
      <form onSubmit={handleSubmit} className="mt-5">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoFocus
          className="w-full rounded-xl border border-[var(--l6-cream)]/12 bg-[var(--l6-night)] px-4 py-3 font-serif text-[var(--l6-cream)] outline-none transition-colors placeholder:text-[var(--l6-cream)]/35 focus:border-[var(--l6-gold)]"
        />
        {error && (
          <p role="alert" className="mt-3 font-sans text-sm font-semibold text-red-400">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse">
          <button
            type="submit"
            disabled={pending || name.trim().length < 2}
            className="inline-flex flex-1 items-center justify-center rounded-full bg-[var(--l6-gold)] px-5 py-3 font-sans text-sm font-bold tracking-[0.18em] text-[var(--l6-night)] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t.teams.save}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="inline-flex flex-1 items-center justify-center rounded-full border border-[var(--l6-cream)]/12 px-5 py-3 font-sans text-sm font-bold tracking-[0.18em] text-[var(--l6-cream)] transition-colors hover:border-[var(--l6-gold)] disabled:opacity-50"
          >
            {t.teams.cancel}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
