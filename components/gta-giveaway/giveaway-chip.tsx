"use client"

import { Check, Gamepad2 } from "lucide-react"
import Link from "next/link"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { CARNIVAL_PATH } from "@/lib/carnival-intro/limits"
import { GTA_COPY } from "@/lib/gta-giveaway/config"
import { useGiveaway } from "./use-giveaway"

/** Top-bar entry to /gta-giveaway. Vice City sunset pill (label by width), round icon at xl, with a tick once solved. */
export function GiveawayChip({ variant = "bar", className }: { variant?: "bar" | "menu" | "nav"; className?: string }) {
  const { solved } = useGiveaway()
  const label = solved ? `${GTA_COPY.chip}: το έλυσες` : GTA_COPY.chip

  if (variant === "nav") {
    return (
      <Link
        href={CARNIVAL_PATH}
        onClick={() => track(EV.gtaChip, { solved, where: "nav" })}
        className="gta-chip relative mr-2 inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 font-sans text-[13px] font-black uppercase tracking-[0.1em] transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-cream)]"
      >
        <Gamepad2 className="size-[18px] shrink-0" aria-hidden="true" />
        {GTA_COPY.chip}
        {solved && <Check className="size-4 shrink-0" strokeWidth={3} aria-label="Το έλυσες" />}
      </Link>
    )
  }

  if (variant === "menu") {
    return (
      <Link
        href={CARNIVAL_PATH}
        onClick={() => track(EV.gtaChip, { solved, where: "menu" })}
        className={`gta-chip relative flex h-14 items-center justify-center gap-2 rounded-full font-sans text-sm font-black uppercase tracking-[0.12em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-cream)] ${className ?? ""}`}
      >
        <Gamepad2 className="size-[18px]" aria-hidden="true" />
        {GTA_COPY.chip}
        {solved && <Check className="size-4" strokeWidth={3} aria-label="Το έλυσες" />}
      </Link>
    )
  }

  return (
    <Link
      href={CARNIVAL_PATH}
      aria-label={label}
      title={label}
      onClick={() => track(EV.gtaChip, { solved, where: "topbar" })}
      className="gta-chip relative inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 font-sans text-xs font-black uppercase tracking-[0.08em] transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-cream)] min-[380px]:pr-3 md:px-4 xl:w-10 xl:px-0"
    >
      <Gamepad2 className="size-[18px] shrink-0" aria-hidden="true" />
      <span className="hidden whitespace-nowrap min-[380px]:inline md:hidden">GTA VI</span>
      <span className="hidden whitespace-nowrap md:inline xl:hidden">{GTA_COPY.chip}</span>
      {solved && <Check className="size-3.5 shrink-0 xl:hidden" strokeWidth={3} aria-hidden="true" />}
      {solved && (
        <span aria-hidden="true" className="absolute -right-1 -top-1 hidden size-4 items-center justify-center rounded-full bg-[var(--l6-cream)] text-[var(--gta-ink)] ring-2 ring-[var(--l6-night)] xl:flex">
          <Check className="size-3" strokeWidth={3} />
        </span>
      )}
    </Link>
  )
}
