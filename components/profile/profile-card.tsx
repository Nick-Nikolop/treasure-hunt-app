"use client"

import { motion, useReducedMotion } from "framer-motion"
import type { ComponentType, ReactNode } from "react"
import { EASE } from "@/components/landing6/data"
import { cn } from "@/lib/utils"

/** One panel of the profile. Panels rise in one after another under the hero. */
export function ProfileCard({
  icon: Icon,
  eyebrow,
  title,
  index,
  children,
  className,
  id,
}: {
  icon: ComponentType<{ className?: string }>
  eyebrow: string
  title: string
  index: number
  children: ReactNode
  className?: string
  id: string
}) {
  const reduce = useReducedMotion()
  return (
    <motion.section
      aria-labelledby={id}
      initial={{ opacity: 0, y: reduce ? 0 : 32 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0.2 : 0.8, delay: reduce ? 0 : 0.45 + index * 0.1, ease: EASE }}
      className={cn(
        "relative flex flex-col gap-6 overflow-hidden rounded-2xl border border-[var(--l6-cream)]/10 bg-[var(--l6-ash)] p-6 shadow-[0_40px_100px_-50px_rgba(0,0,0,0.9)] sm:p-8",
        className,
      )}
    >
      <header className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-full border border-[var(--l6-gold)]/40 bg-[var(--l6-gold)]/10 text-[var(--l6-gold)]">
          <Icon className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.26em] text-[var(--l6-gold)]">{eyebrow}</p>
          <h2 id={id} className="font-serif text-2xl font-bold leading-tight text-[var(--l6-cream)]">
            {title}
          </h2>
        </div>
      </header>
      {children}
    </motion.section>
  )
}

export function Initials({ name, className }: { name: string; className?: string }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("")
  return <span className={className}>{letters || "?"}</span>
}
