"use client"

import { useI18n } from "@/components/pythea/language-provider"

/** The player's own standing (current lead + leads unlocked), shown in the site top bar on the journal. */
export function JournalProgressPill({
  unlocked,
  total,
  current,
}: {
  unlocked: number
  total: number
  current: { order: number; country: string; countryEn: string } | null
}) {
  const { t, locale } = useI18n()
  const country = current ? (locale === "en" ? current.countryEn : current.country) : null

  return (
    <span className="inline-flex h-10 items-center gap-2.5 rounded-full border border-[var(--l6-cream)]/15 px-3.5">
      {country && (
        <>
          <span className="hidden flex-col leading-tight lg:flex">
            <span className="font-sans text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--l6-cream)]/45">
              {t.journal.leadShort} #{current?.order ?? 0}
            </span>
            <span className="font-serif text-xs font-black text-[var(--l6-cream)]">{country}</span>
          </span>
          <span className="hidden h-5 w-px bg-[var(--l6-cream)]/15 lg:inline-block" aria-hidden="true" />
        </>
      )}
      <span className="inline-flex items-baseline gap-0.5 font-sans text-[11px] font-bold text-[var(--l6-cream)]/55">
        <span className="font-serif text-sm font-black text-[var(--l6-gold)]">{unlocked}</span>/{total}
      </span>
    </span>
  )
}
