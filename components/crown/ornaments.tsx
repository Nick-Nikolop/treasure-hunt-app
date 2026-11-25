import { Crown } from "lucide-react"
import type { CSSProperties } from "react"
import { cn } from "@/lib/utils"

const lattice = (stroke: string): CSSProperties => ({
  backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="96" viewBox="0 0 56 96"><g fill="none" stroke="${stroke}" stroke-width="1"><path d="M28 2 54 48 28 94 2 48Z"/><path d="M28 18 45 48 28 78 11 48Z" opacity=".55"/></g></svg>`,
  )}")`,
  backgroundSize: "56px 96px",
})

/** Harlequin lattice, the carnival costume pattern, laid faintly over the whole page. */
export const LATTICE = lattice("#e0b04a")
/** The same lattice in ink, for the paper bands. */
export const LATTICE_INK = lattice("#0c0907")

/** Cut-corner photo: four round notches like an old ticket. */
export const NOTCHED: CSSProperties = {
  WebkitMask:
    "radial-gradient(circle 1.75rem at 0 0,#0000 98%,#000) top left/51% 51% no-repeat, radial-gradient(circle 1.75rem at 100% 0,#0000 98%,#000) top right/51% 51% no-repeat, radial-gradient(circle 1.75rem at 0 100%,#0000 98%,#000) bottom left/51% 51% no-repeat, radial-gradient(circle 1.75rem at 100% 100%,#0000 98%,#000) bottom right/51% 51% no-repeat",
  mask:
    "radial-gradient(circle 1.75rem at 0 0,#0000 98%,#000) top left/51% 51% no-repeat, radial-gradient(circle 1.75rem at 100% 0,#0000 98%,#000) top right/51% 51% no-repeat, radial-gradient(circle 1.75rem at 0 100%,#0000 98%,#000) bottom left/51% 51% no-repeat, radial-gradient(circle 1.75rem at 100% 100%,#0000 98%,#000) bottom right/51% 51% no-repeat",
}

/** A ragged edge drawn from a fixed seed, so the server and the browser tear the paper the same way. */
function tornPath(seed: number) {
  let state = seed
  const random = () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
  let x = 0
  let drift = 16
  let d = "M0 40V16"
  while (x < 1200) {
    drift = Math.min(27, Math.max(5, drift + (random() - 0.5) * 11))
    d += `L${x.toFixed(0)} ${(drift + (random() - 0.5) * 7).toFixed(1)}`
    x += 5 + random() * 21
  }
  return `${d}L1200 ${drift.toFixed(1)}V40Z`
}

const TORN = [tornPath(7), tornPath(23)]

/** Torn paper edge. Sits just outside a paper band and overlaps its dark neighbour. */
export function Torn({ flip = false, variant = 0, className }: { flip?: boolean; variant?: 0 | 1; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 40"
      preserveAspectRatio="none"
      className={cn(
        "pointer-events-none absolute inset-x-0 block h-4 w-full text-[var(--l6-cream)] sm:h-7",
        flip ? "top-full -mt-px -scale-y-100" : "bottom-full -mb-px",
        className,
      )}
    >
      <path d={TORN[variant]} fill="currentColor" />
    </svg>
  )
}

/** Full-width gold rules with the crown in a ringed medallion between them. Separates the page's acts. */
export function CrownDivider({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("flex w-full items-center gap-4 text-[var(--l6-gold)] sm:gap-6", className)}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--l6-gold)]/50 to-[var(--l6-gold)]" />
      <span className="relative flex size-14 shrink-0 items-center justify-center rounded-full border border-[var(--l6-gold)]/50 sm:size-16">
        <span className="absolute inset-1.5 rounded-full border border-[var(--l6-gold)]/20" />
        <Crown className="size-6 sm:size-7" strokeWidth={1.5} />
      </span>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[var(--l6-gold)]/50 to-[var(--l6-gold)]" />
    </div>
  )
}
