"use client"

import { useTransition } from "react"
import { Eye, Loader2, Undo2 } from "lucide-react"
import { stopViewAs } from "@/app/actions/view-as"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"
import { PALETTE } from "./data"

/** Always on screen while the founder is viewing as someone, including over the maintenance screen. */
export function ViewAsBanner({ name, email }: { name: string; email: string }) {
  const [pending, startTransition] = useTransition()

  function onStop() {
    startTransition(async () => {
      await stopViewAs()
      track(EV.adminViewAs, { action: "stop" })
      window.location.assign("/")
    })
  }

  return (
    <div
      style={PALETTE}
      role="status"
      className="fixed inset-x-3 bottom-3 z-[100] mx-auto flex max-w-xl items-center gap-3 rounded-full border border-[var(--l6-gold)]/50 bg-[var(--l6-night)] py-2 pl-4 pr-2 shadow-[0_12px_40px_-10px_rgba(0,0,0,0.8)]"
      data-no-track
    >
      <Eye className="size-4 shrink-0 text-[var(--l6-gold)]" aria-hidden="true" />
      <p className="min-w-0 flex-1 truncate font-sans text-sm text-[var(--l6-cream)]">
        Βλέπεις ως <strong className="font-bold">{name || email}</strong>
        <span className="hidden text-[var(--l6-cream)]/50 sm:inline"> · {email}</span>
      </p>
      <button
        type="button"
        onClick={onStop}
        disabled={pending}
        className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-[var(--l6-gold)] px-4 font-sans text-xs font-bold tracking-[0.14em] text-[var(--l6-night)] disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Undo2 className="size-3.5" aria-hidden="true" />}
        ΕΠΙΣΤΡΟΦΗ
      </button>
    </div>
  )
}
