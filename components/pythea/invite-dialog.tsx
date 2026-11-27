"use client"

import { useEffect, useState, useTransition } from "react"
import QRCode from "qrcode"
import { Check, Copy, Link2, RefreshCw } from "lucide-react"
import { ModalShell } from "@/components/pythea/modal-shell"
import { useI18n } from "@/components/pythea/language-provider"
import { useCrewApi } from "@/components/pythea/crew-api"
import { track } from "@/lib/analytics-client"
import { EV } from "@/lib/analytics-events"

/**
 * Invite dialog: shows the shareable join link, a QR code for it, and a
 * one-tap copy. Owners can regenerate the link, which invalidates the old one.
 * The link is built from the live origin so it works in preview and production
 * without hardcoding a domain.
 */
export function InviteDialog({
  open,
  onClose,
  inviteCode,
  canRegenerate,
}: {
  open: boolean
  onClose: () => void
  inviteCode: string
  canRegenerate: boolean
}) {
  const { t } = useI18n()
  const { actions, joinPath, hunt } = useCrewApi()
  const [origin, setOrigin] = useState("")
  const [qr, setQr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    if (typeof window !== "undefined") setOrigin(window.location.origin)
  }, [])

  const link = origin ? `${origin}${joinPath}/${inviteCode}` : ""

  // Regenerate the QR whenever the link changes.
  useEffect(() => {
    if (!open || !link) return
    let active = true
    QRCode.toDataURL(link, {
      width: 320,
      margin: 1,
      color: { dark: "#1a1a1a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQr(url)
      })
      .catch(() => {
        if (active) setQr(null)
      })
    return () => {
      active = false
    }
  }, [open, link])

  async function handleCopy() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      track(EV.inviteCopy, { hunt }, { category: "team" })
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard can fail in some embedded contexts; ignore silently.
    }
  }

  function handleRegenerate() {
    startTransition(async () => {
      await actions.regenerateInvite()
      // The server revalidates /teams; the parent re-renders with the new code,
      // which flows back in as a new `inviteCode` prop and refreshes the QR.
    })
  }

  return (
    <ModalShell open={open} onClose={onClose} labelledBy="invite-title">
      <h2 id="invite-title" className="font-serif text-2xl font-black text-[var(--l6-cream)]">
        {t.teams.inviteTitle}
      </h2>
      <p className="mt-2 text-pretty font-sans leading-relaxed text-[var(--l6-cream)]/60">
        {t.teams.inviteSubtitle}
      </p>

      {/* QR */}
      <div className="mt-6 flex justify-center">
        <div className="rounded-2xl border border-[var(--l6-cream)]/12 bg-white p-3">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr || "/placeholder.svg"} alt={t.teams.qrAlt} width={200} height={200} className="size-48" />
          ) : (
            <div className="flex size-48 items-center justify-center" aria-hidden>
              <span className="size-8 animate-pulse rounded-full border border-[var(--l6-cream)]/30" />
            </div>
          )}
        </div>
      </div>

      {/* Link + copy */}
      <label className="mt-6 block font-sans text-[11px] font-bold tracking-[0.18em] text-[var(--l6-cream)]/60">
        {t.teams.inviteLinkLabel}
      </label>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--l6-cream)]/12 bg-[var(--l6-night)] px-3 py-2.5">
          <Link2 className="size-4 shrink-0 text-[var(--l6-gold)]" />
          <span className="truncate font-mono text-sm text-[var(--l6-cream)]">{link}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={t.teams.copy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--l6-cream)]/12 px-3 py-2.5 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-cream)] transition-colors hover:border-[var(--l6-gold)] hover:text-[var(--l6-gold)]"
        >
          {copied ? <Check className="size-4 text-[var(--l6-gold)]" /> : <Copy className="size-4" />}
          {copied ? t.teams.copied : t.teams.copy}
        </button>
      </div>

      {/* Code (readable fallback) */}
      <p className="mt-3 font-sans text-[11px] font-bold tracking-[0.18em] text-[var(--l6-cream)]/60">
        {t.teams.inviteCodeLabel}:{" "}
        <span className="font-mono text-sm tracking-widest text-[var(--l6-cream)]">{inviteCode}</span>
      </p>

      <div className="mt-7 flex items-center justify-between gap-3">
        {canRegenerate ? (
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={pending}
            className="inline-flex items-center gap-2 font-sans text-xs font-bold tracking-[0.18em] text-[var(--l6-cream)]/60 transition-colors hover:text-[var(--l6-gold)] disabled:opacity-50"
            title={t.teams.regenerateHint}
          >
            <RefreshCw className={`size-3.5 ${pending ? "animate-spin" : ""}`} />
            {t.teams.regenerate}
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center rounded-full bg-[var(--l6-gold)] px-6 py-2.5 font-sans text-sm font-bold tracking-[0.18em] text-[var(--l6-night)] transition-transform hover:-translate-y-0.5"
        >
          {t.teams.close}
        </button>
      </div>
    </ModalShell>
  )
}
