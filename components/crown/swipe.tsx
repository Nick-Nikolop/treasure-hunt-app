"use client"

import { useRef, useState, type ReactNode } from "react"
import { EV } from "@/lib/analytics-events"
import { track } from "@/lib/analytics-client"
import { cn } from "@/lib/utils"

/** Width and snapping for each card of a `SwipeRow`; the next card peeks in from the edge. */
export const SWIPE_ITEM = "max-md:w-[84%] max-md:shrink-0 max-md:snap-center"

/**
 * A row of cards that sits side by side and swipes sideways on phones, with dots underneath.
 * From `md` up it is whatever grid `className` describes.
 */
export function SwipeRow({
  section,
  count,
  ordered = false,
  className,
  children,
}: {
  section: string
  count: number
  ordered?: boolean
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLUListElement & HTMLOListElement>(null)
  const [active, setActive] = useState(0)
  const seen = useRef(new Set([0]))

  const cards = () => Array.from(ref.current?.children ?? []) as HTMLElement[]

  const onScroll = () => {
    const row = ref.current
    if (!row) return
    const mid = row.scrollLeft + row.clientWidth / 2
    let nearest = 0
    let gap = Number.POSITIVE_INFINITY
    cards().forEach((card, i) => {
      const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid)
      if (d < gap) {
        gap = d
        nearest = i
      }
    })
    if (nearest === active) return
    setActive(nearest)
    if (!seen.current.has(nearest)) {
      seen.current.add(nearest)
      track(EV.crownSwipe, { section, card: nearest + 1 })
    }
  }

  const goTo = (i: number) => {
    const row = ref.current
    const card = cards()[i]
    if (!row || !card) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    row.scrollTo({ left: card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" })
  }

  const List = ordered ? "ol" : "ul"

  return (
    <div className="flex flex-col gap-5">
      <List
        ref={ref}
        onScroll={onScroll}
        className={cn(
          "relative max-md:-mx-5 max-md:flex max-md:snap-x max-md:snap-mandatory max-md:gap-4 max-md:overflow-x-auto max-md:scroll-px-5 max-md:px-5 max-md:pb-16 max-md:[scrollbar-width:none] sm:max-md:-mx-8 sm:max-md:px-8 [&::-webkit-scrollbar]:hidden",
          className,
        )}
      >
        {children}
      </List>
      <div role="group" aria-label="Κάρτες" className="-mt-14 flex justify-center gap-2 md:hidden">
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Κάρτα ${i + 1} από ${count}`}
            aria-current={i === active ? "true" : undefined}
            data-track={`crown-${section}-dot-${i + 1}`}
            onClick={() => goTo(i)}
            className="flex size-6 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--l6-wine)]"
          >
            <span
              aria-hidden="true"
              className={cn(
                "h-1.5 rounded-full transition-all duration-300",
                i === active ? "w-6 bg-[var(--l6-wine)]" : "w-1.5 bg-[var(--l6-night)]/30",
              )}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
