"use client"

import Link from "next/link"
import type { MouseEvent, ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Gold CTA with an engraved rule above and below. The gold faces carry a thin
 * engraved line just inside the edge. On hover the rules draw out to full width.
 */
export function QuestButton({
  href,
  children,
  onClick,
  tone = "solid",
  size = "md",
  className,
  track,
  rules = true,
  block = false,
}: {
  href: string
  children: ReactNode
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void
  /** `paper` is the same flat gold face framed by an even dark shadow, so it stands out on cream sections. */
  tone?: "solid" | "ghost" | "paper"
  size?: "md" | "lg"
  className?: string
  track?: string
  /** Off when a group draws one shared pair of rules around several buttons (see `QuestRule`). */
  rules?: boolean
  /** Stretch the face to the full width of its slot, so stacked or paired buttons line up. */
  block?: boolean
}) {
  const paper = tone === "paper"
  return (
    <Link
      href={href}
      onClick={onClick}
      data-track={track}
      className={cn(
        "group relative inline-flex flex-col items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-4",
        size === "lg" ? "gap-3" : "gap-2",
        block && "w-full",
        paper
          ? "focus-visible:ring-[var(--l6-wine)] focus-visible:ring-offset-[var(--l6-cream)]"
          : "focus-visible:ring-[var(--l6-gold)] focus-visible:ring-offset-[var(--l6-night)]",
        className,
      )}
    >
      {rules && <Rule paper={paper} />}
      <span
        className={cn(
          block && "w-full",
          "relative inline-flex items-center justify-center gap-3 rounded-full border text-center font-sans font-bold uppercase transition duration-500 group-active:scale-[0.98]",
          tone !== "ghost" &&
            "before:pointer-events-none before:absolute before:inset-1 before:rounded-full before:border before:border-[#8a5f17]/45 before:transition-colors before:duration-500 group-hover:before:border-[#8a5f17]/80 sm:before:inset-[5px]",
          size === "lg"
            ? "h-16 min-w-72 px-10 text-[15px] tracking-[0.2em] sm:h-[4.5rem] sm:min-w-[24rem] sm:px-14 sm:text-lg"
            : "h-14 px-9 text-sm tracking-[0.22em]",
          tone === "solid" &&
            "border-[var(--l6-gold)] bg-[var(--l6-gold)] text-[var(--l6-night)] shadow-[0_22px_60px_-18px_rgba(224,176,74,0.7)] group-hover:brightness-110",
          tone === "ghost" &&
            "border-[var(--l6-gold)]/60 bg-[var(--l6-night)]/40 text-[var(--l6-cream)] group-hover:border-[var(--l6-gold)] group-hover:bg-[var(--l6-gold)] group-hover:text-[var(--l6-night)]",
          paper &&
            "border-[#a8761f] bg-[var(--l6-gold)] text-[var(--l6-night)] shadow-[0_0_0_4px_rgba(12,9,7,0.07),0_0_16px_2px_rgba(12,9,7,0.4),0_0_48px_8px_rgba(12,9,7,0.3)] group-hover:shadow-[0_0_0_6px_rgba(12,9,7,0.09),0_0_20px_3px_rgba(12,9,7,0.45),0_0_56px_10px_rgba(12,9,7,0.34)] group-hover:brightness-105",
        )}
      >
        {children}
      </span>
      {rules && <Rule flip paper={paper} />}
    </Link>
  )
}

/** The engraved rule on its own, for a group of buttons that shares one pair. */
export function QuestRule({ flip = false }: { flip?: boolean }) {
  return <Rule flip={flip} />
}

function Rule({ flip = false, paper = false }: { flip?: boolean; paper?: boolean }) {
  const line = paper ? "to-[var(--l6-night)]" : "to-[var(--l6-gold)]"
  return (
    <span aria-hidden="true" className={cn("flex w-full items-center justify-center", flip && "rotate-180")}>
      <span className={cn("h-px w-[38%] origin-right scale-x-50 bg-gradient-to-r from-transparent transition-transform duration-700 ease-out group-hover:scale-x-100", line)} />
      <span className={cn("mx-1.5 size-1.5 rotate-45 transition-transform duration-500 group-hover:rotate-[225deg]", paper ? "bg-[var(--l6-night)]" : "bg-[var(--l6-gold)]")} />
      <span className={cn("h-px w-[38%] origin-left scale-x-50 bg-gradient-to-l from-transparent transition-transform duration-700 ease-out group-hover:scale-x-100", line)} />
    </span>
  )
}
