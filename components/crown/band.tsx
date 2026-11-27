"use client"

import { motion, useReducedMotion } from "framer-motion"
import type { ReactNode } from "react"
import { EV } from "@/lib/analytics-events"
import { scrollToHash } from "@/lib/scroll-to-hash"
import { track } from "@/lib/analytics-client"
import { cn } from "@/lib/utils"
import { EASE } from "@/components/landing6/data"
import { RoseDivider } from "@/components/landing6/ornaments"
import { QuestButton } from "@/components/landing6/quest-button"
import { JOIN_ID, PRIZE_NOTE } from "./content"
import { crownTitle } from "./fonts"
import { LATTICE_INK, Torn } from "./ornaments"

export type Tone = "night" | "paper"

export function useReveal() {
  const reduce = useReducedMotion()
  return (delay = 0, y = 28) => ({
    initial: { opacity: 0, y: reduce ? 0 : y },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-80px" },
    transition: { duration: reduce ? 0.2 : 0.9, delay: reduce ? 0 : delay, ease: EASE },
  })
}

/**
 * One act of the page. Night bands let the page background show, paper bands are
 * torn sheets laid over their neighbours.
 */
export function Band({
  tone = "night",
  id,
  labelledBy,
  backdrop,
  className,
  children,
}: {
  tone?: Tone
  id?: string
  labelledBy?: string
  backdrop?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        "relative scroll-mt-16",
        tone === "paper" && "z-10 bg-[var(--l6-cream)] text-[var(--l6-night)]",
      )}
    >
      {tone === "paper" && (
        <>
          <Torn />
          <Torn flip variant={1} />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.05]" style={LATTICE_INK} />
        </>
      )}
      {backdrop && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {backdrop}
        </div>
      )}
      <div className={cn("relative mx-auto flex w-full max-w-6xl flex-col gap-12 px-5 py-20 sm:gap-16 sm:px-8 sm:py-28", className)}>{children}</div>
    </section>
  )
}

/**
 * Section title in the wordmark face: a smaller opening line, then the line that matters set large.
 * Pass the lines already in capitals, without accents.
 */
export function Title({
  id,
  kicker,
  pre,
  main,
  lead,
  light = false,
  align = "center",
  compact = false,
}: {
  id: string
  kicker?: string
  pre?: string
  main: string
  lead?: ReactNode
  light?: boolean
  align?: "center" | "left"
  /** For titles that sit in half a row. */
  compact?: boolean
}) {
  const reveal = useReveal()
  const left = align === "left"
  return (
    <motion.header {...reveal()} className={cn("flex flex-col gap-5", left ? "items-start text-left" : "items-center text-center")}>
      {!left && <RoseDivider className="mb-1" />}
      {kicker && <p className={cn("font-sans text-xs font-bold uppercase tracking-[0.4em]", light ? "text-[var(--l6-wine)]" : "text-[var(--l6-gold)]")}>{kicker}</p>}
      <h2 id={id} className={cn(crownTitle.className, "text-balance font-semibold leading-none tracking-[0.01em]", light ? "text-[var(--l6-night)]" : "text-[var(--l6-cream)]")}>
        {pre && (
          <span
            className={cn(
              "block pb-[0.3em] max-sm:whitespace-nowrap max-sm:tracking-[0.06em] sm:pb-[0.18em]",
              light ? "max-sm:text-[var(--l6-night)]/75" : "max-sm:text-[var(--l6-cream)]/75",
              compact ? "[font-size:clamp(0.95rem,4.1vw,2.25rem)]" : "[font-size:clamp(0.95rem,4.1vw,2.75rem)]",
            )}
          >
            {pre}{" "}
          </span>
        )}
        <span className={cn("block", compact ? "[font-size:clamp(1.75rem,7.6vw,3.5rem)]" : "[font-size:clamp(1.75rem,7.6vw,4.5rem)]")}>{main}</span>
      </h2>
      {lead && (
        <div className={cn("max-w-[60ch] text-pretty font-sans text-base leading-relaxed sm:text-lg", light ? "text-[var(--l6-night)]/75" : "text-[var(--l6-cream)]/80")}>{lead}</div>
      )}
    </motion.header>
  )
}

/**
 * The one call to action of the page, repeated after every act. It scrolls to the section where the
 * visitor picks how to join; the cards there lead into the hunt. `paper` is the version for cream bands.
 */
export function Begin({ where, tone = "solid", className }: { where: string; tone?: "solid" | "ghost" | "paper"; className?: string }) {
  return (
    <div className={cn("flex justify-center", className)}>
      <QuestButton
        href={`#${JOIN_ID}`}
        tone={tone}
        size="lg"
        track={`crown-${where}-begin`}
        onClick={(e) => {
          track(EV.crownCta, { where, target: "paths" })
          scrollToHash(e, `#${JOIN_ID}`)
        }}
      >
        Ξεκίνα το κυνήγι
      </QuestButton>
    </div>
  )
}

export function PrizeNote({ tone = "night", className }: { tone?: Tone; className?: string }) {
  return (
    <p className={cn("text-center font-sans text-xs leading-relaxed", tone === "paper" ? "text-[var(--l6-night)]/60" : "text-[var(--l6-cream)]/55", className)}>
      {PRIZE_NOTE}
    </p>
  )
}
